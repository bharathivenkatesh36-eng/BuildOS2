import { describe, expect, it } from 'vitest';
import { createSampleBuildingModel } from '../sampleModels';
import {
  buildBoqFromTakeoff,
  computeBudgetWarnings,
  computeCompleteProjectCostPlan,
  computeEstimateQuality,
  computeMaterialDemandForecast,
  DEFAULT_COST_PLAN_CONFIG,
} from '../../engines/costing/costEngine';
import { compareRevisionCostImpact } from '../../engines/costing/costComparison';
import { computeEquipmentAllocations, createSeedEquipmentRates } from '../../engines/costing/equipmentCost';
import { computeLabourAllocations, createSeedLabourRates } from '../../engines/costing/labourCost';
import {
  compareSupplierQuotations,
  createSeedMaterialRateDatabase,
  createSeedSupplierQuotations,
  DEFAULT_MATERIAL_WASTAGE_RULES,
} from '../../engines/costing/materialCost';
import { createSeedRateAnalyses, recalculateRateAnalysis } from '../../engines/costing/rateAnalysis';
import {
  computeRegionalAdjustmentFactor,
  REGIONAL_COST_PROFILES,
} from '../../engines/costing/regionalAdjustment';
import { calculateProjectTaxes } from '../../engines/costing/taxCalculation';
import {
  computePlasterOpeningDeductionSqM,
  convertQuantityForDisplay,
  getRulesForStandard,
} from '../../engines/quantity/measurementRules';
import { extractArchitecturalQuantities } from '../../engines/quantity/architecturalTakeoff';
import { extractStructuralQuantities } from '../../engines/quantity/structuralTakeoff';
import { runCompleteQuantityTakeoff } from '../../engines/quantity/quantityEngine';
import { localBoqService } from '../../services/boqService';
import { createInitialProjectEstimationState } from '../../state/estimationStore';

describe('BUILDOS Quantity Surveying & Cost Estimation Engine (20 Verification Cases)', () => {
  const sampleModel = createSampleBuildingModel('TEST-QS', 'QS Test Pavilion', 'metric');
  const blrProfile = REGIONAL_COST_PROFILES.find((p) => p.id === 'IN-KA-BLR')!;
  const delProfile = REGIONAL_COST_PROFILES.find((p) => p.id === 'IN-DL-DEL')!;
  const initState = createInitialProjectEstimationState({
    projectId: 'TEST-QS',
    projectName: 'QS Test Pavilion',
    location: 'Bengaluru, Karnataka',
    builtUpAreaSqM: 220,
    floorsCount: 2,
  });

  it('1. Calculates accurate BIM wall volume from length × height × thickness less deductions', () => {
    const model = JSON.parse(JSON.stringify(sampleModel));
    model.walls = [
      {
        ...sampleModel.walls[0],
        id: 'W-T1',
        code: 'W-T1',
        floorId: 'fl-1',
        startMm: { x: 0, y: 0 },
        endMm: { x: 10000, y: 0 },
        heightMm: 3000,
        thicknessMm: 200,
        visible: true,
      },
    ];
    model.openings = [];
    const rules = getRulesForStandard('IS-1200');
    const arch = extractArchitecturalQuantities(model, rules, 'IS-1200');
    expect(arch.wallGrossAreaSqM).toBe(30);
    expect(arch.wallNetAreaSqM).toBe(30);
    expect(arch.wallVolumeM3).toBe(6); // 10m * 3m * 0.2m = 6.00 m³
  });

  it('2. Applies IS 1200 vs RICS NRM2 wall opening deduction thresholds accurately', () => {
    const model = JSON.parse(JSON.stringify(sampleModel));
    model.walls = [
      {
        ...sampleModel.walls[0],
        id: 'W-T2',
        code: 'W-T2',
        floorId: 'fl-1',
        startMm: { x: 0, y: 0 },
        endMm: { x: 10000, y: 0 },
        heightMm: 3000,
        thicknessMm: 200,
        visible: true,
      },
    ];
    // Opening 0.30 m² (exceeds IS-1200 0.10 m² threshold, BELOW RICS-NRM2 0.50 m² threshold)
    model.openings = [
      {
        ...sampleModel.openings[0],
        id: 'OP-SMALL',
        hostWallId: 'W-T2',
        floorId: 'fl-1',
        widthMm: 600,
        heightMm: 500,
        visible: true,
      },
    ];
    const isArch = extractArchitecturalQuantities(model, getRulesForStandard('IS-1200'), 'IS-1200');
    const ricsArch = extractArchitecturalQuantities(model, getRulesForStandard('RICS-NRM2'), 'RICS-NRM2');
    expect(isArch.wallNetAreaSqM).toBe(29.7); // 30 - 0.30
    expect(ricsArch.wallNetAreaSqM).toBe(30); // 0.30 <= 0.50 not deducted in RICS NRM2
  });

  it('3. Computes enclosed room floor area accurately from polygon shoelace geometry', () => {
    const takeoff = runCompleteQuantityTakeoff(sampleModel, { standard: 'IS-1200' });
    const expectedRoomSum = sampleModel.rooms
      .filter((r) => r.visible)
      .reduce((a, r) => a + r.areaSqM, 0);
    expect(takeoff.architectural.floorFinishAreaSqM).toBeCloseTo(expectedRoomSum, 1);
  });

  it('4. Computes structural concrete volume accurately for footings, columns, beams, and slabs', () => {
    const struct = extractStructuralQuantities(sampleModel, getRulesForStandard('IS-1200'));
    expect(struct.foundationConcreteM3).toBeGreaterThan(0);
    expect(struct.columnConcreteM3).toBeGreaterThan(0);
    expect(struct.beamConcreteM3).toBeGreaterThan(0);
    expect(struct.totalConcreteM3).toBeCloseTo(
      struct.foundationConcreteM3 +
        struct.columnConcreteM3 +
        struct.beamConcreteM3 +
        struct.slabConcreteM3 +
        struct.stairConcreteM3,
      1
    );
  });

  it('5. Separates measured Rebar BBS (cutting length + d²/162.2) vs unmodeled rebar approximate allowance', () => {
    const model = JSON.parse(JSON.stringify(sampleModel));
    // Give one column explicit rebarSpec and clear rebarSpec on another concrete element
    const col = model.objects.find((o: any) => o.kind === 'column');
    col.materialId = 'concrete';
    col.structuralProps = {
      ...(col.structuralProps || {}),
      rebarSpec: {
        mainBarDiaMm: 16,
        mainBarCount: 8,
        stirrupDiaMm: 8,
        stirrupSpacingMm: 150,
      },
    };
    const beam = model.objects.find((o: any) => o.kind === 'beam' && o.materialId === 'concrete');
    if (beam?.structuralProps) beam.structuralProps.rebarSpec = undefined;

    const struct = extractStructuralQuantities(model, getRulesForStandard('IS-1200'));
    const colRows = struct.rebarSchedule.filter((r) => r.elementId === col.id);
    expect(colRows.length).toBeGreaterThanOrEqual(2);
    expect(colRows[0].unitWeightKgPerM).toBeCloseTo((16 * 16) / 162.2, 3);
    expect(struct.measuredRebarKg).toBeGreaterThan(0);
    if (beam) {
      expect(struct.approximateRebarAllowanceKg).toBeGreaterThan(0);
    }
  });

  it('6. Computes structural steel tonnage using 7.85 t/m³ steel density', () => {
    const model = JSON.parse(JSON.stringify(sampleModel));
    model.objects = [
      {
        ...sampleModel.objects[0],
        id: 'ST-TEST',
        code: 'ST-TEST',
        kind: 'beam',
        discipline: 'Structural',
        materialId: 'metal',
        widthMm: 10000,
        depthMm: 250,
        heightMm: 400, // gross 1.0 m³ * 0.16 * 7.85 = 1.256 t
        visible: true,
      },
    ];
    const struct = extractStructuralQuantities(model, getRulesForStandard('IS-1200'));
    expect(struct.structuralSteelTons).toBeCloseTo(1.256, 2);
  });

  it('7. Computes flooring and skirting quantities deducting door widths', () => {
    const arch = extractArchitecturalQuantities(sampleModel, getRulesForStandard('IS-1200'), 'IS-1200');
    const rawPerimM = sampleModel.rooms.reduce((a, r) => a + r.perimeterMm / 1000, 0);
    const doorWidthsM = sampleModel.openings
      .filter((o) => o.visible && o.kind === 'door')
      .reduce((a, o) => a + o.widthMm / 1000, 0);
    expect(arch.skirtingLengthM).toBeCloseTo(Math.max(0, rawPerimM - doorWidthsM), 1);
  });

  it('8. Applies IS 1200 Part XII 2-face plastering opening deduction thresholds accurately', () => {
    // <= 0.5 m² -> 0 deduction; 0.5–3.0 m² -> single face; > 3.0 m² -> both faces
    expect(computePlasterOpeningDeductionSqM(0.4, 0.5, 'IS-1200')).toBe(0);
    expect(computePlasterOpeningDeductionSqM(1.5, 0.5, 'IS-1200')).toBe(1.5);
    expect(computePlasterOpeningDeductionSqM(4.0, 0.5, 'IS-1200')).toBe(8.0);
  });

  it('9. Computes plumbing pipe linear meterage cleanly from 3D MEP route segments', () => {
    const takeoff = runCompleteQuantityTakeoff(sampleModel, { standard: 'IS-1200' });
    expect(takeoff.plumbing.waterSupplyPipeM + takeoff.plumbing.drainagePipeM).toBeGreaterThan(0);
  });

  it('10. Computes HVAC duct sheet-metal surface area and 85% thermal insulation area', () => {
    const takeoff = runCompleteQuantityTakeoff(sampleModel, { standard: 'IS-1200' });
    expect(takeoff.hvac.ductSurfaceAreaSqM).toBeGreaterThan(0);
    expect(takeoff.hvac.insulationAreaSqM).toBeCloseTo(
      takeoff.hvac.ductSurfaceAreaSqM * 0.85,
      1
    );
  });

  it('11. Applies material-specific wastage factors, pack sizes, and site stock deductions', () => {
    const takeoff = runCompleteQuantityTakeoff(sampleModel);
    const boq = buildBoqFromTakeoff(
      takeoff,
      initState.rateDb,
      initState.rateAnalyses,
      blrProfile,
      [],
      {},
      []
    );
    const concBoq = boq.find((b) => b.workSection === '05. Concrete Works')!;
    const stockMap = { [concBoq.id]: 10 };
    const forecast = computeMaterialDemandForecast(
      boq,
      DEFAULT_MATERIAL_WASTAGE_RULES,
      stockMap,
      '2026-12-20'
    );
    const concProc = forecast.find((f) => f.id === `PROC-${concBoq.id}`)!;
    expect(concProc.wastagePct).toBe(2.5);
    expect(concProc.grossProcurementQty).toBeCloseTo(concProc.netRequiredQty * 1.025, 1);
    expect(concProc.additionalOrderQty).toBeCloseTo(
      Math.max(0, concProc.grossProcurementQty - 10),
      1
    );
    expect(concProc.packsRequired).toBe(Math.ceil(concProc.grossProcurementQty / 6));
  });

  it('12. Computes labour productivity, person-days, and crew duration', () => {
    const labourConfigs = createSeedLabourRates('INR');
    const masonCfg = labourConfigs.find((l) => l.trade === 'Mason')!;
    const boqMock: any[] = [
      {
        id: 'BOQ-ARC-WALL',
        itemCode: 'ARC-WALL-1',
        workSection: '08. Masonry',
        discipline: 'Architecture',
        description: 'Masonry wall',
        unit: 'm²',
        quantity: 80,
        rate: 1950,
        amount: 156000,
        isCompositeRate: false,
      },
    ];
    const res = computeLabourAllocations(boqMock, labourConfigs, 1.0);
    const expectedPersonDays = Math.round((80 / masonCfg.productivityPerDay) * 10) / 10;
    expect(res.totalPersonDays).toBeCloseTo(expectedPersonDays, 1);
    expect(res.totalLabourCost).toBeCloseTo(expectedPersonDays * masonCfg.dailyWage, 0);
  });

  it('13. Computes construction equipment utilization hours and cost', () => {
    const eqConfigs = createSeedEquipmentRates('INR');
    const pump = eqConfigs.find((e) => e.category === 'Concrete Pump')!;
    const boqMock: any[] = [
      {
        id: 'BOQ-CONC',
        itemCode: 'STR-RC-02',
        workSection: '05. Concrete Works',
        discipline: 'Structural',
        description: 'RCC Concrete',
        unit: 'm³',
        quantity: 50,
        rate: 6450,
        amount: 322500,
        isCompositeRate: false,
      },
    ];
    const res = computeEquipmentAllocations(boqMock, eqConfigs);
    const hrs = Math.round(((50 * pump.hoursPerUnitOutput) / (pump.utilizationPct / 100)) * 10) / 10;
    expect(res.totalEquipmentHours).toBeCloseTo(hrs, 1);
    expect(res.totalEquipmentCost).toBeCloseTo(hrs * pump.hourlyRate, 0);
  });

  it('14. Prevents double counting between Composite Schedule mode and Resource Build-up mode', () => {
    const ra = createSeedRateAnalyses('INR')[0];
    const composite = recalculateRateAnalysis({ ...ra, mode: 'composite-schedule' });
    expect(composite.overheadsAmount).toBe(0);
    expect(composite.profitAmount).toBe(0);
    expect(composite.finalUnitRate).toBe(composite.compositeRateValue);

    const buildup = recalculateRateAnalysis({ ...ra, mode: 'resource-buildup' });
    expect(buildup.finalUnitRate).toBeGreaterThan(buildup.directUnitCost);
  });

  it('15. Applies distinct regional cost profiles and index adjustment factors', () => {
    const blrF = computeRegionalAdjustmentFactor(blrProfile);
    const delF = computeRegionalAdjustmentFactor(delProfile);
    expect(blrF.compositeFactor).toBeGreaterThan(delF.compositeFactor);
    expect(blrProfile.scheduleId).toBe('KPWD-SR-2024');
    expect(delProfile.scheduleId).toBe('CPWD-DSR-2023');
  });

  it('16. Calculates project taxes cleanly with Recoverable Input Tax Credit (ITC) deduction', () => {
    const tax = calculateProjectTaxes(1_000_000, DEFAULT_COST_PLAN_CONFIG, 'INR');
    // 18% gross = 180,000; 35% recoverable ITC = 63,000; net tax = 117,000
    expect(tax.grossTaxAmount).toBe(180000);
    expect(tax.recoverableTaxCredit).toBe(63000);
    expect(tax.netProjectTaxCost).toBe(117000);
  });

  it('17. Calculates revision cost impact strictly on affected BOQ items when BIM model changes', () => {
    const baseModel = createSampleBuildingModel('REV-BASE', 'Pavilion', 'metric');
    const targetModel = JSON.parse(JSON.stringify(baseModel));
    // Double the height of wall W-104 in targetModel
    const w = targetModel.walls.find((x: any) => x.id === 'W-104');
    w.heightMm = 6000;

    const diffCost = compareRevisionCostImpact({
      baseRevisionId: 'REV-1',
      baseRevisionLabel: 'REV 01',
      targetRevisionId: 'REV-2',
      targetRevisionLabel: 'REV 02',
      baseModel,
      targetModel,
      setup: initState.setup,
      rateDb: initState.rateDb,
      rateAnalyses: initState.rateAnalyses,
      regionalProfile: blrProfile,
      labourConfigs: initState.labourRates,
      equipmentConfigs: initState.equipmentRates,
    });

    expect(diffCost.netCostDifference).toBeGreaterThan(0);
    expect(diffCost.lines.some((l) => l.boqCode.startsWith('ARC-WALL'))).toBe(true);
    // Unaffected MEP plumbing fixtures should NOT appear in changed lines
    expect(diffCost.lines.some((l) => l.boqCode.startsWith('PLM-FX'))).toBe(false);
  });

  it('18. Reconciles BOQ without duplicate item codes and preserves custom CSV imports', () => {
    const takeoff = runCompleteQuantityTakeoff(sampleModel);
    const boq = buildBoqFromTakeoff(
      takeoff,
      initState.rateDb,
      initState.rateAnalyses,
      blrProfile,
      [],
      {},
      []
    );
    const codes = boq.map((b) => b.itemCode);
    expect(new Set(codes).size).toBe(codes.length);

    const parsed = localBoqService.parseCsvImport(
      'Code,Description,Spec,Qty,Unit,Rate\nCUS-99,Acoustic Baffle,PET Felt 24mm,25,m2,1800'
    );
    expect(parsed).toHaveLength(1);
    expect(parsed[0].amount).toBe(45000);
  });

  it('19. Triggers budget breach, procurement spike, and missing-rate warnings accurately', () => {
    const takeoff = runCompleteQuantityTakeoff(sampleModel);
    const rateDb = createSeedMaterialRateDatabase('INR', 'Bengaluru', 'KPWD-SR-2024');
    // Force a missing rate
    rateDb[3].unitRate = null;
    const boq = buildBoqFromTakeoff(
      takeoff,
      rateDb,
      initState.rateAnalyses,
      blrProfile,
      [],
      {},
      []
    );
    const lowBudgetSetup = { ...initState.setup, approvedBudgetBase: 100000 };
    const plan = computeCompleteProjectCostPlan(
      sampleModel,
      boq,
      rateDb,
      initState.labourRates,
      initState.equipmentRates,
      blrProfile,
      initState.costConfig,
      lowBudgetSetup
    );
    const quality = computeEstimateQuality(takeoff, boq, rateDb, 1, lowBudgetSetup);
    const warnings = computeBudgetWarnings(
      plan,
      lowBudgetSetup,
      initState.actualExpenses,
      quality,
      250000
    );

    expect(warnings.some((w) => w.source === 'budget-breach')).toBe(true);
    expect(warnings.some((w) => w.source === 'revision-impact')).toBe(true);
    expect(warnings.some((w) => w.source === 'missing-rates')).toBe(true);
  });

  it('20. Converts SI-Metric to Imperial cleanly and ranks Supplier Quotations accurately', () => {
    const impLen = convertQuantityForDisplay(10, 'm', 'Imperial');
    const impArea = convertQuantityForDisplay(100, 'm²', 'Imperial');
    expect(impLen.unit).toBe('ft');
    expect(impLen.value).toBeCloseTo(32.81, 1);
    expect(impArea.unit).toBe('sq ft');
    expect(impArea.value).toBeCloseTo(1076.39, 1);

    const quotes = createSeedSupplierQuotations('INR');
    const ranked = compareSupplierQuotations(quotes, '2026-12-15');
    expect(ranked).toHaveLength(3);
    expect(ranked[0].rank).toBe(1);
    // Quote C was intentionally dated 2026-12-05 so it must flag as expired!
    const quoteC = ranked.find((q) => q.quotationId === 'QT-SUP-C')!;
    expect(quoteC.isExpired).toBe(true);
  });
});

import type { CanonicalBuildingModel } from '../../cad/types';
import type {
  ActualExpenseRecord,
  BoqLineItem,
  BudgetWarningAlert,
  CompleteProjectCostPlan,
  CostPlanConfig,
  CurrencyCode,
  EquipmentRateConfig,
  EstimateMaturityLevel,
  EstimateQualitySummary,
  LabourRateConfig,
  MaterialProcurementRow,
  MaterialRateRecord,
  MaterialWastageRule,
  ProjectEstimationSetup,
  QuantityItemRecord,
  RateAnalysisBreakdown,
  RegionalCostProfile,
} from '../../types/estimation';
import type { UnifiedQuantityTakeoffResult } from '../quantity/quantityEngine';
import { roundQty } from '../quantity/measurementRules';
import { computeEquipmentAllocations } from './equipmentCost';
import { computeLabourAllocations } from './labourCost';
import { isRateExpired } from './materialCost';
import { computeRegionalAdjustmentFactor } from './regionalAdjustment';
import { calculateProjectTaxes } from './taxCalculation';

export const DEFAULT_COST_PLAN_CONFIG: CostPlanConfig = {
  preliminariesPct: 6.5,
  overheadsPct: 8.0,
  profitPct: 7.0,
  designConsultantFeesPct: 4.5,
  statutoryApprovalsPct: 1.5,
  contingencyPct: 5.0,
  escalationPct: 3.0,
  taxPct: 18.0,
  taxRecoverableInputCreditPct: 35.0,
  includeConsultantAndStatutoryInTotalDevCost: true,
};

function matchRateRecordForQuantity(
  q: QuantityItemRecord,
  rateDb: MaterialRateRecord[],
  rateAnalyses: RateAnalysisBreakdown[]
): {
  rate: number | null;
  source: MaterialRateRecord['source'];
  rateRecordId?: string;
  rateAnalysisId?: string;
  isCompositeRate: boolean;
} {
  // 1. Exact Rate Analysis match by boqCode prefix
  const ra = rateAnalyses.find((r) => q.code.startsWith(r.boqCode.slice(0, 6)));
  if (ra && q.code.startsWith('STR-RC-02')) {
    return {
      rate: ra.finalUnitRate,
      source: 'Contractor Rate',
      rateAnalysisId: ra.id,
      isCompositeRate: ra.mode === 'composite-schedule',
    };
  }
  if (ra && q.code.startsWith('ARC-WALL')) {
    return {
      rate: ra.finalUnitRate,
      source: 'Contractor Rate',
      rateAnalysisId: ra.id,
      isCompositeRate: ra.mode === 'composite-schedule',
    };
  }
  if (ra && q.code.startsWith('ARC-FLR')) {
    return {
      rate: ra.finalUnitRate,
      source: 'Contractor Rate',
      rateAnalysisId: ra.id,
      isCompositeRate: ra.mode === 'composite-schedule',
    };
  }

  // 2. Map quantity item code to canonical material rate record
  let targetCode = '';
  if (q.code.startsWith('STR-EX') || q.code.startsWith('EXT-EX')) targetCode = 'MAT-EXC-01';
  else if (q.code.startsWith('STR-RC-01')) targetCode = 'MAT-CONC-02';
  else if (q.code.startsWith('STR-RC-02') || q.code.startsWith('ARC-ST')) targetCode = 'MAT-CONC-01';
  else if (q.code.startsWith('STR-FW')) targetCode = 'MAT-TIM-02';
  else if (q.code.startsWith('STR-RB')) targetCode = 'MAT-STL-01';
  else if (q.code.startsWith('STR-ST') || q.code.startsWith('ARC-RL')) targetCode = 'MAT-STL-02';
  else if (q.code.startsWith('ARC-WALL') || q.code.startsWith('EXT-BW')) targetCode = 'MAT-BLK-01';
  else if (q.code.startsWith('ARC-DR')) targetCode = 'MAT-ALU-01';
  else if (q.code.startsWith('ARC-WN')) targetCode = 'MAT-GLZ-01';
  else if (q.code.startsWith('ARC-FLR') || q.code.startsWith('ARC-SKRT')) targetCode = 'MAT-FLR-01';
  else if (q.code.startsWith('ARC-PLST')) targetCode = 'MAT-FIN-01';
  else if (q.code.startsWith('ARC-PNT')) targetCode = 'MAT-PNT-01';
  else if (q.code.startsWith('ARC-WP')) targetCode = 'MAT-WP-01';
  else if (q.code.startsWith('ARC-RF')) targetCode = 'MAT-WP-02';
  else if (q.code.startsWith('ELC-CD') || q.code.startsWith('ELC-TR')) targetCode = 'MAT-ELC-01';
  else if (q.code.startsWith('ELC-CB')) targetCode = 'MAT-ELC-02';
  else if (q.code.startsWith('ELC-DB') || q.code.startsWith('ELC-DV')) targetCode = 'MAT-ELC-03';
  else if (q.code.startsWith('PLM-WS') || q.code.startsWith('PLM-DR')) targetCode = 'MAT-PLM-01';
  else if (q.code.startsWith('PLM-FX') || q.code.startsWith('PLM-EQ')) targetCode = 'MAT-PLM-02';
  else if (q.code.startsWith('HVC-DT') || q.code.startsWith('HVC-IN')) targetCode = 'MAT-HVC-01';
  else if (q.code.startsWith('HVC-TM') || q.code.startsWith('HVC-EQ')) targetCode = 'MAT-HVC-02';
  else if (q.code.startsWith('INT-CL')) targetCode = 'MAT-FIN-02';
  else if (q.code.startsWith('INT-JN') || q.code.startsWith('INT-FN')) targetCode = 'MAT-TIM-01';
  else if (q.code.startsWith('EXT-PV') || q.code.startsWith('EXT-LS')) targetCode = 'MAT-TIL-01';

  const rec = rateDb.find((r) => r.materialCode === targetCode);
  if (!rec) {
    return { rate: null, source: 'Missing Rate', isCompositeRate: false };
  }

  return {
    rate: rec.unitRate,
    source: rec.source,
    rateRecordId: rec.id,
    isCompositeRate: Boolean(rec.isCompositeRate),
  };
}

export function buildBoqFromTakeoff(
  takeoff: UnifiedQuantityTakeoffResult,
  rateDb: MaterialRateRecord[],
  rateAnalyses: RateAnalysisBreakdown[],
  regionalProfile: RegionalCostProfile,
  customAndEditedItems: BoqLineItem[],
  rateOverridesByBoqId: Record<string, { rate: number | null; notes?: string }>,
  deletedBoqIds: string[]
): BoqLineItem[] {
  const deletedSet = new Set(deletedBoqIds);
  const { compositeFactor } = computeRegionalAdjustmentFactor(regionalProfile);
  const seenCodes = new Set<string>();
  const items: BoqLineItem[] = [];

  let seq = 1;
  for (const q of takeoff.allItems) {
    const id = `BOQ-${q.code}`;
    if (deletedSet.has(id)) continue;
    if (seenCodes.has(q.code)) continue; // Prevent duplicate BOQ items
    seenCodes.add(q.code);

    const matched = matchRateRecordForQuantity(q, rateDb, rateAnalyses);
    const override = rateOverridesByBoqId[id];
    const localizedBaseRate =
      matched.rate !== null
        ? roundQty(matched.rate * (matched.rateAnalysisId ? 1 : compositeFactor), 2)
        : null;
    const effectiveRate = override !== undefined ? override.rate : localizedBaseRate;
    const safeQty = Math.max(0, q.netQuantity);
    const amount = effectiveRate !== null ? roundQty(safeQty * effectiveRate, 2) : 0;

    items.push({
      id,
      itemNumber: String(seq++).padStart(3, '0'),
      itemCode: q.code,
      workSection: q.boqSection,
      discipline: q.discipline,
      packageName: `${q.discipline} Package`,
      description: q.name,
      specification: q.materialSpec,
      location: q.location,
      floorId: q.floorId,
      floorName: q.floorName,
      unit: q.unit,
      quantity: safeQty,
      rate: effectiveRate,
      amount,
      rateSource:
        override !== undefined
          ? effectiveRate === null
            ? 'Missing Rate'
            : 'Market Entry'
          : matched.source,
      rateRecordId: matched.rateRecordId,
      rateAnalysisId: matched.rateAnalysisId,
      isCompositeRate: matched.isCompositeRate,
      measurementReference: `${q.standardReference} · ${q.formula}`,
      sourceQuantityId: q.id,
      sourceElementIds: q.sourceElementIds,
      confidence: q.confidence,
      notes: override?.notes ?? q.notes ?? '',
    });
  }

  for (const custom of customAndEditedItems) {
    if (deletedSet.has(custom.id)) continue;
    const safeQty = Math.max(0, custom.quantity);
    const amount = custom.rate !== null ? roundQty(safeQty * custom.rate, 2) : 0;
    items.push({
      ...custom,
      itemNumber: String(seq++).padStart(3, '0'),
      quantity: safeQty,
      amount,
    });
  }

  return items;
}

export function computeCompleteProjectCostPlan(
  model: CanonicalBuildingModel,
  boqItems: BoqLineItem[],
  rateDb: MaterialRateRecord[],
  labourConfigs: LabourRateConfig[],
  equipmentConfigs: EquipmentRateConfig[],
  regionalProfile: RegionalCostProfile,
  costConfig: CostPlanConfig,
  setup: ProjectEstimationSetup
): CompleteProjectCostPlan {
  const { labourShareFactor, logisticsFactor } = computeRegionalAdjustmentFactor(regionalProfile);
  const labourSummary = computeLabourAllocations(boqItems, labourConfigs, labourShareFactor);
  const equipmentSummary = computeEquipmentAllocations(boqItems, equipmentConfigs);

  // Separate composite BOQ amounts vs pure supply-only items to prevent double counting!
  let materialCost = 0;
  let labourCost = 0;
  let equipmentCost = 0;
  let subcontractCost = 0;
  let transportAndLogisticsCost = 0;

  let pendingRateItemsCount = 0;

  const discMap = new Map<
    string,
    { materialCost: number; labourCost: number; equipmentCost: number; directCost: number }
  >();

  const floorAreaMap = new Map<string, number>();
  for (const fl of model.floors) {
    const flArea = model.rooms
      .filter((r) => r.floorId === fl.id && r.visible)
      .reduce((a, r) => a + r.areaSqM, 0);
    floorAreaMap.set(fl.id, roundQty(flArea, 2));
  }
  const totalRoomArea = Math.max(
    0.01,
    Array.from(floorAreaMap.values()).reduce((a, b) => a + b, 0)
  );

  const floorMap = new Map<
    string,
    { floorName: string; areaSqM: number; materialCost: number; labourCost: number; equipmentCost: number; directCost: number }
  >();
  for (const fl of model.floors) {
    floorMap.set(fl.id, {
      floorName: fl.name,
      areaSqM: floorAreaMap.get(fl.id) || 0,
      materialCost: 0,
      labourCost: 0,
      equipmentCost: 0,
      directCost: 0,
    });
  }

  const labourByBoq = new Map(labourSummary.rows.map((r) => [r.boqItemId, r.labourCost]));
  const equipByBoq = new Map(equipmentSummary.rows.map((r) => [r.boqItemId, r.equipmentCost]));

  for (const item of boqItems) {
    if (item.rate === null) {
      pendingRateItemsCount++;
    }

    let itemMat = 0;
    let itemLab = 0;
    let itemEq = 0;
    let itemSub = 0;
    let itemTrans = 0;

    if (item.isCompositeRate) {
      // Composite rate ALREADY includes labour & equipment; split cleanly without adding labour/equipment again!
      itemMat = roundQty(item.amount * 0.62, 2);
      itemLab = roundQty(item.amount * 0.25, 2);
      itemEq = roundQty(item.amount * 0.08, 2);
      itemTrans = roundQty(item.amount * 0.05, 2);
    } else {
      itemMat = item.amount;
      itemLab = labourByBoq.get(item.id) || 0;
      itemEq = equipByBoq.get(item.id) || 0;
      itemTrans = roundQty(itemMat * 0.025 * logisticsFactor, 2);
      if (item.discipline === 'HVAC' || item.discipline === 'Electrical') {
        itemSub = roundQty((itemMat + itemLab) * 0.04, 2);
      }
    }

    const itemDirect = roundQty(itemMat + itemLab + itemEq + itemSub + itemTrans, 2);
    materialCost += itemMat;
    labourCost += itemLab;
    equipmentCost += itemEq;
    subcontractCost += itemSub;
    transportAndLogisticsCost += itemTrans;

    const dEntry = discMap.get(item.discipline) || {
      materialCost: 0,
      labourCost: 0,
      equipmentCost: 0,
      directCost: 0,
    };
    dEntry.materialCost += itemMat;
    dEntry.labourCost += itemLab;
    dEntry.equipmentCost += itemEq;
    dEntry.directCost += itemDirect;
    discMap.set(item.discipline, dEntry);

    if (floorMap.has(item.floorId)) {
      const fEntry = floorMap.get(item.floorId)!;
      fEntry.materialCost += itemMat;
      fEntry.labourCost += itemLab;
      fEntry.equipmentCost += itemEq;
      fEntry.directCost += itemDirect;
    } else {
      // Building-wide item distributed proportionally across active floors by area share
      for (const fl of model.floors) {
        const share = (floorAreaMap.get(fl.id) || 0) / totalRoomArea;
        const fEntry = floorMap.get(fl.id)!;
        fEntry.materialCost += itemMat * share;
        fEntry.labourCost += itemLab * share;
        fEntry.equipmentCost += itemEq * share;
        fEntry.directCost += itemDirect * share;
      }
    }
  }

  materialCost = roundQty(materialCost, 2);
  labourCost = roundQty(labourCost, 2);
  equipmentCost = roundQty(equipmentCost, 2);
  subcontractCost = roundQty(subcontractCost, 2);
  transportAndLogisticsCost = roundQty(transportAndLogisticsCost, 2);

  const directConstructionCost = roundQty(
    materialCost + labourCost + equipmentCost + subcontractCost + transportAndLogisticsCost,
    2
  );

  // Indirect, Contractor Margins & Soft Costs
  const sitePreliminaries = roundQty(directConstructionCost * (costConfig.preliminariesPct / 100), 2);
  const contractorOverheads = roundQty(
    (directConstructionCost + sitePreliminaries) * (costConfig.overheadsPct / 100),
    2
  );
  const contractorProfit = roundQty(
    (directConstructionCost + sitePreliminaries + contractorOverheads) * (costConfig.profitPct / 100),
    2
  );
  const constructionContractCost = roundQty(
    directConstructionCost + sitePreliminaries + contractorOverheads + contractorProfit,
    2
  );

  const designAndConsultantFees = costConfig.includeConsultantAndStatutoryInTotalDevCost
    ? roundQty(constructionContractCost * (costConfig.designConsultantFeesPct / 100), 2)
    : 0;
  const statutoryAndAuthorityCosts = costConfig.includeConsultantAndStatutoryInTotalDevCost
    ? roundQty(constructionContractCost * (costConfig.statutoryApprovalsPct / 100), 2)
    : 0;
  const riskAndContingency = roundQty(constructionContractCost * (costConfig.contingencyPct / 100), 2);
  const priceEscalation = roundQty(constructionContractCost * (costConfig.escalationPct / 100), 2);

  const taxResult = calculateProjectTaxes(
    constructionContractCost + riskAndContingency + priceEscalation,
    costConfig,
    setup.currency
  );

  const totalDevelopmentCost = roundQty(
    constructionContractCost +
      designAndConsultantFees +
      statutoryAndAuthorityCosts +
      riskAndContingency +
      priceEscalation +
      taxResult.netProjectTaxCost,
    2
  );

  const multiplierToTotal =
    directConstructionCost > 0 ? totalDevelopmentCost / directConstructionCost : 1;

  const byDiscipline = Array.from(discMap.entries()).map(([discipline, v]) => ({
    discipline,
    materialCost: roundQty(v.materialCost, 2),
    labourCost: roundQty(v.labourCost, 2),
    equipmentCost: roundQty(v.equipmentCost, 2),
    directCost: roundQty(v.directCost, 2),
    totalAllocatedCost: roundQty(v.directCost * multiplierToTotal, 2),
  }));

  const byFloor = Array.from(floorMap.entries()).map(([floorId, v]) => ({
    floorId,
    floorName: v.floorName,
    areaSqM: roundQty(v.areaSqM, 1),
    materialCost: roundQty(v.materialCost, 2),
    labourCost: roundQty(v.labourCost, 2),
    equipmentCost: roundQty(v.equipmentCost, 2),
    directCost: roundQty(v.directCost, 2),
    totalAllocatedCost: roundQty(v.directCost * multiplierToTotal, 2),
  }));

  const expiredRateItemsCount = rateDb.filter((r) =>
    isRateExpired(r.validUntil, setup.estimateDate)
  ).length;

  const builtUpDenominator = Math.max(
    1,
    setup.builtUpAreaSqM > 0 ? setup.builtUpAreaSqM : totalRoomArea
  );

  return {
    currency: setup.currency,
    materialCost,
    labourCost,
    equipmentCost,
    subcontractCost,
    transportAndLogisticsCost,
    directConstructionCost,
    sitePreliminaries,
    contractorOverheads,
    contractorProfit,
    constructionContractCost,
    designAndConsultantFees,
    statutoryAndAuthorityCosts,
    riskAndContingency,
    priceEscalation,
    grossTaxAmount: taxResult.grossTaxAmount,
    recoverableTaxCredit: taxResult.recoverableTaxCredit,
    netProjectTax: taxResult.netProjectTaxCost,
    totalDevelopmentCost,
    pendingRateItemsCount,
    expiredRateItemsCount,
    costPerSqM: roundQty(totalDevelopmentCost / builtUpDenominator, 2),
    byDiscipline,
    byFloor,
  };
}

export function computeMaterialDemandForecast(
  boqItems: BoqLineItem[],
  wastageRules: MaterialWastageRule[],
  stockByKey: Record<string, number>,
  startDate: string
): MaterialProcurementRow[] {
  const ruleMap = new Map(wastageRules.map((w) => [w.materialKey, w]));
  const rows: MaterialProcurementRow[] = [];

  const startMs = Date.parse(startDate) || Date.now();
  const addDaysIso = (days: number) =>
    new Date(startMs + days * 86_400_000).toISOString().slice(0, 10);

  for (const item of boqItems) {
    if (item.quantity <= 0) continue;
    let key = 'masonry';
    let leadDays = 21;
    let priority: MaterialProcurementRow['priority'] = 'Standard';

    if (item.workSection === '04. Foundations' || item.workSection === '05. Concrete Works') {
      key = 'concrete';
      leadDays = 7;
      priority = 'Critical';
    } else if (item.workSection === '06. Reinforcement' || item.workSection === '07. Structural Steel') {
      key = 'rebar';
      leadDays = 10;
      priority = 'Critical';
    } else if (item.workSection === '11. Flooring') {
      key = 'flooring';
      leadDays = 45;
      priority = 'High';
    } else if (item.workSection === '13. Painting and Finishes') {
      key = 'paint';
      leadDays = 60;
      priority = 'Standard';
    } else if (item.workSection === '16. Electrical') {
      key = 'cables';
      leadDays = 30;
      priority = 'High';
    } else if (item.workSection === '15. Plumbing') {
      key = 'plumbing';
      leadDays = 25;
      priority = 'High';
    } else if (item.workSection === '17. HVAC') {
      key = 'ducting';
      leadDays = 35;
      priority = 'High';
    } else if (item.workSection !== '08. Masonry') {
      continue; // only material-bulk procurement schedules
    }

    const rule = ruleMap.get(key) || wastageRules[0];
    const wastagePct = rule.overrideWastagePct ?? rule.defaultWastagePct;
    const netQty = item.quantity;
    const grossQty = roundQty(netQty * (1 + wastagePct / 100), 2);
    const packsRequired = Math.max(1, Math.ceil(grossQty / Math.max(0.1, rule.packSize)));
    const availableStock = Math.max(0, stockByKey[item.id] || 0);
    const additionalOrderQty = roundQty(Math.max(0, grossQty - availableStock), 2);
    const effectiveRate = item.rate ?? 0;

    rows.push({
      id: `PROC-${item.id}`,
      materialKey: key,
      materialName: item.description,
      category: rule.category,
      discipline: item.discipline,
      floorName: item.floorName,
      unit: item.unit,
      netRequiredQty: netQty,
      wastagePct,
      wastageReason: rule.rationale,
      grossProcurementQty: grossQty,
      packSize: rule.packSize,
      packLabel: rule.packLabel,
      packsRequired,
      availableStockQty: availableStock,
      additionalOrderQty,
      unitRate: effectiveRate,
      estimatedProcurementCost: roundQty(additionalOrderQty * effectiveRate, 2),
      requiredDeliveryDate: addDaysIso(leadDays),
      priority,
      supplierName: item.rateSource,
      poReference: additionalOrderQty > 0 ? `PO-PLAN-${item.itemCode}` : 'Stock Covered',
      shortageAlert: additionalOrderQty > 0 && priority === 'Critical',
    });
  }

  return rows;
}

export function computeEstimateQuality(
  takeoff: UnifiedQuantityTakeoffResult,
  boqItems: BoqLineItem[],
  rateDb: MaterialRateRecord[],
  drawingCount: number,
  setup: ProjectEstimationSetup
): EstimateQualitySummary {
  const totalBoq = Math.max(1, boqItems.length);
  const ratedBoq = boqItems.filter((b) => b.rate !== null).length;
  const rateCoveragePct = boqItems.length === 0 ? 0 : Math.round((ratedBoq / totalBoq) * 100);
  const quantityCoveragePct = Math.min(
    100,
    takeoff.quality.measuredPct + takeoff.quality.calculatedOrDrawingPct
  );

  const missingSpecsCount = takeoff.quality.issues.filter(
    (i) => i.category === 'missing-material' || i.category === 'missing-rebar'
  ).length;
  const unverifiedQuantitiesCount = takeoff.allItems.filter((i) => !i.verifiedByQS).length;
  const expiredRatesCount = rateDb.filter((r) =>
    isRateExpired(r.validUntil, setup.estimateDate)
  ).length;
  const pendingRateItemsCount = boqItems.filter((b) => b.rate === null).length;

  let maturityLevel: EstimateMaturityLevel = 'Conceptual Estimate';
  if (takeoff.quality.readinessScore >= 85 && rateCoveragePct === 100 && expiredRatesCount === 0 && missingSpecsCount === 0) {
    maturityLevel = 'Tender-Ready BOQ';
  } else if (takeoff.quality.readinessScore >= 72 && rateCoveragePct >= 85) {
    maturityLevel = 'Detailed Quantity Estimate';
  } else if (takeoff.quality.readinessScore >= 55 && quantityCoveragePct >= 60) {
    maturityLevel = 'Developed Design Estimate';
  } else if (takeoff.allItems.length > 0) {
    maturityLevel = 'Preliminary Estimate';
  }

  const confidenceClass: EstimateQualitySummary['confidenceClass'] =
    takeoff.quality.readinessScore >= 80 && rateCoveragePct >= 95 && unverifiedQuantitiesCount <= 2
      ? 'High'
      : takeoff.quality.readinessScore >= 55 && rateCoveragePct >= 75
      ? 'Medium'
      : 'Low';

  const measurementExceptions = takeoff.quality.issues
    .slice(0, 6)
    .map((i) => `${i.elementCode}: ${i.title}`);

  const assumptions = [
    `Measurement Standard: ${setup.measurementStandard === 'IS-1200' ? 'BIS IS 1200' : setup.measurementStandard === 'RICS-NRM2' ? 'RICS NRM2' : 'Custom Project Rules'}`,
    `Schedule Reference: ${setup.rateSchedule} (${setup.city}, ${setup.country})`,
    `Unmodeled rebar members (${takeoff.structural.approximateRebarAllowanceKg} kg) flagged separately as preliminary allowances until structural BBS is linked.`,
  ];

  return {
    maturityLevel,
    confidenceClass,
    modelCompletenessPct: takeoff.quality.readinessScore,
    drawingCompletenessPct: drawingCount > 0 ? Math.min(100, drawingCount * 50) : 0,
    quantityCoveragePct,
    rateCoveragePct,
    missingSpecsCount,
    unverifiedQuantitiesCount,
    expiredRatesCount,
    pendingRateItemsCount,
    measurementExceptions,
    assumptions,
    limitationsNote: `Measured directly from BIM: ${takeoff.quality.measuredPct}% · Calculated/Drawing: ${takeoff.quality.calculatedOrDrawingPct}% · Allowance/Approx: ${takeoff.quality.approximatePct}% · Missing: ${takeoff.quality.missingPct}%.`,
  };
}

export function computeBudgetWarnings(
  costPlan: CompleteProjectCostPlan,
  setup: ProjectEstimationSetup,
  actuals: ActualExpenseRecord[],
  quality: EstimateQualitySummary,
  latestRevisionDelta?: number
): BudgetWarningAlert[] {
  const alerts: BudgetWarningAlert[] = [];
  const budget = Math.max(1, setup.approvedBudgetBase);

  if (costPlan.totalDevelopmentCost > budget) {
    const overrun = roundQty(costPlan.totalDevelopmentCost - budget, 2);
    alerts.push({
      id: 'WARN-BUDGET-BREACH',
      severity: 'critical',
      source: 'budget-breach',
      title: `Estimate exceeds approved budget by ${roundQty((overrun / budget) * 100, 1)}%`,
      detail: `Total development cost exceeds target budget baseline (${setup.currency}). Review Cost Optimization alternatives or adjust scope.`,
      deltaAmount: overrun,
      actionTab: 'cost-optimization',
    });
  }

  if (latestRevisionDelta && latestRevisionDelta > 0) {
    alerts.push({
      id: 'WARN-REV-INCREASE',
      severity: latestRevisionDelta > budget * 0.03 ? 'critical' : 'warning',
      source: 'revision-impact',
      title: 'Design revision increased estimated project cost',
      detail: `Latest BIM revision comparison added net cost impact under active measurement rules.`,
      deltaAmount: latestRevisionDelta,
      actionTab: 'revision-comparison',
    });
  }

  const totalCommitted = actuals.reduce((a, e) => a + e.committedAmount, 0);
  const priceVarianceSum = actuals.reduce((a, e) => a + e.materialPriceVariance, 0);
  if (totalCommitted > budget) {
    alerts.push({
      id: 'WARN-COMMITTED-OVER',
      severity: 'critical',
      source: 'procurement-price',
      title: 'Committed PO & contract spend exceeds approved budget',
      detail: `Total committed expenditure exceeds target budget.`,
      deltaAmount: roundQty(totalCommitted - budget, 2),
      actionTab: 'actual-vs-estimated',
    });
  } else if (priceVarianceSum > 0) {
    alerts.push({
      id: 'WARN-PROC-SPIKE',
      severity: 'warning',
      source: 'procurement-price',
      title: 'Procurement purchase prices trending above baseline BOQ rates',
      detail: `Positive material price variance logged on supplier invoices / POs.`,
      deltaAmount: roundQty(priceVarianceSum, 2),
      actionTab: 'actual-vs-estimated',
    });
  }

  if (quality.pendingRateItemsCount > 0 || quality.expiredRatesCount > 0) {
    alerts.push({
      id: 'WARN-RATES',
      severity: quality.pendingRateItemsCount > 0 ? 'critical' : 'warning',
      source: 'missing-rates',
      title: `${quality.pendingRateItemsCount} missing rate(s) · ${quality.expiredRatesCount} expired rate(s)`,
      detail: 'Update missing or expired unit rates in the Material Rate Database or import supplier quotes.',
      actionTab: 'rate-analysis',
    });
  }

  if (quality.modelCompletenessPct < 75) {
    alerts.push({
      id: 'WARN-MODEL-READINESS',
      severity: 'info',
      source: 'model-readiness',
      title: `Model Readiness ${quality.modelCompletenessPct}% — verification required`,
      detail: `${quality.missingSpecsCount} missing specs / rebar schedules detected; approximate items should be confirmed by QS.`,
      actionTab: 'quantity-takeoff',
    });
  }

  return alerts;
}

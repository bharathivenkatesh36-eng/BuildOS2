import type {
  CurrencyCode,
  RateAnalysisBreakdown,
  RateAnalysisResourceLine,
} from '../../types/estimation';
import { roundQty } from '../quantity/measurementRules';

/**
 * Computes transparent Unit Rate build-up with strict double-counting protection.
 * If mode === 'composite-schedule', the composite schedule rate already embeds labour/equipment/overheads,
 * so resource build-up lines are shown for transparency only and are NOT added on top of the schedule rate.
 */
export function recalculateRateAnalysis(
  draft: Omit<
    RateAnalysisBreakdown,
    | 'materialCost'
    | 'labourCost'
    | 'equipmentCost'
    | 'transportAndLoadingCost'
    | 'consumablesAndSubcontractCost'
    | 'directUnitCost'
    | 'overheadsAmount'
    | 'profitAmount'
    | 'finalUnitRate'
    | 'doubleCountGuardNote'
  >
): RateAnalysisBreakdown {
  let materialCost = 0;
  let labourCost = 0;
  let equipmentCost = 0;
  let transportAndLoadingCost = 0;
  let consumablesAndSubcontractCost = 0;

  const updatedResources: RateAnalysisResourceLine[] = draft.resources.map((res) => {
    const grossCoeff = roundQty(res.netCoefficient * (1 + Math.max(0, res.wastagePct) / 100), 4);
    const costPerBoqUnit = roundQty(grossCoeff * Math.max(0, res.unitRate), 2);
    switch (res.resourceType) {
      case 'Material':
        materialCost += costPerBoqUnit;
        break;
      case 'Labour':
        labourCost += costPerBoqUnit;
        break;
      case 'Equipment':
        equipmentCost += costPerBoqUnit;
        break;
      case 'Transport':
        transportAndLoadingCost += costPerBoqUnit;
        break;
      case 'Consumable':
      case 'Subcontract':
        consumablesAndSubcontractCost += costPerBoqUnit;
        break;
    }
    return {
      ...res,
      grossCoefficient: grossCoeff,
      costPerBoqUnit,
    };
  });

  materialCost = roundQty(materialCost, 2);
  labourCost = roundQty(labourCost, 2);
  equipmentCost = roundQty(equipmentCost, 2);
  transportAndLoadingCost = roundQty(transportAndLoadingCost, 2);
  consumablesAndSubcontractCost = roundQty(consumablesAndSubcontractCost, 2);

  if (draft.mode === 'composite-schedule') {
    const compositeVal = roundQty(Math.max(0, draft.compositeRateValue), 2);
    return {
      ...draft,
      resources: updatedResources,
      materialCost: roundQty(compositeVal * 0.62, 2),
      labourCost: roundQty(compositeVal * 0.25, 2),
      equipmentCost: roundQty(compositeVal * 0.08, 2),
      transportAndLoadingCost: roundQty(compositeVal * 0.05, 2),
      consumablesAndSubcontractCost: 0,
      directUnitCost: compositeVal,
      overheadsAmount: 0,
      profitAmount: 0,
      finalUnitRate: compositeVal,
      doubleCountGuardNote:
        'Composite Schedule Mode active: Labour, transport, overheads & profit are ALREADY embedded inside the schedule rate. Additional overhead/profit % suppressed to prevent double counting.',
    };
  }

  const directUnitCost = roundQty(
    materialCost +
      labourCost +
      equipmentCost +
      transportAndLoadingCost +
      consumablesAndSubcontractCost,
    2
  );
  const overheadsAmount = roundQty(directUnitCost * (Math.max(0, draft.overheadsPct) / 100), 2);
  const profitAmount = roundQty(
    (directUnitCost + overheadsAmount) * (Math.max(0, draft.profitPct) / 100),
    2
  );
  const finalUnitRate = roundQty(directUnitCost + overheadsAmount + profitAmount, 2);

  return {
    ...draft,
    resources: updatedResources,
    materialCost,
    labourCost,
    equipmentCost,
    transportAndLoadingCost,
    consumablesAndSubcontractCost,
    directUnitCost,
    overheadsAmount,
    profitAmount,
    finalUnitRate,
    doubleCountGuardNote:
      'Resource Build-up Mode: Unit Rate = Material (with Wastage) + Labour + Equipment + Transport + Consumables + Overheads + Contractor Profit.',
  };
}

export function createSeedRateAnalyses(currency: CurrencyCode): RateAnalysisBreakdown[] {
  const fx = (inr: number, usd: number) =>
    currency === 'INR' ? inr : currency === 'CHF' ? roundQty(usd * 0.88, 2) : usd;

  const rccConc = recalculateRateAnalysis({
    id: 'RA-CONC-M30',
    boqCode: 'STR-RC-02',
    workItemName: 'M30 Pumpable RCC (Columns, Beams & Slabs)',
    boqUnit: 'm³',
    mode: 'resource-buildup',
    scheduleRateSource: 'CPWD Analysis of Rates 2023 / IS 456',
    compositeRateValue: fx(7450, 225),
    overheadsPct: 8,
    profitPct: 7,
    resources: [
      {
        id: 'RES-C1',
        resourceType: 'Material',
        name: 'OPC 53 Cement (380 kg/m³ design mix)',
        unit: 'kg',
        netCoefficient: 380,
        wastagePct: 2,
        grossCoefficient: 387.6,
        unitRate: fx(8.4, 0.14),
        costPerBoqUnit: 0,
        sourceRef: 'MAT-CEM-01',
      },
      {
        id: 'RES-C2',
        resourceType: 'Material',
        name: 'Washed M-Sand (Fine Aggregate)',
        unit: 'm³',
        netCoefficient: 0.45,
        wastagePct: 5,
        grossCoefficient: 0.4725,
        unitRate: fx(1450, 38),
        costPerBoqUnit: 0,
        sourceRef: 'MAT-SND-01',
      },
      {
        id: 'RES-C3',
        resourceType: 'Material',
        name: '20mm Crushed Granite Aggregate',
        unit: 'm³',
        netCoefficient: 0.88,
        wastagePct: 3,
        grossCoefficient: 0.9064,
        unitRate: fx(1180, 34),
        costPerBoqUnit: 0,
        sourceRef: 'MAT-AGG-01',
      },
      {
        id: 'RES-C4',
        resourceType: 'Labour',
        name: 'Concrete Placement Crew (Pour & Vibrate)',
        unit: 'person-day',
        netCoefficient: 0.85,
        wastagePct: 0,
        grossCoefficient: 0.85,
        unitRate: fx(850, 52),
        costPerBoqUnit: 0,
        sourceRef: 'LAB-CONC',
      },
      {
        id: 'RES-C5',
        resourceType: 'Equipment',
        name: 'Concrete Boom Pump + Needle Vibrator',
        unit: 'hour',
        netCoefficient: 0.45,
        wastagePct: 0,
        grossCoefficient: 0.45,
        unitRate: fx(1950, 75),
        costPerBoqUnit: 0,
        sourceRef: 'EQ-PUMP',
      },
      {
        id: 'RES-C6',
        resourceType: 'Transport',
        name: 'Transit Mixer Haulage & Admixture Delivery',
        unit: 'trip-share',
        netCoefficient: 1,
        wastagePct: 0,
        grossCoefficient: 1,
        unitRate: fx(420, 14),
        costPerBoqUnit: 0,
        sourceRef: 'TRN-RMC',
      },
    ],
  });

  const wallMasonry = recalculateRateAnalysis({
    id: 'RA-WALL-MAS',
    boqCode: 'ARC-WALL-1',
    workItemName: '200mm AAC / Travertine Clad Masonry Wall Assembly',
    boqUnit: 'm²',
    mode: 'resource-buildup',
    scheduleRateSource: 'KPWD SR 2024 / IS 1200 Part III',
    compositeRateValue: fx(2150, 148),
    overheadsPct: 8,
    profitPct: 7,
    resources: [
      {
        id: 'RES-W1',
        resourceType: 'Material',
        name: '200mm Precision Blocks & Polymer Adhesive',
        unit: 'm²',
        netCoefficient: 1.0,
        wastagePct: 4.5,
        grossCoefficient: 1.045,
        unitRate: fx(1120, 68),
        costPerBoqUnit: 0,
        sourceRef: 'MAT-BLK-01',
      },
      {
        id: 'RES-W2',
        resourceType: 'Labour',
        name: 'Mason + Helper Gang',
        unit: 'person-day',
        netCoefficient: 0.38,
        wastagePct: 0,
        grossCoefficient: 0.38,
        unitRate: fx(980, 64),
        costPerBoqUnit: 0,
        sourceRef: 'LAB-MASON',
      },
      {
        id: 'RES-W3',
        resourceType: 'Equipment',
        name: 'Hoist & Scaffolding Allocation',
        unit: 'hour',
        netCoefficient: 0.25,
        wastagePct: 0,
        grossCoefficient: 0.25,
        unitRate: fx(420, 22),
        costPerBoqUnit: 0,
        sourceRef: 'EQ-HOIST',
      },
      {
        id: 'RES-W4',
        resourceType: 'Transport',
        name: 'Lead, Loading & Site Stacking',
        unit: 'm²',
        netCoefficient: 1,
        wastagePct: 0,
        grossCoefficient: 1,
        unitRate: fx(95, 6),
        costPerBoqUnit: 0,
        sourceRef: 'TRN-BLK',
      },
    ],
  });

  const stoneFloor = recalculateRateAnalysis({
    id: 'RA-FLR-TRAV',
    boqCode: 'ARC-FLR-1',
    workItemName: '20mm Honed Travertine Stone Flooring over Bedding',
    boqUnit: 'm²',
    mode: 'resource-buildup',
    scheduleRateSource: 'Market Quotation + Screed Analysis',
    compositeRateValue: fx(3450, 145),
    overheadsPct: 8,
    profitPct: 7,
    resources: [
      {
        id: 'RES-F1',
        resourceType: 'Material',
        name: '20mm Honed Travertine Slabs (Cut-to-Size)',
        unit: 'm²',
        netCoefficient: 1.0,
        wastagePct: 7.5,
        grossCoefficient: 1.075,
        unitRate: fx(2180, 82),
        costPerBoqUnit: 0,
        sourceRef: 'MAT-FLR-01',
      },
      {
        id: 'RES-F2',
        resourceType: 'Material',
        name: '40mm Screed Mortar + Polymer Adhesive',
        unit: 'm²',
        netCoefficient: 1.0,
        wastagePct: 3,
        grossCoefficient: 1.03,
        unitRate: fx(360, 16),
        costPerBoqUnit: 0,
        sourceRef: 'MAT-CEM-01',
      },
      {
        id: 'RES-F3',
        resourceType: 'Labour',
        name: 'Stone Setter & Diamond Polishing Crew',
        unit: 'person-day',
        netCoefficient: 0.42,
        wastagePct: 0,
        grossCoefficient: 0.42,
        unitRate: fx(1050, 68),
        costPerBoqUnit: 0,
        sourceRef: 'LAB-MASON',
      },
      {
        id: 'RES-F4',
        resourceType: 'Consumable',
        name: 'Diamond Blades, Grout & Sealer',
        unit: 'm²',
        netCoefficient: 1,
        wastagePct: 0,
        grossCoefficient: 1,
        unitRate: fx(145, 7),
        costPerBoqUnit: 0,
        sourceRef: 'CONS-POL',
      },
    ],
  });

  return [rccConc, wallMasonry, stoneFloor];
}

import type {
  BoqLineItem,
  CurrencyCode,
  LabourAllocationRow,
  LabourRateConfig,
  LabourTrade,
} from '../../types/estimation';
import { roundQty } from '../quantity/measurementRules';

export function createSeedLabourRates(currency: CurrencyCode): LabourRateConfig[] {
  const fx = (inr: number, usd: number) =>
    currency === 'INR' ? inr : currency === 'CHF' ? roundQty(usd * 0.88, 2) : usd;

  return [
    { trade: 'Mason', dailyWage: fx(1050, 260), productivityPerDay: 6.5, productivityUnit: 'm²/day', defaultCrewSize: 4, sourceNote: 'Regional skilled masonry wage benchmark (configurable)' },
    { trade: 'Carpenter', dailyWage: fx(1080, 280), productivityPerDay: 10.5, productivityUnit: 'm²/day', defaultCrewSize: 4, sourceNote: 'Shuttering & joinery benchmark' },
    { trade: 'Electrician', dailyWage: fx(1150, 310), productivityPerDay: 22, productivityUnit: 'm/day', defaultCrewSize: 2, sourceNote: 'Licensed wireman + helper' },
    { trade: 'Plumber', dailyWage: fx(1120, 300), productivityPerDay: 18, productivityUnit: 'm/day', defaultCrewSize: 2, sourceNote: 'Piping & sanitary fitter' },
    { trade: 'Painter', dailyWage: fx(920, 220), productivityPerDay: 28, productivityUnit: 'm²/day', defaultCrewSize: 4, sourceNote: 'Surface prep + 2-coat application' },
    { trade: 'Steel Fixer', dailyWage: fx(1020, 270), productivityPerDay: 220, productivityUnit: 'kg/day', defaultCrewSize: 4, sourceNote: 'Cut, bend & tie reinforcement' },
    { trade: 'Welder', dailyWage: fx(1200, 320), productivityPerDay: 0.45, productivityUnit: 't/day', defaultCrewSize: 2, sourceNote: 'Structural erection & fabrication' },
    { trade: 'Concrete Worker', dailyWage: fx(900, 230), productivityPerDay: 8.5, productivityUnit: 'm³/day', defaultCrewSize: 6, sourceNote: 'Pour, vibrate & screed finish' },
    { trade: 'General Labourer', dailyWage: fx(680, 170), productivityPerDay: 12, productivityUnit: 'm³/day', defaultCrewSize: 6, sourceNote: 'Excavation, curing & handling' },
    { trade: 'Equipment Operator', dailyWage: fx(1250, 330), productivityPerDay: 8, productivityUnit: 'hrs/day', defaultCrewSize: 1, sourceNote: 'Certified crane / pump operator' },
    { trade: 'Specialist Technician', dailyWage: fx(1400, 350), productivityPerDay: 14, productivityUnit: 'm²/day', defaultCrewSize: 2, sourceNote: 'HVAC ducting & glazing install' },
  ];
}

export function inferTradeForBoqItem(item: BoqLineItem): LabourTrade {
  switch (item.workSection) {
    case '03. Earthwork':
      return 'General Labourer';
    case '04. Foundations':
    case '05. Concrete Works':
      return item.itemCode.includes('FW') ? 'Carpenter' : 'Concrete Worker';
    case '06. Reinforcement':
      return 'Steel Fixer';
    case '07. Structural Steel':
      return 'Welder';
    case '08. Masonry':
    case '11. Flooring':
    case '12. Plastering':
      return 'Mason';
    case '13. Painting and Finishes':
      return 'Painter';
    case '15. Plumbing':
      return 'Plumber';
    case '16. Electrical':
      return 'Electrician';
    case '10. Doors and Windows':
    case '17. HVAC':
    case '14. Waterproofing':
      return 'Specialist Technician';
    case '19. Interior Works':
      return 'Carpenter';
    default:
      return 'General Labourer';
  }
}

export function computeLabourAllocations(
  boqItems: BoqLineItem[],
  labourConfigs: LabourRateConfig[],
  labourIndexFactor = 1.0
): {
  rows: LabourAllocationRow[];
  totalPersonDays: number;
  totalLabourCost: number;
  criticalDurationDays: number;
} {
  const cfgMap = new Map(labourConfigs.map((c) => [c.trade, c]));
  const rows: LabourAllocationRow[] = [];
  let totalPersonDays = 0;
  let totalLabourCost = 0;
  let maxPhaseDays = 0;

  for (const item of boqItems) {
    if (item.quantity <= 0) continue;
    const trade = inferTradeForBoqItem(item);
    const cfg = cfgMap.get(trade) || labourConfigs[0];
    if (!cfg) continue;

    // Normalize productivity for count-based items
    const effProd =
      item.unit === 'Nos'
        ? Math.max(1, Math.min(4, cfg.productivityPerDay / 4))
        : Math.max(0.1, cfg.productivityPerDay);

    const personDays = roundQty(item.quantity / effProd, 1);
    const crewSize = Math.max(1, cfg.defaultCrewSize);
    const estimatedDays = roundQty(personDays / crewSize, 1);
    const dailyWage = roundQty(cfg.dailyWage * labourIndexFactor, 2);
    const labourCost = roundQty(personDays * dailyWage, 2);

    totalPersonDays += personDays;
    totalLabourCost += labourCost;
    if (estimatedDays > maxPhaseDays) maxPhaseDays = estimatedDays;

    rows.push({
      boqItemId: item.id,
      boqCode: item.itemCode,
      workItem: item.description,
      discipline: item.discipline,
      trade,
      quantity: item.quantity,
      unit: item.unit,
      productivityPerDay: roundQty(effProd, 2),
      personDays,
      crewSize,
      estimatedDays,
      dailyWage,
      labourCost,
    });
  }

  return {
    rows,
    totalPersonDays: roundQty(totalPersonDays, 1),
    totalLabourCost: roundQty(totalLabourCost, 2),
    criticalDurationDays: roundQty(maxPhaseDays, 1),
  };
}

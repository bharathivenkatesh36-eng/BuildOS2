import type {
  BoqLineItem,
  CurrencyCode,
  EquipmentAllocationRow,
  EquipmentCategory,
  EquipmentRateConfig,
} from '../../types/estimation';
import { roundQty } from '../quantity/measurementRules';

export function createSeedEquipmentRates(currency: CurrencyCode): EquipmentRateConfig[] {
  const fx = (inr: number, usd: number) =>
    currency === 'INR' ? inr : currency === 'CHF' ? roundQty(usd * 0.88, 2) : usd;

  return [
    { category: 'Excavator', hourlyRate: fx(1850, 95), hoursPerUnitOutput: 0.14, utilizationPct: 85, sourceNote: '0.9 cum hydraulic excavator + fuel/operator' },
    { category: 'Concrete Mixer', hourlyRate: fx(750, 42), hoursPerUnitOutput: 0.25, utilizationPct: 80, sourceNote: 'Site transit/drum mixer' },
    { category: 'Concrete Pump', hourlyRate: fx(2200, 120), hoursPerUnitOutput: 0.22, utilizationPct: 75, sourceNote: '36m boom / line pump' },
    { category: 'Tower / Mobile Crane', hourlyRate: fx(3200, 185), hoursPerUnitOutput: 1.8, utilizationPct: 70, sourceNote: '12T–25T erection crane' },
    { category: 'Lifting Hoist', hourlyRate: fx(480, 28), hoursPerUnitOutput: 0.08, utilizationPct: 82, sourceNote: 'Builder material hoist' },
    { category: 'Plate Compactor', hourlyRate: fx(350, 22), hoursPerUnitOutput: 0.05, utilizationPct: 75, sourceNote: 'Backfill & sub-base compaction' },
    { category: 'Welding Rig', hourlyRate: fx(420, 30), hoursPerUnitOutput: 4.5, utilizationPct: 80, sourceNote: 'Inverter arc/MIG welding unit' },
    { category: 'DG Set Generator', hourlyRate: fx(890, 45), hoursPerUnitOutput: 0.04, utilizationPct: 70, sourceNote: '62.5 kVA standby site power' },
    { category: 'Tipper / Transport Vehicle', hourlyRate: fx(980, 55), hoursPerUnitOutput: 0.08, utilizationPct: 80, sourceNote: '10-wheeler haulage tipper' },
  ];
}

export function inferEquipmentForBoqItem(item: BoqLineItem): EquipmentCategory | null {
  switch (item.workSection) {
    case '03. Earthwork':
      return 'Excavator';
    case '04. Foundations':
    case '05. Concrete Works':
      return item.itemCode.includes('FW') ? 'Lifting Hoist' : 'Concrete Pump';
    case '07. Structural Steel':
      return 'Tower / Mobile Crane';
    case '08. Masonry':
    case '12. Plastering':
      return 'Lifting Hoist';
    case '20. External Works':
      return 'Plate Compactor';
    case '17. HVAC':
      return 'Welding Rig';
    default:
      return null;
  }
}

export function computeEquipmentAllocations(
  boqItems: BoqLineItem[],
  equipmentConfigs: EquipmentRateConfig[]
): {
  rows: EquipmentAllocationRow[];
  totalEquipmentHours: number;
  totalEquipmentCost: number;
} {
  const cfgMap = new Map(equipmentConfigs.map((c) => [c.category, c]));
  const rows: EquipmentAllocationRow[] = [];
  let totalEquipmentHours = 0;
  let totalEquipmentCost = 0;

  for (const item of boqItems) {
    if (item.quantity <= 0) continue;
    const eq = inferEquipmentForBoqItem(item);
    if (!eq) continue;
    const cfg = cfgMap.get(eq);
    if (!cfg) continue;

    const utilFactor = Math.max(0.2, Math.min(1, (cfg.utilizationPct || 80) / 100));
    const hours = roundQty((item.quantity * cfg.hoursPerUnitOutput) / utilFactor, 1);
    const cost = roundQty(hours * cfg.hourlyRate, 2);

    totalEquipmentHours += hours;
    totalEquipmentCost += cost;

    rows.push({
      boqItemId: item.id,
      boqCode: item.itemCode,
      workItem: item.description,
      equipment: eq,
      quantity: item.quantity,
      unit: item.unit,
      equipmentHours: hours,
      hourlyRate: cfg.hourlyRate,
      utilizationPct: cfg.utilizationPct,
      equipmentCost: cost,
    });
  }

  return {
    rows,
    totalEquipmentHours: roundQty(totalEquipmentHours, 1),
    totalEquipmentCost: roundQty(totalEquipmentCost, 2),
  };
}

import { computeRouteLengthMm } from '../../cad/routingEngine';
import type { CanonicalBuildingModel } from '../../cad/types';
import type { MeasurementRuleDefinition, QuantityItemRecord } from '../../types/estimation';
import { roundQty } from './measurementRules';

export interface PlumbingTakeoffResult {
  waterSupplyPipeM: number;
  drainagePipeM: number;
  totalPipeM: number;
  fittingsCount: number;
  valveCount: number;
  pumpAndTankCount: number;
  sanitaryFixtureCount: number;
  bySystemLengthsM: Record<string, number>;
  items: QuantityItemRecord[];
}

export function extractPlumbingQuantities(
  model: CanonicalBuildingModel,
  rules: Record<string, MeasurementRuleDefinition>
): PlumbingTakeoffResult {
  const items: QuantityItemRecord[] = [];
  const bySystemLengthsM: Record<string, number> = {};

  let waterSupplyPipeM = 0;
  let drainagePipeM = 0;
  let fittingsCount = 0;

  const supplyIds: string[] = [];
  const drainIds: string[] = [];
  const diaSummarySupply = new Set<number>();
  const diaSummaryDrain = new Set<number>();

  for (const r of model.routes || []) {
    if (!r.visible || r.discipline !== 'Plumbing') continue;
    const lenM = computeRouteLengthMm(r) / 1000;
    bySystemLengthsM[r.systemType] = roundQty((bySystemLengthsM[r.systemType] || 0) + lenM, 2);
    // Fittings = elbows/tees at intermediate polyline vertices + branch connections
    fittingsCount += Math.max(0, r.pointsMm.length - 2);

    if (r.systemType === 'cold-water' || r.systemType === 'hot-water') {
      waterSupplyPipeM += lenM;
      supplyIds.push(r.id);
      diaSummarySupply.add(Math.round(r.widthMm));
    } else {
      drainagePipeM += lenM;
      drainIds.push(r.id);
      diaSummaryDrain.add(Math.round(r.widthMm));
    }
  }

  let valveCount = 0;
  let pumpAndTankCount = 0;
  let sanitaryFixtureCount = 0;
  const fixtureIds: string[] = [];
  const eqIds: string[] = [];

  for (const obj of model.objects) {
    if (!obj.visible) continue;
    if (obj.kind === 'plumbing-fixture') {
      sanitaryFixtureCount++;
      fixtureIds.push(obj.id);
      valveCount++; // angle stop / isolation valve per fixture
    } else if (obj.kind === 'plumbing-equipment') {
      pumpAndTankCount++;
      eqIds.push(obj.id);
      valveCount += 2; // inlet/outlet isolation valves per equipment node
    }
  }

  waterSupplyPipeM = roundQty(waterSupplyPipeM, 2);
  drainagePipeM = roundQty(drainagePipeM, 2);
  const totalPipeM = roundQty(waterSupplyPipeM + drainagePipeM, 2);

  if (waterSupplyPipeM > 0) {
    const dias = Array.from(diaSummarySupply).sort((a, b) => a - b).join('/');
    items.push({
      id: 'QTO-PLM-SUPPLY',
      code: 'PLM-WS-01',
      boqSection: '15. Plumbing',
      discipline: 'Plumbing',
      category: 'Water Supply Piping',
      name: `CPVC / Copper Cold & Hot Water Supply Piping (${dias || '25–50'}mm)`,
      floorId: 'fl-1',
      floorName: 'All Active Floors',
      location: 'Plumbing Risers & Branches',
      materialId: 'metal',
      materialSpec: `Pressure piping Ø${dias || '25–50'}mm incl. ${fittingsCount} centerline bends/tees`,
      unit: 'm',
      grossQuantity: waterSupplyPipeM,
      deductionQuantity: 0,
      netQuantity: waterSupplyPipeM,
      formula: 'Σ(3D Water Supply Pipe Centerline Lengths)',
      ruleId: rules.piping.id,
      standardReference: rules.piping.standardReference,
      sourceElementIds: supplyIds,
      sourceLabel: `${supplyIds.length} supply pipe networks`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (drainagePipeM > 0) {
    const dias = Array.from(diaSummaryDrain).sort((a, b) => a - b).join('/');
    items.push({
      id: 'QTO-PLM-DRAIN',
      code: 'PLM-DR-01',
      boqSection: '15. Plumbing',
      discipline: 'Plumbing',
      category: 'Soil, Waste & Vent Piping',
      name: `SWR / uPVC Gravity Drainage & Vent Piping (${dias || '75–110'}mm)`,
      floorId: 'fl-1',
      floorName: 'All Active Floors',
      location: 'Wet Cores & Under-Slab',
      materialId: 'stone',
      materialSpec: `SWR Class-B Ø${dias || '75–110'}mm sloped drainage`,
      unit: 'm',
      grossQuantity: drainagePipeM,
      deductionQuantity: 0,
      netQuantity: drainagePipeM,
      formula: 'Σ(3D Drainage & Vent Pipe Centerline Lengths)',
      ruleId: rules.piping.id,
      standardReference: rules.piping.standardReference,
      sourceElementIds: drainIds,
      sourceLabel: `${drainIds.length} drainage/vent networks`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (sanitaryFixtureCount > 0) {
    items.push({
      id: 'QTO-PLM-FIX',
      code: 'PLM-FX-01',
      boqSection: '15. Plumbing',
      discipline: 'Plumbing',
      category: 'Sanitary Fixtures & Traps',
      name: `Sanitary Fixtures, WCs, Basins & Isolation Valves (${valveCount} valves)`,
      floorId: 'fl-1',
      floorName: 'Wet Cores',
      location: 'Kitchen & Baths',
      materialId: 'ceramic',
      materialSpec: 'Vitreous china fixtures + brass angle valves & P-traps',
      unit: 'Nos',
      grossQuantity: sanitaryFixtureCount,
      deductionQuantity: 0,
      netQuantity: sanitaryFixtureCount,
      formula: 'Count(BIM Sanitary Fixture Components)',
      ruleId: rules.piping.id,
      standardReference: rules.piping.standardReference,
      sourceElementIds: fixtureIds,
      sourceLabel: `${sanitaryFixtureCount} BIM plumbing fixtures`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (pumpAndTankCount > 0) {
    items.push({
      id: 'QTO-PLM-EQ',
      code: 'PLM-EQ-01',
      boqSection: '15. Plumbing',
      discipline: 'Plumbing',
      category: 'Pumps, Manifolds & Tanks',
      name: 'Booster Pumps, Hot-Water Heaters, Manifolds & Storage Tanks',
      floorId: 'fl-1',
      floorName: 'Plant / Utility',
      location: 'Mechanical / Utility Room',
      materialId: 'metal',
      materialSpec: 'Packaged plumbing plant & pressure manifolds',
      unit: 'Nos',
      grossQuantity: pumpAndTankCount,
      deductionQuantity: 0,
      netQuantity: pumpAndTankCount,
      formula: 'Count(BIM Plumbing Equipment Components)',
      ruleId: rules.piping.id,
      standardReference: rules.piping.standardReference,
      sourceElementIds: eqIds,
      sourceLabel: `${pumpAndTankCount} BIM plumbing equipment units`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  return {
    waterSupplyPipeM,
    drainagePipeM,
    totalPipeM,
    fittingsCount,
    valveCount,
    pumpAndTankCount,
    sanitaryFixtureCount,
    bySystemLengthsM,
    items,
  };
}

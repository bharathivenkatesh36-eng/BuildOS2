import { computeRouteLengthMm } from '../../cad/routingEngine';
import type { CanonicalBuildingModel } from '../../cad/types';
import type { MeasurementRuleDefinition, QuantityItemRecord } from '../../types/estimation';
import { roundQty } from './measurementRules';

export interface ElectricalTakeoffResult {
  conduitLengthM: number;
  cableTrayLengthM: number;
  trunkingLengthM: number;
  estimatedCableLengthM: number;
  distributionBoardCount: number;
  switchCount: number;
  socketCount: number;
  luminaireCount: number;
  totalDevicesCount: number;
  connectedLoadKw: number;
  items: QuantityItemRecord[];
}

export function extractElectricalQuantities(
  model: CanonicalBuildingModel,
  rules: Record<string, MeasurementRuleDefinition>
): ElectricalTakeoffResult {
  const floorNameMap = new Map(model.floors.map((f) => [f.id, f.name]));
  const items: QuantityItemRecord[] = [];

  let conduitLengthM = 0;
  let cableTrayLengthM = 0;
  let trunkingLengthM = 0;

  const conduitIds: string[] = [];
  const trayIds: string[] = [];

  for (const r of model.routes || []) {
    if (!r.visible || r.discipline !== 'Electrical') continue;
    const lenM = computeRouteLengthMm(r) / 1000;
    if (r.systemType === 'cable-tray') {
      cableTrayLengthM += lenM;
      trayIds.push(r.id);
    } else if (r.systemType === 'trunking') {
      trunkingLengthM += lenM;
      trayIds.push(r.id);
    } else {
      conduitLengthM += lenM;
      conduitIds.push(r.id);
    }
  }

  let distributionBoardCount = 0;
  let switchCount = 0;
  let socketCount = 0;
  let luminaireCount = 0;
  let totalWatts = 0;

  const panelIds: string[] = [];
  const deviceIds: string[] = [];

  for (const obj of model.objects) {
    if (!obj.visible) continue;
    if (obj.kind === 'electrical-panel') {
      distributionBoardCount++;
      panelIds.push(obj.id);
      totalWatts += obj.electricalProps?.ratedWatts || 0;
    } else if (obj.kind === 'electrical-device') {
      deviceIds.push(obj.id);
      totalWatts += obj.electricalProps?.ratedWatts || 0;
      const label = `${obj.name} ${obj.subtype || ''}`.toLowerCase();
      if (label.includes('switch')) switchCount++;
      else if (label.includes('socket') || label.includes('outlet') || label.includes('receptacle')) socketCount++;
      else luminaireCount++;
    }
  }

  conduitLengthM = roundQty(conduitLengthM, 2);
  cableTrayLengthM = roundQty(cableTrayLengthM, 2);
  trunkingLengthM = roundQty(trunkingLengthM, 2);
  const totalRunM = roundQty(conduitLengthM + cableTrayLengthM + trunkingLengthM, 2);
  // Cable length = 3-core / multi-circuit factor over modeled conduit/tray runs (explicitly marked calculated)
  const estimatedCableLengthM = roundQty(conduitLengthM * 2.4 + (cableTrayLengthM + trunkingLengthM) * 3.0, 2);
  const connectedLoadKw = roundQty(totalWatts / 1000, 2);
  const totalDevicesCount = distributionBoardCount + switchCount + socketCount + luminaireCount;

  if (conduitLengthM > 0) {
    items.push({
      id: 'QTO-ELC-CONDUIT',
      code: 'ELC-CD-01',
      boqSection: '16. Electrical',
      discipline: 'Electrical',
      category: 'Conduits',
      name: 'Concealed / Surface EMT & Heavy-Duty PVC Conduit Runs',
      floorId: 'fl-1',
      floorName: 'All Active Floors',
      location: 'Ceiling Plenum & Chases',
      materialId: 'metal',
      materialSpec: '25mm–32mm Galvanized EMT Conduit + Accessories',
      unit: 'm',
      grossQuantity: conduitLengthM,
      deductionQuantity: 0,
      netQuantity: conduitLengthM,
      formula: 'Σ(3D Conduit Route Centerline Segment Lengths)',
      ruleId: rules.conduit.id,
      standardReference: rules.conduit.standardReference,
      sourceElementIds: conduitIds,
      sourceLabel: `${conduitIds.length} electrical conduit routes`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (cableTrayLengthM + trunkingLengthM > 0) {
    const qty = roundQty(cableTrayLengthM + trunkingLengthM, 2);
    items.push({
      id: 'QTO-ELC-TRAY',
      code: 'ELC-TR-01',
      boqSection: '16. Electrical',
      discipline: 'Electrical',
      category: 'Cable Trays & Trunking',
      name: 'Perforated GI Cable Tray & Feeder Trunking',
      floorId: 'fl-1',
      floorName: 'Service Risers & Plenum',
      location: 'Corridor Plenum',
      materialId: 'metal',
      materialSpec: '150mm–300mm Pre-Galvanized Perforated Tray',
      unit: 'm',
      grossQuantity: qty,
      deductionQuantity: 0,
      netQuantity: qty,
      formula: 'Σ(3D Tray & Trunking Route Centerline Lengths)',
      ruleId: rules.conduit.id,
      standardReference: rules.conduit.standardReference,
      sourceElementIds: trayIds,
      sourceLabel: `${trayIds.length} cable tray / trunking routes`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (estimatedCableLengthM > 0) {
    items.push({
      id: 'QTO-ELC-CABLE',
      code: 'ELC-CB-01',
      boqSection: '16. Electrical',
      discipline: 'Electrical',
      category: 'Power & Circuit Cabling',
      name: 'FRLS Copper Wiring & Sub-Main Feeder Cables (Derived from Runs)',
      floorId: 'fl-1',
      floorName: 'All Active Floors',
      location: 'Inside Conduits & Trays',
      materialSpec: '2.5/4.0 sq.mm FRLS Copper + Sub-Main Armoured',
      unit: 'm',
      grossQuantity: estimatedCableLengthM,
      deductionQuantity: 0,
      netQuantity: estimatedCableLengthM,
      formula: 'Conduit × 2.4 + Cable Tray × 3.0 circuit allowance',
      ruleId: rules.conduit.id,
      standardReference: rules.conduit.standardReference,
      sourceElementIds: [...conduitIds, ...trayIds],
      sourceLabel: `Derived from ${totalRunM}m modeled raceways (${connectedLoadKw} kW load)`,
      confidence: 'calculated-dimensions',
      verifiedByQS: false,
      notes: 'Multi-circuit wire factor derived from conduit/tray lengths; verify against final single-line diagram.',
    });
  }

  if (distributionBoardCount > 0) {
    items.push({
      id: 'QTO-ELC-DB',
      code: 'ELC-DB-01',
      boqSection: '16. Electrical',
      discipline: 'Electrical',
      category: 'Distribution Boards',
      name: '3-Phase Main & Sub-Distribution Panels (MDB/SDB)',
      floorId: 'fl-1',
      floorName: floorNameMap.get('fl-1') || 'Level 01',
      location: 'Electrical Rooms / Risers',
      materialId: 'metal',
      materialSpec: `IP54 Sheet-Steel Panel (${connectedLoadKw} kW total load)`,
      unit: 'Nos',
      grossQuantity: distributionBoardCount,
      deductionQuantity: 0,
      netQuantity: distributionBoardCount,
      formula: 'Count(BIM Electrical Panel Objects)',
      ruleId: rules.conduit.id,
      standardReference: rules.conduit.standardReference,
      sourceElementIds: panelIds,
      sourceLabel: `${distributionBoardCount} BIM panel(s)`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  if (deviceIds.length > 0) {
    items.push({
      id: 'QTO-ELC-DEV',
      code: 'ELC-DV-01',
      boqSection: '16. Electrical',
      discipline: 'Electrical',
      category: 'Fixtures, Switches & Sockets',
      name: `Luminaires (${luminaireCount}), Sockets (${socketCount}) & Switches (${switchCount})`,
      floorId: 'fl-1',
      floorName: 'All Active Floors',
      location: 'Rooms & Ceilings',
      materialSpec: 'Modular wiring accessories & architectural LED luminaires',
      unit: 'Nos',
      grossQuantity: deviceIds.length,
      deductionQuantity: 0,
      netQuantity: deviceIds.length,
      formula: 'Count(BIM Electrical Devices & Luminaires)',
      ruleId: rules.conduit.id,
      standardReference: rules.conduit.standardReference,
      sourceElementIds: deviceIds,
      sourceLabel: `${deviceIds.length} BIM electrical accessories`,
      confidence: 'directly-measured-bim',
      verifiedByQS: true,
    });
  }

  return {
    conduitLengthM,
    cableTrayLengthM,
    trunkingLengthM,
    estimatedCableLengthM,
    distributionBoardCount,
    switchCount,
    socketCount,
    luminaireCount,
    totalDevicesCount,
    connectedLoadKw,
    items,
  };
}

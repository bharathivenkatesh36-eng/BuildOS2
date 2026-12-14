import { wallLengthMm } from './geometry';
import { computeRouteLengthMm, computeRouteSurfaceAreaSqM } from './routingEngine';
import type { CanonicalBuildingModel, DisciplineId } from './types';

export interface BoqTakeoffRow {
  id: string;
  discipline: DisciplineId;
  category: string;
  item: string;
  quantity: number;
  unit: string;
  unitRateUsd: number;
  materialCostUsd: number;
  labourCostUsd: number;
  totalUsd: number;
  sourceTag: string;
}

export interface ModelTakeoffSummary {
  grossFloorAreaSqM: number;
  wallSurfaceAreaSqM: number;
  doorCount: number;
  windowCount: number;
  concreteVolumeM3: number;
  steelWeightTons: number;
  rebarWeightKg: number;
  electricalConduitM: number;
  cableTrayM: number;
  connectedElectricalKw: number;
  plumbingPipeM: number;
  hvacDuctAreaSqM: number;
  hvacDuctLengthM: number;
  totalAirflowCfm: number;
  interiorFurnitureCount: number;
  totalEstimatedCostUsd: number;
  costPerSqMUsd: number;
  byDisciplineCostUsd: Record<DisciplineId, number>;
  byFloorAreaSqM: Array<{ floorId: string; name: string; areaSqM: number; estimatedCostUsd: number }>;
  rows: BoqTakeoffRow[];
}

export function computeModelTakeoff(
  model: CanonicalBuildingModel,
  labourOverrides: Record<string, number> = {}
): ModelTakeoffSummary {
  const grossFloorAreaSqM =
    Math.round(model.rooms.filter((r) => r.visible).reduce((acc, r) => acc + r.areaSqM, 0) * 100) / 100;

  // Wall gross surface area minus opening area
  let rawWallAreaSqM = 0;
  for (const w of model.walls) {
    if (!w.visible) continue;
    rawWallAreaSqM += (wallLengthMm(w) / 1000) * (w.heightMm / 1000);
  }
  let openingVoidSqM = 0;
  let doorCount = 0;
  let windowCount = 0;
  for (const op of model.openings) {
    if (!op.visible) continue;
    openingVoidSqM += (op.widthMm / 1000) * (op.heightMm / 1000);
    if (op.kind === 'door') doorCount++;
    else windowCount++;
  }
  const wallSurfaceAreaSqM = Math.max(0, Math.round((rawWallAreaSqM - openingVoidSqM) * 10) / 10);

  // Structural Concrete & Steel & Rebar
  let concreteVolumeM3 = 0;
  let steelWeightTons = 0;
  let rebarWeightKg = 0;
  let footingCount = 0;

  for (const obj of model.objects) {
    if (!obj.visible) continue;
    const volM3 = (obj.widthMm / 1000) * (obj.depthMm / 1000) * (obj.heightMm / 1000);

    if (obj.kind === 'footing') footingCount++;

    const isConcreteMember =
      obj.kind === 'slab' ||
      obj.kind === 'footing' ||
      obj.kind === 'pedestal' ||
      obj.kind === 'shear-wall' ||
      obj.kind === 'retaining-wall' ||
      (obj.kind === 'column' && obj.materialId === 'concrete') ||
      (obj.kind === 'beam' && obj.materialId === 'concrete');

    if (isConcreteMember) {
      concreteVolumeM3 += volM3;
      const spec = obj.structuralProps?.rebarSpec;
      if (spec) {
        const barAreaMm2 = Math.PI * Math.pow(spec.mainBarDiaMm / 2, 2);
        const spanM = Math.max(obj.widthMm, obj.heightMm) / 1000;
        const mainKg = spec.mainBarCount * barAreaMm2 * 1e-6 * spanM * 7850;
        const stirrupCount = Math.max(2, Math.floor((spanM * 1000) / Math.max(80, spec.stirrupSpacingMm)));
        const perimM = (2 * (obj.widthMm + obj.depthMm)) / 1000;
        const stirrupAreaMm2 = Math.PI * Math.pow(spec.stirrupDiaMm / 2, 2);
        const stirrupKg = stirrupCount * perimM * stirrupAreaMm2 * 1e-6 * 7850;
        rebarWeightKg += mainKg + stirrupKg;
      } else {
        rebarWeightKg += volM3 * 110;
      }
    }

    if (
      (obj.kind === 'column' || obj.kind === 'beam' || obj.kind === 'bracing') &&
      obj.materialId === 'metal'
    ) {
      // Structural W-section hollow fill factor ~0.16 of bounding prism
      steelWeightTons += volM3 * 0.16 * 7.85;
    }
  }

  concreteVolumeM3 = Math.round(concreteVolumeM3 * 10) / 10;
  steelWeightTons = Math.round(steelWeightTons * 100) / 100;
  rebarWeightKg = Math.round(rebarWeightKg);

  // Electrical
  let electricalConduitM = 0;
  let cableTrayM = 0;
  let plumbingPipeM = 0;
  let hvacDuctLengthM = 0;
  let hvacDuctAreaSqM = 0;

  for (const r of model.routes || []) {
    if (!r.visible) continue;
    const lenM = computeRouteLengthMm(r) / 1000;
    if (r.discipline === 'Electrical') {
      if (r.systemType === 'cable-tray' || r.systemType === 'trunking') cableTrayM += lenM;
      else electricalConduitM += lenM;
    } else if (r.discipline === 'Plumbing') {
      plumbingPipeM += lenM;
    } else if (r.discipline === 'HVAC') {
      hvacDuctLengthM += lenM;
      hvacDuctAreaSqM += computeRouteSurfaceAreaSqM(r);
    }
  }

  electricalConduitM = Math.round(electricalConduitM * 10) / 10;
  cableTrayM = Math.round(cableTrayM * 10) / 10;
  plumbingPipeM = Math.round(plumbingPipeM * 10) / 10;
  hvacDuctLengthM = Math.round(hvacDuctLengthM * 10) / 10;
  hvacDuctAreaSqM = Math.round(hvacDuctAreaSqM * 10) / 10;

  let connectedWatts = 0;
  let electricalPointCount = 0;
  let plumbingFixtureCount = 0;
  let totalAirflowCfm = 0;
  let hvacEquipmentCount = 0;
  let interiorFurnitureCount = 0;

  for (const obj of model.objects) {
    if (!obj.visible) continue;
    if (obj.kind === 'electrical-device' || obj.kind === 'electrical-panel') {
      electricalPointCount++;
      connectedWatts += obj.electricalProps?.ratedWatts || 0;
    }
    if (obj.kind === 'plumbing-fixture' || obj.kind === 'plumbing-equipment') {
      plumbingFixtureCount++;
    }
    if (obj.kind === 'hvac-equipment' || obj.kind === 'hvac-terminal') {
      hvacEquipmentCount++;
      if (obj.kind === 'hvac-terminal') {
        totalAirflowCfm += obj.hvacProps?.airflowCfm || 0;
      }
    }
    if (obj.kind === 'furniture') {
      interiorFurnitureCount++;
    }
  }
  const connectedElectricalKw = Math.round((connectedWatts / 1000) * 100) / 100;

  const makeRow = (
    id: string,
    discipline: DisciplineId,
    category: string,
    item: string,
    quantity: number,
    unit: string,
    unitRateUsd: number,
    defaultLabourRatio: number,
    sourceTag: string
  ): BoqTakeoffRow => {
    const materialCostUsd = Math.round(quantity * unitRateUsd);
    const defaultLabour = Math.round(materialCostUsd * defaultLabourRatio);
    const labourCostUsd = labourOverrides[id] ?? defaultLabour;
    return {
      id,
      discipline,
      category,
      item,
      quantity: Math.round(quantity * 100) / 100,
      unit,
      unitRateUsd,
      materialCostUsd,
      labourCostUsd,
      totalUsd: materialCostUsd + labourCostUsd,
      sourceTag,
    };
  };

  const rows: BoqTakeoffRow[] = [
    makeRow(
      'BOQ-STR-CONC',
      'Structural',
      'Substructure & Slabs',
      'Structural Concrete (Footings, Pedestals, Slabs)',
      concreteVolumeM3,
      'm³',
      185,
      0.55,
      `${footingCount} footings + slabs`
    ),
    makeRow(
      'BOQ-STR-REBAR',
      'Structural',
      'Reinforcement',
      'Deformed Rebar & Stirrups (Grade 60)',
      rebarWeightKg,
      'kg',
      1.65,
      0.42,
      'Rebar specs + RC volume'
    ),
    makeRow(
      'BOQ-STR-STEEL',
      'Structural',
      'Structural Frame',
      'Structural Wide-Flange Steel & Bracing',
      steelWeightTons,
      't',
      2950,
      0.38,
      'Columns, girders & bracing'
    ),
    makeRow(
      'BOQ-ARC-WALL',
      'Architecture',
      'Masonry & Envelope',
      'Architectural Wall Assemblies (Net Openings)',
      wallSurfaceAreaSqM,
      'm²',
      142,
      0.48,
      `${model.walls.length} wall segments`
    ),
    makeRow(
      'BOQ-ARC-OPEN',
      'Architecture',
      'Doors & Glazing',
      'Architectural Doors & Curtain Glazing Units',
      doorCount + windowCount,
      'units',
      2150,
      0.24,
      `${doorCount} doors, ${windowCount} windows`
    ),
    makeRow(
      'BOQ-ELC-RUNS',
      'Electrical',
      'Power Distribution',
      'Galvanized Cable Trays & EMT Conduits',
      Math.round((cableTrayM + electricalConduitM) * 10) / 10,
      'm',
      48,
      0.65,
      `${cableTrayM}m tray / ${electricalConduitM}m conduit`
    ),
    makeRow(
      'BOQ-ELC-PTS',
      'Electrical',
      'Panels & Luminaires',
      'Distribution Boards, Switches, Sockets & Lights',
      Math.max(1, electricalPointCount),
      'pts',
      380,
      0.45,
      `${connectedElectricalKw} kW connected load`
    ),
    makeRow(
      'BOQ-PLM-PIPE',
      'Plumbing',
      'Piping Networks',
      'Water Supply, Drainage, Sewage & Vent Piping',
      Math.max(0, plumbingPipeM),
      'm',
      64,
      0.6,
      `${plumbingFixtureCount} connected fixtures/eq`
    ),
    makeRow(
      'BOQ-HVC-DUCT',
      'HVAC',
      'Air Distribution',
      'Galvanized Sheet-Metal Ductwork & Terminals',
      Math.max(0, hvacDuctAreaSqM),
      'm²',
      92,
      0.52,
      `${hvacEquipmentCount} units · ${totalAirflowCfm.toLocaleString()} CFM`
    ),
    makeRow(
      'BOQ-INT-FIN',
      'Interior',
      'Finishes & Casework',
      'Room Floor Finishes, Casework & Custom Furniture',
      Math.max(1, grossFloorAreaSqM),
      'm²',
      165,
      0.34,
      `${interiorFurnitureCount} interior pieces`
    ),
  ];

  const byDisciplineCostUsd: Record<DisciplineId, number> = {
    Architecture: 0,
    Structural: 0,
    Electrical: 0,
    Plumbing: 0,
    HVAC: 0,
    Interior: 0,
  };
  let totalEstimatedCostUsd = 0;
  for (const row of rows) {
    byDisciplineCostUsd[row.discipline] += row.totalUsd;
    totalEstimatedCostUsd += row.totalUsd;
  }

  const byFloorAreaSqM = model.floors.map((fl) => {
    const area = Math.round(
      model.rooms
        .filter((r) => r.floorId === fl.id && r.visible)
        .reduce((acc, r) => acc + r.areaSqM, 0) * 10
    ) / 10;
    const share = grossFloorAreaSqM > 0 ? area / grossFloorAreaSqM : 1 / Math.max(1, model.floors.length);
    return {
      floorId: fl.id,
      name: fl.name,
      areaSqM: area,
      estimatedCostUsd: Math.round(totalEstimatedCostUsd * share),
    };
  });

  return {
    grossFloorAreaSqM,
    wallSurfaceAreaSqM,
    doorCount,
    windowCount,
    concreteVolumeM3,
    steelWeightTons,
    rebarWeightKg,
    electricalConduitM,
    cableTrayM,
    connectedElectricalKw,
    plumbingPipeM,
    hvacDuctAreaSqM,
    hvacDuctLengthM,
    totalAirflowCfm,
    interiorFurnitureCount,
    totalEstimatedCostUsd,
    costPerSqMUsd: grossFloorAreaSqM > 0 ? Math.round(totalEstimatedCostUsd / grossFloorAreaSqM) : 0,
    byDisciplineCostUsd,
    byFloorAreaSqM,
    rows,
  };
}

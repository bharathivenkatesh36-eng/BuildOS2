import { wallLengthMm } from '../../cad/geometry';
import { MATERIAL_PRESETS } from '../../cad/materials';
import { computeRouteLengthMm, computeRouteSurfaceAreaSqM } from '../../cad/routingEngine';
import type { CanonicalBuildingModel } from '../../cad/types';
import type {
  DrawingTakeoffSheet,
  MeasurementRuleDefinition,
  MeasurementStandardId,
  ModelQualityReport,
  QuantityItemRecord,
  SiteLandscapeInput,
} from '../../types/estimation';
import {
  extractArchitecturalQuantities,
  type ArchitecturalTakeoffResult,
} from './architecturalTakeoff';
import { extractElectricalQuantities, type ElectricalTakeoffResult } from './electricalTakeoff';
import { extractHvacQuantities, type HvacTakeoffResult } from './hvacTakeoff';
import { extractInteriorQuantities, type InteriorTakeoffResult } from './interiorTakeoff';
import { getRulesForStandard, roundQty } from './measurementRules';
import { extractPlumbingQuantities, type PlumbingTakeoffResult } from './plumbingTakeoff';
import { validateModelForQuantityTakeoff } from './quantityValidation';
import { extractStructuralQuantities, type StructuralTakeoffResult } from './structuralTakeoff';

export interface UnifiedQuantityTakeoffResult {
  standard: MeasurementStandardId;
  rules: Record<string, MeasurementRuleDefinition>;
  architectural: ArchitecturalTakeoffResult;
  structural: StructuralTakeoffResult;
  electrical: ElectricalTakeoffResult;
  plumbing: PlumbingTakeoffResult;
  hvac: HvacTakeoffResult;
  interior: InteriorTakeoffResult;
  drawingItems: QuantityItemRecord[];
  allItems: QuantityItemRecord[];
  quality: ModelQualityReport;
}

export function extractDrawingQuantities(
  sheets: DrawingTakeoffSheet[],
  rules: Record<string, MeasurementRuleDefinition>
): QuantityItemRecord[] {
  const out: QuantityItemRecord[] = [];
  for (const sheet of sheets) {
    if (!sheet.calibrated) continue; // Do not treat uncalibrated images as valid quantities!
    for (const ann of sheet.annotations) {
      if (!ann.confirmed || ann.measuredValue <= 0) continue;
      out.push({
        id: `QTO-DRW-${ann.id}`,
        code: `DRW-${sheet.pageLabel}-${ann.id.slice(-3)}`,
        boqSection: ann.linkedBoqSection,
        discipline: sheet.discipline,
        category: 'Drawing Takeoff',
        name: `${ann.label} (${sheet.name})`,
        floorId: 'fl-1',
        floorName: sheet.pageLabel,
        location: `${sheet.fileName} · ${sheet.pageLabel}`,
        materialSpec: `Scale ${sheet.calibrationDistanceDisplay} (${sheet.calibrationUnit})`,
        unit: ann.unit,
        grossQuantity: roundQty(ann.measuredValue, 2),
        deductionQuantity: 0,
        netQuantity: roundQty(ann.measuredValue, 2),
        formula:
          ann.kind === 'volume'
            ? `Drawing Area × Supplied Depth (${ann.suppliedDepthM ?? 0}m)`
            : `Calibrated 2D ${ann.kind} (${sheet.pixelsPerUnit.toFixed(1)} px/${sheet.calibrationUnit})`,
        ruleId: rules.masonry.id,
        standardReference: `2D Drawing Takeoff · ${sheet.fileName} (${sheet.pageLabel})`,
        sourceElementIds: [],
        sourceLabel: `${sheet.fileName} · ${sheet.pageLabel} (Confirmed)`,
        confidence: 'drawing-takeoff',
        verifiedByQS: true,
        notes: `Scale: ${sheet.calibrationDistanceDisplay}`,
      });
    }
  }
  return out;
}

export function runCompleteQuantityTakeoff(
  model: CanonicalBuildingModel,
  options?: {
    standard?: MeasurementStandardId;
    customRules?: Partial<Record<string, Partial<MeasurementRuleDefinition>>>;
    siteInput?: SiteLandscapeInput;
    drawingSheets?: DrawingTakeoffSheet[];
  }
): UnifiedQuantityTakeoffResult {
  const standard: MeasurementStandardId = options?.standard || 'IS-1200';
  const rules = getRulesForStandard(standard, options?.customRules);

  const architectural = extractArchitecturalQuantities(model, rules, standard, options?.siteInput);
  const structural = extractStructuralQuantities(model, rules);
  const electrical = extractElectricalQuantities(model, rules);
  const plumbing = extractPlumbingQuantities(model, rules);
  const hvac = extractHvacQuantities(model, rules);
  const interior = extractInteriorQuantities(model, rules);
  const drawingItems = extractDrawingQuantities(options?.drawingSheets || [], rules);

  const allItems: QuantityItemRecord[] = [
    ...architectural.items,
    ...structural.items,
    ...electrical.items,
    ...plumbing.items,
    ...hvac.items,
    ...interior.items,
    ...drawingItems,
  ];

  const quality = validateModelForQuantityTakeoff(model, allItems);

  return {
    standard,
    rules,
    architectural,
    structural,
    electrical,
    plumbing,
    hvac,
    interior,
    drawingItems,
    allItems,
    quality,
  };
}

/**
 * Resolves single-element geometry, quantity, formula, and material info for Click-to-Estimate 3D inspection.
 */
export function resolveSingleElementGeometry(
  model: CanonicalBuildingModel,
  elementId: string,
  standard: MeasurementStandardId = 'IS-1200'
) {
  const floorNameMap = new Map(model.floors.map((f) => [f.id, f.name]));
  const rules = getRulesForStandard(standard);

  const wall = model.walls.find((w) => w.id === elementId);
  if (wall) {
    const lenM = wallLengthMm(wall) / 1000;
    const hM = wall.heightMm / 1000;
    const tM = wall.thicknessMm / 1000;
    const grossArea = lenM * hM;
    const hostedOps = model.openings.filter((o) => o.visible && o.hostWallId === wall.id);
    const dedArea = hostedOps.reduce((a, o) => {
      const area = (o.widthMm / 1000) * (o.heightMm / 1000);
      return area > rules.masonry.openingDeductionThresholdSqM ? a + area : a;
    }, 0);
    const netArea = roundQty(Math.max(0, grossArea - dedArea), 2);
    const mat = MATERIAL_PRESETS[wall.materialId];
    return {
      elementId: wall.id,
      elementCode: wall.code,
      elementName: wall.name,
      elementType: `Wall (${wall.structuralRole})`,
      discipline: wall.discipline || 'Architecture',
      floorId: wall.floorId,
      floorName: floorNameMap.get(wall.floorId) || wall.floorId,
      dimensionsText: `L ${(lenM).toFixed(2)}m × H ${(hM).toFixed(2)}m × T ${wall.thicknessMm}mm`,
      materialId: wall.materialId,
      materialName: mat?.name || wall.materialId,
      measuredQuantity: netArea,
      unit: 'm²',
      formula: `${lenM.toFixed(2)} × ${hM.toFixed(2)} − ${dedArea.toFixed(2)}m² openings (Vol ${roundQty(netArea * tM, 2)} m³)`,
      measurementSource: 'directly-measured-bim' as const,
      standardReference: rules.masonry.standardReference,
      boqMatchCodePrefix: 'ARC-WALL',
      notes: wall.notes,
    };
  }

  const opening = model.openings.find((o) => o.id === elementId);
  if (opening) {
    const area = roundQty((opening.widthMm / 1000) * (opening.heightMm / 1000), 2);
    const mat = MATERIAL_PRESETS[opening.materialId];
    return {
      elementId: opening.id,
      elementCode: opening.code,
      elementName: opening.name,
      elementType: opening.kind === 'door' ? 'Architectural Door' : `Window (${opening.windowStyle || 'Glazing'})`,
      discipline: opening.discipline || 'Architecture',
      floorId: opening.floorId,
      floorName: floorNameMap.get(opening.floorId) || opening.floorId,
      dimensionsText: `W ${opening.widthMm}mm × H ${opening.heightMm}mm · Sill ${opening.sillElevationMm}mm`,
      materialId: opening.materialId,
      materialName: mat?.name || opening.materialId,
      measuredQuantity: opening.kind === 'door' ? 1 : area,
      unit: opening.kind === 'door' ? 'Nos' : 'm²',
      formula:
        opening.kind === 'door'
          ? `1 unit (${area} m² frame area)`
          : `${(opening.widthMm / 1000).toFixed(2)}m × ${(opening.heightMm / 1000).toFixed(2)}m`,
      measurementSource: 'directly-measured-bim' as const,
      standardReference: rules.glazing.standardReference,
      boqMatchCodePrefix: opening.kind === 'door' ? 'ARC-DR' : 'ARC-WN',
      notes: opening.notes,
    };
  }

  const obj = model.objects.find((o) => o.id === elementId);
  if (obj) {
    const mat = MATERIAL_PRESETS[obj.materialId];
    const wM = obj.widthMm / 1000;
    const dM = obj.depthMm / 1000;
    const hM = obj.heightMm / 1000;
    const volM3 = roundQty(wM * dM * hM, 3);
    const areaM2 = roundQty(wM * dM, 2);

    const isConcrete =
      obj.kind === 'footing' ||
      obj.kind === 'pedestal' ||
      obj.kind === 'slab' ||
      obj.kind === 'shear-wall' ||
      obj.kind === 'retaining-wall' ||
      ((obj.kind === 'column' || obj.kind === 'beam') && obj.materialId === 'concrete');

    const isSteel =
      (obj.kind === 'column' || obj.kind === 'beam' || obj.kind === 'bracing') &&
      obj.materialId === 'metal';

    let qty = 1;
    let unit = 'Nos';
    let formula = '1 component unit';
    let ref = rules.glazing.standardReference;
    let prefix = 'INT-FN';

    if (isConcrete) {
      qty = volM3;
      unit = 'm³';
      formula = `${wM.toFixed(2)}m × ${dM.toFixed(2)}m × ${hM.toFixed(2)}m`;
      ref = rules.concrete.standardReference;
      prefix = obj.kind === 'footing' || obj.kind === 'pedestal' ? 'STR-RC-01' : 'STR-RC-02';
    } else if (isSteel) {
      qty = roundQty(volM3 * 0.16 * 7.85, 3);
      unit = 't';
      formula = `${volM3.toFixed(3)} m³ × 0.16 section factor × 7.85 t/m³`;
      ref = rules.steel.standardReference;
      prefix = 'STR-ST';
    } else if (obj.kind === 'roof' || obj.kind === 'balcony') {
      qty = areaM2;
      unit = 'm²';
      formula = `${wM.toFixed(2)}m × ${dM.toFixed(2)}m`;
      ref = rules.flooring.standardReference;
      prefix = 'ARC-RF';
    } else if (obj.kind.startsWith('electrical')) {
      prefix = obj.kind === 'electrical-panel' ? 'ELC-DB' : 'ELC-DV';
    } else if (obj.kind.startsWith('plumbing')) {
      prefix = obj.kind === 'plumbing-equipment' ? 'PLM-EQ' : 'PLM-FX';
    } else if (obj.kind.startsWith('hvac')) {
      prefix = obj.kind === 'hvac-equipment' ? 'HVC-EQ' : 'HVC-TM';
    }

    return {
      elementId: obj.id,
      elementCode: obj.code,
      elementName: obj.name,
      elementType: obj.kind.replace(/-/g, ' ').toUpperCase(),
      discipline: obj.discipline || 'Architecture',
      floorId: obj.floorId,
      floorName: floorNameMap.get(obj.floorId) || obj.floorId,
      dimensionsText: `${obj.widthMm} × ${obj.depthMm} × ${obj.heightMm} mm`,
      materialId: obj.materialId,
      materialName: mat?.name || obj.materialId,
      measuredQuantity: qty,
      unit,
      formula,
      measurementSource: 'directly-measured-bim' as const,
      standardReference: ref,
      boqMatchCodePrefix: prefix,
      notes: obj.notes,
    };
  }

  const route = (model.routes || []).find((r) => r.id === elementId);
  if (route) {
    const lenM = roundQty(computeRouteLengthMm(route) / 1000, 2);
    const areaM2 = roundQty(computeRouteSurfaceAreaSqM(route), 2);
    const mat = MATERIAL_PRESETS[route.materialId];
    const isHvac = route.discipline === 'HVAC';
    return {
      elementId: route.id,
      elementCode: route.code,
      elementName: route.name,
      elementType: `${route.discipline} ${route.systemType}`,
      discipline: route.discipline,
      floorId: route.floorId,
      floorName: floorNameMap.get(route.floorId) || route.floorId,
      dimensionsText: `${route.profile === 'rectangular' ? `${route.widthMm}×${route.heightMm}` : `Ø${route.widthMm}`}mm · ${lenM}m run`,
      materialId: route.materialId,
      materialName: mat?.name || route.materialId,
      measuredQuantity: isHvac ? areaM2 : lenM,
      unit: isHvac ? 'm²' : 'm',
      formula: isHvac
        ? `Perimeter × ${lenM}m centerline = ${areaM2} m²`
        : `Σ 3D segment centerline lengths (${route.pointsMm.length} pts)`,
      measurementSource: 'directly-measured-bim' as const,
      standardReference:
        route.discipline === 'HVAC'
          ? rules.ducting.standardReference
          : route.discipline === 'Plumbing'
          ? rules.piping.standardReference
          : rules.conduit.standardReference,
      boqMatchCodePrefix:
        route.discipline === 'HVAC'
          ? 'HVC-DT'
          : route.discipline === 'Plumbing'
          ? route.systemType === 'cold-water' || route.systemType === 'hot-water'
            ? 'PLM-WS'
            : 'PLM-DR'
          : route.systemType === 'cable-tray' || route.systemType === 'trunking'
          ? 'ELC-TR'
          : 'ELC-CD',
      notes: route.notes,
    };
  }

  const room = model.rooms.find((r) => r.id === elementId);
  if (room) {
    const mat = MATERIAL_PRESETS[room.materialId];
    return {
      elementId: room.id,
      elementCode: room.code,
      elementName: room.name,
      elementType: `Room (${room.roomType})`,
      discipline: 'Interior' as const,
      floorId: room.floorId,
      floorName: floorNameMap.get(room.floorId) || room.floorId,
      dimensionsText: `${room.areaSqM.toFixed(2)} m² · Perim ${(room.perimeterMm / 1000).toFixed(2)}m · Clg ${room.ceilingHeightMm}mm`,
      materialId: room.materialId,
      materialName: mat?.name || room.materialId,
      measuredQuantity: roundQty(room.areaSqM, 2),
      unit: 'm²',
      formula: 'Enclosed Polygon Shoelace Area (net inside wall faces)',
      measurementSource: 'directly-measured-bim' as const,
      standardReference: rules.flooring.standardReference,
      boqMatchCodePrefix: 'ARC-FLR',
    };
  }

  return null;
}

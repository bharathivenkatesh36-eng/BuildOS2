import { wallLengthMm } from '../../cad/geometry';
import type { CanonicalBuildingModel } from '../../cad/types';
import type {
  ModelQualityReport,
  ModelValidationIssue,
  QuantityItemRecord,
} from '../../types/estimation';
import { roundQty } from './measurementRules';

export function validateModelForQuantityTakeoff(
  model: CanonicalBuildingModel,
  extractedItems: QuantityItemRecord[]
): ModelQualityReport {
  const issues: ModelValidationIssue[] = [];
  const floorIds = new Set(model.floors.map((f) => f.id));
  const seenCodes = new Map<string, string>();
  const connectedIds = new Set<string>();

  for (const edge of model.connections || []) {
    connectedIds.add(edge.fromId);
    connectedIds.add(edge.toId);
  }
  for (const r of model.routes || []) {
    if (r.connectedSourceId) connectedIds.add(r.connectedSourceId);
    if (r.connectedTargetId) connectedIds.add(r.connectedTargetId);
  }

  let totalChecked = 0;

  // Check walls
  for (const w of model.walls) {
    totalChecked++;
    const len = wallLengthMm(w);
    if (len < 50 || w.heightMm <= 0 || w.thicknessMm <= 0) {
      issues.push({
        id: `VAL-GEOM-${w.id}`,
        severity: 'error',
        category: 'invalid-geometry',
        elementId: w.id,
        elementCode: w.code,
        discipline: w.discipline || 'Architecture',
        title: `Invalid or zero wall geometry (${w.code})`,
        detail: `Length=${Math.round(len)}mm, Height=${w.heightMm}mm, Thickness=${w.thicknessMm}mm.`,
        impactOnEstimate: 'Wall masonry, plaster, and paint quantities cannot be reliably measured.',
      });
    }
    if (!w.materialId) {
      issues.push({
        id: `VAL-MAT-${w.id}`,
        severity: 'warning',
        category: 'missing-material',
        elementId: w.id,
        elementCode: w.code,
        discipline: w.discipline || 'Architecture',
        title: `Wall material unspecified (${w.code})`,
        detail: `${w.name} has no assigned MaterialId.`,
        impactOnEstimate: 'Rate lookup falls back to generic masonry until material is specified.',
      });
    }
    if (!floorIds.has(w.floorId)) {
      issues.push({
        id: `VAL-FLR-${w.id}`,
        severity: 'warning',
        category: 'missing-floor',
        elementId: w.id,
        elementCode: w.code,
        discipline: w.discipline || 'Architecture',
        title: `Missing floor association (${w.code})`,
        detail: `Floor ID "${w.floorId}" is not defined in building floors.`,
        impactOnEstimate: 'Floor-wise cost allocation may exclude this element.',
      });
    }
    const prev = seenCodes.get(w.code);
    if (prev && prev !== w.id) {
      issues.push({
        id: `VAL-DUP-${w.id}`,
        severity: 'warning',
        category: 'duplicate-component',
        elementId: w.id,
        elementCode: w.code,
        discipline: w.discipline || 'Architecture',
        title: `Duplicate component code (${w.code})`,
        detail: `Shares code with ${prev}; verify component is not modeled twice.`,
        impactOnEstimate: 'Potential double-counting risk in BOQ.',
      });
    } else {
      seenCodes.set(w.code, w.id);
    }
  }

  // Check openings
  const wallIds = new Set(model.walls.map((w) => w.id));
  for (const op of model.openings) {
    totalChecked++;
    if (op.widthMm <= 0 || op.heightMm <= 0) {
      issues.push({
        id: `VAL-OP-${op.id}`,
        severity: 'error',
        category: 'missing-dimensions',
        elementId: op.id,
        elementCode: op.code,
        discipline: 'Architecture',
        title: `Missing opening dimensions (${op.code})`,
        detail: `Width=${op.widthMm}mm, Height=${op.heightMm}mm.`,
        impactOnEstimate: 'Wall opening deduction and glazing area are inaccurate.',
      });
    }
    if (!wallIds.has(op.hostWallId)) {
      issues.push({
        id: `VAL-HOST-${op.id}`,
        severity: 'warning',
        category: 'invalid-geometry',
        elementId: op.id,
        elementCode: op.code,
        discipline: 'Architecture',
        title: `Orphaned opening without host wall (${op.code})`,
        detail: `References host wall "${op.hostWallId}" which does not exist.`,
        impactOnEstimate: 'Opening deduction will not subtract from any wall assembly.',
      });
    }
  }

  // Check objects (structural, MEP, interior)
  for (const obj of model.objects) {
    totalChecked++;
    if (obj.widthMm <= 0 || obj.depthMm <= 0 || obj.heightMm <= 0) {
      issues.push({
        id: `VAL-DIM-${obj.id}`,
        severity: 'error',
        category: 'missing-dimensions',
        elementId: obj.id,
        elementCode: obj.code,
        discipline: obj.discipline || 'Architecture',
        title: `Incomplete 3D bounding dimensions (${obj.code})`,
        detail: `${obj.name} has zero or negative dimension (${obj.widthMm}×${obj.depthMm}×${obj.heightMm}mm).`,
        impactOnEstimate: 'Concrete/steel/finish volume excluded or zeroed.',
      });
    }
    if (!obj.materialId) {
      issues.push({
        id: `VAL-MAT-${obj.id}`,
        severity: 'warning',
        category: 'missing-material',
        elementId: obj.id,
        elementCode: obj.code,
        discipline: obj.discipline || 'Architecture',
        title: `Material not specified (${obj.code})`,
        detail: `${obj.name} lacks a canonical material assignment.`,
        impactOnEstimate: 'Unit rate cannot be matched automatically.',
      });
    }
    if (!obj.discipline) {
      issues.push({
        id: `VAL-DISC-${obj.id}`,
        severity: 'info',
        category: 'unclassified',
        elementId: obj.id,
        elementCode: obj.code,
        discipline: 'Architecture',
        title: `Unclassified discipline (${obj.code})`,
        detail: `${obj.name} (${obj.kind}) has no explicit discipline tag.`,
        impactOnEstimate: 'Assigned to default discipline during BOQ grouping.',
      });
    }
    if (!floorIds.has(obj.floorId)) {
      issues.push({
        id: `VAL-FLR-${obj.id}`,
        severity: 'warning',
        category: 'missing-floor',
        elementId: obj.id,
        elementCode: obj.code,
        discipline: obj.discipline || 'Architecture',
        title: `Missing floor link (${obj.code})`,
        detail: `Floor "${obj.floorId}" not found.`,
        impactOnEstimate: 'Excluded from floor-wise cost schedule.',
      });
    }

    const isConcreteRC =
      obj.kind === 'footing' ||
      obj.kind === 'pedestal' ||
      obj.kind === 'slab' ||
      obj.kind === 'shear-wall' ||
      ((obj.kind === 'column' || obj.kind === 'beam') && obj.materialId === 'concrete');

    if (isConcreteRC && !obj.structuralProps?.rebarSpec) {
      issues.push({
        id: `VAL-RBR-${obj.id}`,
        severity: 'warning',
        category: 'missing-rebar',
        elementId: obj.id,
        elementCode: obj.code,
        discipline: 'Structural',
        title: `Missing bar-bending schedule (${obj.code})`,
        detail: `${obj.name} has concrete geometry but no rebarSpec (bar dia/count/stirrups).`,
        impactOnEstimate: 'Reinforcement is flagged as an approximate allowance, NOT a measured BBS.',
      });
    }

    const isMepNode =
      obj.kind === 'electrical-panel' ||
      obj.kind === 'electrical-device' ||
      obj.kind === 'plumbing-equipment' ||
      obj.kind === 'plumbing-fixture' ||
      obj.kind === 'hvac-equipment' ||
      obj.kind === 'hvac-terminal';

    if (isMepNode && !connectedIds.has(obj.id)) {
      issues.push({
        id: `VAL-MEP-${obj.id}`,
        severity: 'info',
        category: 'unconnected-mep',
        elementId: obj.id,
        elementCode: obj.code,
        discipline: obj.discipline || 'Electrical',
        title: `Unconnected MEP terminal/node (${obj.code})`,
        detail: `${obj.name} is not linked to a modeled pipe, duct, or conduit network.`,
        impactOnEstimate: 'Equipment counted by unit, but branch run length to this node may be missing.',
      });
    }
  }

  // Check MEP routes
  for (const r of model.routes || []) {
    totalChecked++;
    if (!r.pointsMm || r.pointsMm.length < 2) {
      issues.push({
        id: `VAL-RT-${r.id}`,
        severity: 'error',
        category: 'incomplete-mep',
        elementId: r.id,
        elementCode: r.code,
        discipline: r.discipline,
        title: `Incomplete MEP route (${r.code})`,
        detail: `${r.name} has fewer than 2 3D coordinates.`,
        impactOnEstimate: 'Route length measures as 0 m.',
      });
    }
  }

  // Compute genuine confidence shares across extracted quantity items
  const totalItems = Math.max(1, extractedItems.length);
  let measuredCount = 0;
  let calcCount = 0;
  let approxCount = 0;
  let missingCount = 0;

  for (const item of extractedItems) {
    if (item.confidence === 'directly-measured-bim' || item.confidence === 'extracted-property') {
      measuredCount++;
    } else if (item.confidence === 'calculated-dimensions' || item.confidence === 'drawing-takeoff' || item.confidence === 'manual-entry') {
      calcCount++;
    } else if (item.confidence === 'approximate-allowance') {
      approxCount++;
    } else {
      missingCount++;
    }
  }

  const measuredPct = extractedItems.length === 0 ? 0 : Math.round((measuredCount / totalItems) * 100);
  const calculatedOrDrawingPct = extractedItems.length === 0 ? 0 : Math.round((calcCount / totalItems) * 100);
  const approximatePct = extractedItems.length === 0 ? 0 : Math.round((approxCount / totalItems) * 100);
  const missingPct =
    extractedItems.length === 0
      ? 100
      : Math.max(0, 100 - measuredPct - calculatedOrDrawingPct - approximatePct);

  const errorPenalty = issues.filter((i) => i.severity === 'error').length * 8;
  const warnPenalty = issues.filter((i) => i.severity === 'warning').length * 3;
  const infoPenalty = issues.filter((i) => i.severity === 'info').length * 1;
  const emptyPenalty = totalChecked === 0 ? 75 : 0;

  const readinessScore = Math.max(
    10,
    Math.min(100, roundQty(100 - emptyPenalty - errorPenalty - warnPenalty - infoPenalty, 0))
  );

  return {
    readinessScore,
    measuredPct,
    calculatedOrDrawingPct,
    approximatePct,
    missingPct,
    totalElementsChecked: totalChecked,
    issues,
  };
}

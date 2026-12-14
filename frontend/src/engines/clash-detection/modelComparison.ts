import { runGeometricClashDetection } from '../../cad/clashEngine';
import type {
  CanonicalBuildingModel,
  DetectedClash,
  ModelComparisonResult,
} from '../../cad/types';

interface ComparableComponent {
  id: string;
  code: string;
  name: string;
  discipline: string;
  cx: number;
  cy: number;
  cz: number;
}

function extractComponents(model: CanonicalBuildingModel): Map<string, ComparableComponent> {
  const map = new Map<string, ComparableComponent>();

  for (const w of model.walls) {
    map.set(w.id, {
      id: w.id,
      code: w.code,
      name: w.name,
      discipline: w.discipline || 'Architecture',
      cx: (w.startMm.x + w.endMm.x) / 2,
      cy: (w.startMm.y + w.endMm.y) / 2,
      cz: w.elevationMm,
    });
  }

  for (const obj of model.objects) {
    map.set(obj.id, {
      id: obj.id,
      code: obj.code,
      name: obj.name,
      discipline: obj.discipline || 'Architecture',
      cx: obj.xMm,
      cy: obj.yMm,
      cz: obj.zMm,
    });
  }

  for (const r of model.routes || []) {
    const pts = r.pointsMm;
    const sum = pts.reduce(
      (acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z }),
      { x: 0, y: 0, z: 0 }
    );
    const n = Math.max(1, pts.length);
    map.set(r.id, {
      id: r.id,
      code: r.code,
      name: r.name,
      discipline: r.discipline,
      cx: sum.x / n,
      cy: sum.y / n,
      cz: sum.z / n,
    });
  }

  return map;
}

function pairKey(c: DetectedClash): string {
  return c.elementAId < c.elementBId
    ? `${c.elementAId}::${c.elementBId}`
    : `${c.elementBId}::${c.elementAId}`;
}

/**
 * Compares a baseline revision model against the current canonical building model,
 * computing component additions/removals/displacements plus New, Resolved, Persistent, and Modified clashes.
 */
export function compareBuildingRevisions(
  baselineModel: CanonicalBuildingModel,
  currentModel: CanonicalBuildingModel,
  baselineLabel = `REV ${baselineModel.revision}`,
  currentLabel = `REV ${currentModel.revision}`
): ModelComparisonResult {
  const baseClashes =
    baselineModel.clashes && baselineModel.clashes.length > 0
      ? baselineModel.clashes
      : runGeometricClashDetection(baselineModel, currentModel.clashRules || currentModel.clashClearanceMm);
  const currClashes =
    currentModel.clashes && currentModel.clashes.length > 0
      ? currentModel.clashes
      : runGeometricClashDetection(currentModel, currentModel.clashRules || currentModel.clashClearanceMm);

  const baseMap = new Map<string, DetectedClash>();
  for (const c of baseClashes) {
    if (c.status !== 'Resolved') baseMap.set(pairKey(c), c);
  }

  const currMap = new Map<string, DetectedClash>();
  for (const c of currClashes) {
    if (c.status !== 'Resolved') currMap.set(pairKey(c), c);
  }

  const newClashes: DetectedClash[] = [];
  const resolvedClashes: DetectedClash[] = [];
  const persistentClashes: DetectedClash[] = [];
  const modifiedClashes: Array<{ before: DetectedClash; after: DetectedClash }> = [];

  for (const [k, curr] of currMap.entries()) {
    const prev = baseMap.get(k);
    if (!prev) {
      newClashes.push(curr);
    } else if (
      Math.abs(prev.penetrationMm - curr.penetrationMm) > 5 ||
      Math.abs(prev.clearanceMm - curr.clearanceMm) > 5 ||
      prev.severity !== curr.severity
    ) {
      modifiedClashes.push({ before: prev, after: curr });
    } else {
      persistentClashes.push(curr);
    }
  }

  for (const [k, prev] of baseMap.entries()) {
    if (!currMap.has(k)) {
      resolvedClashes.push(prev);
    }
  }

  const baseComps = extractComponents(baselineModel);
  const currComps = extractComponents(currentModel);

  const addedComponents: ModelComparisonResult['addedComponents'] = [];
  const removedComponents: ModelComparisonResult['removedComponents'] = [];
  const movedComponents: ModelComparisonResult['movedComponents'] = [];

  for (const [id, curr] of currComps.entries()) {
    const prev = baseComps.get(id);
    if (!prev) {
      addedComponents.push({ id: curr.id, code: curr.code, name: curr.name, discipline: curr.discipline });
    } else {
      const shift = Math.round(Math.hypot(curr.cx - prev.cx, curr.cy - prev.cy, curr.cz - prev.cz));
      if (shift >= 10) {
        movedComponents.push({ id: curr.id, code: curr.code, name: curr.name, shiftMm: shift });
      }
    }
  }

  for (const [id, prev] of baseComps.entries()) {
    if (!currComps.has(id)) {
      removedComponents.push({ id: prev.id, code: prev.code, name: prev.name, discipline: prev.discipline });
    }
  }

  return {
    baselineLabel,
    currentLabel,
    newClashes,
    resolvedClashes,
    persistentClashes,
    modifiedClashes,
    addedComponents,
    removedComponents,
    movedComponents,
  };
}

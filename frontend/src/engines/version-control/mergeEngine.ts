import { runGeometricClashDetection } from '../../cad/clashEngine';
import { detectEnclosedRooms, wallLengthMm } from '../../cad/geometry';
import { computeRouteLengthMm } from '../../cad/routingEngine';
import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  DisciplineId,
  MepRouteNetwork,
  OpeningComponent,
  RoomPolygon,
  WallComponent,
} from '../../cad/types';
import type {
  ChangeEntityType,
  ConflictResolutionStrategy,
  ConflictType,
  MergeConflict,
  MergePreviewResult,
} from './types';

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function stableSig(item: unknown): string {
  return JSON.stringify(item);
}

function summarizeItem(
  entityType: ChangeEntityType,
  item: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null
): string {
  if (!item) return 'Deleted / Absent';
  if (entityType === 'wall') {
    const w = item as WallComponent;
    return `${w.code} · L=${Math.round(wallLengthMm(w))}mm, T=${w.thicknessMm}mm, Mat=${w.materialId}, Role=${w.structuralRole}`;
  }
  if (entityType === 'opening') {
    const o = item as OpeningComponent;
    return `${o.code} · ${o.widthMm}×${o.heightMm}mm @ wall ${o.hostWallId} (+${Math.round(o.offsetAlongWallMm)}mm), Mat=${o.materialId}`;
  }
  if (entityType === 'room') {
    const r = item as RoomPolygon;
    return `${r.code} · ${r.name} (${r.areaSqM.toFixed(1)} m²), Finish=${r.materialId}`;
  }
  if (entityType === 'route') {
    const rt = item as MepRouteNetwork;
    return `${rt.code} · ${rt.systemType} (${(computeRouteLengthMm(rt) / 1000).toFixed(1)}m, ${rt.widthMm}×${rt.heightMm}mm)`;
  }
  const obj = item as BuildingObjectComponent;
  return `${obj.code} · (${Math.round(obj.xMm)},${Math.round(obj.yMm)},${Math.round(obj.zMm)}) · ${obj.widthMm}×${obj.depthMm}×${obj.heightMm}mm · Mat=${obj.materialId}`;
}

function classifyConflict(
  entityType: ChangeEntityType,
  targetItem: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null,
  sourceItem: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null
): ConflictType {
  if (!targetItem || !sourceItem) return 'deleted-vs-modified';
  if (entityType === 'room') return 'room-boundary-conflict';
  if (entityType === 'route') return 'connection-conflict';

  if (entityType === 'wall') {
    const t = targetItem as WallComponent;
    const s = sourceItem as WallComponent;
    if (t.materialId !== s.materialId) return 'material-conflict';
    if (t.thicknessMm !== s.thicknessMm || t.heightMm !== s.heightMm) return 'dimension-conflict';
  }
  if (entityType === 'opening') {
    const t = targetItem as OpeningComponent;
    const s = sourceItem as OpeningComponent;
    if (t.materialId !== s.materialId || t.frameMaterialId !== s.frameMaterialId) return 'material-conflict';
    if (t.widthMm !== s.widthMm || t.heightMm !== s.heightMm) return 'dimension-conflict';
    if (t.hostWallId !== s.hostWallId) return 'connection-conflict';
  }
  if (entityType === 'object') {
    const t = targetItem as BuildingObjectComponent;
    const s = sourceItem as BuildingObjectComponent;
    if (t.materialId !== s.materialId) return 'material-conflict';
    if (t.widthMm !== s.widthMm || t.depthMm !== s.depthMm || t.heightMm !== s.heightMm) {
      return 'dimension-conflict';
    }
  }
  return 'both-modified';
}

function getDisciplineOfEntity(
  entityType: ChangeEntityType,
  item: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null
): DisciplineId {
  if (!item) return 'Architecture';
  if (entityType === 'wall') return (item as WallComponent).discipline || 'Architecture';
  if (entityType === 'opening') return (item as OpeningComponent).discipline || 'Architecture';
  if (entityType === 'room') return 'Architecture';
  if (entityType === 'route') return (item as MepRouteNetwork).discipline;
  const o = item as BuildingObjectComponent;
  if (o.discipline) return o.discipline;
  if (o.mepSystem === 'Electrical' || o.kind === 'electrical-panel' || o.kind === 'electrical-device') return 'Electrical';
  if (o.mepSystem === 'Plumbing' || o.kind === 'plumbing-fixture' || o.kind === 'plumbing-equipment') return 'Plumbing';
  if (o.mepSystem === 'HVAC' || o.kind === 'hvac-equipment' || o.kind === 'hvac-terminal') return 'HVAC';
  if (o.kind === 'column' || o.kind === 'beam' || o.kind === 'slab' || o.kind === 'footing') return 'Structural';
  if (o.kind === 'furniture') return 'Interior';
  return 'Architecture';
}

function mergeCollection<
  T extends WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork
>(
  entityType: ChangeEntityType,
  baseArr: T[],
  targetArr: T[],
  sourceArr: T[],
  resolutions: Record<string, { strategy: ConflictResolutionStrategy; manualOverridePatch?: Record<string, unknown>; resolutionNote?: string }>
): {
  merged: T[];
  conflicts: MergeConflict[];
  autoMergedIds: string[];
} {
  const baseMap = new Map(baseArr.map((x) => [x.id, x]));
  const targetMap = new Map(targetArr.map((x) => [x.id, x]));
  const sourceMap = new Map(sourceArr.map((x) => [x.id, x]));
  const allIds = Array.from(new Set([...baseMap.keys(), ...targetMap.keys(), ...sourceMap.keys()]));

  const merged: T[] = [];
  const conflicts: MergeConflict[] = [];
  const autoMergedIds: string[] = [];

  for (const id of allIds) {
    const b = baseMap.get(id) ?? null;
    const t = targetMap.get(id) ?? null;
    const s = sourceMap.get(id) ?? null;

    const bSig = b ? stableSig(b) : 'ABSENT';
    const tSig = t ? stableSig(t) : 'ABSENT';
    const sSig = s ? stableSig(s) : 'ABSENT';

    if (tSig === sSig) {
      if (t) merged.push(deepClone(t));
      continue;
    }

    // Only source changed vs base -> auto take source
    if (tSig === bSig && sSig !== bSig) {
      autoMergedIds.push(id);
      if (s) merged.push(deepClone(s));
      continue;
    }

    // Only target changed vs base -> auto keep target
    if (sSig === bSig && tSig !== bSig) {
      if (t) merged.push(deepClone(t));
      continue;
    }

    // Both source and target diverged differently from base -> real merge conflict!
    const refItem = t || s || b;
    const conflictId = `CNF-${entityType.toUpperCase()}-${id}`;
    const resEntry = resolutions[conflictId];
    const strategy: ConflictResolutionStrategy = resEntry?.strategy || 'unresolved';
    const cType = classifyConflict(entityType, t, s);

    conflicts.push({
      id: conflictId,
      componentId: id,
      code: refItem?.code || id,
      name: refItem?.name || id,
      entityType,
      discipline: getDisciplineOfEntity(entityType, refItem),
      conflictType: cType,
      summary: `${refItem?.code || id} (${refItem?.name || entityType}) modified incompatibly in both branches.`,
      baseSummary: summarizeItem(entityType, b),
      targetSummary: summarizeItem(entityType, t),
      sourceSummary: summarizeItem(entityType, s),
      baseItem: b ? deepClone(b) : null,
      targetItem: t ? deepClone(t) : null,
      sourceItem: s ? deepClone(s) : null,
      resolution: strategy,
      manualOverridePatch: resEntry?.manualOverridePatch,
      resolutionNote: resEntry?.resolutionNote,
    });

    if (strategy === 'accept-source') {
      if (s) merged.push(deepClone(s));
    } else if (strategy === 'manual-override') {
      const seed = deepClone(t || s || b);
      if (seed) {
        merged.push({ ...seed, ...(resEntry?.manualOverridePatch || {}) } as T);
      }
    } else {
      // keep-target, unresolved, or request-review defaults preview to target without silent overwrite on merge
      if (t) merged.push(deepClone(t));
    }
  }

  return { merged, conflicts, autoMergedIds };
}

export function computeThreeWayMergePreview(opts: {
  sourceBranchId: string;
  targetBranchId: string;
  sourceHeadRevisionId: string;
  targetHeadRevisionId: string;
  commonAncestorRevisionId: string | null;
  baseModel: CanonicalBuildingModel;
  targetModel: CanonicalBuildingModel;
  sourceModel: CanonicalBuildingModel;
  resolutions?: Record<
    string,
    {
      strategy: ConflictResolutionStrategy;
      manualOverridePatch?: Record<string, unknown>;
      resolutionNote?: string;
    }
  >;
  extraBlockers?: string[];
}): MergePreviewResult {
  const resolutions = opts.resolutions || {};

  const wallsRes = mergeCollection('wall', opts.baseModel.walls, opts.targetModel.walls, opts.sourceModel.walls, resolutions);
  const openingsRes = mergeCollection('opening', opts.baseModel.openings, opts.targetModel.openings, opts.sourceModel.openings, resolutions);
  const objectsRes = mergeCollection('object', opts.baseModel.objects, opts.targetModel.objects, opts.sourceModel.objects, resolutions);
  const routesRes = mergeCollection('route', opts.baseModel.routes || [], opts.targetModel.routes || [], opts.sourceModel.routes || [], resolutions);
  const roomsRes = mergeCollection('room', opts.baseModel.rooms, opts.targetModel.rooms, opts.sourceModel.rooms, resolutions);

  // Merge SystemConnectionEdges safely
  const connBase = new Map((opts.baseModel.connections || []).map((c) => [c.id, c]));
  const connTarget = new Map((opts.targetModel.connections || []).map((c) => [c.id, c]));
  const connSource = new Map((opts.sourceModel.connections || []).map((c) => [c.id, c]));
  const allConnIds = Array.from(new Set([...connBase.keys(), ...connTarget.keys(), ...connSource.keys()]));
  const mergedConnections = allConnIds
    .map((id) => {
      const b = connBase.get(id);
      const t = connTarget.get(id);
      const s = connSource.get(id);
      if (stableSig(t) === stableSig(b)) return s;
      return t || s;
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((c) => deepClone(c));

  let mergedPreviewModel: CanonicalBuildingModel = {
    ...deepClone(opts.targetModel),
    walls: wallsRes.merged,
    openings: openingsRes.merged,
    objects: objectsRes.merged,
    routes: routesRes.merged,
    rooms: roomsRes.merged,
    connections: mergedConnections,
    revision: Math.max(opts.targetModel.revision, opts.sourceModel.revision) + 1,
    updatedAt: new Date().toISOString(),
  };

  // Recompute enclosed rooms on every floor when walls changed
  const updatedRooms = mergedPreviewModel.rooms.filter((r) => !r.isAutoDetected);
  for (const fl of mergedPreviewModel.floors) {
    const autoForFloor = detectEnclosedRooms(
      mergedPreviewModel.walls,
      fl.id,
      mergedPreviewModel.rooms,
      Math.max(2400, fl.floorToFloorMm - 200)
    ).filter((r) => r.isAutoDetected);
    updatedRooms.push(...autoForFloor);
  }
  // Keep detected rooms cleanly if wall merge occurred
  if (updatedRooms.length > 0 && wallsRes.autoMergedIds.length > 0) {
    mergedPreviewModel = { ...mergedPreviewModel, rooms: updatedRooms };
  }

  // Re-run geometric clash detection on merged model
  const postMergeClashes = runGeometricClashDetection(mergedPreviewModel);
  mergedPreviewModel = {
    ...mergedPreviewModel,
    clashes: postMergeClashes,
  };

  const conflicts = [
    ...wallsRes.conflicts,
    ...openingsRes.conflicts,
    ...objectsRes.conflicts,
    ...routesRes.conflicts,
    ...roomsRes.conflicts,
  ];
  const autoMergedComponentIds = [
    ...wallsRes.autoMergedIds,
    ...openingsRes.autoMergedIds,
    ...objectsRes.autoMergedIds,
    ...routesRes.autoMergedIds,
    ...roomsRes.autoMergedIds,
  ];

  const unresolvedCount = conflicts.filter(
    (c) => c.resolution === 'unresolved' || c.resolution === 'request-review'
  ).length;
  const blockers: string[] = [...(opts.extraBlockers || [])];
  if (unresolvedCount > 0) {
    blockers.push(`${unresolvedCount} merge conflict(s) still require resolution before merging.`);
  }

  return {
    sourceBranchId: opts.sourceBranchId,
    targetBranchId: opts.targetBranchId,
    sourceHeadRevisionId: opts.sourceHeadRevisionId,
    targetHeadRevisionId: opts.targetHeadRevisionId,
    commonAncestorRevisionId: opts.commonAncestorRevisionId,
    conflicts,
    autoMergedComponentIds,
    mergedPreviewModel,
    postMergeClashes,
    canMerge: blockers.length === 0,
    blockers,
  };
}

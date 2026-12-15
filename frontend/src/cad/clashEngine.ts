import { getOpeningWorldPose, wallUnitVectors } from './geometry';
import { getRouteSegments } from './routingEngine';
import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  ClashRuleConfig,
  ClashRunSummary,
  ClashSeverityTier,
  DetectedClash,
  DisciplineId,
  MepRouteNetwork,
  WallComponent,
} from './types';
import {
  createClashRulePreset,
  getRequiredClearanceMm,
  makePairKey,
} from '../engines/clash-detection/clashRules';
import {
  computeNarrowPhaseRelation,
  makeAabbOrientedBox,
  makeRotatedOrientedBox,
  OrientedBox3D,
} from '../engines/clash-detection/narrowPhase';
import { BoundingBox3D, SpatialGrid3D } from '../engines/clash-detection/spatialIndex';

export type { BoundingBox3D };

interface ClashCandidate {
  id: string;
  name: string;
  discipline: DisciplineId;
  categoryLabel: string;
  category:
    | 'structure-beam'
    | 'structure-column'
    | 'structure-footing'
    | 'structure-slab'
    | 'wall'
    | 'door-swing'
    | 'plumbing-route'
    | 'hvac-route'
    | 'electrical-route'
    | 'mep-equipment';
  floorId: string;
  dimsMm: { width: number; depth: number; height: number };
  material: string;
  orientedBox: OrientedBox3D;
  segmentBoxes?: BoundingBox3D[];
  connectedSourceId?: string;
  connectedTargetId?: string;
  hostWallId?: string;
}

function getObjectDiscipline(obj: BuildingObjectComponent): DisciplineId {
  if (obj.discipline) return obj.discipline;
  if (
    obj.kind === 'column' ||
    obj.kind === 'beam' ||
    obj.kind === 'slab' ||
    obj.kind === 'footing' ||
    obj.kind === 'pedestal' ||
    obj.kind === 'shear-wall' ||
    obj.kind === 'retaining-wall' ||
    obj.kind === 'bracing'
  ) {
    return 'Structural';
  }
  if (
    obj.kind === 'electrical-panel' ||
    obj.kind === 'electrical-device' ||
    obj.mepSystem === 'Electrical'
  ) {
    return 'Electrical';
  }
  if (
    obj.kind === 'plumbing-fixture' ||
    obj.kind === 'plumbing-equipment' ||
    obj.mepSystem === 'Plumbing'
  ) {
    return 'Plumbing';
  }
  if (
    obj.kind === 'hvac-equipment' ||
    obj.kind === 'hvac-terminal' ||
    obj.mepSystem === 'HVAC'
  ) {
    return 'HVAC';
  }
  if (obj.kind === 'furniture') return 'Interior';
  return 'Architecture';
}

function getSegmentBox(
  segStart: { x: number; y: number; z: number },
  segEnd: { x: number; y: number; z: number },
  route: MepRouteNetwork
): BoundingBox3D {
  const hw = route.widthMm / 2;
  const hh = (route.profile === 'circular' ? route.widthMm : route.heightMm) / 2;
  return {
    minX: Math.min(segStart.x, segEnd.x) - hw,
    maxX: Math.max(segStart.x, segEnd.x) + hw,
    minY: Math.min(segStart.y, segEnd.y) - hw,
    maxY: Math.max(segStart.y, segEnd.y) + hw,
    minZ: Math.min(segStart.z, segEnd.z) - hh,
    maxZ: Math.max(segStart.z, segEnd.z) + hh,
  };
}

function getWallOrientedBox(w: WallComponent, floorElevMm: number): OrientedBox3D {
  const { dir, length } = wallUnitVectors(w);
  const angleRad = Math.atan2(dir.y, dir.x);
  const cx = (w.startMm.x + w.endMm.x) / 2;
  const cy = (w.startMm.y + w.endMm.y) / 2;
  return makeRotatedOrientedBox(
    cx,
    cy,
    floorElevMm,
    Math.max(100, length),
    w.thicknessMm,
    w.heightMm,
    (angleRad * 180) / Math.PI
  );
}

function resolveGridRef(model: CanonicalBuildingModel, xMm: number, yMm: number): string {
  const axes = model.gridAxes || [];
  const xAxes = axes.filter((a) => a.orientation === 'X');
  const yAxes = axes.filter((a) => a.orientation === 'Y');
  const closestX = xAxes.sort((a, b) => Math.abs(a.coordMm - xMm) - Math.abs(b.coordMm - xMm))[0];
  const closestY = yAxes.sort((a, b) => Math.abs(a.coordMm - yMm) - Math.abs(b.coordMm - yMm))[0];
  if (closestX && closestY) return `Grid ${closestX.label}-${closestY.label}`;
  return `(${Math.round(xMm)}mm, ${Math.round(yMm)}mm)`;
}

function resolveZoneName(model: CanonicalBuildingModel, floorId: string, xMm: number, yMm: number): string {
  const room = model.rooms.find((r) => {
    if (r.floorId !== floorId || r.polygonMm.length < 3) return false;
    let inside = false;
    for (let i = 0, j = r.polygonMm.length - 1; i < r.polygonMm.length; j = i++) {
      const xi = r.polygonMm[i].x;
      const yi = r.polygonMm[i].y;
      const xj = r.polygonMm[j].x;
      const yj = r.polygonMm[j].y;
      const intersect =
        yi > yMm !== yj > yMm && xMm < ((xj - xi) * (yMm - yi)) / (yj - yi || 1e-6) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  });
  return room ? `${room.code} · ${room.name}` : 'Perimeter / Envelope';
}

function classifySeverityTier(
  isHard: boolean,
  penetrationMm: number,
  clearanceDeficitMm: number,
  discA: DisciplineId,
  discB: DisciplineId
): ClashSeverityTier {
  const involvesStructure = discA === 'Structural' || discB === 'Structural';
  if (isHard) {
    if (penetrationMm >= 50 || involvesStructure) return 'Critical';
    if (penetrationMm >= 20) return 'Major';
    return 'Moderate';
  }
  if (clearanceDeficitMm >= 35 || involvesStructure) return 'Major';
  if (clearanceDeficitMm >= 15) return 'Moderate';
  return 'Minor';
}

function isIntentionalConnection(a: ClashCandidate, b: ClashCandidate, rules: ClashRuleConfig): boolean {
  if (!rules.ignoreIntentionalContacts) return false;

  // Route connected directly to source/target equipment or fixture
  if (a.connectedSourceId === b.id || a.connectedTargetId === b.id) return true;
  if (b.connectedSourceId === a.id || b.connectedTargetId === a.id) return true;

  // Door hosted on its own wall
  if (a.hostWallId === b.id || b.hostWallId === a.id) return true;

  // Floors/slabs bearing walls, columns, pedestals, or door frames
  if (a.category === 'structure-slab' || b.category === 'structure-slab') {
    const other = a.category === 'structure-slab' ? b : a;
    if (
      other.category === 'wall' ||
      other.category === 'structure-column' ||
      other.category === 'door-swing'
    ) {
      return true;
    }
  }

  // Footings / pedestals / beams / columns bearing each other intentionally
  const isStructBearingA =
    a.category === 'structure-column' ||
    a.category === 'structure-beam' ||
    a.category === 'structure-footing';
  const isStructBearingB =
    b.category === 'structure-column' ||
    b.category === 'structure-beam' ||
    b.category === 'structure-footing';
  if (isStructBearingA && isStructBearingB) return true;

  return false;
}

function shouldPairCheck(
  a: ClashCandidate,
  b: ClashCandidate,
  rules: ClashRuleConfig
): boolean {
  if (a.id === b.id) return false;

  // Excluded pairs
  for (const [exA, exB] of rules.excludedPairs) {
    if ((a.id === exA && b.id === exB) || (a.id === exB && b.id === exA)) return false;
  }

  // Within-discipline vs cross-discipline rules
  if (a.discipline === b.discipline) {
    if (!rules.includeWithinDiscipline[a.discipline]) return false;
  } else {
    const key = makePairKey(a.discipline, b.discipline);
    if (rules.enabledPairs[key] === false) return false;
  }

  if (isIntentionalConnection(a, b, rules)) return false;

  // Category relevance filtering
  const isWallOrDoorA = a.category === 'wall' || a.category === 'door-swing';
  const isWallOrDoorB = b.category === 'wall' || b.category === 'door-swing';
  if (isWallOrDoorA && isWallOrDoorB) return false;

  return true;
}

export function runGeometricClashDetectionWithSummary(
  model: CanonicalBuildingModel,
  toleranceOrRules?: number | ClashRuleConfig
): { clashes: DetectedClash[]; summary: ClashRunSummary } {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const rules: ClashRuleConfig =
    typeof toleranceOrRules === 'object'
      ? toleranceOrRules
      : model.clashRules
      ? {
          ...model.clashRules,
          defaultClearanceMm:
            toleranceOrRules !== undefined
              ? toleranceOrRules
              : model.clashRules.defaultClearanceMm,
        }
      : createClashRulePreset(
          'full-6-discipline',
          toleranceOrRules ?? model.clashClearanceMm ?? 50
        );

  const floorMap = new Map(model.floors.map((f) => [f.id, f]));
  const excludedSet = new Set(rules.excludedElementIds || []);
  const floorScope =
    rules.floorFilterIds && rules.floorFilterIds.length > 0
      ? new Set(rules.floorFilterIds)
      : null;

  const previousMap = new Map<string, DetectedClash>();
  for (const prev of model.clashes || []) {
    previousMap.set(`${prev.elementAId}::${prev.elementBId}`, prev);
    previousMap.set(`${prev.elementBId}::${prev.elementAId}`, prev);
  }

  const candidates: ClashCandidate[] = [];

  // 1. Building Objects (Structural, MEP Equipment, Interior)
  for (const obj of model.objects) {
    if (!obj.visible || excludedSet.has(obj.id)) continue;
    if (floorScope && !floorScope.has(obj.floorId)) continue;
    const disc = getObjectDiscipline(obj);

    let category: ClashCandidate['category'] | null = null;
    if (obj.kind === 'beam') category = 'structure-beam';
    else if (obj.kind === 'column' || obj.kind === 'pedestal' || obj.kind === 'bracing') {
      category = 'structure-column';
    } else if (obj.kind === 'footing') category = 'structure-footing';
    else if (obj.kind === 'slab') category = 'structure-slab';
    else if (disc === 'Electrical' || disc === 'Plumbing' || disc === 'HVAC') {
      category = 'mep-equipment';
    } else if (obj.kind === 'furniture' && rules.enabledCategories.interior) {
      category = 'mep-equipment';
    }
    if (!category) continue;

    if (disc === 'Structural' && !rules.enabledCategories.structure) continue;
    if (disc === 'Electrical' && !rules.enabledCategories.electrical) continue;
    if (disc === 'Plumbing' && !rules.enabledCategories.plumbing) continue;
    if (disc === 'HVAC' && !rules.enabledCategories.hvac) continue;
    if (disc === 'Interior' && !rules.enabledCategories.interior) continue;

    candidates.push({
      id: obj.id,
      name: `${obj.code} · ${obj.name}`,
      discipline: disc,
      categoryLabel: obj.kind,
      category,
      floorId: obj.floorId,
      dimsMm: { width: obj.widthMm, depth: obj.depthMm, height: obj.heightMm },
      material: obj.materialId,
      orientedBox: makeRotatedOrientedBox(
        obj.xMm,
        obj.yMm,
        obj.zMm,
        obj.widthMm,
        obj.depthMm,
        obj.heightMm,
        obj.rotationDeg || 0
      ),
    });
  }

  // 2. Architectural Walls (when Architecture checks active)
  if (rules.enabledCategories.walls) {
    for (const w of model.walls) {
      if (!w.visible || excludedSet.has(w.id)) continue;
      if (floorScope && !floorScope.has(w.floorId)) continue;
      const floorElev = floorMap.get(w.floorId)?.elevationMm ?? w.elevationMm;
      const { length } = wallUnitVectors(w);
      candidates.push({
        id: w.id,
        name: `${w.code} · ${w.name}`,
        discipline: w.discipline || 'Architecture',
        categoryLabel: 'wall',
        category: 'wall',
        floorId: w.floorId,
        dimsMm: {
          width: Math.round(length),
          depth: w.thicknessMm,
          height: w.heightMm,
        },
        material: w.materialId,
        orientedBox: getWallOrientedBox(w, floorElev),
      });
    }
  }

  // 3. Door Swing Clearance Volumes
  if (rules.enabledCategories.openings) {
    for (const op of model.openings) {
      if (!op.visible || op.kind !== 'door' || excludedSet.has(op.id)) continue;
      if (floorScope && !floorScope.has(op.floorId)) continue;
      const hostWall = model.walls.find((w) => w.id === op.hostWallId);
      if (!hostWall) continue;
      const floorElev = floorMap.get(op.floorId)?.elevationMm ?? hostWall.elevationMm;
      const pose = getOpeningWorldPose(op, hostWall);
      const swingDir = op.swingDirection?.includes('out') ? -1 : 1;
      const cx = pose.centerMm.x + pose.normal.x * swingDir * (op.widthMm * 0.45);
      const cy = pose.centerMm.y + pose.normal.y * swingDir * (op.widthMm * 0.45);
      const r = op.widthMm * 0.45;
      candidates.push({
        id: op.id,
        name: `${op.code} · ${op.name} Swing`,
        discipline: 'Architecture',
        categoryLabel: 'door-swing',
        category: 'door-swing',
        floorId: op.floorId,
        hostWallId: op.hostWallId,
        dimsMm: { width: Math.round(r * 2), depth: Math.round(r * 2), height: op.heightMm },
        material: op.materialId,
        orientedBox: makeAabbOrientedBox({
          minX: cx - r,
          maxX: cx + r,
          minY: cy - r,
          maxY: cy + r,
          minZ: floorElev,
          maxZ: floorElev + op.heightMm,
        }),
      });
    }
  }

  // 4. 3D MEP Route Networks (multi-segment bounding envelopes)
  const routeSegmentsByRoute = new Map<
    string,
    { route: MepRouteNetwork; cand: ClashCandidate; boxes: BoundingBox3D[] }
  >();
  for (const route of model.routes || []) {
    if (!route.visible || excludedSet.has(route.id)) continue;
    if (floorScope && !floorScope.has(route.floorId)) continue;
    if (route.discipline === 'Electrical' && !rules.enabledCategories.electrical) continue;
    if (route.discipline === 'Plumbing' && !rules.enabledCategories.plumbing) continue;
    if (route.discipline === 'HVAC' && !rules.enabledCategories.hvac) continue;

    const segs = getRouteSegments(route);
    if (segs.length === 0) continue;
    const boxes = segs.map((s) => getSegmentBox(s.start, s.end, route));
    const overall: BoundingBox3D = boxes.reduce(
      (acc, b) => ({
        minX: Math.min(acc.minX, b.minX),
        minY: Math.min(acc.minY, b.minY),
        minZ: Math.min(acc.minZ, b.minZ),
        maxX: Math.max(acc.maxX, b.maxX),
        maxY: Math.max(acc.maxY, b.maxY),
        maxZ: Math.max(acc.maxZ, b.maxZ),
      }),
      { ...boxes[0] }
    );
    const routeCat: ClashCandidate['category'] =
      route.discipline === 'Plumbing'
        ? 'plumbing-route'
        : route.discipline === 'HVAC'
        ? 'hvac-route'
        : 'electrical-route';
    const cand: ClashCandidate = {
      id: route.id,
      name: `${route.code} · ${route.name}`,
      discipline: route.discipline,
      categoryLabel: route.systemType,
      category: routeCat,
      floorId: route.floorId,
      dimsMm: {
        width: route.widthMm,
        depth: route.heightMm,
        height: route.profile === 'circular' ? route.widthMm : route.heightMm,
      },
      material: route.materialId,
      orientedBox: makeAabbOrientedBox(overall),
      segmentBoxes: boxes,
      connectedSourceId: route.connectedSourceId,
      connectedTargetId: route.connectedTargetId,
    };
    routeSegmentsByRoute.set(route.id, { route, cand, boxes });
  }

  // Build Spatial Hash Grid (2400mm cells) for broad-phase indexing
  const grid = new SpatialGrid3D<ClashCandidate>(2400);
  for (const c of candidates) {
    grid.insert(c.id, c.orientedBox.aabb, c);
  }
  for (const { cand } of routeSegmentsByRoute.values()) {
    grid.insert(cand.id, cand.orientedBox.aabb, cand);
  }

  const maxSearchClearance = Math.max(
    rules.clearanceEnabled ? rules.defaultClearanceMm : 0,
    ...Object.values(rules.disciplinePairClearanceMm || { _: 0 })
  );

  const pairDedupe = new Set<string>();
  const detected: DetectedClash[] = [];
  const usedIds = new Set<string>();
  const usedCodes = new Set<string>();
  let maxExistingSeq = 100;
  for (const prev of model.clashes || []) {
    const m = /^CL-(\d+)$/.exec(prev.code || '');
    if (m) maxExistingSeq = Math.max(maxExistingSeq, Number(m[1]));
  }
  let seq = maxExistingSeq + 1;
  let broadPhasePairs = 0;
  let narrowPhaseChecks = 0;

  const runId = `RUN-${Date.now().toString().slice(-6)}`;
  const nowIso = new Date().toISOString();

  const recordClash = (
    a: ClashCandidate,
    b: ClashCandidate,
    rel: ReturnType<typeof computeNarrowPhaseRelation>,
    reqClearMm: number
  ) => {
    const pairKey = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`;
    if (pairDedupe.has(pairKey)) return;
    pairDedupe.add(pairKey);

    const isHard =
      rules.hardClashEnabled && rel.overlap && rel.penetrationMm >= rules.hardClashToleranceMm;
    const isClearance =
      rules.clearanceEnabled && !isHard && !rel.overlap && rel.minGapMm < reqClearMm;
    if (!isHard && !isClearance) return;

    const severity: DetectedClash['severity'] = isHard ? 'Hard Clash' : 'Clearance Issue';
    const clearanceDeficitMm = isHard ? reqClearMm + rel.penetrationMm : Math.max(0, reqClearMm - rel.minGapMm);
    const severityTier = classifySeverityTier(
      isHard,
      rel.penetrationMm,
      clearanceDeficitMm,
      a.discipline,
      b.discipline
    );

    const centerMm = {
      x: Math.round((rel.intersectionBox.minX + rel.intersectionBox.maxX) / 2),
      y: Math.round((rel.intersectionBox.minY + rel.intersectionBox.maxY) / 2),
      z: Math.round((rel.intersectionBox.minZ + rel.intersectionBox.maxZ) / 2),
    };

    const prev = previousMap.get(`${a.id}::${b.id}`);
    let code = prev?.code;
    let id = prev?.id;
    if (!code || usedCodes.has(code) || !id || usedIds.has(id)) {
      while (usedCodes.has(`CL-${seq}`) || usedIds.has(`CL-${seq}`)) {
        seq++;
      }
      code = `CL-${seq++}`;
      id = code;
    }
    usedCodes.add(code);
    usedIds.add(id);

    const floor = floorMap.get(a.floorId);

    detected.push({
      id,
      code,
      severity,
      severityTier,
      status: prev?.status || (severity === 'Hard Clash' ? 'Open' : 'Review'),
      disciplineA: a.discipline,
      disciplineB: b.discipline,
      elementAId: a.id,
      elementAName: a.name,
      elementACategory: a.categoryLabel,
      elementADimsMm: a.dimsMm,
      elementAMaterial: a.material,
      elementBId: b.id,
      elementBName: b.name,
      elementBCategory: b.categoryLabel,
      elementBDimsMm: b.dimsMm,
      elementBMaterial: b.material,
      floorId: a.floorId,
      floorName: floor?.name || a.floorId,
      floorElevationMm: floor?.elevationMm ?? 0,
      zoneName: resolveZoneName(model, a.floorId, centerMm.x, centerMm.y),
      gridRef: resolveGridRef(model, centerMm.x, centerMm.y),
      penetrationMm: rel.penetrationMm,
      clearanceMm: rel.minGapMm,
      requiredClearanceMm: reqClearMm,
      clearanceDeficitMm,
      overlapVolumeCm3: rel.overlapVolumeCm3,
      centerMm,
      boundsMm: rel.intersectionBox,
      assignee: prev?.assignee,
      resolutionNote: prev?.resolutionNote,
      comments: prev?.comments,
      attachments: prev?.attachments,
      history: prev?.history,
      runId,
      detectedAt: nowIso,
    });
  };

  // Broad-phase spatial query over all indexed entries
  const allIndexed = grid.getAllEntries();
  for (const entryA of allIndexed) {
    const candA = entryA.item;
    const nearby = grid.query(entryA.box, maxSearchClearance);

    for (const entryB of nearby) {
      const candB = entryB.item;
      if (candA.id >= candB.id) continue; // Check each pair once
      broadPhasePairs++;

      if (!shouldPairCheck(candA, candB, rules)) continue;
      const reqClear = getRequiredClearanceMm(rules, candA.discipline, candB.discipline);

      // Wall vs non-route/non-beam check: avoid false flags on interior finishes
      if (
        (candA.category === 'wall' && candB.category === 'mep-equipment' && candB.discipline === 'Interior') ||
        (candB.category === 'wall' && candA.category === 'mep-equipment' && candA.discipline === 'Interior')
      ) {
        continue;
      }

      if (candA.segmentBoxes && candB.segmentBoxes) {
        // Route vs Route segment-level narrow phase
        let bestRel: ReturnType<typeof computeNarrowPhaseRelation> | null = null;
        for (const boxA of candA.segmentBoxes) {
          for (const boxB of candB.segmentBoxes) {
            narrowPhaseChecks++;
            const rel = computeNarrowPhaseRelation(
              makeAabbOrientedBox(boxA),
              makeAabbOrientedBox(boxB)
            );
            const hit =
              (rules.hardClashEnabled && rel.overlap && rel.penetrationMm >= rules.hardClashToleranceMm) ||
              (rules.clearanceEnabled && !rel.overlap && rel.minGapMm < reqClear);
            if (hit) {
              bestRel = rel;
              break;
            }
          }
          if (bestRel) break;
        }
        if (bestRel) recordClash(candA, candB, bestRel, reqClear);
      } else if (candA.segmentBoxes || candB.segmentBoxes) {
        // Route vs Object/Wall/Door
        const routeCand = candA.segmentBoxes ? candA : candB;
        const otherCand = candA.segmentBoxes ? candB : candA;
        if (otherCand.category === 'wall') continue; // Walls commonly pass service penetrations unless flagged explicitly
        for (const segBox of routeCand.segmentBoxes!) {
          narrowPhaseChecks++;
          const rel = computeNarrowPhaseRelation(
            makeAabbOrientedBox(segBox),
            otherCand.orientedBox
          );
          const hit =
            (rules.hardClashEnabled && rel.overlap && rel.penetrationMm >= rules.hardClashToleranceMm) ||
            (rules.clearanceEnabled && !rel.overlap && rel.minGapMm < reqClear);
          if (hit) {
            recordClash(candA, candB, rel, reqClear);
            break;
          }
        }
      } else {
        // Object/Wall/Door vs Object/Wall/Door (using SAT oriented box narrow phase)
        if (candA.category === 'wall' || candB.category === 'wall') {
          // Only flag walls vs MEP ducts/equipment or beams/columns if structural-wall check desired; skip furniture-to-wall contact
          const other = candA.category === 'wall' ? candB : candA;
          if (other.category !== 'mep-equipment') continue;
        }
        narrowPhaseChecks++;
        const rel = computeNarrowPhaseRelation(candA.orientedBox, candB.orientedBox);
        const hit =
          (rules.hardClashEnabled && rel.overlap && rel.penetrationMm >= rules.hardClashToleranceMm) ||
          (rules.clearanceEnabled && !rel.overlap && rel.minGapMm < reqClear);
        if (hit) recordClash(candA, candB, rel, reqClear);
      }
    }
  }

  // Ceiling Plenum Clearance Check
  const ceilCfg = model.ceilingCoordination;
  if (ceilCfg && rules.hardClashEnabled) {
    for (const { route, cand, boxes } of routeSegmentsByRoute.values()) {
      const floor = floorMap.get(route.floorId);
      const minAllowedZ = (floor?.elevationMm ?? 0) + ceilCfg.plenumBaseMm;
      for (const segBox of boxes) {
        const relFloorZ = segBox.minZ - (floor?.elevationMm ?? 0);
        if (relFloorZ > 2100 && relFloorZ < ceilCfg.plenumBaseMm - 35) {
          const intrusion = Math.round(ceilCfg.plenumBaseMm - relFloorZ);
          const ceilCand: ClashCandidate = {
            id: `CEIL-${route.floorId}`,
            name: `Ceiling Plenum Plane (${ceilCfg.plenumBaseMm} mm AFF)`,
            discipline: 'Architecture',
            categoryLabel: 'ceiling-plenum',
            category: 'wall',
            floorId: route.floorId,
            dimsMm: { width: 15000, depth: 10000, height: ceilCfg.slabSoffitMm - ceilCfg.plenumBaseMm },
            material: 'plaster',
            orientedBox: makeAabbOrientedBox({
              minX: segBox.minX,
              maxX: segBox.maxX,
              minY: segBox.minY,
              maxY: segBox.maxY,
              minZ: segBox.minZ,
              maxZ: minAllowedZ,
            }),
          };
          const rel = {
            overlap: true,
            penetrationMm: intrusion,
            minGapMm: 0,
            overlapVolumeCm3: Math.round(
              (((segBox.maxX - segBox.minX) * (segBox.maxY - segBox.minY) * intrusion) / 1000) * 10
            ) / 10,
            intersectionBox: {
              minX: Math.round(segBox.minX),
              maxX: Math.round(segBox.maxX),
              minY: Math.round(segBox.minY),
              maxY: Math.round(segBox.maxY),
              minZ: Math.round(segBox.minZ),
              maxZ: Math.round(minAllowedZ),
            },
          };
          recordClash(cand, ceilCand, rel, rules.defaultClearanceMm);
          break;
        }
      }
    }
  }

  const sorted = detected.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'Hard Clash' ? -1 : 1;
    return b.penetrationMm - a.penetrationMm || a.clearanceMm - b.clearanceMm;
  });

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const warnings: string[] = [];
  if (candidates.length === 0 && routeSegmentsByRoute.size === 0) {
    warnings.push('No visible building geometry matched the active floor/category rule filters.');
  } else if (routeSegmentsByRoute.size === 0) {
    warnings.push('No MEP route networks present on selected scope — only solid components checked.');
  }

  const summary: ClashRunSummary = {
    runId,
    executedAt: nowIso,
    durationMs: Math.max(1, Math.round(t1 - t0)),
    candidateCount: candidates.length + routeSegmentsByRoute.size,
    broadPhasePairs,
    narrowPhaseChecks,
    hardClashCount: sorted.filter((c) => c.severity === 'Hard Clash').length,
    clearanceCount: sorted.filter((c) => c.severity === 'Clearance Issue').length,
    totalCount: sorted.length,
    clearanceToleranceMm: rules.defaultClearanceMm,
    hardToleranceMm: rules.hardClashToleranceMm,
    presetId: rules.presetId,
    warnings,
  };

  return { clashes: sorted, summary };
}

export function runGeometricClashDetection(
  model: CanonicalBuildingModel,
  toleranceOrRules?: number | ClashRuleConfig
): DetectedClash[] {
  return runGeometricClashDetectionWithSummary(model, toleranceOrRules).clashes;
}

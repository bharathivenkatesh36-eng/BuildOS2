import {
  CanonicalBuildingModel,
  OpeningComponent,
  Point2D,
  RoomPolygon,
  SnapResult,
  WallComponent,
} from './types';

export const EPSILON_MM = 1e-3;

export function distanceMm(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function midpointMm(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function addMm(a: Point2D, b: Point2D): Point2D {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function subMm(a: Point2D, b: Point2D): Point2D {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scaleMm(v: Point2D, s: number): Point2D {
  return { x: v.x * s, y: v.y * s };
}

export function wallLengthMm(w: Pick<WallComponent, 'startMm' | 'endMm'>): number {
  return distanceMm(w.startMm, w.endMm);
}

export function wallAngleDeg(w: Pick<WallComponent, 'startMm' | 'endMm'>): number {
  const deg = (Math.atan2(w.endMm.y - w.startMm.y, w.endMm.x - w.startMm.x) * 180) / Math.PI;
  return normalizeAngleDeg(deg);
}

export function normalizeAngleDeg(deg: number): number {
  let a = deg % 360;
  if (a < 0) a += 360;
  return Math.round(a * 100) / 100;
}

export function wallCenterMm(w: Pick<WallComponent, 'startMm' | 'endMm'>): Point2D {
  return midpointMm(w.startMm, w.endMm);
}

export function wallUnitVectors(w: Pick<WallComponent, 'startMm' | 'endMm'>): {
  dir: Point2D;
  normal: Point2D;
  length: number;
} {
  const dx = w.endMm.x - w.startMm.x;
  const dy = w.endMm.y - w.startMm.y;
  const length = Math.hypot(dx, dy);
  if (length < EPSILON_MM) {
    return { dir: { x: 1, y: 0 }, normal: { x: 0, y: 1 }, length: 0 };
  }
  const dir = { x: dx / length, y: dy / length };
  const normal = { x: -dir.y, y: dir.x };
  return { dir, normal, length };
}

export function wallCornersMm(w: Pick<WallComponent, 'startMm' | 'endMm' | 'thicknessMm'>): [
  Point2D,
  Point2D,
  Point2D,
  Point2D,
] {
  const { normal } = wallUnitVectors(w);
  const half = w.thicknessMm / 2;
  const offset = scaleMm(normal, half);
  return [
    addMm(w.startMm, offset),
    addMm(w.endMm, offset),
    subMm(w.endMm, offset),
    subMm(w.startMm, offset),
  ];
}

export function pointToSegmentProjection(
  p: Point2D,
  a: Point2D,
  b: Point2D
): {
  closest: Point2D;
  t: number;
  distAlongMm: number;
  perpDistMm: number;
} {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < EPSILON_MM) {
    return { closest: { ...a }, t: 0, distAlongMm: 0, perpDistMm: distanceMm(p, a) };
  }
  const rawT = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const closest = { x: a.x + t * dx, y: a.y + t * dy };
  const len = Math.sqrt(lenSq);
  return {
    closest,
    t,
    distAlongMm: t * len,
    perpDistMm: distanceMm(p, closest),
  };
}

export function segmentIntersection(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  allowExtend = false
): { point: Point2D; tA: number; tB: number } | null {
  const dAx = a2.x - a1.x;
  const dAy = a2.y - a1.y;
  const dBx = b2.x - b1.x;
  const dBy = b2.y - b1.y;
  const denom = dAx * dBy - dAy * dBx;
  if (Math.abs(denom) < 1e-6) return null;

  const dx = b1.x - a1.x;
  const dy = b1.y - a1.y;
  const tA = (dx * dBy - dy * dBx) / denom;
  const tB = (dx * dAy - dy * dAx) / denom;

  if (!allowExtend) {
    const tol = 1e-4;
    if (tA < -tol || tA > 1 + tol || tB < -tol || tB > 1 + tol) {
      return null;
    }
  }

  return {
    point: { x: a1.x + tA * dAx, y: a1.y + tA * dAy },
    tA,
    tB,
  };
}

export function snapPointToGrid(p: Point2D, gridSizeMm: number): Point2D {
  const g = Math.max(10, gridSizeMm);
  return {
    x: Math.round(p.x / g) * g,
    y: Math.round(p.y / g) * g,
  };
}

export function applyAngleConstraint(
  anchor: Point2D,
  cursor: Point2D,
  stepDeg = 45
): Point2D {
  const dx = cursor.x - anchor.x;
  const dy = cursor.y - anchor.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return cursor;
  const rad = (stepDeg * Math.PI) / 180;
  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / rad) * rad;
  return {
    x: Math.round(anchor.x + Math.cos(snapped) * len),
    y: Math.round(anchor.y + Math.sin(snapped) * len),
  };
}

export function findBestSnap(
  rawCursorMm: Point2D,
  walls: WallComponent[],
  gridSizeMm: number,
  options: {
    snapEnabled: boolean;
    gridSnapEnabled: boolean;
    snapRadiusMm?: number;
    anchorMm?: Point2D | null;
    orthoLock?: boolean;
    extraPoints?: { pointMm: Point2D; label: string; snapType?: SnapResult['snapType'] }[];
  }
): SnapResult {
  const radius = options.snapRadiusMm ?? 260;
  let candidate = { ...rawCursorMm };

  if (options.anchorMm && options.orthoLock) {
    candidate = applyAngleConstraint(options.anchorMm, candidate, 45);
  }

  if (!options.snapEnabled) {
    return { pointMm: candidate, snapType: 'none' };
  }

  let bestDist = radius;
  let best: SnapResult | null = null;

  // 1. Endpoints (highest priority)
  for (const w of walls) {
    if (!w.visible) continue;
    for (const ep of [w.startMm, w.endMm]) {
      const d = distanceMm(candidate, ep);
      if (d < bestDist) {
        bestDist = d;
        best = { pointMm: { ...ep }, snapType: 'endpoint', label: 'Endpoint' };
      }
    }
  }
  if (best) return best;

  // 2. Wall-Wall intersections
  for (let i = 0; i < walls.length; i++) {
    if (!walls[i].visible) continue;
    for (let j = i + 1; j < walls.length; j++) {
      if (!walls[j].visible) continue;
      const hit = segmentIntersection(
        walls[i].startMm,
        walls[i].endMm,
        walls[j].startMm,
        walls[j].endMm
      );
      if (hit) {
        const d = distanceMm(candidate, hit.point);
        if (d < bestDist) {
          bestDist = d;
          best = { pointMm: hit.point, snapType: 'intersection', label: 'Intersection' };
        }
      }
    }
  }
  if (best) return best;

  // 3. Midpoints
  for (const w of walls) {
    if (!w.visible) continue;
    const mid = midpointMm(w.startMm, w.endMm);
    const d = distanceMm(candidate, mid);
    if (d < bestDist) {
      bestDist = d;
      best = { pointMm: mid, snapType: 'midpoint', label: 'Midpoint' };
    }
  }
  if (best) return best;

  // 4. Extra structural targets (grid axis intersections, column/footing centers)
  if (options.extraPoints && options.extraPoints.length > 0) {
    for (const target of options.extraPoints) {
      const d = distanceMm(candidate, target.pointMm);
      if (d < bestDist) {
        bestDist = d;
        best = {
          pointMm: { ...target.pointMm },
          snapType: target.snapType || 'intersection',
          label: target.label,
        };
      }
    }
    if (best) return best;
  }

  // 5. Perpendicular onto existing walls from anchor
  if (options.anchorMm) {
    for (const w of walls) {
      if (!w.visible) continue;
      const proj = pointToSegmentProjection(options.anchorMm, w.startMm, w.endMm);
      const d = distanceMm(candidate, proj.closest);
      if (d < bestDist && proj.t > 0.02 && proj.t < 0.98) {
        bestDist = d;
        best = {
          pointMm: proj.closest,
          snapType: 'perpendicular',
          label: 'Perpendicular',
          guideLine: [options.anchorMm, proj.closest],
        };
      }
    }
    if (best) return best;

    // 6. Parallel / 0-90 alignment with any existing wall
    const anchor = options.anchorMm;
    const cursorVec = subMm(candidate, anchor);
    const cursorLen = Math.hypot(cursorVec.x, cursorVec.y);
    if (cursorLen > 120) {
      for (const w of walls) {
        if (!w.visible) continue;
        const { dir } = wallUnitVectors(w);
        const dotVal = (cursorVec.x * dir.x + cursorVec.y * dir.y) / cursorLen;
        if (Math.abs(dotVal) > 0.992) {
          const sign = dotVal >= 0 ? 1 : -1;
          const aligned = {
            x: Math.round(anchor.x + dir.x * cursorLen * sign),
            y: Math.round(anchor.y + dir.y * cursorLen * sign),
          };
          return {
            pointMm: aligned,
            snapType: 'parallel',
            label: 'Parallel',
            guideLine: [anchor, aligned],
          };
        }
      }
    }
  }

  // 7. Grid snap
  if (options.gridSnapEnabled) {
    return {
      pointMm: snapPointToGrid(candidate, gridSizeMm),
      snapType: 'grid',
      label: `Grid ${gridSizeMm}mm`,
    };
  }

  return { pointMm: candidate, snapType: 'none' };
}

/**
 * Find closest host wall for Door / Window placement.
 */
export function findHostWallAtPoint(
  cursorMm: Point2D,
  walls: WallComponent[],
  openingWidthMm: number,
  maxDistMm = 450
): SnapResult | null {
  let bestWall: WallComponent | null = null;
  let bestDist = maxDistMm;
  let bestProj: ReturnType<typeof pointToSegmentProjection> | null = null;

  for (const w of walls) {
    if (!w.visible || w.locked) continue;
    const len = wallLengthMm(w);
    if (len < openingWidthMm + 120) continue;
    const proj = pointToSegmentProjection(cursorMm, w.startMm, w.endMm);
    if (proj.perpDistMm < bestDist) {
      bestDist = proj.perpDistMm;
      bestWall = w;
      bestProj = proj;
    }
  }

  if (!bestWall || !bestProj) return null;
  const len = wallLengthMm(bestWall);
  const margin = Math.min(120, Math.max(40, (len - openingWidthMm) / 2));
  const rawOffset = bestProj.distAlongMm - openingWidthMm / 2;
  const offsetAlongWallMm = Math.round(
    Math.max(margin, Math.min(len - openingWidthMm - margin, rawOffset))
  );
  const { dir } = wallUnitVectors(bestWall);
  const centerAlong = offsetAlongWallMm + openingWidthMm / 2;
  const pointMm = {
    x: bestWall.startMm.x + dir.x * centerAlong,
    y: bestWall.startMm.y + dir.y * centerAlong,
  };

  return {
    pointMm,
    snapType: 'wall-host',
    label: `Host ${bestWall.code}`,
    hostWallId: bestWall.id,
    offsetAlongWallMm,
  };
}

/**
 * Compute world center + angle for an opening hosted on a wall.
 */
export function getOpeningWorldPose(
  opening: OpeningComponent,
  wall: WallComponent
): {
  centerMm: Point2D;
  startMm: Point2D;
  endMm: Point2D;
  dir: Point2D;
  normal: Point2D;
  angleDeg: number;
} {
  const { dir, normal } = wallUnitVectors(wall);
  const startDist = opening.offsetAlongWallMm;
  const endDist = startDist + opening.widthMm;
  const centerDist = startDist + opening.widthMm / 2;
  return {
    centerMm: {
      x: wall.startMm.x + dir.x * centerDist,
      y: wall.startMm.y + dir.y * centerDist,
    },
    startMm: {
      x: wall.startMm.x + dir.x * startDist,
      y: wall.startMm.y + dir.y * startDist,
    },
    endMm: {
      x: wall.startMm.x + dir.x * endDist,
      y: wall.startMm.y + dir.y * endDist,
    },
    dir,
    normal,
    angleDeg: wallAngleDeg(wall),
  };
}

/**
 * Clamp all openings hosted on wallId so they always remain geometrically inside the wall.
 */
export function clampOpeningsForWall(
  wall: WallComponent,
  openings: OpeningComponent[]
): OpeningComponent[] {
  const len = wallLengthMm(wall);
  return openings.map((op) => {
    if (op.hostWallId !== wall.id) return op;
    const widthMm = Math.min(op.widthMm, Math.max(300, len - 80));
    const maxOffset = Math.max(0, len - widthMm - 40);
    const offsetAlongWallMm = Math.round(Math.max(40, Math.min(maxOffset, op.offsetAlongWallMm)));
    const heightMm = Math.min(op.heightMm, Math.max(600, wall.heightMm - op.sillElevationMm - 50));
    return {
      ...op,
      widthMm,
      offsetAlongWallMm,
      heightMm,
      floorId: wall.floorId,
    };
  });
}

/**
 * Split a wall at a point along its axis, creating two aligned walls and re-hosting openings.
 */
export function splitWallAtPoint(
  wall: WallComponent,
  splitPointMm: Point2D,
  openings: OpeningComponent[],
  newId: string,
  newCode: string
): {
  wallA: WallComponent;
  wallB: WallComponent;
  updatedOpenings: OpeningComponent[];
} | null {
  const proj = pointToSegmentProjection(splitPointMm, wall.startMm, wall.endMm);
  const totalLen = wallLengthMm(wall);
  if (proj.distAlongMm < 250 || totalLen - proj.distAlongMm < 250) {
    return null;
  }

  const splitCoord = {
    x: Math.round(proj.closest.x),
    y: Math.round(proj.closest.y),
  };
  const splitDist = distanceMm(wall.startMm, splitCoord);

  const wallA: WallComponent = {
    ...wall,
    endMm: splitCoord,
  };
  const wallB: WallComponent = {
    ...wall,
    id: newId,
    code: newCode,
    name: `${wall.name} (Seg B)`,
    startMm: splitCoord,
    endMm: { ...wall.endMm },
  };

  const updatedOpenings = openings.map((op) => {
    if (op.hostWallId !== wall.id) return op;
    const center = op.offsetAlongWallMm + op.widthMm / 2;
    if (center <= splitDist) {
      const lenA = wallLengthMm(wallA);
      const maxOff = Math.max(20, lenA - op.widthMm - 20);
      return {
        ...op,
        offsetAlongWallMm: Math.max(20, Math.min(maxOff, op.offsetAlongWallMm)),
      };
    } else {
      const lenB = wallLengthMm(wallB);
      const localOff = op.offsetAlongWallMm - splitDist;
      const maxOff = Math.max(20, lenB - op.widthMm - 20);
      return {
        ...op,
        hostWallId: wallB.id,
        offsetAlongWallMm: Math.max(20, Math.min(maxOff, localOff)),
      };
    }
  });

  return { wallA, wallB, updatedOpenings };
}

/**
 * Create a parallel offset wall segment.
 */
export function offsetWallSegment(
  wall: WallComponent,
  distanceOffsetMm: number,
  newId: string,
  newCode: string
): WallComponent {
  const { normal } = wallUnitVectors(wall);
  const delta = scaleMm(normal, distanceOffsetMm);
  return {
    ...wall,
    id: newId,
    code: newCode,
    name: `${wall.name} (Offset)`,
    startMm: {
      x: Math.round(wall.startMm.x + delta.x),
      y: Math.round(wall.startMm.y + delta.y),
    },
    endMm: {
      x: Math.round(wall.endMm.x + delta.x),
      y: Math.round(wall.endMm.y + delta.y),
    },
  };
}

/**
 * Move connected wall endpoints sharing the same node coordinate (within toleranceMm).
 */
export function moveWallWithConnectedNodes(
  walls: WallComponent[],
  targetWallId: string,
  newStartMm: Point2D,
  newEndMm: Point2D,
  toleranceMm = 80
): WallComponent[] {
  const target = walls.find((w) => w.id === targetWallId);
  if (!target) return walls;

  const oldStart = target.startMm;
  const oldEnd = target.endMm;

  return walls.map((w) => {
    if (w.id === targetWallId) {
      return {
        ...w,
        startMm: { x: Math.round(newStartMm.x), y: Math.round(newStartMm.y) },
        endMm: { x: Math.round(newEndMm.x), y: Math.round(newEndMm.y) },
      };
    }
    if (w.floorId !== target.floorId || w.locked) return w;

    let start = w.startMm;
    let end = w.endMm;
    let changed = false;

    if (distanceMm(w.startMm, oldStart) <= toleranceMm) {
      start = { x: Math.round(newStartMm.x), y: Math.round(newStartMm.y) };
      changed = true;
    } else if (distanceMm(w.startMm, oldEnd) <= toleranceMm) {
      start = { x: Math.round(newEndMm.x), y: Math.round(newEndMm.y) };
      changed = true;
    }

    if (distanceMm(w.endMm, oldStart) <= toleranceMm) {
      end = { x: Math.round(newStartMm.x), y: Math.round(newStartMm.y) };
      changed = true;
    } else if (distanceMm(w.endMm, oldEnd) <= toleranceMm) {
      end = { x: Math.round(newEndMm.x), y: Math.round(newEndMm.y) };
      changed = true;
    }

    return changed ? { ...w, startMm: start, endMm: end } : w;
  });
}

/**
 * Join or extend two non-parallel walls to their intersection point.
 */
export function joinTwoWallsAtIntersection(
  wallA: WallComponent,
  wallB: WallComponent
): [WallComponent, WallComponent] | null {
  const hit = segmentIntersection(wallA.startMm, wallA.endMm, wallB.startMm, wallB.endMm, true);
  if (!hit) return null;
  const corner = { x: Math.round(hit.point.x), y: Math.round(hit.point.y) };

  const distAStart = distanceMm(wallA.startMm, corner);
  const distAEnd = distanceMm(wallA.endMm, corner);
  const nextA: WallComponent =
    distAStart < distAEnd
      ? { ...wallA, startMm: corner }
      : { ...wallA, endMm: corner };

  const distBStart = distanceMm(wallB.startMm, corner);
  const distBEnd = distanceMm(wallB.endMm, corner);
  const nextB: WallComponent =
    distBStart < distBEnd
      ? { ...wallB, startMm: corner }
      : { ...wallB, endMm: corner };

  return [nextA, nextB];
}

export function computePolygonSignedAreaMm2(poly: Point2D[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return sum / 2;
}

export function computePolygonAreaSqM(poly: Point2D[]): number {
  return Math.round((Math.abs(computePolygonSignedAreaMm2(poly)) / 1_000_000) * 100) / 100;
}

export function computePolygonPerimeterMm(poly: Point2D[]): number {
  if (poly.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    total += distanceMm(poly[i], poly[(i + 1) % poly.length]);
  }
  return Math.round(total);
}

export function computePolygonBoundsMm(poly: Point2D[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  widthMm: number;
  depthMm: number;
  centroid: Point2D;
} {
  if (poly.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, widthMm: 0, depthMm: 0, centroid: { x: 0, y: 0 } };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let cx = 0;
  let cy = 0;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    cx += p.x;
    cy += p.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    widthMm: Math.round(maxX - minX),
    depthMm: Math.round(maxY - minY),
    centroid: { x: cx / poly.length, y: cy / poly.length },
  };
}

/**
 * Automatic enclosed room detection from closed wall loops using planar half-edge face cycling.
 */
export function detectEnclosedRooms(
  walls: WallComponent[],
  floorId: string,
  existingRooms: RoomPolygon[],
  ceilingHeightMm = 3400
): RoomPolygon[] {
  const floorWalls = walls.filter((w) => w.floorId === floorId && w.visible);
  const manualRooms = existingRooms.filter((r) => r.floorId === floorId && !r.isAutoDetected);
  if (floorWalls.length < 3) return manualRooms;

  // 1. Collect split parameters along every wall (endpoints + wall-wall intersections + T-junctions)
  const splitMap: number[][] = floorWalls.map(() => [0, 1]);
  const tolSnap = 45;

  for (let i = 0; i < floorWalls.length; i++) {
    const wi = floorWalls[i];
    const lenI = wallLengthMm(wi);
    if (lenI < 50) continue;
    for (let j = 0; j < floorWalls.length; j++) {
      if (i === j) continue;
      const wj = floorWalls[j];
      const hit = segmentIntersection(wi.startMm, wi.endMm, wj.startMm, wj.endMm, false);
      if (hit) {
        if (hit.tA > 0.005 && hit.tA < 0.995) splitMap[i].push(hit.tA);
      } else {
        // Also check T-junctions where wj endpoint lies close to wi segment
        for (const ep of [wj.startMm, wj.endMm]) {
          const proj = pointToSegmentProjection(ep, wi.startMm, wi.endMm);
          if (proj.perpDistMm <= tolSnap && proj.t > 0.01 && proj.t < 0.99) {
            splitMap[i].push(proj.t);
          }
        }
      }
    }
  }

  // 2. Quantize vertices into spatial nodes
  const nodes: Point2D[] = [];
  const getNodeId = (p: Point2D): number => {
    for (let i = 0; i < nodes.length; i++) {
      if (distanceMm(nodes[i], p) <= tolSnap) return i;
    }
    nodes.push({ x: Math.round(p.x), y: Math.round(p.y) });
    return nodes.length - 1;
  };

  interface HalfEdge {
    id: number;
    u: number;
    v: number;
    angle: number;
    twin: number;
    next: number;
    visited: boolean;
  }

  const edgeKeys = new Set<string>();
  const halfEdges: HalfEdge[] = [];
  const adj: number[][] = [];

  const addUndirectedEdge = (u: number, v: number) => {
    if (u === v) return;
    const key = u < v ? `${u}-${v}` : `${v}-${u}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);

    while (adj.length <= Math.max(u, v)) adj.push([]);

    const e1 = halfEdges.length;
    const e2 = e1 + 1;
    const pu = nodes[u];
    const pv = nodes[v];
    halfEdges.push({
      id: e1,
      u,
      v,
      angle: Math.atan2(pv.y - pu.y, pv.x - pu.x),
      twin: e2,
      next: -1,
      visited: false,
    });
    halfEdges.push({
      id: e2,
      u: v,
      v: u,
      angle: Math.atan2(pu.y - pv.y, pu.x - pv.x),
      twin: e1,
      next: -1,
      visited: false,
    });
    adj[u].push(e1);
    adj[v].push(e2);
  };

  for (let i = 0; i < floorWalls.length; i++) {
    const w = floorWalls[i];
    const ts = Array.from(new Set(splitMap[i].map((t) => Math.round(t * 10000) / 10000))).sort(
      (a, b) => a - b
    );
    for (let k = 0; k < ts.length - 1; k++) {
      const t0 = ts[k];
      const t1 = ts[k + 1];
      if (t1 - t0 < 0.005) continue;
      const p0 = {
        x: w.startMm.x + (w.endMm.x - w.startMm.x) * t0,
        y: w.startMm.y + (w.endMm.y - w.startMm.y) * t0,
      };
      const p1 = {
        x: w.startMm.x + (w.endMm.x - w.startMm.x) * t1,
        y: w.startMm.y + (w.endMm.y - w.startMm.y) * t1,
      };
      addUndirectedEdge(getNodeId(p0), getNodeId(p1));
    }
  }

  // Sort outgoing half-edges at each node CCW and link `next` pointers (minimal left-turn face)
  for (let u = 0; u < adj.length; u++) {
    adj[u].sort((a, b) => halfEdges[a].angle - halfEdges[b].angle);
  }
  for (let u = 0; u < adj.length; u++) {
    const list = adj[u];
    const m = list.length;
    if (m === 0) continue;
    for (let idx = 0; idx < m; idx++) {
      const eOut = list[idx];
      const eIn = halfEdges[eOut].twin;
      // Next edge after arriving via eIn at u is the previous CCW outgoing edge at u (tightest right/interior turn)
      const prevIdx = (idx - 1 + m) % m;
      halfEdges[eIn].next = list[prevIdx];
    }
  }

  // Extract minimal faces
  const prevAuto = existingRooms.filter((r) => r.floorId === floorId && r.isAutoDetected);
  const detected: RoomPolygon[] = [];

  for (let i = 0; i < halfEdges.length; i++) {
    if (halfEdges[i].visited) continue;
    const cycle: number[] = [];
    let curr = i;
    let safety = 0;
    while (curr !== -1 && !halfEdges[curr].visited && safety < 200) {
      halfEdges[curr].visited = true;
      cycle.push(halfEdges[curr].u);
      curr = halfEdges[curr].next;
      safety++;
    }
    if (curr !== i || cycle.length < 3) continue;

    const poly = cycle.map((nid) => nodes[nid]);
    // Standard Y-down screen/CAD coords: positive shoelace area means CW (interior minimal face)
    const signedArea = computePolygonSignedAreaMm2(poly);
    const areaSqM = Math.round((signedArea / 1_000_000) * 100) / 100;
    if (areaSqM < 1.2) continue; // Discard outer boundary (negative) and degenerate slivers

    const bounds = computePolygonBoundsMm(poly);
    const matched = prevAuto.find((prev) => {
      const prevB = computePolygonBoundsMm(prev.polygonMm);
      return distanceMm(prevB.centroid, bounds.centroid) < 1800;
    });

    const idxNum = detected.length + 1;
    detected.push({
      id: matched?.id || `RM-${floorId.toUpperCase()}-${idxNum}`,
      code: matched?.code || `RM-${floorId === 'fl-1' ? '1' : floorId === 'fl-2' ? '2' : '3'}0${idxNum}`,
      name: matched?.name || `Room Zone ${idxNum}`,
      roomType: matched?.roomType || 'Interior Zone',
      floorId,
      layerId: 'architecture',
      polygonMm: poly,
      areaSqM,
      perimeterMm: computePolygonPerimeterMm(poly),
      boundingWidthMm: bounds.widthMm,
      boundingDepthMm: bounds.depthMm,
      ceilingHeightMm: matched?.ceilingHeightMm || ceilingHeightMm,
      materialId: matched?.materialId || 'ceramic',
      hvacZone: matched?.hvacZone || `HVAC-Z${idxNum}`,
      isAutoDetected: true,
      visible: matched ? matched.visible : true,
      locked: matched ? matched.locked : false,
    });
  }

  return [...detected, ...manualRooms];
}

export function formatLength(mm: number, unitMode: 'metric' | 'imperial'): string {
  if (unitMode === 'imperial') {
    const totalInches = mm / 25.4;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return `${feet}'-${inches}"`;
  }
  return `${Math.round(mm).toLocaleString()} mm`;
}

export function exportFloorToSVG(model: CanonicalBuildingModel, floorId: string): string {
  const floor = model.floors.find((f) => f.id === floorId) || model.floors[0];
  const walls = model.walls.filter((w) => w.floorId === floorId && w.visible);
  const openings = model.openings.filter((o) => o.floorId === floorId && o.visible);
  const rooms = model.rooms.filter((r) => r.floorId === floorId && r.visible);

  const wallMarkup = walls
    .map((w) => {
      const c = wallCornersMm(w);
      return `<polygon points="${c.map((p) => `${p.x},${p.y}`).join(' ')}" fill="#EAE4D8" stroke="#172A35" stroke-width="22" />`;
    })
    .join('\n  ');

  const openingMarkup = openings
    .map((op) => {
      const wall = walls.find((w) => w.id === op.hostWallId);
      if (!wall) return '';
      const pose = getOpeningWorldPose(op, wall);
      return `<line x1="${pose.startMm.x}" y1="${pose.startMm.y}" x2="${pose.endMm.x}" y2="${pose.endMm.y}" stroke="#B18B60" stroke-width="${op.kind === 'door' ? 75 : 55}" />`;
    })
    .join('\n  ');

  const roomMarkup = rooms
    .map((r) => {
      const b = computePolygonBoundsMm(r.polygonMm);
      return `<polygon points="${r.polygonMm.map((p) => `${p.x},${p.y}`).join(' ')}" fill="#F7F6F2" fill-opacity="0.55" stroke="none" />\n  <text x="${b.centroid.x}" y="${b.centroid.y}" text-anchor="middle" font-family="sans-serif" font-size="220" fill="#172A35">${r.name} (${r.areaSqM.toFixed(1)} m²)</text>`;
    })
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1200 -1200 17200 12000" width="1720" height="1200">
  <title>${model.projectName} — ${floor?.name || 'Floor Plan'}</title>
  <rect x="-1200" y="-1200" width="17200" height="12000" fill="#FFFFFF" />
  ${roomMarkup}
  ${wallMarkup}
  ${openingMarkup}
</svg>`;
}

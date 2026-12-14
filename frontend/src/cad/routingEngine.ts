import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  MepRouteNetwork,
  Point3D,
  SystemConnectionEdge,
} from './types';

export interface RouteSegmentInfo {
  index: number;
  start: Point3D;
  end: Point3D;
  midpoint: Point3D;
  lengthMm: number;
  isVertical: boolean;
  dx: number;
  dy: number;
  dz: number;
}

export interface RouteFittingNode {
  index: number;
  point: Point3D;
  kind: 'elbow-90' | 'elbow-45' | 'riser-bend' | 'tee-branch';
  angleDeg: number;
}

export function distance3DMm(a: Point3D, b: Point3D): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

export function getRouteSegments(route: MepRouteNetwork): RouteSegmentInfo[] {
  const segs: RouteSegmentInfo[] = [];
  for (let i = 0; i < route.pointsMm.length - 1; i++) {
    const start = route.pointsMm[i];
    const end = route.pointsMm[i + 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dz = end.z - start.z;
    const lengthMm = Math.hypot(dx, dy, dz);
    if (lengthMm < 1) continue;
    const horiz = Math.hypot(dx, dy);
    segs.push({
      index: i,
      start,
      end,
      midpoint: {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
        z: (start.z + end.z) / 2,
      },
      lengthMm,
      isVertical: Math.abs(dz) > horiz * 1.5,
      dx,
      dy,
      dz,
    });
  }
  return segs;
}

export function computeRouteLengthMm(route: MepRouteNetwork): number {
  return Math.round(getRouteSegments(route).reduce((acc, s) => acc + s.lengthMm, 0));
}

export function computeRouteSurfaceAreaSqM(route: MepRouteNetwork): number {
  const lenM = computeRouteLengthMm(route) / 1000;
  const wM = route.widthMm / 1000;
  const hM = route.heightMm / 1000;
  if (route.profile === 'circular') {
    return Math.round(Math.PI * wM * lenM * 100) / 100;
  }
  return Math.round(2 * (wM + hM) * lenM * 100) / 100;
}

export function getRouteFittings(route: MepRouteNetwork): RouteFittingNode[] {
  const nodes: RouteFittingNode[] = [];
  for (let i = 1; i < route.pointsMm.length - 1; i++) {
    const prev = route.pointsMm[i - 1];
    const curr = route.pointsMm[i];
    const next = route.pointsMm[i + 1];
    const v1 = { x: curr.x - prev.x, y: curr.y - prev.y, z: curr.z - prev.z };
    const v2 = { x: next.x - curr.x, y: next.y - curr.y, z: next.z - curr.z };
    const l1 = Math.hypot(v1.x, v1.y, v1.z);
    const l2 = Math.hypot(v2.x, v2.y, v2.z);
    if (l1 < 5 || l2 < 5) continue;
    const dot = Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / (l1 * l2)));
    const angleDeg = Math.round((Math.acos(dot) * 180) / Math.PI);
    if (angleDeg < 12) continue;
    const isRiser = Math.abs(v1.z) > 80 || Math.abs(v2.z) > 80;
    nodes.push({
      index: i,
      point: curr,
      kind: isRiser ? 'riser-bend' : angleDeg >= 70 ? 'elbow-90' : 'elbow-45',
      angleDeg,
    });
  }
  return nodes;
}

export function getComponentPortMm(obj: BuildingObjectComponent, floorElevMm = 0): Point3D {
  const baseZ = obj.zMm ?? floorElevMm;
  const zPort = baseZ + Math.round(obj.heightMm * 0.65);
  return {
    x: Math.round(obj.xMm),
    y: Math.round(obj.yMm),
    z: zPort,
    floorId: obj.floorId,
  };
}

interface Box2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function pointHitsObstacle(x: number, y: number, obstacles: Box2D[]): boolean {
  for (const o of obstacles) {
    if (x >= o.minX && x <= o.maxX && y >= o.minY && y <= o.maxY) return true;
  }
  return false;
}

function segmentHitsObstacles(a: { x: number; y: number }, b: { x: number; y: number }, obstacles: Box2D[]): boolean {
  const steps = Math.max(4, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 250));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = a.x + (b.x - a.x) * t;
    const py = a.y + (b.y - a.y) * t;
    if (pointHitsObstacle(px, py, obstacles)) return true;
  }
  return false;
}

/**
 * Generates an orthogonal 3D MEP path between two coordinates in mm,
 * rising/dropping cleanly to the plenum routing elevation and routing
 * around vertical structural columns so auto-routes avoid major column conflicts.
 */
export function generateAutoRoutePath(
  model: CanonicalBuildingModel,
  startMm: Point3D,
  endMm: Point3D,
  options?: {
    floorId?: string;
    plenumZMm?: number;
    clearanceMm?: number;
    slopePct?: number;
  }
): Point3D[] {
  const floorId = options?.floorId || model.activeFloorId;
  const floor = model.floors.find((f) => f.id === floorId) || model.floors[0];
  const floorBase = floor?.elevationMm ?? 0;
  const plenumZ = options?.plenumZMm ?? floorBase + 2920;
  const clearance = options?.clearanceMm ?? 260;

  // Collect vertical column/pedestal/bracing obstacles at routing elevation
  const obstacles: Box2D[] = model.objects
    .filter(
      (o) =>
        o.visible &&
        (o.kind === 'column' || o.kind === 'pedestal' || o.kind === 'shear-wall') &&
        o.zMm <= plenumZ &&
        o.zMm + o.heightMm >= plenumZ - 300
    )
    .map((o) => ({
      minX: o.xMm - o.widthMm / 2 - clearance,
      maxX: o.xMm + o.widthMm / 2 + clearance,
      minY: o.yMm - o.depthMm / 2 - clearance,
      maxY: o.yMm + o.depthMm / 2 + clearance,
    }));

  // Evaluate candidate orthogonal dogleg elbows in XY plane at plenumZ
  const candidates: Array<Array<{ x: number; y: number }>> = [
    [
      { x: startMm.x, y: startMm.y },
      { x: endMm.x, y: startMm.y },
      { x: endMm.x, y: endMm.y },
    ],
    [
      { x: startMm.x, y: startMm.y },
      { x: startMm.x, y: endMm.y },
      { x: endMm.x, y: endMm.y },
    ],
  ];

  // Add offset corridor bypass paths in case direct L-paths intersect a column
  for (const offsetSign of [-1, 1]) {
    const midY = Math.round((startMm.y + endMm.y) / 2 + offsetSign * 900);
    candidates.push([
      { x: startMm.x, y: startMm.y },
      { x: startMm.x, y: midY },
      { x: endMm.x, y: midY },
      { x: endMm.x, y: endMm.y },
    ]);
    const midX = Math.round((startMm.x + endMm.x) / 2 + offsetSign * 900);
    candidates.push([
      { x: startMm.x, y: startMm.y },
      { x: midX, y: startMm.y },
      { x: midX, y: endMm.y },
      { x: endMm.x, y: endMm.y },
    ]);
  }

  let chosen2D = candidates[0];
  for (const cand of candidates) {
    let blocked = false;
    for (let i = 0; i < cand.length - 1; i++) {
      if (segmentHitsObstacles(cand[i], cand[i + 1], obstacles)) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      chosen2D = cand;
      break;
    }
  }

  // Deduplicate adjacent identical XY points
  const cleanXY: Array<{ x: number; y: number }> = [];
  for (const p of chosen2D) {
    const prev = cleanXY[cleanXY.length - 1];
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 15) {
      cleanXY.push({ x: Math.round(p.x), y: Math.round(p.y) });
    }
  }

  // Apply optional slope along horizontal run
  const slopePct = options?.slopePct ?? 0;
  let accumHoriz = 0;
  const result: Point3D[] = [];

  if (Math.abs(startMm.z - plenumZ) > 30) {
    result.push({ x: Math.round(startMm.x), y: Math.round(startMm.y), z: Math.round(startMm.z), floorId });
  }

  for (let i = 0; i < cleanXY.length; i++) {
    if (i > 0) {
      accumHoriz += Math.hypot(cleanXY[i].x - cleanXY[i - 1].x, cleanXY[i].y - cleanXY[i - 1].y);
    }
    const zOffset = slopePct > 0 ? Math.round((accumHoriz * slopePct) / 100) : 0;
    result.push({
      x: cleanXY[i].x,
      y: cleanXY[i].y,
      z: Math.round(plenumZ - zOffset),
      floorId,
    });
  }

  const last = result[result.length - 1];
  if (Math.abs(endMm.z - last.z) > 30) {
    result.push({ x: Math.round(endMm.x), y: Math.round(endMm.y), z: Math.round(endMm.z), floorId });
  }

  return result;
}

export interface TracedConnectionChain {
  upstream: SystemConnectionEdge[];
  downstream: SystemConnectionEdge[];
  connectedNodeIds: string[];
}

export function traceSystemGraph(
  model: CanonicalBuildingModel,
  componentId: string
): TracedConnectionChain {
  const edges = model.connections || [];
  const upstream: SystemConnectionEdge[] = [];
  const downstream: SystemConnectionEdge[] = [];
  const visited = new Set<string>([componentId]);

  const upQueue = [componentId];
  while (upQueue.length > 0) {
    const curr = upQueue.shift()!;
    for (const e of edges) {
      if (e.toId === curr) {
        upstream.push(e);
        if (!visited.has(e.fromId)) {
          visited.add(e.fromId);
          upQueue.push(e.fromId);
        }
      }
    }
  }

  const downQueue = [componentId];
  while (downQueue.length > 0) {
    const curr = downQueue.shift()!;
    for (const e of edges) {
      if (e.fromId === curr) {
        downstream.push(e);
        if (!visited.has(e.toId)) {
          visited.add(e.toId);
          downQueue.push(e.toId);
        }
      }
    }
  }

  return {
    upstream,
    downstream,
    connectedNodeIds: Array.from(visited),
  };
}

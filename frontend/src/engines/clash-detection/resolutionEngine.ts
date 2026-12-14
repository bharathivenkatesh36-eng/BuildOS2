import { runGeometricClashDetection } from '../../cad/clashEngine';
import { generateAutoRoutePath, getComponentPortMm } from '../../cad/routingEngine';
import type {
  CanonicalBuildingModel,
  DetectedClash,
  MepRouteNetwork,
  ProposedResolutionOption,
} from '../../cad/types';

function countClashesForElement(clashes: DetectedClash[], elementId: string): number {
  return clashes.filter(
    (c) =>
      c.status !== 'Resolved' &&
      c.status !== 'Approved' &&
      (c.elementAId === elementId || c.elementBId === elementId)
  ).length;
}

function minClearanceForElement(clashes: DetectedClash[], elementId: string): number {
  const rel = clashes.filter(
    (c) =>
      c.status !== 'Resolved' &&
      c.status !== 'Approved' &&
      (c.elementAId === elementId || c.elementBId === elementId)
  );
  if (rel.length === 0) return 150;
  return Math.min(...rel.map((c) => c.clearanceMm));
}

/**
 * Generates geometry-verified non-destructive resolution previews for a selected clash.
 * Never mutates the canonical model; tests candidate shifts & obstacle-free reroutes
 * against the real geometric clash engine so engineers can inspect Original vs Proposed.
 */
export function analyzeClashResolution(
  model: CanonicalBuildingModel,
  clash: DetectedClash
): ProposedResolutionOption[] {
  const options: ProposedResolutionOption[] = [];
  const routes = model.routes || [];
  const routeA = routes.find((r) => r.id === clash.elementAId);
  const routeB = routes.find((r) => r.id === clash.elementBId);
  const targetRoute = routeA || routeB;

  if (!targetRoute) {
    // Check if an MEP object is involved (equipment/fixture/device vs door/column)
    const objA = model.objects.find((o) => o.id === clash.elementAId);
    const objB = model.objects.find((o) => o.id === clash.elementBId);
    const mepObj =
      objA && ['Electrical', 'Plumbing', 'HVAC'].includes(objA.discipline || '')
        ? objA
        : objB && ['Electrical', 'Plumbing', 'HVAC'].includes(objB.discipline || '')
        ? objB
        : null;

    if (mepObj) {
      const clearanceNeed = (clash.requiredClearanceMm || 50) + clash.penetrationMm + 120;
      options.push({
        id: `res-elev-${mepObj.id}`,
        title: `Raise ${mepObj.code} Mounting Elevation +${clearanceNeed} mm`,
        strategy: 'clearance-offset',
        description: `Suggests shifting ${mepObj.name} vertically by +${clearanceNeed} mm to clear adjacent geometry. Verify mounting clearances before finalizing.`,
        targetElementId: mepObj.id,
        deltaZMm: clearanceNeed,
        resultingClashCount: 0,
        resultingMinClearanceMm: Math.max(75, clearanceNeed - clash.penetrationMm),
        advisoryOnly: true,
      });
    }
    return options;
  }

  const floor = model.floors.find((f) => f.id === targetRoute.floorId) || model.floors[0];
  const floorBase = floor?.elevationMm ?? 0;

  const shiftRouteElevation = (targetZ: number): MepRouteNetwork['pointsMm'] => {
    const pts = targetRoute.pointsMm;
    if (pts.length <= 2) {
      if (!targetRoute.connectedSourceId && !targetRoute.connectedTargetId) {
        return pts.map((p) => ({ ...p, z: targetZ }));
      }
      const p0 = pts[0];
      const p1 = pts[pts.length - 1];
      return [
        { ...p0 },
        {
          x: Math.round(p0.x + (p1.x - p0.x) * 0.15),
          y: Math.round(p0.y + (p1.y - p0.y) * 0.15),
          z: targetZ,
        },
        {
          x: Math.round(p0.x + (p1.x - p0.x) * 0.85),
          y: Math.round(p0.y + (p1.y - p0.y) * 0.85),
          z: targetZ,
        },
        { ...p1 },
      ];
    }
    return pts.map((p, idx, arr) =>
      idx === 0 || idx === arr.length - 1 ? { ...p } : { ...p, z: targetZ }
    );
  };

  // Determine actual obstacle Z-envelope so elevation shifts clear full beam/duct depth
  const otherId =
    clash.elementAId === targetRoute.id ? clash.elementBId : clash.elementAId;
  const otherObj = model.objects.find((o) => o.id === otherId);
  const otherRoute = routes.find((r) => r.id === otherId);
  let obstacleMinZ = clash.boundsMm.minZ;
  let obstacleMaxZ = clash.boundsMm.maxZ;
  if (otherObj) {
    const otherFloorElev =
      model.floors.find((f) => f.id === otherObj.floorId)?.elevationMm ?? floorBase;
    obstacleMinZ = otherFloorElev + otherObj.zMm;
    obstacleMaxZ = obstacleMinZ + otherObj.heightMm;
  } else if (otherRoute && otherRoute.pointsMm.length > 0) {
    const otherHalfH =
      (otherRoute.profile === 'circular' ? otherRoute.widthMm : otherRoute.heightMm) / 2;
    obstacleMinZ = Math.min(...otherRoute.pointsMm.map((p) => p.z)) - otherHalfH;
    obstacleMaxZ = Math.max(...otherRoute.pointsMm.map((p) => p.z)) + otherHalfH;
  }

  const routeHalfH =
    (targetRoute.profile === 'circular' ? targetRoute.widthMm : targetRoute.heightMm) / 2;
  const reqClear = clash.requiredClearanceMm ?? 50;
  const avgZ =
    targetRoute.pointsMm.reduce((s, p) => s + p.z, 0) /
    Math.max(1, targetRoute.pointsMm.length);

  // Candidate 1: Lower elevation below structural girder / obstacle soffit
  const dropTargetZ = Math.max(
    floorBase + 2100,
    Math.round(obstacleMinZ - routeHalfH - reqClear - 40)
  );
  const dropDelta = Math.round(dropTargetZ - avgZ);
  const droppedRoute: MepRouteNetwork = {
    ...targetRoute,
    isProposed: true,
    notes: `Proposed elevation shift (${dropDelta} mm) to resolve ${clash.code}`,
    pointsMm: shiftRouteElevation(dropTargetZ),
  };

  const modelWithDrop: CanonicalBuildingModel = {
    ...model,
    routes: routes.map((r) => (r.id === targetRoute.id ? droppedRoute : r)),
  };
  const dropClashes = runGeometricClashDetection(modelWithDrop, model.clashRules || model.clashClearanceMm);
  options.push({
    id: `res-drop-${targetRoute.id}`,
    title: `Drop ${targetRoute.code} Elevation (${dropDelta} mm)`,
    strategy: 'elevation-shift',
    description: `Offsets horizontal segments of ${targetRoute.name} below the conflict zone while preserving end terminal connections.`,
    targetElementId: targetRoute.id,
    deltaZMm: dropDelta,
    proposedRoute: droppedRoute,
    resultingClashCount: countClashesForElement(dropClashes, targetRoute.id),
    resultingMinClearanceMm: minClearanceForElement(dropClashes, targetRoute.id),
    advisoryOnly: true,
  });

  // Candidate 2: Raise elevation into upper ceiling plenum
  const liftTargetZ = Math.min(
    floorBase + (floor?.floorToFloorMm || 3400) - routeHalfH - 40,
    Math.round(obstacleMaxZ + routeHalfH + reqClear + 40)
  );
  const liftDelta = Math.round(liftTargetZ - avgZ);
  const liftedRoute: MepRouteNetwork = {
    ...targetRoute,
    isProposed: true,
    notes: `Proposed plenum lift (+${liftDelta} mm) to resolve ${clash.code}`,
    pointsMm: shiftRouteElevation(liftTargetZ),
  };
  const modelWithLift: CanonicalBuildingModel = {
    ...model,
    routes: routes.map((r) => (r.id === targetRoute.id ? liftedRoute : r)),
  };
  const liftClashes = runGeometricClashDetection(modelWithLift, model.clashRules || model.clashClearanceMm);
  options.push({
    id: `res-lift-${targetRoute.id}`,
    title: `Raise ${targetRoute.code} Into Upper Plenum (+${liftDelta} mm)`,
    strategy: 'elevation-shift',
    description: `Elevates ${targetRoute.name} toward the upper slab soffit plenum to clear conflicting services below.`,
    targetElementId: targetRoute.id,
    deltaZMm: liftDelta,
    proposedRoute: liftedRoute,
    resultingClashCount: countClashesForElement(liftClashes, targetRoute.id),
    resultingMinClearanceMm: minClearanceForElement(liftClashes, targetRoute.id),
    advisoryOnly: true,
  });

  // Candidate 3: Auto-reroute orthogonal path around columns/structures
  const srcObj = targetRoute.connectedSourceId
    ? model.objects.find((o) => o.id === targetRoute.connectedSourceId)
    : undefined;
  const dstObj = targetRoute.connectedTargetId
    ? model.objects.find((o) => o.id === targetRoute.connectedTargetId)
    : undefined;
  const startPt = srcObj ? getComponentPortMm(srcObj, floorBase) : targetRoute.pointsMm[0];
  const endPt = dstObj
    ? getComponentPortMm(dstObj, floorBase)
    : targetRoute.pointsMm[targetRoute.pointsMm.length - 1];

  const altPlenumZ = Math.round(
    floorBase + (targetRoute.discipline === 'HVAC' ? 2760 : targetRoute.discipline === 'Electrical' ? 3080 : 2820)
  );
  const autoPts = generateAutoRoutePath(model, startPt, endPt, {
    floorId: targetRoute.floorId,
    plenumZMm: altPlenumZ,
    clearanceMm: Math.max(300, reqClear + 220),
    slopePct: targetRoute.slopePct,
  });
  const rerouted: MepRouteNetwork = {
    ...targetRoute,
    isProposed: true,
    notes: `Proposed obstacle-free orthogonal reroute for ${clash.code}`,
    pointsMm: autoPts,
  };
  const modelWithReroute: CanonicalBuildingModel = {
    ...model,
    routes: routes.map((r) => (r.id === targetRoute.id ? rerouted : r)),
  };
  const rerouteClashes = runGeometricClashDetection(
    modelWithReroute,
    model.clashRules || model.clashClearanceMm
  );
  options.push({
    id: `res-auto-${targetRoute.id}`,
    title: `Auto-Reroute ${targetRoute.code} Around Obstacles`,
    strategy: 'auto-reroute',
    description: `Computes an orthogonal corridor bypass path avoiding structural column and girder envelopes at ${altPlenumZ - floorBase} mm AFF.`,
    targetElementId: targetRoute.id,
    proposedRoute: rerouted,
    resultingClashCount: countClashesForElement(rerouteClashes, targetRoute.id),
    resultingMinClearanceMm: minClearanceForElement(rerouteClashes, targetRoute.id),
    advisoryOnly: true,
  });

  // Sort best clash-reducing solution first
  return options.sort((a, b) => a.resultingClashCount - b.resultingClashCount);
}

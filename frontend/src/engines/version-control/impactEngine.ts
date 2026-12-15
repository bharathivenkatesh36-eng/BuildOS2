import { runGeometricClashDetection } from '../../cad/clashEngine';
import { computeModelTakeoff } from '../../cad/takeoffEngine';
import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  DisciplineId,
  MepRouteNetwork,
} from '../../cad/types';
import { compareBuildingRevisions } from '../clash-detection/modelComparison';
import type {
  ChangeImpactAnalysis,
  DocumentRevisionRecord,
  ImpactItem,
  ReviewRole,
  RevisionDiffResult,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pointToSegmentDist2D(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-4) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function isObjectNearRoute(obj: BuildingObjectComponent, route: MepRouteNetwork, thresholdMm = 650): boolean {
  if (obj.floorId !== route.floorId) return false;
  for (let i = 0; i < route.pointsMm.length - 1; i++) {
    const a = route.pointsMm[i];
    const b = route.pointsMm[i + 1];
    const dXY = pointToSegmentDist2D({ x: obj.xMm, y: obj.yMm }, a, b);
    const halfReachXY = Math.max(obj.widthMm, obj.depthMm) / 2 + route.widthMm / 2 + thresholdMm;
    const minZ = Math.min(a.z, b.z) - route.heightMm / 2 - thresholdMm;
    const maxZ = Math.max(a.z, b.z) + route.heightMm / 2 + thresholdMm;
    if (dXY <= halfReachXY && obj.zMm + obj.heightMm >= minZ && obj.zMm <= maxZ) {
      return true;
    }
  }
  return false;
}

function disciplineToReviewRole(disc: DisciplineId): ReviewRole {
  switch (disc) {
    case 'Architecture':
      return 'Architect';
    case 'Structural':
      return 'Structural Engineer';
    case 'Electrical':
      return 'Electrical Engineer';
    case 'Plumbing':
      return 'Plumbing Engineer';
    case 'HVAC':
      return 'HVAC Engineer';
    case 'Interior':
      return 'Interior Designer';
  }
}

export function analyzeChangeImpact(
  baseModel: CanonicalBuildingModel,
  targetModel: CanonicalBuildingModel,
  diff: RevisionDiffResult,
  documents: DocumentRevisionRecord[] = []
): ChangeImpactAnalysis {
  const confirmedGeometricImpacts: ImpactItem[] = [];
  const inferredRisks: ImpactItem[] = [];
  const directlyModifiedIds = Array.from(new Set(diff.componentChanges.map((c) => c.id)));
  const potentiallyAffectedSet = new Set<string>();
  const affectedDisciplineSet = new Set<DisciplineId>(diff.summary.disciplinesAffected);

  // 1. Real 3D Clash Delta via Geometric Clash Engine
  const baseWithClashes: CanonicalBuildingModel = {
    ...baseModel,
    clashes: runGeometricClashDetection(baseModel),
  };
  const targetWithClashes: CanonicalBuildingModel = {
    ...targetModel,
    clashes: runGeometricClashDetection(targetModel),
  };
  const clashComparison = compareBuildingRevisions(
    baseWithClashes,
    targetWithClashes,
    diff.baseLabel,
    diff.targetLabel
  );

  const beforeTotal = baseWithClashes.clashes.length;
  const afterTotal = targetWithClashes.clashes.length;
  const beforeHard = baseWithClashes.clashes.filter((c) => c.severity === 'Hard Clash').length;
  const afterHard = targetWithClashes.clashes.filter((c) => c.severity === 'Hard Clash').length;

  if (clashComparison.newClashes.length > 0) {
    for (const nc of clashComparison.newClashes) {
      potentiallyAffectedSet.add(nc.elementAId);
      potentiallyAffectedSet.add(nc.elementBId);
      affectedDisciplineSet.add(nc.disciplineA);
      affectedDisciplineSet.add(nc.disciplineB);
    }
    confirmedGeometricImpacts.push({
      id: 'IMP-CLASH-NEW',
      basis: 'confirmed-geometry',
      discipline: clashComparison.newClashes[0].disciplineA,
      title: `${clashComparison.newClashes.length} new 3D geometric clash(es) introduced`,
      detail: clashComparison.newClashes
        .slice(0, 3)
        .map((c) => `${c.elementAName} vs ${c.elementBName} (${c.severity}, ${c.penetrationMm > 0 ? `${c.penetrationMm} mm penetration` : `${c.clearanceMm} mm clearance`})`)
        .join('; '),
      affectedIds: clashComparison.newClashes.flatMap((c) => [c.elementAId, c.elementBId]),
      severity: clashComparison.newClashes.some((c) => c.severity === 'Hard Clash') ? 'Critical' : 'High',
    });
  }

  if (clashComparison.resolvedClashes.length > 0) {
    confirmedGeometricImpacts.push({
      id: 'IMP-CLASH-RESOLVED',
      basis: 'confirmed-geometry',
      discipline: clashComparison.resolvedClashes[0].disciplineA,
      title: `${clashComparison.resolvedClashes.length} previously active 3D clash(es) resolved`,
      detail: clashComparison.resolvedClashes
        .slice(0, 3)
        .map((c) => `${c.elementAName} vs ${c.elementBName}`)
        .join('; '),
      affectedIds: clashComparison.resolvedClashes.flatMap((c) => [c.elementAId, c.elementBId]),
      severity: 'Low',
    });
  }

  // 2. Real QTO / BOQ Delta via computeModelTakeoff
  const qtoBase = computeModelTakeoff(baseModel);
  const qtoTarget = computeModelTakeoff(targetModel);
  const qtoDelta = {
    gfaSqMDelta: round2(qtoTarget.grossFloorAreaSqM - qtoBase.grossFloorAreaSqM),
    wallSurfaceSqMDelta: round2(qtoTarget.wallSurfaceAreaSqM - qtoBase.wallSurfaceAreaSqM),
    concreteVolumeM3Delta: round2(qtoTarget.concreteVolumeM3 - qtoBase.concreteVolumeM3),
    rebarWeightKgDelta: round2(qtoTarget.rebarWeightKg - qtoBase.rebarWeightKg),
    steelWeightTonsDelta: round2(qtoTarget.steelWeightTons - qtoBase.steelWeightTons),
    plumbingPipeMDelta: round2(qtoTarget.plumbingPipeM - qtoBase.plumbingPipeM),
    hvacDuctMDelta: round2(qtoTarget.hvacDuctLengthM - qtoBase.hvacDuctLengthM),
    electricalConduitMDelta: round2(
      qtoTarget.electricalConduitM +
        qtoTarget.cableTrayM -
        (qtoBase.electricalConduitM + qtoBase.cableTrayM)
    ),
    estimatedCostUsdDelta: Math.round(qtoTarget.totalEstimatedCostUsd - qtoBase.totalEstimatedCostUsd),
    hasUnitRateBasis: true,
  };

  if (
    Math.abs(qtoDelta.wallSurfaceSqMDelta) > 0.1 ||
    Math.abs(qtoDelta.concreteVolumeM3Delta) > 0.05 ||
    Math.abs(qtoDelta.steelWeightTonsDelta) > 0.01 ||
    Math.abs(qtoDelta.plumbingPipeMDelta) > 0.05 ||
    Math.abs(qtoDelta.hvacDuctMDelta) > 0.05 ||
    Math.abs(qtoDelta.electricalConduitMDelta) > 0.05
  ) {
    const parts: string[] = [];
    if (qtoDelta.wallSurfaceSqMDelta !== 0) parts.push(`Wall area ${qtoDelta.wallSurfaceSqMDelta > 0 ? '+' : ''}${qtoDelta.wallSurfaceSqMDelta} m²`);
    if (qtoDelta.concreteVolumeM3Delta !== 0) parts.push(`Concrete ${qtoDelta.concreteVolumeM3Delta > 0 ? '+' : ''}${qtoDelta.concreteVolumeM3Delta} m³`);
    if (qtoDelta.steelWeightTonsDelta !== 0) parts.push(`Steel ${qtoDelta.steelWeightTonsDelta > 0 ? '+' : ''}${qtoDelta.steelWeightTonsDelta} t`);
    if (qtoDelta.hvacDuctMDelta !== 0) parts.push(`HVAC duct ${qtoDelta.hvacDuctMDelta > 0 ? '+' : ''}${qtoDelta.hvacDuctMDelta} m`);
    if (qtoDelta.plumbingPipeMDelta !== 0) parts.push(`Plumbing pipe ${qtoDelta.plumbingPipeMDelta > 0 ? '+' : ''}${qtoDelta.plumbingPipeMDelta} m`);
    if (qtoDelta.electricalConduitMDelta !== 0) parts.push(`Electrical ${qtoDelta.electricalConduitMDelta > 0 ? '+' : ''}${qtoDelta.electricalConduitMDelta} m`);
    confirmedGeometricImpacts.push({
      id: 'IMP-QTO-DELTA',
      basis: 'confirmed-geometry',
      discipline: 'Architecture',
      title: 'Model quantity takeoff & BOQ schedule updated',
      detail: `${parts.join(' · ')}. Parametric BOQ delta: ${qtoDelta.estimatedCostUsdDelta >= 0 ? '+' : '-'}$${Math.abs(qtoDelta.estimatedCostUsdDelta).toLocaleString()} (based on active model unit-rate schedules).`,
      affectedIds: directlyModifiedIds.slice(0, 6),
      severity: Math.abs(qtoDelta.estimatedCostUsdDelta) > 15000 ? 'Moderate' : 'Low',
    });
  }

  // 3. Structural Changes → MEP Route Proximity & Framing Continuity
  const structuralChanges = diff.componentChanges.filter((c) => c.discipline === 'Structural');
  if (structuralChanges.length > 0) {
    for (const sc of structuralChanges) {
      const obj = targetModel.objects.find((o) => o.id === sc.id) || baseModel.objects.find((o) => o.id === sc.id);
      if (obj) {
        const nearbyRoutes = (targetModel.routes || []).filter((r) => isObjectNearRoute(obj, r, 750));
        if (nearbyRoutes.length > 0) {
          nearbyRoutes.forEach((r) => {
            potentiallyAffectedSet.add(r.id);
            affectedDisciplineSet.add(r.discipline);
          });
          confirmedGeometricImpacts.push({
            id: `IMP-STR-MEP-${sc.id}`,
            basis: 'confirmed-geometry',
            discipline: nearbyRoutes[0].discipline,
            title: `Structural member ${sc.code} change sits within 750 mm of ${nearbyRoutes.length} MEP route(s)`,
            detail: `Modified ${sc.name} is adjacent to ${nearbyRoutes.map((r) => `${r.code} (${r.systemType})`).join(', ')}. Verify ceiling plenum clearance.`,
            affectedIds: [sc.id, ...nearbyRoutes.map((r) => r.id)],
            severity: 'High',
          });
        }
      }
      const wall = targetModel.walls.find((w) => w.id === sc.id) || baseModel.walls.find((w) => w.id === sc.id);
      if (wall && (wall.structuralRole === 'Load-Bearing' || wall.structuralRole === 'Shear Core')) {
        inferredRisks.push({
          id: `RISK-STR-WALL-${sc.id}`,
          basis: 'inferred-risk',
          discipline: 'Structural',
          title: `${wall.structuralRole} element ${sc.code} modified`,
          detail: 'Load path, lateral shear diaphragm, or transfer girder sizing should be verified by Structural Engineer before SHARED/PUBLISHED sign-off.',
          affectedIds: [sc.id],
          severity: 'High',
        });
      }
    }
  }

  // 4. Wall Changes → Hosted Openings, Rooms & Interior
  const wallChanges = diff.componentChanges.filter((c) => c.entityType === 'wall');
  for (const wc of wallChanges) {
    const hostedOpenings = targetModel.openings
      .concat(baseModel.openings)
      .filter((o) => o.hostWallId === wc.id);
    if (hostedOpenings.length > 0) {
      const uniq = Array.from(new Set(hostedOpenings.map((o) => o.id)));
      uniq.forEach((id) => potentiallyAffectedSet.add(id));
      confirmedGeometricImpacts.push({
        id: `IMP-WALL-OPENINGS-${wc.id}`,
        basis: 'confirmed-geometry',
        discipline: 'Architecture',
        title: `Wall ${wc.code} hosts ${uniq.length} door/window opening(s)`,
        detail: `Changes to ${wc.name} affect hosted openings: ${Array.from(new Set(hostedOpenings.map((o) => o.code))).join(', ')}.`,
        affectedIds: [wc.id, ...uniq],
        severity: wc.changeKind === 'removed' ? 'High' : 'Moderate',
      });
    }

    const baseWall = baseModel.walls.find((w) => w.id === wc.id);
    if (wc.changeKind === 'removed' && baseWall?.structuralRole === 'Load-Bearing') {
      affectedDisciplineSet.add('Structural');
      inferredRisks.push({
        id: `RISK-REM-LB-${wc.id}`,
        basis: 'inferred-risk',
        discipline: 'Structural',
        title: `Removal of Load-Bearing Wall ${wc.code}`,
        detail: 'Removing a load-bearing wall requires confirming header/transfer beam capacity above.',
        affectedIds: [wc.id],
        severity: 'Critical',
      });
    }
  }

  // 5. Room Boundary & Finish Changes
  const roomBoundaryRels = diff.relationshipChanges.filter((r) => r.kind === 'room-boundary');
  if (roomBoundaryRels.length > 0) {
    affectedDisciplineSet.add('HVAC');
    affectedDisciplineSet.add('Interior');
    confirmedGeometricImpacts.push({
      id: 'IMP-ROOM-BOUNDARY',
      basis: 'confirmed-geometry',
      discipline: 'Architecture',
      title: `${roomBoundaryRels.length} room area / boundary change(s) detected`,
      detail: roomBoundaryRels.slice(0, 3).map((r) => r.summary).join(' '),
      affectedIds: roomBoundaryRels.flatMap((r) => r.affectedIds),
      severity: 'Moderate',
    });
    inferredRisks.push({
      id: 'RISK-ROOM-HVAC-INT',
      basis: 'inferred-risk',
      discipline: 'HVAC',
      title: 'Room geometry changes may affect HVAC CFM zoning & lighting layout',
      detail: 'Verify supply/return diffuser throw, daylighting ratios, and flooring takeoff schedules for modified room polygons.',
      affectedIds: roomBoundaryRels.flatMap((r) => r.affectedIds),
      severity: 'Moderate',
    });
  }

  // 6. Material Changes → Schedule & Spec Coordination
  const materialChanges = diff.componentChanges.filter((c) => c.materialChanged);
  if (materialChanges.length > 0) {
    affectedDisciplineSet.add('Interior');
    confirmedGeometricImpacts.push({
      id: 'IMP-MATERIAL-DELTA',
      basis: 'confirmed-geometry',
      discipline: 'Interior',
      title: `${materialChanges.length} component(s) have updated material specifications`,
      detail: materialChanges
        .slice(0, 4)
        .map((c) => `${c.code} (${c.name})`)
        .join(', '),
      affectedIds: materialChanges.map((c) => c.id),
      severity: 'Low',
    });
    inferredRisks.push({
      id: 'RISK-SPEC-SUBMITTAL',
      basis: 'inferred-risk',
      discipline: 'Interior',
      title: 'Finish & assembly submittals require schedule re-issue',
      detail: 'Update Material Schedule and Interior Finish Sheets so procurement matches the current BIM model.',
      affectedIds: materialChanges.map((c) => c.id),
      severity: 'Low',
    });
  }

  // 7. System Connection Changes
  const sysRels = diff.relationshipChanges.filter((r) => r.kind === 'system-connection');
  if (sysRels.length > 0) {
    sysRels.forEach((r) => r.affectedIds.forEach((id) => potentiallyAffectedSet.add(id)));
    confirmedGeometricImpacts.push({
      id: 'IMP-SYS-CONN',
      basis: 'confirmed-geometry',
      discipline: sysRels[0].discipline,
      title: `${sysRels.length} MEP system connectivity edge(s) modified`,
      detail: sysRels.slice(0, 3).map((r) => r.summary).join(' '),
      affectedIds: sysRels.flatMap((r) => r.affectedIds),
      severity: 'Moderate',
    });
  }

  // 8. Affected Drawings / Documents
  const affectedDocumentIds = documents
    .filter(
      (doc) =>
        affectedDisciplineSet.has(doc.discipline) ||
        doc.category === 'Material Schedule' ||
        doc.category === 'Quantity Schedule'
    )
    .map((doc) => doc.id);

  // Remove direct IDs from potentiallyAffectedSet so sets are clean
  directlyModifiedIds.forEach((id) => potentiallyAffectedSet.delete(id));
  const potentiallyAffectedIds = Array.from(potentiallyAffectedSet);

  const affectedDisciplines = Array.from(affectedDisciplineSet);
  const roleSet = new Set<ReviewRole>(affectedDisciplines.map(disciplineToReviewRole));
  if (diff.summary.totalChanges > 0) {
    roleSet.add('BIM Coordinator');
  }
  const requiredReviewRoles = Array.from(roleSet);

  const allSeverities = [
    ...confirmedGeometricImpacts.map((i) => i.severity),
    ...inferredRisks.map((i) => i.severity),
  ];
  const overallSeverity: ChangeImpactAnalysis['overallSeverity'] = allSeverities.includes('Critical')
    ? 'Critical'
    : allSeverities.includes('High')
      ? 'High'
      : allSeverities.includes('Moderate')
        ? 'Moderate'
        : 'Low';

  return {
    confirmedGeometricImpacts,
    inferredRisks,
    directlyModifiedIds,
    potentiallyAffectedIds,
    affectedDisciplines,
    affectedDocumentIds,
    clashDelta: {
      beforeTotal,
      afterTotal,
      beforeHard,
      afterHard,
      newClashes: clashComparison.newClashes,
      resolvedClashes: clashComparison.resolvedClashes,
    },
    qtoDelta,
    requiredReviewRoles,
    overallSeverity,
  };
}

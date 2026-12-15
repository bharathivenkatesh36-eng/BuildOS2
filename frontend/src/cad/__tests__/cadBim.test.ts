import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { runGeometricClashDetection } from '../clashEngine';
import {
  applyAngleConstraint,
  clampOpeningsForWall,
  computePolygonAreaSqM,
  detectEnclosedRooms,
  findBestSnap,
  findHostWallAtPoint,
  joinTwoWallsAtIntersection,
  offsetWallSegment,
  splitWallAtPoint,
  wallAngleDeg,
  wallLengthMm,
} from '../geometry';
import {
  computeRouteLengthMm,
  generateAutoRoutePath,
  getRouteFittings,
  traceSystemGraph,
} from '../routingEngine';
import { createEmptyBuildingModel, createSampleBuildingModel } from '../sampleModels';
import { hydrateModel, useBuildingStore } from '../store';
import { computeModelTakeoff } from '../takeoffEngine';
import {
  buildObjectMeshGroup,
  buildOpeningMeshGroup,
  buildWallMeshGroup,
  cadMmToWorldVec,
  resolveWalkthroughMovement,
} from '../threeEngine';

describe('BUILDOS Canonical 2D CAD & 3D BIM Engine', () => {
  beforeEach(() => {
    const store = useBuildingStore.getState();
    store.ensureProjectModel('TEST-PRJ', 'Test Architectural Studio', { isEmptyModel: false });
  });

  it('computes accurate wall length, angle, offset, join, and split with opening re-hosting', () => {
    const model = createSampleBuildingModel('TEST-GEOM', 'Geom House', 'metric');
    const wall = model.walls.find((w) => w.id === 'W-104')!;
    expect(wallLengthMm(wall)).toBe(14800);
    expect(wallAngleDeg(wall)).toBe(0);

    // Offset wall perpendicular by 1000mm
    const off = offsetWallSegment(wall, 1000, 'W-OFF', 'W-OFF');
    expect(wallLengthMm(off)).toBe(14800);
    expect(Math.abs(off.startMm.y - wall.startMm.y)).toBe(1000);

    // Split W-104 (0..14800, y=9600) at midpoint x=7400 and verify D-101 (offset 9400) re-hosts onto wallB
    const splitRes = splitWallAtPoint(wall, { x: 7400, y: 9600 }, model.openings, 'W-104B', 'W-104B');
    expect(splitRes).not.toBeNull();
    expect(wallLengthMm(splitRes!.wallA)).toBe(7400);
    expect(wallLengthMm(splitRes!.wallB)).toBe(7400);
    const rehostedDoor = splitRes!.updatedOpenings.find((o) => o.id === 'D-101');
    expect(rehostedDoor?.hostWallId).toBe('W-104B');
    expect(rehostedDoor?.offsetAlongWallMm).toBe(2000);

    // Join two perpendicular walls cleanly
    const wA = { ...wall, startMm: { x: 0, y: 0 }, endMm: { x: 4000, y: 0 } };
    const wB = { ...wall, id: 'W-B', startMm: { x: 5000, y: 2000 }, endMm: { x: 5000, y: 5000 } };
    const joined = joinTwoWallsAtIntersection(wA, wB);
    expect(joined).not.toBeNull();
    expect(joined![0].endMm).toEqual({ x: 5000, y: 0 });
    expect(joined![1].startMm).toEqual({ x: 5000, y: 0 });
  });

  it('snaps accurately to endpoints, midpoints, intersections, grid, and 45/90 angle constraints', () => {
    const model = createSampleBuildingModel('TEST-SNAP', 'Snap House', 'metric');
    const l1Walls = model.walls.filter((w) => w.floorId === 'fl-1');

    // Endpoint snap near (6200, 4800)
    const ep = findBestSnap({ x: 6260, y: 4770 }, l1Walls, 500, {
      snapEnabled: true,
      gridSnapEnabled: true,
      snapRadiusMm: 300,
    });
    expect(ep.snapType).toBe('endpoint');
    expect(ep.pointMm).toEqual({ x: 6200, y: 4800 });

    // Midpoint snap along North wall (0..14800, y=0) near x=7420, y=40
    const mid = findBestSnap({ x: 7420, y: 40 }, l1Walls, 500, {
      snapEnabled: true,
      gridSnapEnabled: false,
      snapRadiusMm: 300,
    });
    expect(mid.snapType).toBe('midpoint');
    expect(mid.pointMm).toEqual({ x: 7400, y: 0 });

    // Grid snap when away from wall endpoints/midpoints
    const grid = findBestSnap({ x: 3120, y: 2410 }, l1Walls, 500, {
      snapEnabled: true,
      gridSnapEnabled: true,
      snapRadiusMm: 200,
    });
    expect(grid.snapType).toBe('grid');
    expect(grid.pointMm).toEqual({ x: 3000, y: 2500 });

    // 45/90 angle constraint
    const constrained = applyAngleConstraint({ x: 1000, y: 1000 }, { x: 3000, y: 1120 }, 45);
    expect(constrained.y).toBe(1000);
    expect(constrained.x).toBeGreaterThan(2990);
  });

  it('detects enclosed rooms and calculates exact architectural m² areas dynamically', () => {
    const empty = createEmptyBuildingModel('TEST-ROOM', 'Room Test', 'metric');
    const baseWall = createSampleBuildingModel('TMP', 'Tmp', 'metric').walls[0];
    // Create a 5000mm x 4000mm enclosed rectangle (20.0 m²)
    const rectWalls = [
      { ...baseWall, id: 'W1', floorId: 'fl-1', startMm: { x: 0, y: 0 }, endMm: { x: 5000, y: 0 } },
      { ...baseWall, id: 'W2', floorId: 'fl-1', startMm: { x: 5000, y: 0 }, endMm: { x: 5000, y: 4000 } },
      { ...baseWall, id: 'W3', floorId: 'fl-1', startMm: { x: 5000, y: 4000 }, endMm: { x: 0, y: 4000 } },
      { ...baseWall, id: 'W4', floorId: 'fl-1', startMm: { x: 0, y: 4000 }, endMm: { x: 0, y: 0 } },
    ];
    const rooms = detectEnclosedRooms(rectWalls, 'fl-1', empty.rooms, 3400);
    expect(rooms.length).toBe(1);
    expect(rooms[0].areaSqM).toBeCloseTo(20.0, 2);
    expect(computePolygonAreaSqM(rooms[0].polygonMm)).toBeCloseTo(20.0, 2);

    // Check sample building Level 01 rooms (6.2x9.6=59.52 + 8.6x4.8=41.28 + 8.6x4.8=41.28 = 142.08 m²)
    const sample = createSampleBuildingModel('TEST-SAMPLE', 'Sample', 'metric');
    const fl1Rooms = sample.rooms.filter((r) => r.floorId === 'fl-1');
    expect(fl1Rooms.length).toBe(3);
    const totalArea = fl1Rooms.reduce((sum, r) => sum + r.areaSqM, 0);
    expect(totalArea).toBeCloseTo(142.08, 1);
  });

  it('hosts doors/windows on walls and builds extruded Three.js BIM wall cutouts and composite objects', () => {
    const model = createSampleBuildingModel('TEST-3D', '3D BIM', 'metric');
    const southWall = model.walls.find((w) => w.id === 'W-104')!;
    const fl1Walls = model.walls.filter((w) => w.floorId === 'fl-1');
    const hit = findHostWallAtPoint({ x: 7400, y: 9540 }, fl1Walls, 1050, 450);
    expect(hit?.hostWallId).toBe('W-104');

    const hosted = clampOpeningsForWall(
      southWall,
      model.openings.filter((o) => o.hostWallId === southWall.id)
    );
    expect(hosted.length).toBeGreaterThanOrEqual(2);

    const mat = new THREE.MeshStandardMaterial();
    const wallGroup = buildWallMeshGroup(southWall, hosted, mat, 0);
    expect(wallGroup.children.length).toBe(1);
    const mesh = wallGroup.children[0] as THREE.Mesh;
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox!;
    expect(bb.max.x - bb.min.x).toBeGreaterThan(14.5);
    expect(bb.max.y - bb.min.y).toBeGreaterThan(3.0);

    // Verify opening frame/leaf/glass and stair composite build cleanly
    const door = hosted.find((o) => o.kind === 'door')!;
    const doorGroup = buildOpeningMeshGroup(door, southWall, mat, mat, 0);
    expect(doorGroup.children.length).toBeGreaterThanOrEqual(4);

    const stair = model.objects.find((o) => o.kind === 'stair')!;
    const stairGroup = buildObjectMeshGroup(stair, mat, mat, 0);
    expect(stairGroup.children.length).toBeGreaterThanOrEqual(10);
    mat.dispose();
  });

  it('supports command Undo/Redo, 2D<->3D synchronized mutations, and persistence flushing', () => {
    const store = useBuildingStore.getState();
    store.ensureProjectModel('TEST-SYNC', 'Sync Residence', { isEmptyModel: true });

    const beforeCount = store.getActiveModel().walls.length;
    const w1 = store.addWall({ x: 0, y: 0 }, { x: 4000, y: 0 });
    expect(w1).not.toBeNull();
    expect(store.getActiveModel().walls.length).toBe(beforeCount + 1);
    expect(store.canUndo()).toBe(true);

    // Update wall material & verify
    store.updateWall(w1!.id, { materialId: 'brick', thicknessMm: 300 });
    expect(store.getActiveModel().walls.find((w) => w.id === w1!.id)?.materialId).toBe('brick');

    // Undo material update -> back to travertine
    store.undo();
    expect(store.getActiveModel().walls.find((w) => w.id === w1!.id)?.materialId).toBe('travertine');

    // Redo material update -> brick again
    store.redo();
    expect(store.getActiveModel().walls.find((w) => w.id === w1!.id)?.materialId).toBe('brick');

    // Flush persistence does not throw
    expect(() => store.flushPersistence()).not.toThrow();
  });

  it('blocks walkthrough movement against solid walls while permitting doorway pass-through', () => {
    const model = createSampleBuildingModel('TEST-WALK', 'Walkthrough Test', 'metric');
    // Solid section of W-104 at x = 2500 mm (away from D-101 & WN-101)
    const solidBefore = cadMmToWorldVec({ x: 2500, y: 9200 }, 0);
    solidBefore.y = 1.65;
    const solidAttempt = cadMmToWorldVec({ x: 2500, y: 9600 }, 0);
    solidAttempt.y = 1.65;
    const resolvedSolid = resolveWalkthroughMovement(solidBefore, solidAttempt, model, 1.65, 0.35);
    expect(Math.abs(resolvedSolid.z - solidAttempt.z)).toBeGreaterThan(0.35);

    // Door D-101 on W-104 spans offset 9400..10800 (center x = 10100 mm)
    const doorBefore = cadMmToWorldVec({ x: 10100, y: 9200 }, 0);
    doorBefore.y = 1.65;
    const doorAttempt = cadMmToWorldVec({ x: 10100, y: 9600 }, 0);
    doorAttempt.y = 1.65;
    const resolvedDoor = resolveWalkthroughMovement(doorBefore, doorAttempt, model, 1.65, 0.35);
    expect(resolvedDoor.z).toBeCloseTo(doorAttempt.z, 2);
  });

  it('hydrates legacy models and preserves 6-discipline sample integrity (gridAxes, footings, rebar, routes, connections)', () => {
    const sample = createSampleBuildingModel('TEST-6D', 'Six Discipline Residence', 'metric');
    expect(sample.gridAxes.length).toBeGreaterThanOrEqual(6);
    expect(sample.objects.some((o) => o.kind === 'footing')).toBe(true);
    expect(sample.objects.some((o) => o.structuralProps?.rebarSpec)).toBe(true);
    expect(sample.routes.length).toBeGreaterThanOrEqual(4);
    expect(sample.connections.length).toBeGreaterThanOrEqual(3);

    // Simulate legacy model missing new fields
    const legacy = { ...sample } as Record<string, unknown>;
    delete legacy.gridAxes;
    delete legacy.routes;
    delete legacy.connections;
    delete legacy.clashes;
    const hydrated = hydrateModel(legacy as unknown as typeof sample);
    expect(hydrated.gridAxes.length).toBeGreaterThanOrEqual(6);
    expect(hydrated.routes).toEqual([]);
    expect(hydrated.connections).toEqual([]);
    expect(hydrated.clashes).toEqual([]);
  });

  it('generates obstacle-avoiding MEP paths, computes lengths/fittings, and traces connection graphs', () => {
    const model = createSampleBuildingModel('TEST-ROUTE', 'Route House', 'metric');
    const col = model.objects.find((o) => o.kind === 'column')!;
    // Route directly across column center in plenum -> must detour around column AABB
    const path = generateAutoRoutePath(
      model,
      { x: col.xMm - 2000, y: col.yMm, z: 1200 },
      { x: col.xMm + 2000, y: col.yMm, z: 1200 },
      { floorId: col.floorId, plenumZMm: col.zMm + 2400, clearanceMm: 300 }
    );
    expect(path.length).toBeGreaterThanOrEqual(4);
    const hitsCol = path.some(
      (p) =>
        Math.abs(p.x - col.xMm) < col.widthMm / 2 &&
        Math.abs(p.y - col.yMm) < col.depthMm / 2 &&
        p.z >= col.zMm + 2000
    );
    expect(hitsCol).toBe(false);

    const sampleRoute = model.routes[0];
    expect(computeRouteLengthMm(sampleRoute)).toBeGreaterThan(2000);
    expect(getRouteFittings(sampleRoute).length).toBeGreaterThanOrEqual(1);

    const trace = traceSystemGraph(model, model.connections[0].fromId);
    expect(trace.downstream.length).toBeGreaterThanOrEqual(1);
    expect(trace.connectedNodeIds.length).toBeGreaterThanOrEqual(2);
  });

  it('runs real 3D AABB clash detection, preserves Approved/Resolved overrides, and updates live takeoff on edits', () => {
    const store = useBuildingStore.getState();
    store.ensureProjectModel('TEST-CLASH-QTO', 'Coordination Test', { isEmptyModel: false });
    const initialTakeoff = computeModelTakeoff(store.getActiveModel());

    // Inject a pipe intentionally passing directly through structural beam
    const beam = store.getActiveModel().objects.find((o) => o.kind === 'beam')!;
    const collidingPipe = store.addRoute({
      name: 'Test Colliding Pipe',
      discipline: 'Plumbing',
      systemType: 'cold-water',
      floorId: beam.floorId,
      layerId: 'plumbing',
      profile: 'circular',
      widthMm: 100,
      heightMm: 100,
      slopePct: 0,
      flowDirection: 'forward',
      materialId: 'metal',
      phaseId: 'phase-4-mep',
      pointsMm: [
        { x: beam.xMm, y: beam.yMm - 2000, z: beam.zMm + beam.heightMm / 2 },
        { x: beam.xMm, y: beam.yMm + 2000, z: beam.zMm + beam.heightMm / 2 },
      ],
    });

    const clashes = store.runClashCheck(50);
    const beamClash = clashes.find(
      (c) =>
        (c.elementAId === collidingPipe.id && c.elementBId === beam.id) ||
        (c.elementBId === collidingPipe.id && c.elementAId === beam.id)
    );
    expect(beamClash).toBeDefined();
    expect(beamClash!.severity).toBe('Hard Clash');

    // Approve & re-run clash check -> Approved status must persist
    store.updateClashStatus(beamClash!.id, 'Approved', 'Core sleeve approved');
    const rerun = store.runClashCheck(50);
    expect(rerun.find((c) => c.id === beamClash!.id)?.status).toBe('Approved');

    // Add a concrete footing and verify live takeoff quantities & cost increase
    store.addObject({
      kind: 'footing',
      name: 'Extra Pad Footing',
      discipline: 'Structural',
      layerId: 'structure',
      xMm: 2500,
      yMm: 2500,
      zMm: -900,
      widthMm: 1800,
      depthMm: 1800,
      heightMm: 600,
      rotationDeg: 0,
      materialId: 'concrete',
      phaseId: 'phase-1-substructure',
      structuralProps: {
        concreteGrade: 'C35',
        rebarSpec: {
          mainBarDiaMm: 16,
          mainBarCount: 8,
          stirrupDiaMm: 10,
          stirrupSpacingMm: 150,
          coverMm: 45,
          showRebar: true,
        },
      },
    });
    const nextTakeoff = computeModelTakeoff(store.getActiveModel());
    expect(nextTakeoff.concreteVolumeM3).toBeGreaterThan(initialTakeoff.concreteVolumeM3);
    expect(nextTakeoff.plumbingPipeM).toBeGreaterThan(initialTakeoff.plumbingPipeM);
    expect(nextTakeoff.totalEstimatedCostUsd).toBeGreaterThan(initialTakeoff.totalEstimatedCostUsd);
  });

  it('validates all 10 real-world BIM clash scenarios, intentional contact suppression, rules, resolution verification, comparison, and report generation', async () => {
    const { runGeometricClashDetectionWithSummary } = await import('../clashEngine');
    const { createClashRulePreset, makePairKey } = await import('../../engines/clash-detection/clashRules');
    const { analyzeClashResolution } = await import('../../engines/clash-detection/resolutionEngine');
    const { compareBuildingRevisions } = await import('../../engines/clash-detection/modelComparison');
    const { buildClashReportDocument } = await import('../../services/reportService');

    const empty = createEmptyBuildingModel('TEST-10-CLASH', 'Clash Matrix Suite', 'metric');
    const baseModel = createSampleBuildingModel('TMP-BASE', 'Tmp', 'metric');
    const beam = { ...baseModel.objects.find((o) => o.kind === 'beam')!, id: 'BM-1', xMm: 5000, yMm: 5000, zMm: 2700, widthMm: 3000, depthMm: 300, heightMm: 450, rotationDeg: 0 };
    const col = { ...baseModel.objects.find((o) => o.kind === 'column')!, id: 'COL-1', xMm: 9000, yMm: 5000, zMm: 0, widthMm: 400, depthMm: 400, heightMm: 3200, rotationDeg: 0 };
    const slab = { ...baseModel.objects.find((o) => o.kind === 'slab')!, id: 'SLB-1', xMm: 5000, yMm: 9000, zMm: 2900, widthMm: 3000, depthMm: 3000, heightMm: 250, rotationDeg: 0 };

    // Scenario 1: Pipe intersects Beam (Hard Clash)
    const pipeHitBeam = {
      id: 'RT-PIPE-BEAM', code: 'RT-PB', name: 'Cold Water Main', discipline: 'Plumbing' as const,
      systemType: 'cold-water' as const, floorId: 'fl-1', layerId: 'plumbing' as const,
      profile: 'circular' as const, widthMm: 100, heightMm: 100, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      pointsMm: [{ x: 5000, y: 4000, z: 2900 }, { x: 5000, y: 6000, z: 2900 }],
    };

    // Scenario 2: Duct intersects Column (Hard Clash)
    const ductHitCol = {
      id: 'RT-DUCT-COL', code: 'RT-DC', name: 'Supply Duct 400x250', discipline: 'HVAC' as const,
      systemType: 'supply-duct' as const, floorId: 'fl-1', layerId: 'hvac' as const,
      profile: 'rectangular' as const, widthMm: 400, heightMm: 250, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      pointsMm: [{ x: 8000, y: 5000, z: 2600 }, { x: 10000, y: 5000, z: 2600 }],
    };

    // Scenario 3: Conduit intersects Slab (Hard Clash)
    const conduitHitSlab = {
      id: 'RT-COND-SLAB', code: 'RT-CS', name: 'Power Conduit', discipline: 'Electrical' as const,
      systemType: 'conduit' as const, floorId: 'fl-1', layerId: 'electrical' as const,
      profile: 'circular' as const, widthMm: 60, heightMm: 60, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      pointsMm: [{ x: 5000, y: 8000, z: 3000 }, { x: 5000, y: 10000, z: 3000 }],
    };

    // Scenario 4: Cable tray intersects Duct (Hard Clash)
    const trayHitDuct = {
      id: 'RT-TRAY-DUCT', code: 'RT-TD', name: 'Main Cable Tray', discipline: 'Electrical' as const,
      systemType: 'cable-tray' as const, floorId: 'fl-1', layerId: 'electrical' as const,
      profile: 'rectangular' as const, widthMm: 300, heightMm: 80, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      pointsMm: [{ x: 8300, y: 4200, z: 2600 }, { x: 8300, y: 5800, z: 2600 }],
    };

    // Scenario 5: Insufficient clearance between parallel pipe and beam (Clearance Issue: gap 20mm < 50mm)
    const pipeNearBeam = {
      id: 'RT-PIPE-CLEAR', code: 'RT-PC', name: 'Hot Water Parallel', discipline: 'Plumbing' as const,
      systemType: 'hot-water' as const, floorId: 'fl-1', layerId: 'plumbing' as const,
      profile: 'circular' as const, widthMm: 60, heightMm: 60, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      // Beam bottom is z=2700; pipe radius 30; top at 2680 => gap = 20mm (<50mm tolerance)
      pointsMm: [{ x: 4000, y: 5000, z: 2650 }, { x: 6000, y: 5000, z: 2650 }],
    };

    // Scenario 6: Connected source terminal touching pipe -> NOT flagged
    const pipeTargetEquip = {
      ...baseModel.objects.find((o) => o.kind === 'plumbing-fixture')!,
      id: 'EQ-PUMP', xMm: 2000, yMm: 2000, zMm: 2000, widthMm: 400, depthMm: 400, heightMm: 400, rotationDeg: 0,
    };
    const pipeConnected = {
      id: 'RT-CONN', code: 'RT-CN', name: 'Connected Pump Branch', discipline: 'Plumbing' as const,
      systemType: 'cold-water' as const, floorId: 'fl-1', layerId: 'plumbing' as const,
      profile: 'circular' as const, widthMm: 50, heightMm: 50, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      connectedSourceId: 'EQ-PUMP',
      pointsMm: [{ x: 2000, y: 2000, z: 2200 }, { x: 2000, y: 2800, z: 2200 }],
    };

    // Scenario 7: Unrelated faraway pipe with plenty of clearance -> NOT flagged
    const farPipe = {
      id: 'RT-FAR', code: 'RT-FAR', name: 'Far Yard Pipe', discipline: 'Plumbing' as const,
      systemType: 'cold-water' as const, floorId: 'fl-1', layerId: 'plumbing' as const,
      profile: 'circular' as const, widthMm: 50, heightMm: 50, slopePct: 0, flowDirection: 'forward' as const,
      materialId: 'metal' as const, phaseId: 'phase-4-mep' as const, visible: true, locked: false,
      pointsMm: [{ x: 18000, y: 18000, z: 1200 }, { x: 20000, y: 18000, z: 1200 }],
    };

    const scenarioModel = {
      ...empty,
      walls: [],
      openings: [],
      rooms: [],
      objects: [beam, col, slab, pipeTargetEquip],
      routes: [pipeHitBeam, ductHitCol, conduitHitSlab, trayHitDuct, pipeNearBeam, pipeConnected, farPipe],
    };

    const { clashes, summary } = runGeometricClashDetectionWithSummary(scenarioModel, 50);
    expect(summary.candidateCount).toBeGreaterThanOrEqual(11);

    const hasPair = (a: string, b: string, sev?: 'Hard Clash' | 'Clearance Issue') =>
      clashes.some(
        (c) =>
          ((c.elementAId === a && c.elementBId === b) || (c.elementAId === b && c.elementBId === a)) &&
          (!sev || c.severity === sev)
      );

    expect(hasPair('RT-PIPE-BEAM', 'BM-1', 'Hard Clash')).toBe(true);
    expect(hasPair('RT-DUCT-COL', 'COL-1', 'Hard Clash')).toBe(true);
    expect(hasPair('RT-COND-SLAB', 'SLB-1', 'Hard Clash')).toBe(true);
    expect(hasPair('RT-TRAY-DUCT', 'RT-DUCT-COL', 'Hard Clash')).toBe(true);
    expect(hasPair('RT-PIPE-CLEAR', 'BM-1', 'Clearance Issue')).toBe(true);
    expect(hasPair('RT-CONN', 'EQ-PUMP')).toBe(false); // intentional connection suppressed
    expect(clashes.some((c) => c.elementAId === 'RT-FAR' || c.elementBId === 'RT-FAR')).toBe(false);

    // Scenario 8: Excluded component OR disabled rule pair -> NOT flagged
    const rulesWithExclusion = createClashRulePreset('full-6-discipline', 50);
    rulesWithExclusion.excludedElementIds = ['RT-COND-SLAB'];
    rulesWithExclusion.enabledPairs[makePairKey('Electrical', 'HVAC')] = false;
    const { clashes: filteredByRules } = runGeometricClashDetectionWithSummary(scenarioModel, rulesWithExclusion);
    expect(filteredByRules.some((c) => c.elementAId === 'RT-COND-SLAB' || c.elementBId === 'RT-COND-SLAB')).toBe(false);
    expect(filteredByRules.some((c) => (c.elementAId === 'RT-TRAY-DUCT' && c.elementBId === 'RT-DUCT-COL') || (c.elementBId === 'RT-TRAY-DUCT' && c.elementAId === 'RT-DUCT-COL'))).toBe(false);

    // Scenario 9: Resolution engine produces a geometry-verified clean option & clash disappears after applying
    const pipeBeamClash = clashes.find(
      (c) => (c.elementAId === 'RT-PIPE-BEAM' && c.elementBId === 'BM-1') || (c.elementBId === 'RT-PIPE-BEAM' && c.elementAId === 'BM-1')
    )!;
    expect(pipeBeamClash.overlapVolumeCm3).toBeGreaterThan(0);
    const options = analyzeClashResolution(scenarioModel, pipeBeamClash);
    expect(options.length).toBeGreaterThanOrEqual(1);
    const cleanOpt = options.find((o) => o.resultingClashCount === 0 && o.proposedRoute);
    expect(cleanOpt).toBeDefined();

    const fixedModel = {
      ...scenarioModel,
      routes: scenarioModel.routes.map((r) => (r.id === cleanOpt!.proposedRoute!.id ? cleanOpt!.proposedRoute! : r)),
    };
    const afterFix = runGeometricClashDetection(fixedModel, 50);
    expect(
      afterFix.some(
        (c) => (c.elementAId === 'RT-PIPE-BEAM' && c.elementBId === 'BM-1') || (c.elementBId === 'RT-PIPE-BEAM' && c.elementAId === 'BM-1')
      )
    ).toBe(false);

    // Scenario 10: Moving far pipe into beam creates a new clash & modelComparison detects it + report doc summarizes
    const movedModel = {
      ...fixedModel,
      routes: fixedModel.routes.map((r) =>
        r.id === 'RT-FAR' ? { ...r, pointsMm: [{ x: 5200, y: 4000, z: 2900 }, { x: 5200, y: 6000, z: 2900 }] } : r
      ),
    };
    movedModel.clashes = runGeometricClashDetection(movedModel, 50);
    expect(
      movedModel.clashes.some(
        (c) => (c.elementAId === 'RT-FAR' && c.elementBId === 'BM-1') || (c.elementBId === 'RT-FAR' && c.elementAId === 'BM-1')
      )
    ).toBe(true);

    const diff = compareBuildingRevisions(
      { ...scenarioModel, clashes },
      movedModel,
      'REV 0',
      'REV 1'
    );
    expect(diff.movedComponents.some((c) => c.id === 'RT-FAR')).toBe(true);
    expect(diff.resolvedClashes.length).toBeGreaterThanOrEqual(1);
    expect(diff.newClashes.some((c) => c.elementAId === 'RT-FAR' || c.elementBId === 'RT-FAR')).toBe(true);

    const report = buildClashReportDocument(
      movedModel.projectId,
      movedModel.projectName,
      movedModel,
      movedModel.clashes,
      createClashRulePreset('full-6-discipline', 50)
    );
    expect(report.totals.total).toBe(movedModel.clashes.length);

    // Ensure repeated clash runs never produce duplicate clash IDs or CL-codes
    const rerun1 = runGeometricClashDetection(movedModel, 50);
    const rerun2 = runGeometricClashDetection({ ...movedModel, clashes: rerun1 }, 75);
    expect(new Set(rerun2.map((c) => c.id)).size).toBe(rerun2.length);
    expect(new Set(rerun2.map((c) => c.code)).size).toBe(rerun2.length);
  });
});


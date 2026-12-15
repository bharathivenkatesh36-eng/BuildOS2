import { wallLengthMm } from '../../cad/geometry';
import { computeRouteLengthMm } from '../../cad/routingEngine';
import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  DisciplineId,
  FloorLevel,
  MepRouteNetwork,
  OpeningComponent,
  RoomPolygon,
  StructuralGridAxis,
  SystemConnectionEdge,
  WallComponent,
} from '../../cad/types';
import type {
  ComponentChange,
  ComponentChangeKind,
  PropertyDelta,
  RelationshipChange,
  RevisionDiffResult,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getFloorLabel(floors: FloorLevel[], floorId: string): string {
  const f = floors.find((fl) => fl.id === floorId);
  return f ? f.shortLabel : floorId;
}

function inferObjectDiscipline(obj: BuildingObjectComponent): DisciplineId {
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
  if (
    obj.kind === 'furniture' ||
    obj.furnitureType !== undefined ||
    obj.interiorProps !== undefined
  ) {
    return 'Interior';
  }
  return 'Architecture';
}

function wallCenter(w: WallComponent): { x: number; y: number; z: number } {
  return {
    x: (w.startMm.x + w.endMm.x) / 2,
    y: (w.startMm.y + w.endMm.y) / 2,
    z: w.elevationMm + w.heightMm / 2,
  };
}

// Helper avoiding prototype augmentation
function avgRouteCenter(r: MepRouteNetwork): { x: number; y: number; z: number } {
  if (!r.pointsMm || r.pointsMm.length === 0) return { x: 0, y: 0, z: 0 };
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (const p of r.pointsMm) {
    sx += p.x;
    sy += p.y;
    sz += p.z;
  }
  const n = r.pointsMm.length;
  return { x: sx / n, y: sy / n, z: sz / n };
}

function diffWalls(
  baseWalls: WallComponent[],
  targetWalls: WallComponent[],
  floors: FloorLevel[]
): ComponentChange[] {
  const changes: ComponentChange[] = [];
  const baseMap = new Map(baseWalls.map((w) => [w.id, w]));
  const targetMap = new Map(targetWalls.map((w) => [w.id, w]));

  for (const tw of targetWalls) {
    const bw = baseMap.get(tw.id);
    if (!bw) {
      changes.push({
        id: tw.id,
        code: tw.code,
        name: tw.name,
        entityType: 'wall',
        discipline: tw.discipline || (tw.structuralRole === 'Shear Core' ? 'Structural' : 'Architecture'),
        floorId: tw.floorId,
        floorLabel: getFloorLabel(floors, tw.floorId),
        changeKind: 'added',
        propertyDeltas: [
          { property: 'lengthMm', label: 'Length', oldValue: '—', newValue: `${Math.round(wallLengthMm(tw))} mm`, unit: 'mm' },
          { property: 'thicknessMm', label: 'Thickness', oldValue: '—', newValue: `${tw.thicknessMm} mm`, unit: 'mm' },
          { property: 'materialId', label: 'Material', oldValue: '—', newValue: tw.materialId },
        ],
        shiftMm: 0,
        dimensionChanged: true,
        materialChanged: true,
        locationLabel: getFloorLabel(floors, tw.floorId),
        centerMm: wallCenter(tw),
      });
      continue;
    }

    const deltas: PropertyDelta[] = [];
    const oldCenter = wallCenter(bw);
    const newCenter = wallCenter(tw);
    const shiftMm = Math.round(Math.hypot(newCenter.x - oldCenter.x, newCenter.y - oldCenter.y));
    if (
      Math.round(bw.startMm.x) !== Math.round(tw.startMm.x) ||
      Math.round(bw.startMm.y) !== Math.round(tw.startMm.y) ||
      Math.round(bw.endMm.x) !== Math.round(tw.endMm.x) ||
      Math.round(bw.endMm.y) !== Math.round(tw.endMm.y)
    ) {
      deltas.push({
        property: 'geometry',
        label: 'Endpoints',
        oldValue: `(${Math.round(bw.startMm.x)},${Math.round(bw.startMm.y)})→(${Math.round(bw.endMm.x)},${Math.round(bw.endMm.y)})`,
        newValue: `(${Math.round(tw.startMm.x)},${Math.round(tw.startMm.y)})→(${Math.round(tw.endMm.x)},${Math.round(tw.endMm.y)})`,
        unit: 'mm',
      });
    }

    const oldLen = Math.round(wallLengthMm(bw));
    const newLen = Math.round(wallLengthMm(tw));
    let dimensionChanged = false;
    if (oldLen !== newLen) {
      dimensionChanged = true;
      deltas.push({ property: 'lengthMm', label: 'Wall Length', oldValue: `${oldLen} mm`, newValue: `${newLen} mm`, unit: 'mm' });
    }
    if (bw.thicknessMm !== tw.thicknessMm) {
      dimensionChanged = true;
      deltas.push({ property: 'thicknessMm', label: 'Thickness', oldValue: `${bw.thicknessMm} mm`, newValue: `${tw.thicknessMm} mm`, unit: 'mm' });
    }
    if (bw.heightMm !== tw.heightMm) {
      dimensionChanged = true;
      deltas.push({ property: 'heightMm', label: 'Height', oldValue: `${bw.heightMm} mm`, newValue: `${tw.heightMm} mm`, unit: 'mm' });
    }
    if (bw.elevationMm !== tw.elevationMm) {
      dimensionChanged = true;
      deltas.push({ property: 'elevationMm', label: 'Base Elevation', oldValue: `${bw.elevationMm} mm`, newValue: `${tw.elevationMm} mm`, unit: 'mm' });
    }
    let materialChanged = false;
    if (bw.materialId !== tw.materialId) {
      materialChanged = true;
      deltas.push({ property: 'materialId', label: 'Material', oldValue: bw.materialId, newValue: tw.materialId });
    }
    if (bw.structuralRole !== tw.structuralRole) {
      deltas.push({ property: 'structuralRole', label: 'Structural Role', oldValue: bw.structuralRole, newValue: tw.structuralRole });
    }
    if (bw.floorId !== tw.floorId) {
      deltas.push({ property: 'floorId', label: 'Floor Level', oldValue: getFloorLabel(floors, bw.floorId), newValue: getFloorLabel(floors, tw.floorId) });
    }
    if (bw.name !== tw.name) {
      deltas.push({ property: 'name', label: 'Name', oldValue: bw.name, newValue: tw.name });
    }

    if (deltas.length > 0) {
      const onlyMoved = shiftMm > 1 && !dimensionChanged && !materialChanged && deltas.length === 1;
      const changeKind: ComponentChangeKind = onlyMoved ? 'moved' : 'modified';
      changes.push({
        id: tw.id,
        code: tw.code,
        name: tw.name,
        entityType: 'wall',
        discipline: tw.discipline || (tw.structuralRole === 'Shear Core' ? 'Structural' : 'Architecture'),
        floorId: tw.floorId,
        floorLabel: getFloorLabel(floors, tw.floorId),
        changeKind,
        propertyDeltas: deltas,
        shiftMm,
        dimensionChanged,
        materialChanged,
        locationLabel: getFloorLabel(floors, tw.floorId),
        centerMm: newCenter,
      });
    }
  }

  for (const bw of baseWalls) {
    if (!targetMap.has(bw.id)) {
      changes.push({
        id: bw.id,
        code: bw.code,
        name: bw.name,
        entityType: 'wall',
        discipline: bw.discipline || (bw.structuralRole === 'Shear Core' ? 'Structural' : 'Architecture'),
        floorId: bw.floorId,
        floorLabel: getFloorLabel(floors, bw.floorId),
        changeKind: 'removed',
        propertyDeltas: [
          { property: 'lengthMm', label: 'Length', oldValue: `${Math.round(wallLengthMm(bw))} mm`, newValue: 'Removed', unit: 'mm' },
          { property: 'structuralRole', label: 'Role', oldValue: bw.structuralRole, newValue: 'Removed' },
        ],
        shiftMm: 0,
        dimensionChanged: false,
        materialChanged: false,
        locationLabel: getFloorLabel(floors, bw.floorId),
        centerMm: wallCenter(bw),
      });
    }
  }

  return changes;
}

function diffOpenings(
  baseOpenings: OpeningComponent[],
  targetOpenings: OpeningComponent[],
  floors: FloorLevel[],
  targetWalls: WallComponent[]
): ComponentChange[] {
  const changes: ComponentChange[] = [];
  const baseMap = new Map(baseOpenings.map((o) => [o.id, o]));
  const targetMap = new Map(targetOpenings.map((o) => [o.id, o]));

  const openingCenter = (op: OpeningComponent, walls: WallComponent[]) => {
    const hw = walls.find((w) => w.id === op.hostWallId);
    if (!hw) return undefined;
    const len = Math.max(1, wallLengthMm(hw));
    const t = Math.min(1, Math.max(0, op.offsetAlongWallMm / len));
    return {
      x: hw.startMm.x + (hw.endMm.x - hw.startMm.x) * t,
      y: hw.startMm.y + (hw.endMm.y - hw.startMm.y) * t,
      z: op.sillElevationMm + op.heightMm / 2,
    };
  };

  for (const to of targetOpenings) {
    const bo = baseMap.get(to.id);
    if (!bo) {
      changes.push({
        id: to.id,
        code: to.code,
        name: to.name,
        entityType: 'opening',
        discipline: to.discipline || 'Architecture',
        floorId: to.floorId,
        floorLabel: getFloorLabel(floors, to.floorId),
        changeKind: 'added',
        propertyDeltas: [
          { property: 'kind', label: 'Opening Type', oldValue: '—', newValue: to.kind },
          { property: 'widthMm', label: 'Dimensions', oldValue: '—', newValue: `${to.widthMm} × ${to.heightMm} mm`, unit: 'mm' },
          { property: 'hostWallId', label: 'Host Wall', oldValue: '—', newValue: to.hostWallId },
        ],
        shiftMm: 0,
        dimensionChanged: true,
        materialChanged: false,
        locationLabel: `${getFloorLabel(floors, to.floorId)} · ${to.hostWallId}`,
        centerMm: openingCenter(to, targetWalls),
      });
      continue;
    }

    const deltas: PropertyDelta[] = [];
    let dimensionChanged = false;
    let materialChanged = false;
    let shiftMm = 0;

    if (bo.offsetAlongWallMm !== to.offsetAlongWallMm) {
      shiftMm = Math.round(Math.abs(to.offsetAlongWallMm - bo.offsetAlongWallMm));
      deltas.push({
        property: 'offsetAlongWallMm',
        label: 'Wall Offset',
        oldValue: `${Math.round(bo.offsetAlongWallMm)} mm`,
        newValue: `${Math.round(to.offsetAlongWallMm)} mm`,
        unit: 'mm',
      });
    }
    if (bo.hostWallId !== to.hostWallId) {
      deltas.push({ property: 'hostWallId', label: 'Host Wall', oldValue: bo.hostWallId, newValue: to.hostWallId });
    }
    if (bo.widthMm !== to.widthMm) {
      dimensionChanged = true;
      deltas.push({ property: 'widthMm', label: 'Width', oldValue: `${bo.widthMm} mm`, newValue: `${to.widthMm} mm`, unit: 'mm' });
    }
    if (bo.heightMm !== to.heightMm) {
      dimensionChanged = true;
      deltas.push({ property: 'heightMm', label: 'Height', oldValue: `${bo.heightMm} mm`, newValue: `${to.heightMm} mm`, unit: 'mm' });
    }
    if (bo.sillElevationMm !== to.sillElevationMm) {
      dimensionChanged = true;
      deltas.push({ property: 'sillElevationMm', label: 'Sill Elevation', oldValue: `${bo.sillElevationMm} mm`, newValue: `${to.sillElevationMm} mm`, unit: 'mm' });
    }
    if (bo.materialId !== to.materialId || bo.frameMaterialId !== to.frameMaterialId) {
      materialChanged = true;
      deltas.push({
        property: 'materialId',
        label: 'Material / Frame',
        oldValue: `${bo.materialId} / ${bo.frameMaterialId}`,
        newValue: `${to.materialId} / ${to.frameMaterialId}`,
      });
    }
    if (bo.mullionCount !== to.mullionCount) {
      dimensionChanged = true;
      deltas.push({
        property: 'mullionCount',
        label: 'Mullion Count',
        oldValue: String(bo.mullionCount ?? '—'),
        newValue: String(to.mullionCount ?? '—'),
      });
    }
    if (bo.swingDirection !== to.swingDirection) {
      deltas.push({
        property: 'swingDirection',
        label: 'Door Swing',
        oldValue: bo.swingDirection || '—',
        newValue: to.swingDirection || '—',
      });
    }

    if (deltas.length > 0) {
      const onlyMoved = shiftMm > 1 && deltas.length === 1 && !dimensionChanged && !materialChanged;
      changes.push({
        id: to.id,
        code: to.code,
        name: to.name,
        entityType: 'opening',
        discipline: to.discipline || 'Architecture',
        floorId: to.floorId,
        floorLabel: getFloorLabel(floors, to.floorId),
        changeKind: onlyMoved ? 'moved' : 'modified',
        propertyDeltas: deltas,
        shiftMm,
        dimensionChanged,
        materialChanged,
        locationLabel: `${getFloorLabel(floors, to.floorId)} · ${to.hostWallId}`,
        centerMm: openingCenter(to, targetWalls),
      });
    }
  }

  for (const bo of baseOpenings) {
    if (!targetMap.has(bo.id)) {
      changes.push({
        id: bo.id,
        code: bo.code,
        name: bo.name,
        entityType: 'opening',
        discipline: bo.discipline || 'Architecture',
        floorId: bo.floorId,
        floorLabel: getFloorLabel(floors, bo.floorId),
        changeKind: 'removed',
        propertyDeltas: [
          { property: 'kind', label: 'Opening', oldValue: `${bo.kind} (${bo.widthMm}×${bo.heightMm} mm)`, newValue: 'Removed' },
        ],
        shiftMm: 0,
        dimensionChanged: false,
        materialChanged: false,
        locationLabel: `${getFloorLabel(floors, bo.floorId)} · ${bo.hostWallId}`,
      });
    }
  }

  return changes;
}

function diffObjects(
  baseObjects: BuildingObjectComponent[],
  targetObjects: BuildingObjectComponent[],
  floors: FloorLevel[]
): ComponentChange[] {
  const changes: ComponentChange[] = [];
  const baseMap = new Map(baseObjects.map((o) => [o.id, o]));
  const targetMap = new Map(targetObjects.map((o) => [o.id, o]));

  for (const to of targetObjects) {
    const bo = baseMap.get(to.id);
    const disc = inferObjectDiscipline(to);
    if (!bo) {
      changes.push({
        id: to.id,
        code: to.code,
        name: to.name,
        entityType: 'object',
        discipline: disc,
        floorId: to.floorId,
        floorLabel: getFloorLabel(floors, to.floorId),
        changeKind: 'added',
        propertyDeltas: [
          { property: 'kind', label: 'Component Type', oldValue: '—', newValue: to.kind },
          { property: 'dimensions', label: 'Size', oldValue: '—', newValue: `${to.widthMm}×${to.depthMm}×${to.heightMm} mm`, unit: 'mm' },
          { property: 'materialId', label: 'Material', oldValue: '—', newValue: to.materialId },
        ],
        shiftMm: 0,
        dimensionChanged: true,
        materialChanged: true,
        locationLabel: getFloorLabel(floors, to.floorId),
        centerMm: { x: to.xMm, y: to.yMm, z: to.zMm + to.heightMm / 2 },
      });
      continue;
    }

    const deltas: PropertyDelta[] = [];
    let dimensionChanged = false;
    let materialChanged = false;
    const shiftMm = Math.round(
      Math.hypot(to.xMm - bo.xMm, to.yMm - bo.yMm, to.zMm - bo.zMm)
    );

    if (
      Math.round(bo.xMm) !== Math.round(to.xMm) ||
      Math.round(bo.yMm) !== Math.round(to.yMm) ||
      Math.round(bo.zMm) !== Math.round(to.zMm)
    ) {
      deltas.push({
        property: 'positionMm',
        label: '3D Position',
        oldValue: `(${Math.round(bo.xMm)}, ${Math.round(bo.yMm)}, ${Math.round(bo.zMm)})`,
        newValue: `(${Math.round(to.xMm)}, ${Math.round(to.yMm)}, ${Math.round(to.zMm)})`,
        unit: 'mm',
      });
    }
    if (bo.widthMm !== to.widthMm || bo.depthMm !== to.depthMm || bo.heightMm !== to.heightMm) {
      dimensionChanged = true;
      deltas.push({
        property: 'dimensions',
        label: 'Dimensions (W×D×H)',
        oldValue: `${bo.widthMm}×${bo.depthMm}×${bo.heightMm} mm`,
        newValue: `${to.widthMm}×${to.depthMm}×${to.heightMm} mm`,
        unit: 'mm',
      });
    }
    if (Math.round(bo.rotationDeg) !== Math.round(to.rotationDeg)) {
      deltas.push({
        property: 'rotationDeg',
        label: 'Rotation',
        oldValue: `${Math.round(bo.rotationDeg)}°`,
        newValue: `${Math.round(to.rotationDeg)}°`,
      });
    }
    if (bo.materialId !== to.materialId || bo.secondaryMaterialId !== to.secondaryMaterialId) {
      materialChanged = true;
      deltas.push({
        property: 'materialId',
        label: 'Material',
        oldValue: bo.materialId,
        newValue: to.materialId,
      });
    }
    if (bo.kind !== to.kind || bo.subtype !== to.subtype) {
      deltas.push({
        property: 'kind',
        label: 'Type / Spec',
        oldValue: `${bo.kind}${bo.subtype ? ` · ${bo.subtype}` : ''}`,
        newValue: `${to.kind}${to.subtype ? ` · ${to.subtype}` : ''}`,
      });
    }
    if (bo.floorId !== to.floorId) {
      deltas.push({
        property: 'floorId',
        label: 'Floor Association',
        oldValue: getFloorLabel(floors, bo.floorId),
        newValue: getFloorLabel(floors, to.floorId),
      });
    }
    if (JSON.stringify(bo.structuralProps) !== JSON.stringify(to.structuralProps)) {
      deltas.push({
        property: 'structuralProps',
        label: 'Structural Properties',
        oldValue: bo.structuralProps?.steelSection || bo.structuralProps?.concreteGrade || `${bo.structuralProps?.loadKn ?? '—'} kN`,
        newValue: to.structuralProps?.steelSection || to.structuralProps?.concreteGrade || `${to.structuralProps?.loadKn ?? '—'} kN`,
      });
    }
    if (JSON.stringify(bo.electricalProps) !== JSON.stringify(to.electricalProps)) {
      deltas.push({
        property: 'electricalProps',
        label: 'Electrical Rating',
        oldValue: `${bo.electricalProps?.voltageV ?? '—'}V / ${bo.electricalProps?.ratedWatts ?? '—'}W`,
        newValue: `${to.electricalProps?.voltageV ?? '—'}V / ${to.electricalProps?.ratedWatts ?? '—'}W`,
      });
    }
    if (JSON.stringify(bo.plumbingProps) !== JSON.stringify(to.plumbingProps)) {
      deltas.push({
        property: 'plumbingProps',
        label: 'Plumbing Spec',
        oldValue: `${bo.plumbingProps?.network || '—'} · Ø${bo.plumbingProps?.pipeDiaMm ?? '—'}mm`,
        newValue: `${to.plumbingProps?.network || '—'} · Ø${to.plumbingProps?.pipeDiaMm ?? '—'}mm`,
      });
    }
    if (JSON.stringify(bo.hvacProps) !== JSON.stringify(to.hvacProps)) {
      deltas.push({
        property: 'hvacProps',
        label: 'HVAC Spec',
        oldValue: `${bo.hvacProps?.airflowCfm ?? '—'} CFM`,
        newValue: `${to.hvacProps?.airflowCfm ?? '—'} CFM`,
      });
    }
    if (JSON.stringify(bo.interiorProps) !== JSON.stringify(to.interiorProps)) {
      materialChanged = true;
      deltas.push({
        property: 'interiorProps',
        label: 'Interior Finishes',
        oldValue: bo.interiorProps?.finishWallMatId || bo.interiorProps?.fabricMatId || 'Standard',
        newValue: to.interiorProps?.finishWallMatId || to.interiorProps?.fabricMatId || 'Standard',
      });
    }

    if (deltas.length > 0) {
      const onlyMoved = shiftMm > 1 && deltas.length === 1 && !dimensionChanged && !materialChanged;
      changes.push({
        id: to.id,
        code: to.code,
        name: to.name,
        entityType: 'object',
        discipline: disc,
        floorId: to.floorId,
        floorLabel: getFloorLabel(floors, to.floorId),
        changeKind: onlyMoved ? 'moved' : 'modified',
        propertyDeltas: deltas,
        shiftMm,
        dimensionChanged,
        materialChanged,
        locationLabel: getFloorLabel(floors, to.floorId),
        centerMm: { x: to.xMm, y: to.yMm, z: to.zMm + to.heightMm / 2 },
      });
    }
  }

  for (const bo of baseObjects) {
    if (!targetMap.has(bo.id)) {
      changes.push({
        id: bo.id,
        code: bo.code,
        name: bo.name,
        entityType: 'object',
        discipline: inferObjectDiscipline(bo),
        floorId: bo.floorId,
        floorLabel: getFloorLabel(floors, bo.floorId),
        changeKind: 'removed',
        propertyDeltas: [
          { property: 'kind', label: 'Component', oldValue: `${bo.kind} (${bo.widthMm}×${bo.depthMm}×${bo.heightMm} mm)`, newValue: 'Removed' },
        ],
        shiftMm: 0,
        dimensionChanged: false,
        materialChanged: false,
        locationLabel: getFloorLabel(floors, bo.floorId),
        centerMm: { x: bo.xMm, y: bo.yMm, z: bo.zMm + bo.heightMm / 2 },
      });
    }
  }

  return changes;
}

function diffRoutes(
  baseRoutes: MepRouteNetwork[],
  targetRoutes: MepRouteNetwork[],
  floors: FloorLevel[]
): ComponentChange[] {
  const changes: ComponentChange[] = [];
  const baseMap = new Map(baseRoutes.map((r) => [r.id, r]));
  const targetMap = new Map(targetRoutes.map((r) => [r.id, r]));

  for (const tr of targetRoutes) {
    const br = baseMap.get(tr.id);
    if (!br) {
      changes.push({
        id: tr.id,
        code: tr.code,
        name: tr.name,
        entityType: 'route',
        discipline: tr.discipline,
        floorId: tr.floorId,
        floorLabel: getFloorLabel(floors, tr.floorId),
        changeKind: 'added',
        propertyDeltas: [
          { property: 'systemType', label: 'System', oldValue: '—', newValue: tr.systemType },
          { property: 'lengthMm', label: 'Run Length', oldValue: '—', newValue: `${round2(computeRouteLengthMm(tr) / 1000)} m`, unit: 'm' },
          { property: 'profile', label: 'Size', oldValue: '—', newValue: `${tr.widthMm}×${tr.heightMm} mm`, unit: 'mm' },
        ],
        shiftMm: 0,
        dimensionChanged: true,
        materialChanged: false,
        locationLabel: getFloorLabel(floors, tr.floorId),
        centerMm: avgRouteCenter(tr),
      });
      continue;
    }

    const deltas: PropertyDelta[] = [];
    let dimensionChanged = false;
    let materialChanged = false;
    const oldCenter = avgRouteCenter(br);
    const newCenter = avgRouteCenter(tr);
    const shiftMm = Math.round(
      Math.hypot(newCenter.x - oldCenter.x, newCenter.y - oldCenter.y, newCenter.z - oldCenter.z)
    );

    const oldLenM = round2(computeRouteLengthMm(br) / 1000);
    const newLenM = round2(computeRouteLengthMm(tr) / 1000);
    if (JSON.stringify(br.pointsMm) !== JSON.stringify(tr.pointsMm)) {
      deltas.push({
        property: 'pointsMm',
        label: '3D Routing Path',
        oldValue: `${br.pointsMm.length} pts (${oldLenM} m)`,
        newValue: `${tr.pointsMm.length} pts (${newLenM} m)`,
      });
    }
    if (br.widthMm !== tr.widthMm || br.heightMm !== tr.heightMm) {
      dimensionChanged = true;
      deltas.push({
        property: 'size',
        label: 'Duct / Pipe Size',
        oldValue: `${br.widthMm}×${br.heightMm} mm`,
        newValue: `${tr.widthMm}×${tr.heightMm} mm`,
        unit: 'mm',
      });
    }
    if (br.slopePct !== tr.slopePct) {
      deltas.push({ property: 'slopePct', label: 'Slope', oldValue: `${br.slopePct}%`, newValue: `${tr.slopePct}%` });
    }
    if (br.materialId !== tr.materialId) {
      materialChanged = true;
      deltas.push({ property: 'materialId', label: 'Material', oldValue: br.materialId, newValue: tr.materialId });
    }
    if (br.connectedSourceId !== tr.connectedSourceId || br.connectedTargetId !== tr.connectedTargetId) {
      deltas.push({
        property: 'connections',
        label: 'Endpoint Equipment',
        oldValue: `${br.connectedSourceId || '—'} → ${br.connectedTargetId || '—'}`,
        newValue: `${tr.connectedSourceId || '—'} → ${tr.connectedTargetId || '—'}`,
      });
    }

    if (deltas.length > 0) {
      changes.push({
        id: tr.id,
        code: tr.code,
        name: tr.name,
        entityType: 'route',
        discipline: tr.discipline,
        floorId: tr.floorId,
        floorLabel: getFloorLabel(floors, tr.floorId),
        changeKind: shiftMm > 1 && deltas.length === 1 && !dimensionChanged ? 'moved' : 'modified',
        propertyDeltas: deltas,
        shiftMm,
        dimensionChanged,
        materialChanged,
        locationLabel: getFloorLabel(floors, tr.floorId),
        centerMm: newCenter,
      });
    }
  }

  for (const br of baseRoutes) {
    if (!targetMap.has(br.id)) {
      changes.push({
        id: br.id,
        code: br.code,
        name: br.name,
        entityType: 'route',
        discipline: br.discipline,
        floorId: br.floorId,
        floorLabel: getFloorLabel(floors, br.floorId),
        changeKind: 'removed',
        propertyDeltas: [
          { property: 'systemType', label: 'Route', oldValue: `${br.systemType} (${round2(computeRouteLengthMm(br) / 1000)} m)`, newValue: 'Removed' },
        ],
        shiftMm: 0,
        dimensionChanged: false,
        materialChanged: false,
        locationLabel: getFloorLabel(floors, br.floorId),
        centerMm: avgRouteCenter(br),
      });
    }
  }

  return changes;
}

function diffRooms(
  baseRooms: RoomPolygon[],
  targetRooms: RoomPolygon[],
  floors: FloorLevel[]
): { componentChanges: ComponentChange[]; relationshipChanges: RelationshipChange[] } {
  const componentChanges: ComponentChange[] = [];
  const relationshipChanges: RelationshipChange[] = [];
  const baseMap = new Map(baseRooms.map((r) => [r.id, r]));
  const targetMap = new Map(targetRooms.map((r) => [r.id, r]));

  for (const tr of targetRooms) {
    const br = baseMap.get(tr.id);
    if (!br) {
      componentChanges.push({
        id: tr.id,
        code: tr.code,
        name: tr.name,
        entityType: 'room',
        discipline: 'Architecture',
        floorId: tr.floorId,
        floorLabel: getFloorLabel(floors, tr.floorId),
        changeKind: 'added',
        propertyDeltas: [
          { property: 'areaSqM', label: 'Area', oldValue: '—', newValue: `${round2(tr.areaSqM)} m²` },
          { property: 'materialId', label: 'Floor Finish', oldValue: '—', newValue: tr.materialId },
        ],
        shiftMm: 0,
        dimensionChanged: true,
        materialChanged: true,
        locationLabel: getFloorLabel(floors, tr.floorId),
      });
      relationshipChanges.push({
        id: `REL-RM-ADD-${tr.id}`,
        kind: 'room-boundary',
        changeKind: 'added',
        discipline: 'Architecture',
        summary: `New enclosed space ${tr.code} · ${tr.name} (${round2(tr.areaSqM)} m²) detected on ${getFloorLabel(floors, tr.floorId)}.`,
        affectedIds: [tr.id],
        newValue: `${round2(tr.areaSqM)} m²`,
      });
      continue;
    }

    const deltas: PropertyDelta[] = [];
    let dimensionChanged = false;
    let materialChanged = false;

    if (Math.abs(br.areaSqM - tr.areaSqM) >= 0.05) {
      dimensionChanged = true;
      deltas.push({
        property: 'areaSqM',
        label: 'Floor Area',
        oldValue: `${round2(br.areaSqM)} m²`,
        newValue: `${round2(tr.areaSqM)} m²`,
      });
      relationshipChanges.push({
        id: `REL-RM-MOD-${tr.id}`,
        kind: 'room-boundary',
        changeKind: 'modified',
        discipline: 'Architecture',
        summary: `${tr.code} (${tr.name}) boundary changed: ${round2(br.areaSqM)} m² → ${round2(tr.areaSqM)} m².`,
        affectedIds: [tr.id],
        oldValue: `${round2(br.areaSqM)} m²`,
        newValue: `${round2(tr.areaSqM)} m²`,
      });
    }
    if (br.materialId !== tr.materialId) {
      materialChanged = true;
      deltas.push({ property: 'materialId', label: 'Floor Finish', oldValue: br.materialId, newValue: tr.materialId });
    }
    if (br.wallFinishMaterialId !== tr.wallFinishMaterialId) {
      materialChanged = true;
      deltas.push({
        property: 'wallFinishMaterialId',
        label: 'Wall Finish',
        oldValue: br.wallFinishMaterialId || 'Default',
        newValue: tr.wallFinishMaterialId || 'Default',
      });
    }
    if (br.ceilingFinishMaterialId !== tr.ceilingFinishMaterialId) {
      materialChanged = true;
      deltas.push({
        property: 'ceilingFinishMaterialId',
        label: 'Ceiling Finish',
        oldValue: br.ceilingFinishMaterialId || 'Default',
        newValue: tr.ceilingFinishMaterialId || 'Default',
      });
    }
    if (br.hvacZone !== tr.hvacZone) {
      deltas.push({ property: 'hvacZone', label: 'HVAC Zone', oldValue: br.hvacZone, newValue: tr.hvacZone });
    }
    if (br.name !== tr.name) {
      deltas.push({ property: 'name', label: 'Room Name', oldValue: br.name, newValue: tr.name });
    }

    if (deltas.length > 0) {
      componentChanges.push({
        id: tr.id,
        code: tr.code,
        name: tr.name,
        entityType: 'room',
        discipline: materialChanged && !dimensionChanged ? 'Interior' : 'Architecture',
        floorId: tr.floorId,
        floorLabel: getFloorLabel(floors, tr.floorId),
        changeKind: 'modified',
        propertyDeltas: deltas,
        shiftMm: 0,
        dimensionChanged,
        materialChanged,
        locationLabel: getFloorLabel(floors, tr.floorId),
      });
    }
  }

  for (const br of baseRooms) {
    if (!targetMap.has(br.id)) {
      componentChanges.push({
        id: br.id,
        code: br.code,
        name: br.name,
        entityType: 'room',
        discipline: 'Architecture',
        floorId: br.floorId,
        floorLabel: getFloorLabel(floors, br.floorId),
        changeKind: 'removed',
        propertyDeltas: [
          { property: 'areaSqM', label: 'Area', oldValue: `${round2(br.areaSqM)} m²`, newValue: 'Removed' },
        ],
        shiftMm: 0,
        dimensionChanged: false,
        materialChanged: false,
        locationLabel: getFloorLabel(floors, br.floorId),
      });
      relationshipChanges.push({
        id: `REL-RM-REM-${br.id}`,
        kind: 'room-boundary',
        changeKind: 'removed',
        discipline: 'Architecture',
        summary: `Room boundary ${br.code} · ${br.name} (${round2(br.areaSqM)} m²) removed or merged.`,
        affectedIds: [br.id],
        oldValue: `${round2(br.areaSqM)} m²`,
      });
    }
  }

  return { componentChanges, relationshipChanges };
}

function diffRelationships(
  baseModel: CanonicalBuildingModel,
  targetModel: CanonicalBuildingModel
): RelationshipChange[] {
  const rels: RelationshipChange[] = [];

  // 1. SystemConnectionEdge changes
  const baseConns = new Map<string, SystemConnectionEdge>(
    (baseModel.connections || []).map((c) => [c.id, c])
  );
  const targetConns = new Map<string, SystemConnectionEdge>(
    (targetModel.connections || []).map((c) => [c.id, c])
  );

  for (const tc of targetModel.connections || []) {
    const bc = baseConns.get(tc.id);
    if (!bc) {
      rels.push({
        id: `REL-CONN-ADD-${tc.id}`,
        kind: 'system-connection',
        changeKind: 'added',
        discipline: tc.discipline,
        summary: `New ${tc.discipline} connection: ${tc.fromId} → ${tc.toId} (${tc.relation}).`,
        affectedIds: [tc.fromId, tc.toId],
        newValue: `${tc.fromId} → ${tc.toId}`,
      });
    } else if (
      bc.fromId !== tc.fromId ||
      bc.toId !== tc.toId ||
      bc.relation !== tc.relation ||
      bc.cableOrLineSpec !== tc.cableOrLineSpec
    ) {
      rels.push({
        id: `REL-CONN-MOD-${tc.id}`,
        kind: 'system-connection',
        changeKind: 'modified',
        discipline: tc.discipline,
        summary: `Updated ${tc.discipline} connection ${tc.id}: ${bc.fromId}→${bc.toId} changed to ${tc.fromId}→${tc.toId}.`,
        affectedIds: [tc.fromId, tc.toId, bc.fromId, bc.toId],
        oldValue: `${bc.fromId} → ${bc.toId}`,
        newValue: `${tc.fromId} → ${tc.toId}`,
      });
    }
  }
  for (const bc of baseModel.connections || []) {
    if (!targetConns.has(bc.id)) {
      rels.push({
        id: `REL-CONN-REM-${bc.id}`,
        kind: 'system-connection',
        changeKind: 'removed',
        discipline: bc.discipline,
        summary: `Removed ${bc.discipline} connection ${bc.fromId} → ${bc.toId} (${bc.relation}).`,
        affectedIds: [bc.fromId, bc.toId],
        oldValue: `${bc.fromId} → ${bc.toId}`,
      });
    }
  }

  // 2. Opening-to-wall host changes
  const baseOpenMap = new Map(baseModel.openings.map((o) => [o.id, o]));
  for (const to of targetModel.openings) {
    const bo = baseOpenMap.get(to.id);
    if (bo && bo.hostWallId !== to.hostWallId) {
      rels.push({
        id: `REL-HOST-${to.id}`,
        kind: 'opening-host',
        changeKind: 'modified',
        discipline: 'Architecture',
        summary: `${to.code} (${to.name}) re-hosted from wall ${bo.hostWallId} to ${to.hostWallId}.`,
        affectedIds: [to.id, bo.hostWallId, to.hostWallId],
        oldValue: bo.hostWallId,
        newValue: to.hostWallId,
      });
    }
  }

  // 3. Structural Grid Axis shifts
  const baseGridMap = new Map<string, StructuralGridAxis>(
    (baseModel.gridAxes || []).map((g) => [g.id, g])
  );
  for (const tg of targetModel.gridAxes || []) {
    const bg = baseGridMap.get(tg.id);
    if (bg && Math.round(bg.coordMm) !== Math.round(tg.coordMm)) {
      rels.push({
        id: `REL-GRID-${tg.id}`,
        kind: 'structural-dependency',
        changeKind: 'modified',
        discipline: 'Structural',
        summary: `Structural Grid Axis ${tg.label} shifted from ${Math.round(bg.coordMm)} mm to ${Math.round(tg.coordMm)} mm.`,
        affectedIds: [tg.id],
        oldValue: `${Math.round(bg.coordMm)} mm`,
        newValue: `${Math.round(tg.coordMm)} mm`,
      });
    }
  }

  return rels;
}

export function diffBuildingModels(
  baseModel: CanonicalBuildingModel,
  targetModel: CanonicalBuildingModel,
  options?: {
    baseRevisionId?: string;
    targetRevisionId?: string;
    baseLabel?: string;
    targetLabel?: string;
  }
): RevisionDiffResult {
  const floors = targetModel.floors.length >= baseModel.floors.length ? targetModel.floors : baseModel.floors;
  const wallChanges = diffWalls(baseModel.walls, targetModel.walls, floors);
  const openingChanges = diffOpenings(baseModel.openings, targetModel.openings, floors, targetModel.walls);
  const objectChanges = diffObjects(baseModel.objects, targetModel.objects, floors);
  const routeChanges = diffRoutes(baseModel.routes || [], targetModel.routes || [], floors);
  const roomResult = diffRooms(baseModel.rooms, targetModel.rooms, floors);
  const otherRelationships = diffRelationships(baseModel, targetModel);

  const componentChanges: ComponentChange[] = [
    ...wallChanges,
    ...openingChanges,
    ...objectChanges,
    ...routeChanges,
    ...roomResult.componentChanges,
  ];

  const relationshipChanges: RelationshipChange[] = [
    ...roomResult.relationshipChanges,
    ...otherRelationships,
  ];

  const disciplinesAffected = Array.from(
    new Set([
      ...componentChanges.map((c) => c.discipline),
      ...relationshipChanges.map((r) => r.discipline),
    ])
  );
  const floorsAffected = Array.from(new Set(componentChanges.map((c) => c.floorLabel)));

  return {
    baseRevisionId: options?.baseRevisionId || `REV-${baseModel.revision}`,
    targetRevisionId: options?.targetRevisionId || `REV-${targetModel.revision}`,
    baseLabel: options?.baseLabel || `REV ${baseModel.revision}`,
    targetLabel: options?.targetLabel || `REV ${targetModel.revision}`,
    componentChanges,
    relationshipChanges,
    summary: {
      totalChanges: componentChanges.length + relationshipChanges.length,
      addedCount: componentChanges.filter((c) => c.changeKind === 'added').length,
      removedCount: componentChanges.filter((c) => c.changeKind === 'removed').length,
      modifiedCount: componentChanges.filter((c) => c.changeKind === 'modified').length,
      movedCount: componentChanges.filter((c) => c.changeKind === 'moved').length,
      relationshipCount: relationshipChanges.length,
      disciplinesAffected,
      floorsAffected,
    },
  };
}

import { computePolygonBoundsMm, wallCornersMm } from './geometry';
import { CanonicalBuildingModel, MepRouteNetwork, WallComponent } from './types';

function dxfGroup(code: number, value: string | number): string {
  return `${code}\n${value}\n`;
}

function dxfLine(x1: number, y1: number, x2: number, y2: number, layer: string): string {
  return (
    dxfGroup(0, 'LINE') +
    dxfGroup(8, layer) +
    dxfGroup(10, Number(x1.toFixed(2))) +
    dxfGroup(20, Number((-y1).toFixed(2))) +
    dxfGroup(30, 0) +
    dxfGroup(11, Number(x2.toFixed(2))) +
    dxfGroup(21, Number((-y2).toFixed(2))) +
    dxfGroup(31, 0)
  );
}

function dxfPolyline(
  pts: Array<{ x: number; y: number }>,
  layer: string,
  closed = false
): string {
  if (pts.length < 2) return '';
  let out =
    dxfGroup(0, 'LWPOLYLINE') +
    dxfGroup(8, layer) +
    dxfGroup(90, pts.length) +
    dxfGroup(70, closed ? 1 : 0);
  for (const p of pts) {
    out += dxfGroup(10, Number(p.x.toFixed(2))) + dxfGroup(20, Number((-p.y).toFixed(2)));
  }
  return out;
}

function dxfText(x: number, y: number, height: number, text: string, layer: string): string {
  const safe = text.replace(/[\r\n]+/g, ' ').slice(0, 120);
  return (
    dxfGroup(0, 'TEXT') +
    dxfGroup(8, layer) +
    dxfGroup(10, Number(x.toFixed(2))) +
    dxfGroup(20, Number((-y).toFixed(2))) +
    dxfGroup(30, 0) +
    dxfGroup(40, Number(Math.max(80, height).toFixed(1))) +
    dxfGroup(1, safe)
  );
}

function routeDxfLayer(route: MepRouteNetwork): string {
  if (route.discipline === 'Electrical') return 'E-POWR';
  if (route.discipline === 'Plumbing') return 'P-PIPE';
  return 'M-DUCT';
}

/**
 * Exports a single story level into clean ASCII AutoCAD DXF (millimeters).
 */
export function exportFloorToDXF(model: CanonicalBuildingModel, floorId: string): string {
  const walls = model.walls.filter((w) => w.floorId === floorId && w.visible);
  const openings = model.openings.filter((o) => o.floorId === floorId && o.visible);
  const rooms = model.rooms.filter((r) => r.floorId === floorId && r.visible);
  const objects = model.objects.filter((o) => o.floorId === floorId && o.visible);
  const routes = (model.routes || []).filter((r) => r.floorId === floorId && r.visible);
  const annotations = model.annotations.filter((a) => a.floorId === floorId && a.visible);

  const layers: Array<[string, number]> = [
    ['0', 7],
    ['A-WALL', 7],
    ['A-DOOR', 30],
    ['A-GLAZ', 4],
    ['A-ROOM', 3],
    ['A-FURN', 8],
    ['S-STRC', 5],
    ['M-DUCT', 94],
    ['P-PIPE', 140],
    ['E-POWR', 40],
    ['A-ANNO', 2],
  ];

  let dxf = '';
  dxf += dxfGroup(0, 'SECTION') + dxfGroup(2, 'HEADER');
  dxf += dxfGroup(9, '$ACADVER') + dxfGroup(1, 'AC1015');
  dxf += dxfGroup(9, '$INSUNITS') + dxfGroup(70, 4); // Millimeters
  dxf += dxfGroup(0, 'ENDSEC');

  dxf += dxfGroup(0, 'SECTION') + dxfGroup(2, 'TABLES');
  dxf += dxfGroup(0, 'TABLE') + dxfGroup(2, 'LAYER') + dxfGroup(70, layers.length);
  for (const [name, color] of layers) {
    dxf +=
      dxfGroup(0, 'LAYER') +
      dxfGroup(2, name) +
      dxfGroup(70, 0) +
      dxfGroup(62, color) +
      dxfGroup(6, 'CONTINUOUS');
  }
  dxf += dxfGroup(0, 'ENDTAB') + dxfGroup(0, 'ENDSEC');

  dxf += dxfGroup(0, 'SECTION') + dxfGroup(2, 'ENTITIES');

  for (const w of walls) {
    const corners = wallCornersMm(w);
    dxf += dxfPolyline(corners, 'A-WALL', true);
    dxf += dxfLine(w.startMm.x, w.startMm.y, w.endMm.x, w.endMm.y, 'A-WALL');
  }

  for (const op of openings) {
    const host = walls.find((w) => w.id === op.hostWallId);
    if (!host) continue;
    const dx = host.endMm.x - host.startMm.x;
    const dy = host.endMm.y - host.startMm.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const x1 = host.startMm.x + ux * op.offsetAlongWallMm;
    const y1 = host.startMm.y + uy * op.offsetAlongWallMm;
    const x2 = x1 + ux * op.widthMm;
    const y2 = y1 + uy * op.widthMm;
    const layer = op.kind === 'door' ? 'A-DOOR' : 'A-GLAZ';
    dxf += dxfLine(x1, y1, x2, y2, layer);
    dxf += dxfText((x1 + x2) / 2, (y1 + y2) / 2 - 140, 140, op.code, layer);
  }

  for (const r of rooms) {
    if (r.polygonMm.length >= 3) {
      dxf += dxfPolyline(r.polygonMm, 'A-ROOM', true);
      const b = computePolygonBoundsMm(r.polygonMm);
      dxf += dxfText(
        b.centroid.x,
        b.centroid.y,
        200,
        `${r.name} (${r.areaSqM.toFixed(1)} m2)`,
        'A-ROOM'
      );
    }
  }

  for (const obj of objects) {
    const hw = obj.widthMm / 2;
    const hd = obj.depthMm / 2;
    const rad = (obj.rotationDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const corners = [
      { x: -hw, y: -hd },
      { x: hw, y: -hd },
      { x: hw, y: hd },
      { x: -hw, y: hd },
    ].map((c) => ({
      x: obj.xMm + c.x * cos - c.y * sin,
      y: obj.yMm + c.x * sin + c.y * cos,
    }));
    const layer =
      obj.discipline === 'Structural'
        ? 'S-STRC'
        : obj.discipline === 'Electrical'
        ? 'E-POWR'
        : obj.discipline === 'Plumbing'
        ? 'P-PIPE'
        : obj.discipline === 'HVAC'
        ? 'M-DUCT'
        : 'A-FURN';
    dxf += dxfPolyline(corners, layer, true);
  }

  for (const rt of routes) {
    dxf += dxfPolyline(
      rt.pointsMm.map((p) => ({ x: p.x, y: p.y })),
      routeDxfLayer(rt),
      false
    );
  }

  for (const ann of annotations) {
    if (ann.kind === 'text' && ann.pointsMm[0] && ann.text) {
      dxf += dxfText(ann.pointsMm[0].x, ann.pointsMm[0].y, ann.fontSizeMm || 200, ann.text, 'A-ANNO');
    } else if (ann.kind === 'linear-dim' && ann.pointsMm.length >= 2) {
      dxf += dxfLine(ann.pointsMm[0].x, ann.pointsMm[0].y, ann.pointsMm[1].x, ann.pointsMm[1].y, 'A-ANNO');
    } else if (ann.kind === 'area-measure' && ann.pointsMm.length >= 3) {
      dxf += dxfPolyline(ann.pointsMm, 'A-ANNO', true);
    }
  }

  dxf += dxfGroup(0, 'ENDSEC') + dxfGroup(0, 'EOF');
  return dxf;
}

function ifcString(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

function makeGuid(seed: string): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let out = '';
  let v = Math.abs(hash) + 1;
  for (let i = 0; i < 22; i++) {
    v = Math.imul(v ^ (i * 31 + 7), 1664525) + 1013904223;
    out += chars[Math.abs(v) % chars.length];
  }
  return out;
}

/**
 * Exports the full multi-story building model into an ISO-10303-21 STEP IFC4 file.
 */
export function exportModelToIFC(model: CanonicalBuildingModel): string {
  let nextId = 1;
  const lines: string[] = [];
  const emit = (body: string): number => {
    const id = nextId++;
    lines.push(`#${id}=${body};`);
    return id;
  };

  const nowIso = new Date().toISOString().split('.')[0];
  const personId = emit(`IFCPERSON($,'BuildOS','Architect',$,$,$,$,$)`);
  const orgId = emit(`IFCORGANIZATION($,'BuildOS Studio',$,$,$)`);
  const personOrgId = emit(`IFCPERSONANDORGANIZATION(#${personId},#${orgId},$)`);
  const appId = emit(`IFCAPPLICATION(#${orgId},'4.0','BuildOS BIM','BUILDOS')`);
  const ownerHistId = emit(
    `IFCOWNERHISTORY(#${personOrgId},#${appId},$,.ADDED.,$,#${personOrgId},#${appId},0)`
  );

  const originPt = emit(`IFCCARTESIANPOINT((0.,0.,0.))`);
  const zDir = emit(`IFCDIRECTION((0.,0.,1.))`);
  const xDir = emit(`IFCDIRECTION((1.,0.,0.))`);
  const worldAxis = emit(`IFCAXIS2PLACEMENT3D(#${originPt},#${zDir},#${xDir})`);
  const geomCtx = emit(
    `IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#${worldAxis},$)`
  );

  const mmUnit = emit(`IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)`);
  const areaUnit = emit(`IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)`);
  const volUnit = emit(`IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)`);
  const unitAssign = emit(`IFCUNITASSIGNMENT((#${mmUnit},#${areaUnit},#${volUnit}))`);

  const projectId = emit(
    `IFCPROJECT(${ifcString(makeGuid(model.projectId))},#${ownerHistId},${ifcString(
      model.projectName
    )},'BuildOS Canonical BIM Export',$,$,$,(#${geomCtx}),#${unitAssign})`
  );
  const siteId = emit(
    `IFCSITE(${ifcString(makeGuid(`${model.projectId}-site`))},#${ownerHistId},'Site',$,$,$,$,$,.ELEMENT.,$,$,$,$,$)`
  );
  const bldgId = emit(
    `IFCBUILDING(${ifcString(makeGuid(`${model.projectId}-bldg`))},#${ownerHistId},${ifcString(
      model.buildingName || model.projectName
    )},$,$,$,$,$,.ELEMENT.,$,$,$)`
  );

  emit(
    `IFCRELAGGREGATES(${ifcString(makeGuid('rel-proj-site'))},#${ownerHistId},$,$,#${projectId},(#${siteId}))`
  );
  emit(
    `IFCRELAGGREGATES(${ifcString(makeGuid('rel-site-bldg'))},#${ownerHistId},$,$,#${siteId},(#${bldgId}))`
  );

  const storeyIds: number[] = [];
  const floorToStorey = new Map<string, number>();

  for (const fl of model.floors) {
    const pt = emit(`IFCCARTESIANPOINT((0.,0.,${fl.elevationMm.toFixed(1)}))`);
    const axis = emit(`IFCAXIS2PLACEMENT3D(#${pt},#${zDir},#${xDir})`);
    const lp = emit(`IFCLOCALPLACEMENT($,#${axis})`);
    const stId = emit(
      `IFCBUILDINGSTOREY(${ifcString(makeGuid(fl.id))},#${ownerHistId},${ifcString(
        fl.name
      )},$,$,#${lp},$,$,.ELEMENT.,${fl.elevationMm.toFixed(1)})`
    );
    storeyIds.push(stId);
    floorToStorey.set(fl.id, stId);
  }

  if (storeyIds.length > 0) {
    emit(
      `IFCRELAGGREGATES(${ifcString(makeGuid('rel-bldg-storeys'))},#${ownerHistId},$,$,#${bldgId},(${storeyIds
        .map((id) => `#${id}`)
        .join(',')}))`
    );
  }

  const storeyElements = new Map<number, number[]>();
  const registerInStorey = (floorId: string, elemId: number) => {
    const sid = floorToStorey.get(floorId) ?? storeyIds[0];
    if (!sid) return;
    const arr = storeyElements.get(sid) || [];
    arr.push(elemId);
    storeyElements.set(sid, arr);
  };

  const makeBoxPlacement = (xMm: number, yMm: number, zMm: number, rotDeg: number) => {
    const rad = (rotDeg * Math.PI) / 180;
    const cx = Math.cos(rad);
    const sy = Math.sin(rad);
    const pt = emit(`IFCCARTESIANPOINT((${xMm.toFixed(1)},${(-yMm).toFixed(1)},${zMm.toFixed(1)}))`);
    const dir = emit(`IFCDIRECTION((${cx.toFixed(5)},${(-sy).toFixed(5)},0.))`);
    const ax = emit(`IFCAXIS2PLACEMENT3D(#${pt},#${zDir},#${dir})`);
    return emit(`IFCLOCALPLACEMENT($,#${ax})`);
  };

  const makeExtrudedRep = (wMm: number, dMm: number, hMm: number) => {
    const profPos = emit(`IFCCARTESIANPOINT((0.,0.))`);
    const profDir = emit(`IFCDIRECTION((1.,0.))`);
    const profAx = emit(`IFCAXIS2PLACEMENT2D(#${profPos},#${profDir})`);
    const rect = emit(
      `IFCRECTANGLEPROFILEDEF(.AREA.,$,#${profAx},${Math.max(20, wMm).toFixed(1)},${Math.max(
        20,
        dMm
      ).toFixed(1)})`
    );
    const extAx = emit(`IFCAXIS2PLACEMENT3D(#${originPt},#${zDir},#${xDir})`);
    const solid = emit(
      `IFCEXTRUDEDAREASOLID(#${rect},#${extAx},#${zDir},${Math.max(20, hMm).toFixed(1)})`
    );
    const shapeRep = emit(`IFCSHAPEREPRESENTATION(#${geomCtx},'Body','SweptSolid',(#${solid}))`);
    return emit(`IFCPRODUCTDEFINITIONSHAPE($,$,(#${shapeRep}))`);
  };

  const emitWall = (w: WallComponent) => {
    const dx = w.endMm.x - w.startMm.x;
    const dy = w.endMm.y - w.startMm.y;
    const len = Math.max(100, Math.hypot(dx, dy));
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const mx = (w.startMm.x + w.endMm.x) / 2;
    const my = (w.startMm.y + w.endMm.y) / 2;
    const lp = makeBoxPlacement(mx, my, w.elevationMm, ang);
    const shape = makeExtrudedRep(len, w.thicknessMm, w.heightMm);
    const wallId = emit(
      `IFCWALLSTANDARDCASE(${ifcString(makeGuid(w.id))},#${ownerHistId},${ifcString(
        w.name
      )},${ifcString(w.structuralRole)},${ifcString(w.code)},#${lp},#${shape},${ifcString(w.id)},$)`
    );
    registerInStorey(w.floorId, wallId);
  };

  for (const w of model.walls) {
    emitWall(w);
  }

  for (const op of model.openings) {
    const host = model.walls.find((w) => w.id === op.hostWallId);
    if (!host) continue;
    const dx = host.endMm.x - host.startMm.x;
    const dy = host.endMm.y - host.startMm.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const cx = host.startMm.x + ux * (op.offsetAlongWallMm + op.widthMm / 2);
    const cy = host.startMm.y + uy * (op.offsetAlongWallMm + op.widthMm / 2);
    const lp = makeBoxPlacement(cx, cy, host.elevationMm + op.sillElevationMm, ang);
    const shape = makeExtrudedRep(op.widthMm, Math.max(80, host.thicknessMm * 0.6), op.heightMm);
    const entityName = op.kind === 'door' ? 'IFCDOOR' : 'IFCWINDOW';
    const opId = emit(
      `${entityName}(${ifcString(makeGuid(op.id))},#${ownerHistId},${ifcString(
        op.name
      )},$,${ifcString(op.code)},#${lp},#${shape},${ifcString(op.id)},${op.heightMm.toFixed(
        1
      )},${op.widthMm.toFixed(1)},$,$,$)`
    );
    registerInStorey(op.floorId, opId);
  }

  for (const obj of model.objects) {
    const lp = makeBoxPlacement(obj.xMm, obj.yMm, obj.zMm, obj.rotationDeg);
    const shape = makeExtrudedRep(obj.widthMm, obj.depthMm, obj.heightMm);
    let ifcType = 'IFCBUILDINGELEMENTPROXY';
    let predef = '.USERDEFINED.';
    if (obj.kind === 'slab' || obj.kind === 'roof') {
      ifcType = obj.kind === 'roof' ? 'IFCROOF' : 'IFCSLAB';
      predef = obj.kind === 'roof' ? '.FLAT_ROOF.' : '.FLOOR.';
    } else if (obj.kind === 'column' || obj.kind === 'pedestal') {
      ifcType = 'IFCCOLUMN';
      predef = '.COLUMN.';
    } else if (obj.kind === 'beam' || obj.kind === 'bracing') {
      ifcType = 'IFCBEAM';
      predef = '.BEAM.';
    } else if (obj.kind === 'stair') {
      ifcType = 'IFCSTAIR';
      predef = '.STRAIGHT_RUN_STAIR.';
    } else if (obj.kind === 'furniture') {
      ifcType = 'IFCFURNISHINGELEMENT';
      predef = '';
    }
    const objId = emit(
      `${ifcType}(${ifcString(makeGuid(obj.id))},#${ownerHistId},${ifcString(
        obj.name
      )},$,${ifcString(obj.code)},#${lp},#${shape},${ifcString(obj.id)}${predef ? `,${predef}` : ''})`
    );
    registerInStorey(obj.floorId, objId);
  }

  storeyElements.forEach((elemIds, sid) => {
    if (elemIds.length === 0) return;
    emit(
      `IFCRELCONTAINEDINSPATIALSTRUCTURE(${ifcString(
        makeGuid(`rel-${sid}`)
      )},#${ownerHistId},'SpatialContainment',$,(${elemIds.map((e) => `#${e}`).join(',')}),#${sid})`
    );
  });

  return [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('ViewDefinition [CoordinationView_V2.0]'),'2;1');",
    `FILE_NAME('${model.projectId}.ifc','${nowIso}',('BuildOS Studio'),('BuildOS'),'BuildOS IFC4 Exporter','BuildOS 4.0','');`,
    "FILE_SCHEMA(('IFC4'));",
    'ENDSEC;',
    'DATA;',
    ...lines,
    'ENDSEC;',
    'END-ISO-10303-21;',
    '',
  ].join('\n');
}

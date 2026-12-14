import * as THREE from 'three';
import { wallCornersMm, wallLengthMm, wallUnitVectors } from './geometry';
import { resolveMaterial } from './materials';
import { getRouteFittings, getRouteSegments } from './routingEngine';
import {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  CONSTRUCTION_PHASES,
  ConstructionPhaseId,
  DetectedClash,
  LightingPresetId,
  MaterialDefinition,
  MaterialId,
  MepRouteNetwork,
  MepSystemType,
  OpeningComponent,
  Point2D,
  RoomPolygon,
  ViewportRenderMode,
  WallComponent,
} from './types';

export const MM_TO_M = 0.001;
export const MODEL_CENTER_X_MM = 7400;
export const MODEL_CENTER_Y_MM = 4800;

export function getPhaseOrder(phaseId?: ConstructionPhaseId): number {
  if (!phaseId) return 3;
  return CONSTRUCTION_PHASES.find((p) => p.id === phaseId)?.order ?? 3;
}

export function cadMmToWorldVec(pt: Point2D, elevMm = 0): THREE.Vector3 {
  return new THREE.Vector3(
    (pt.x - MODEL_CENTER_X_MM) * MM_TO_M,
    elevMm * MM_TO_M,
    (pt.y - MODEL_CENTER_Y_MM) * MM_TO_M
  );
}

export function worldVecToCadMm(v: THREE.Vector3): { pt: Point2D; zMm: number } {
  return {
    pt: {
      x: Math.round(v.x / MM_TO_M + MODEL_CENTER_X_MM),
      y: Math.round(v.z / MM_TO_M + MODEL_CENTER_Y_MM),
    },
    zMm: Math.round(v.y / MM_TO_M),
  };
}

export interface LightingRigConfig {
  id: LightingPresetId;
  label: string;
  backgroundHex: string;
  fogHex: string;
  sunPos: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  envIntensity: number;
  interiorIntensity: number;
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingRigConfig> = {
  morning: {
    id: 'morning',
    label: 'Morning',
    backgroundHex: '#F3F1EC',
    fogHex: '#F3F1EC',
    sunPos: [20, 14, 10],
    sunColor: '#FFE8C8',
    sunIntensity: 2.0,
    hemiSky: '#DCEAF7',
    hemiGround: '#CBBFA8',
    hemiIntensity: 0.72,
    envIntensity: 0.68,
    interiorIntensity: 0.4,
  },
  afternoon: {
    id: 'afternoon',
    label: 'Afternoon',
    backgroundHex: '#F7F6F2',
    fogHex: '#F7F6F2',
    sunPos: [14, 24, 15],
    sunColor: '#FFF9F0',
    sunIntensity: 2.4,
    hemiSky: '#EAF2FA',
    hemiGround: '#D2C8B6',
    hemiIntensity: 0.78,
    envIntensity: 0.74,
    interiorIntensity: 0.25,
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    backgroundHex: '#E8DBD0',
    fogHex: '#E8DBD0',
    sunPos: [-22, 7.5, 14],
    sunColor: '#FFB370',
    sunIntensity: 2.15,
    hemiSky: '#D5B2AE',
    hemiGround: '#826C5B',
    hemiIntensity: 0.58,
    envIntensity: 0.52,
    interiorIntensity: 2.8,
  },
  twilight: {
    id: 'twilight',
    label: 'Twilight',
    backgroundHex: '#132733',
    fogHex: '#132733',
    sunPos: [-16, 8, -14],
    sunColor: '#8CAED6',
    sunIntensity: 0.75,
    hemiSky: '#3A5A78',
    hemiGround: '#1A242B',
    hemiIntensity: 0.42,
    envIntensity: 0.34,
    interiorIntensity: 6.8,
  },
  night: {
    id: 'night',
    label: 'Night',
    backgroundHex: '#0A1720',
    fogHex: '#0A1720',
    sunPos: [12, 18, -16],
    sunColor: '#6E8EB8',
    sunIntensity: 0.35,
    hemiSky: '#1E3346',
    hemiGround: '#0E151B',
    hemiIntensity: 0.26,
    envIntensity: 0.2,
    interiorIntensity: 9.5,
  },
};

export const ROUTE_SYSTEM_COLORS: Record<MepSystemType, string> = {
  conduit: '#B18B60',
  'cable-tray': '#C49A45',
  trunking: '#8B7355',
  'cold-water': '#1F77B4',
  'hot-water': '#D94F3D',
  drainage: '#4B5563',
  sewage: '#2D5A43',
  vent: '#8A7E57',
  'supply-duct': '#2E7D9B',
  'return-duct': '#5C6F7E',
  'exhaust-duct': '#785832',
  'fresh-air-duct': '#2C9973',
};

function createProceduralTexture(mat: MaterialDefinition): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = mat.colorHex;
    ctx.fillRect(0, 0, size, size);

    if (mat.id === 'travertine' || mat.id === 'stone') {
      ctx.fillStyle = mat.accentHex;
      for (let y = 0; y < size; y += 16) {
        ctx.globalAlpha = 0.14 + ((y * 7) % 10) * 0.012;
        ctx.fillRect(0, y, size, 3 + ((y / 16) % 3));
      }
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = mat.accentHex;
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 4; row++) {
        const y = row * 64;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
        const xOff = (row % 2) * 64;
        ctx.beginPath();
        ctx.moveTo(xOff + 64, y);
        ctx.lineTo(xOff + 64, y + 64);
        ctx.stroke();
      }
    } else if (mat.id === 'oak') {
      ctx.strokeStyle = mat.accentHex;
      for (let i = 0; i < 42; i++) {
        ctx.globalAlpha = 0.12 + (i % 4) * 0.04;
        ctx.lineWidth = 1 + (i % 2);
        const y = (i * 6.2) % size;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + 4, size * 0.7, y - 4, size, y);
        ctx.stroke();
      }
    } else if (mat.id === 'brick') {
      ctx.fillStyle = mat.accentHex;
      ctx.globalAlpha = 0.65;
      for (let row = 0; row < 8; row++) {
        const y = row * 32;
        ctx.fillRect(0, y, size, 3);
        const offset = (row % 2) * 32;
        for (let col = 0; col < 4; col++) {
          ctx.fillRect((col * 64 + offset) % size, y, 3, 32);
        }
      }
    } else if (mat.id === 'concrete' || mat.id === 'plaster') {
      for (let i = 0; i < 450; i++) {
        ctx.globalAlpha = 0.07;
        ctx.fillStyle = i % 2 === 0 ? mat.accentHex : '#FFFFFF';
        const rx = (i * 73) % size;
        const ry = (i * 139) % size;
        ctx.fillRect(rx, ry, 4, 2);
      }
      if (mat.id === 'concrete') {
        ctx.globalAlpha = 0.14;
        ctx.strokeStyle = mat.accentHex;
        for (let y = 0; y < size; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(size, y);
          ctx.stroke();
        }
      }
    } else if (mat.id === 'ceramic' || mat.id === 'marble') {
      ctx.strokeStyle = mat.accentHex;
      ctx.globalAlpha = mat.id === 'marble' ? 0.28 : 0.2;
      if (mat.id === 'marble') {
        for (let i = 0; i < 6; i++) {
          ctx.lineWidth = 1.5 + (i % 2);
          ctx.beginPath();
          ctx.moveTo(0, i * 44);
          ctx.bezierCurveTo(90, i * 44 + 28, 160, i * 44 - 20, size, i * 44 + 12);
          ctx.stroke();
        }
      } else {
        for (let x = 0; x < size; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, size);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, x);
          ctx.lineTo(size, x);
          ctx.stroke();
        }
      }
    } else if (mat.id === 'metal') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = 0.08;
      for (let y = 0; y < size; y += 3) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const rep = Math.max(0.4, mat.textureScale);
  tex.repeat.set(rep, rep);
  return tex;
}

export class MaterialCache {
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private textures = new Map<string, THREE.CanvasTexture>();
  private maxAnisotropy = 1;

  setMaxAnisotropy(val: number) {
    this.maxAnisotropy = Math.max(1, val);
  }

  getMaterial(
    matId: MaterialId,
    overrides: Partial<Record<MaterialId, Partial<MaterialDefinition>>>,
    renderMode: ViewportRenderMode,
    clippingPlanes: THREE.Plane[],
    forceTranslucent = false
  ): THREE.MeshStandardMaterial {
    const def = resolveMaterial(matId, overrides);
    const key = `${matId}|${renderMode}|${clippingPlanes.length}|${forceTranslucent ? 'tr' : 'op'}`;
    let cached = this.materials.get(key);
    if (!cached) {
      let tex = this.textures.get(matId);
      if (!tex && def.id !== 'glass') {
        tex = createProceduralTexture(def);
        tex.anisotropy = this.maxAnisotropy;
        this.textures.set(matId, tex);
      }

      const isGlass = def.id === 'glass';
      const isXray = (renderMode === 'xray' || forceTranslucent) && !isGlass;
      cached = new THREE.MeshStandardMaterial({
        color: new THREE.Color(def.colorHex),
        map: tex || null,
        roughness: def.roughness,
        metalness: def.metalness,
        transparent: isGlass || def.opacity < 0.99 || isXray,
        opacity: forceTranslucent ? 0.28 : isXray ? 0.24 : def.opacity,
        depthWrite: !(isGlass || isXray),
        wireframe: renderMode === 'wireframe',
        side: isGlass ? THREE.DoubleSide : THREE.FrontSide,
        clippingPlanes: clippingPlanes.length > 0 ? clippingPlanes : [],
        clipShadows: clippingPlanes.length > 0,
      });
      this.materials.set(key, cached);
    } else {
      cached.color.set(def.colorHex);
      cached.roughness = def.roughness;
      cached.metalness = def.metalness;
      const isGlass = def.id === 'glass';
      const isXray = (renderMode === 'xray' || forceTranslucent) && !isGlass;
      cached.transparent = isGlass || def.opacity < 0.99 || isXray;
      cached.opacity = forceTranslucent ? 0.28 : isXray ? 0.24 : def.opacity;
      cached.depthWrite = !(isGlass || isXray);
      cached.wireframe = renderMode === 'wireframe';
      cached.clippingPlanes = clippingPlanes;
      cached.clipShadows = clippingPlanes.length > 0;
      if (cached.map) {
        cached.map.repeat.set(def.textureScale, def.textureScale);
      }
      cached.needsUpdate = true;
    }
    return cached;
  }

  refreshTextures(overrides: Partial<Record<MaterialId, Partial<MaterialDefinition>>>) {
    this.textures.forEach((tex, matId) => {
      tex.dispose();
      const def = resolveMaterial(matId as MaterialId, overrides);
      const next = createProceduralTexture(def);
      next.anisotropy = this.maxAnisotropy;
      this.textures.set(matId, next);
      this.materials.forEach((m, key) => {
        if (key.startsWith(`${matId}|`)) {
          m.map = next;
          m.needsUpdate = true;
        }
      });
    });
  }

  dispose() {
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.materials.clear();
    this.textures.clear();
  }
}

export function buildWallMeshGroup(
  wall: WallComponent,
  hostedOpenings: OpeningComponent[],
  mat: THREE.Material,
  floorElevMm: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = `wall-${wall.id}`;

  const lenM = Math.max(0.05, wallLengthMm(wall) * MM_TO_M);
  const heightM = Math.max(0.2, wall.heightMm * MM_TO_M);
  const thickM = Math.max(0.05, wall.thicknessMm * MM_TO_M);

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(lenM, 0);
  shape.lineTo(lenM, heightM);
  shape.lineTo(0, heightM);
  shape.closePath();

  for (const op of hostedOpenings) {
    if (!op.visible) continue;
    const u0 = Math.max(0.02, op.offsetAlongWallMm * MM_TO_M);
    const u1 = Math.min(lenM - 0.02, (op.offsetAlongWallMm + op.widthMm) * MM_TO_M);
    const v0 = Math.max(0, op.sillElevationMm * MM_TO_M);
    const v1 = Math.min(heightM - 0.02, (op.sillElevationMm + op.heightMm) * MM_TO_M);
    if (u1 - u0 < 0.1 || v1 - v0 < 0.1) continue;

    const hole = new THREE.Path();
    hole.moveTo(u0, v0);
    hole.lineTo(u0, v1);
    hole.lineTo(u1, v1);
    hole.lineTo(u1, v0);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickM,
    bevelEnabled: false,
    steps: 1,
  });
  geom.translate(0, 0, -thickM / 2);
  geom.computeVertexNormals();

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.bimId = wall.id;
  mesh.layers.enable(1);

  const worldPos = cadMmToWorldVec(wall.startMm, floorElevMm);
  const angleY = -Math.atan2(
    wall.endMm.y - wall.startMm.y,
    wall.endMm.x - wall.startMm.x
  );
  group.position.copy(worldPos);
  group.rotation.y = angleY;
  group.add(mesh);

  return group;
}

export function buildOpeningMeshGroup(
  op: OpeningComponent,
  hostWall: WallComponent,
  panelMat: THREE.Material,
  frameMat: THREE.Material,
  floorElevMm: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = `opening-${op.id}`;

  const wM = op.widthMm * MM_TO_M;
  const hM = op.heightMm * MM_TO_M;
  const sillM = op.sillElevationMm * MM_TO_M;
  const frameDepthM = Math.max(0.12, hostWall.thicknessMm * MM_TO_M + 0.02);
  const jambW = 0.055;

  const startPos = cadMmToWorldVec(hostWall.startMm, floorElevMm);
  const angleY = -Math.atan2(
    hostWall.endMm.y - hostWall.startMm.y,
    hostWall.endMm.x - hostWall.startMm.x
  );

  group.position.copy(startPos);
  group.rotation.y = angleY;

  const uCenter = (op.offsetAlongWallMm + op.widthMm / 2) * MM_TO_M;
  const vCenter = sillM + hM / 2;

  const addPart = (
    geom: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.bimId = op.id;
    m.layers.enable(1);
    group.add(m);
    return m;
  };

  addPart(new THREE.BoxGeometry(jambW, hM, frameDepthM), frameMat, uCenter - wM / 2 + jambW / 2, vCenter, 0);
  addPart(new THREE.BoxGeometry(jambW, hM, frameDepthM), frameMat, uCenter + wM / 2 - jambW / 2, vCenter, 0);
  addPart(new THREE.BoxGeometry(wM, jambW, frameDepthM), frameMat, uCenter, sillM + hM - jambW / 2, 0);

  if (op.kind === 'door') {
    const leafW = Math.max(0.2, wM - jambW * 2);
    const leafH = Math.max(0.4, hM - jambW);
    const leafGeom = new THREE.BoxGeometry(leafW, leafH, 0.055);
    const hingeOffset = op.swingDirection === 'pivot' ? 0 : -leafW / 2;
    leafGeom.translate(-hingeOffset, 0, 0);
    const swingAngle = op.swingDirection === 'pivot' ? 0.34 : 0.42;
    const leafX = op.swingDirection === 'pivot' ? uCenter : uCenter + hingeOffset;
    addPart(leafGeom, panelMat, leafX, sillM + leafH / 2, 0, swingAngle);

    addPart(
      new THREE.CylinderGeometry(0.015, 0.015, 0.48, 8),
      frameMat,
      uCenter + leafW * 0.25,
      sillM + 1.05,
      0.08
    );
  } else {
    addPart(new THREE.BoxGeometry(wM, jambW, frameDepthM + 0.04), frameMat, uCenter, sillM + jambW / 2, 0);
    addPart(
      new THREE.BoxGeometry(Math.max(0.2, wM - jambW * 2), Math.max(0.2, hM - jambW * 2), 0.025),
      panelMat,
      uCenter,
      vCenter,
      0
    );

    const count = op.mullionCount ?? 2;
    if (count > 0) {
      const mullGeom = new THREE.BoxGeometry(0.045, Math.max(0.2, hM - jambW * 2), frameDepthM * 0.72);
      if (count > 6) {
        const inst = new THREE.InstancedMesh(mullGeom, frameMat, count);
        const dummy = new THREE.Object3D();
        for (let i = 1; i <= count; i++) {
          const frac = i / (count + 1);
          dummy.position.set(uCenter - wM / 2 + frac * wM, vCenter, 0);
          dummy.updateMatrix();
          inst.setMatrixAt(i - 1, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.userData.bimId = op.id;
        inst.layers.enable(1);
        group.add(inst);
      } else {
        for (let i = 1; i <= count; i++) {
          const frac = i / (count + 1);
          addPart(mullGeom.clone(), frameMat, uCenter - wM / 2 + frac * wM, vCenter, 0);
        }
        mullGeom.dispose();
      }
    }
  }

  return group;
}

export function buildRoomFloorMesh(
  room: RoomPolygon,
  mat: THREE.Material,
  floorElevMm: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = `room-${room.id}`;
  if (room.polygonMm.length < 3) return group;

  const shape = new THREE.Shape();
  room.polygonMm.forEach((pt, idx) => {
    const wx = (pt.x - MODEL_CENTER_X_MM) * MM_TO_M;
    const wz = -(pt.y - MODEL_CENTER_Y_MM) * MM_TO_M;
    if (idx === 0) shape.moveTo(wx, wz);
    else shape.lineTo(wx, wz);
  });
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape);
  geom.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.y = floorElevMm * MM_TO_M + 0.015;
  mesh.receiveShadow = true;
  mesh.userData.bimId = room.id;
  mesh.layers.enable(1);
  group.add(mesh);
  return group;
}

/**
 * Generates realistic 3D longitudinal rebar + transverse stirrup cage inside RC members
 * using InstancedMesh for low draw calls.
 */
function buildRebarCageForObject(
  obj: BuildingObjectComponent,
  wM: number,
  dM: number,
  hM: number,
  clippingPlanes: THREE.Plane[]
): THREE.Group {
  const cage = new THREE.Group();
  const spec = obj.structuralProps?.rebarSpec || {
    mainBarDiaMm: 20,
    mainBarCount: 8,
    stirrupDiaMm: 10,
    stirrupSpacingMm: 160,
    coverMm: 40,
    showRebar: true,
  };
  const coverM = Math.max(0.025, spec.coverMm * MM_TO_M);
  const barRadius = Math.max(0.008, (spec.mainBarDiaMm * MM_TO_M) / 2);
  const stirrupT = Math.max(0.005, spec.stirrupDiaMm * MM_TO_M);

  const rebarMat = new THREE.MeshStandardMaterial({
    color: '#D96B27',
    roughness: 0.35,
    metalness: 0.85,
    clippingPlanes: clippingPlanes.length > 0 ? clippingPlanes : [],
  });
  const stirrupMat = new THREE.MeshStandardMaterial({
    color: '#2F6F95',
    roughness: 0.4,
    metalness: 0.78,
    clippingPlanes: clippingPlanes.length > 0 ? clippingPlanes : [],
  });

  if (obj.kind === 'footing' || obj.kind === 'slab') {
    // Orthogonal bottom rebar mesh
    const countX = Math.max(4, Math.min(12, Math.floor(wM / 0.25)));
    const countZ = Math.max(4, Math.min(12, Math.floor(dM / 0.25)));
    const barGeoX = new THREE.CylinderGeometry(barRadius, barRadius, Math.max(0.2, dM - coverM * 2), 6);
    barGeoX.rotateX(Math.PI / 2);
    const instX = new THREE.InstancedMesh(barGeoX, rebarMat, countX);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < countX; i++) {
      const frac = countX === 1 ? 0.5 : i / (countX - 1);
      dummy.position.set(-wM / 2 + coverM + frac * (wM - coverM * 2), coverM + barRadius, 0);
      dummy.updateMatrix();
      instX.setMatrixAt(i, dummy.matrix);
    }
    instX.instanceMatrix.needsUpdate = true;
    instX.computeBoundingSphere();
    instX.userData.bimId = obj.id;
    instX.layers.enable(1);
    cage.add(instX);

    const barGeoZ = new THREE.CylinderGeometry(barRadius, barRadius, Math.max(0.2, wM - coverM * 2), 6);
    barGeoZ.rotateZ(Math.PI / 2);
    const instZ = new THREE.InstancedMesh(barGeoZ, stirrupMat, countZ);
    for (let i = 0; i < countZ; i++) {
      const frac = countZ === 1 ? 0.5 : i / (countZ - 1);
      dummy.position.set(0, coverM + barRadius * 3, -dM / 2 + coverM + frac * (dM - coverM * 2));
      dummy.updateMatrix();
      instZ.setMatrixAt(i, dummy.matrix);
    }
    instZ.instanceMatrix.needsUpdate = true;
    instZ.computeBoundingSphere();
    instZ.userData.bimId = obj.id;
    instZ.layers.enable(1);
    cage.add(instZ);
    return cage;
  }

  if (obj.kind === 'beam') {
    const isSpanX = wM >= dM;
    const spanLen = Math.max(0.2, (isSpanX ? wM : dM) - coverM * 2);
    const crossW = Math.max(0.08, (isSpanX ? dM : wM) - coverM * 2);
    const crossH = Math.max(0.08, hM - coverM * 2);

    // Longitudinal top & bottom bars
    const barGeo = new THREE.CylinderGeometry(barRadius, barRadius, spanLen, 6);
    if (isSpanX) barGeo.rotateZ(Math.PI / 2);
    else barGeo.rotateX(Math.PI / 2);

    const offsets = [
      [-crossW / 2, coverM],
      [crossW / 2, coverM],
      [0, coverM],
      [-crossW / 2, hM - coverM],
      [crossW / 2, hM - coverM],
    ];
    const barInst = new THREE.InstancedMesh(barGeo, rebarMat, offsets.length);
    const dummy = new THREE.Object3D();
    offsets.forEach(([offC, offY], idx) => {
      dummy.position.set(isSpanX ? 0 : offC, offY, isSpanX ? offC : 0);
      dummy.updateMatrix();
      barInst.setMatrixAt(idx, dummy.matrix);
    });
    barInst.instanceMatrix.needsUpdate = true;
    barInst.computeBoundingSphere();
    barInst.userData.bimId = obj.id;
    barInst.layers.enable(1);
    cage.add(barInst);

    // Transverse stirrups along beam span
    const spacingM = Math.max(0.14, spec.stirrupSpacingMm * MM_TO_M);
    const nStirrups = Math.min(28, Math.max(3, Math.floor(spanLen / spacingM)));
    const stirGeo = isSpanX
      ? new THREE.BoxGeometry(stirrupT, crossH, crossW + stirrupT)
      : new THREE.BoxGeometry(crossW + stirrupT, crossH, stirrupT);
    const stirInst = new THREE.InstancedMesh(stirGeo, stirrupMat, nStirrups);
    for (let i = 0; i < nStirrups; i++) {
      const pos = -spanLen / 2 + ((i + 0.5) / nStirrups) * spanLen;
      dummy.position.set(isSpanX ? pos : 0, hM / 2, isSpanX ? 0 : pos);
      dummy.updateMatrix();
      stirInst.setMatrixAt(i, dummy.matrix);
    }
    stirInst.instanceMatrix.needsUpdate = true;
    stirInst.computeBoundingSphere();
    stirInst.userData.bimId = obj.id;
    stirInst.layers.enable(1);
    cage.add(stirInst);
    return cage;
  }

  // Vertical RC Column or Pedestal
  const innerW = Math.max(0.08, wM - coverM * 2);
  const innerD = Math.max(0.08, dM - coverM * 2);
  const basePositions: Array<[number, number]> = [
    [-innerW / 2, -innerD / 2],
    [innerW / 2, -innerD / 2],
    [innerW / 2, innerD / 2],
    [-innerW / 2, innerD / 2],
    [0, -innerD / 2],
    [0, innerD / 2],
    [-innerW / 2, 0],
    [innerW / 2, 0],
  ];
  const barPositions = basePositions.slice(0, Math.max(4, Math.min(8, spec.mainBarCount)));

  const barGeo = new THREE.CylinderGeometry(barRadius, barRadius, Math.max(0.2, hM - coverM), 6);
  const barInst = new THREE.InstancedMesh(barGeo, rebarMat, barPositions.length);
  const dummy = new THREE.Object3D();
  barPositions.forEach(([bx, bz], i) => {
    dummy.position.set(bx, hM / 2, bz);
    dummy.updateMatrix();
    barInst.setMatrixAt(i, dummy.matrix);
  });
  barInst.instanceMatrix.needsUpdate = true;
  barInst.computeBoundingSphere();
  barInst.userData.bimId = obj.id;
  barInst.layers.enable(1);
  cage.add(barInst);

  const spacingM = Math.max(0.12, spec.stirrupSpacingMm * MM_TO_M);
  const nTies = Math.min(24, Math.max(3, Math.floor(hM / spacingM)));
  const tieGeo = new THREE.BoxGeometry(innerW + stirrupT * 2, stirrupT, innerD + stirrupT * 2);
  const tieInst = new THREE.InstancedMesh(tieGeo, stirrupMat, nTies);
  for (let i = 0; i < nTies; i++) {
    const ty = coverM + ((i + 0.5) / nTies) * Math.max(0.1, hM - coverM * 2);
    dummy.position.set(0, ty, 0);
    dummy.updateMatrix();
    tieInst.setMatrixAt(i, dummy.matrix);
  }
  tieInst.instanceMatrix.needsUpdate = true;
  tieInst.computeBoundingSphere();
  tieInst.userData.bimId = obj.id;
  tieInst.layers.enable(1);
  cage.add(tieInst);

  return cage;
}

export function buildObjectMeshGroup(
  obj: BuildingObjectComponent,
  primaryMat: THREE.Material,
  secondaryMat: THREE.Material,
  floorElevMm: number,
  options?: {
    showRebar?: boolean;
    clippingPlanes?: THREE.Plane[];
  }
): THREE.Group {
  const group = new THREE.Group();
  group.name = `obj-${obj.id}`;

  const wM = Math.max(0.06, obj.widthMm * MM_TO_M);
  const dM = Math.max(0.06, obj.depthMm * MM_TO_M);
  const hM = Math.max(0.04, obj.heightMm * MM_TO_M);

  const worldPos = cadMmToWorldVec({ x: obj.xMm, y: obj.yMm }, obj.zMm ?? floorElevMm);
  group.position.copy(worldPos);
  group.rotation.y = (-obj.rotationDeg * Math.PI) / 180;

  const addMesh = (
    geom: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.bimId = obj.id;
    m.layers.enable(1);
    group.add(m);
    return m;
  };

  const wantRebar =
    Boolean(options?.showRebar) && Boolean(obj.structuralProps?.rebarSpec);

  if (obj.kind === 'footing') {
    addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
    addMesh(new THREE.BoxGeometry(wM * 0.56, 0.06, dM * 0.56), primaryMat, 0, hM + 0.03, 0);
    if (wantRebar) {
      group.add(buildRebarCageForObject(obj, wM, dM, hM, options?.clippingPlanes || []));
    }
  } else if (obj.kind === 'pedestal') {
    addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
    if (wantRebar) {
      group.add(buildRebarCageForObject(obj, wM, dM, hM, options?.clippingPlanes || []));
    }
  } else if (obj.kind === 'column') {
    if (obj.subtype === 'rc-column' || obj.materialId === 'concrete') {
      addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
      if (wantRebar) {
        group.add(buildRebarCageForObject(obj, wM, dM, hM, options?.clippingPlanes || []));
      }
    } else {
      addMesh(new THREE.BoxGeometry(wM * 1.35, 0.04, dM * 1.35), secondaryMat, 0, 0.02, 0);
      addMesh(new THREE.BoxGeometry(wM, 0.045, dM), primaryMat, 0, hM / 2, dM * 0.42);
      addMesh(new THREE.BoxGeometry(wM, 0.045, dM), primaryMat, 0, hM / 2, -dM * 0.42);
      addMesh(new THREE.BoxGeometry(wM * 0.24, hM, dM * 0.84), primaryMat, 0, hM / 2, 0);
      addMesh(new THREE.BoxGeometry(wM * 1.25, 0.04, dM * 1.25), secondaryMat, 0, hM - 0.02, 0);
    }
  } else if (obj.kind === 'beam') {
    if (obj.subtype === 'rc-beam' || obj.materialId === 'concrete') {
      addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
      if (wantRebar) {
        group.add(buildRebarCageForObject(obj, wM, dM, hM, options?.clippingPlanes || []));
      }
    } else {
      addMesh(new THREE.BoxGeometry(wM, 0.045, dM), primaryMat, 0, hM - 0.025, 0);
      addMesh(new THREE.BoxGeometry(wM, 0.045, dM), primaryMat, 0, 0.025, 0);
      addMesh(new THREE.BoxGeometry(wM, hM - 0.08, dM * 0.24), primaryMat, 0, hM / 2, 0);
    }
  } else if (obj.kind === 'bracing') {
    const diagLen = Math.hypot(dM, hM);
    const angle = Math.atan2(hM, dM);
    addMesh(new THREE.BoxGeometry(wM * 0.55, 0.09, diagLen), primaryMat, 0, hM / 2, 0, angle, 0, 0);
    addMesh(new THREE.BoxGeometry(wM * 0.55, 0.09, diagLen), primaryMat, 0, hM / 2, 0, -angle, 0, 0);
    addMesh(new THREE.BoxGeometry(wM, 0.08, dM), secondaryMat, 0, hM - 0.04, 0);
  } else if (obj.kind === 'balcony') {
    addMesh(new THREE.BoxGeometry(wM, 0.22, dM), primaryMat, 0, 0.11, 0);
    // Glass balustrade & metal posts
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#CBE2F0',
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    });
    addMesh(new THREE.BoxGeometry(wM, Math.max(0.85, hM - 0.22), 0.025), glassMat, 0, 0.22 + (hM - 0.22) / 2, dM / 2 - 0.04);
    addMesh(new THREE.BoxGeometry(wM + 0.04, 0.045, 0.06), secondaryMat, 0, hM, dM / 2 - 0.04);
  } else if (obj.kind === 'slab' || obj.kind === 'shear-wall' || obj.kind === 'retaining-wall') {
    addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
    if (obj.kind === 'slab') {
      addMesh(new THREE.BoxGeometry(wM + 0.06, 0.04, dM + 0.06), secondaryMat, 0, hM - 0.02, 0);
    }
    if (wantRebar) {
      group.add(buildRebarCageForObject(obj, wM, dM, hM, options?.clippingPlanes || []));
    }
  } else if (obj.kind === 'roof') {
    if (obj.roofStyle === 'gable' && (obj.roofPitchDeg || 0) > 0) {
      const pitchRad = ((obj.roofPitchDeg || 16) * Math.PI) / 180;
      const ridgeH = Math.max(0.6, (dM / 2) * Math.tan(pitchRad));
      const shape = new THREE.Shape();
      shape.moveTo(-dM / 2, 0);
      shape.lineTo(0, ridgeH);
      shape.lineTo(dM / 2, 0);
      shape.closePath();
      const g = new THREE.ExtrudeGeometry(shape, { depth: wM, bevelEnabled: false });
      g.rotateY(Math.PI / 2);
      g.translate(-wM / 2, 0, 0);
      addMesh(g, primaryMat, 0, 0, 0);
    } else if (obj.roofStyle === 'hip' && (obj.roofPitchDeg || 0) > 0) {
      const pitchRad = ((obj.roofPitchDeg || 16) * Math.PI) / 180;
      const ridgeH = Math.max(0.6, (Math.min(wM, dM) / 2) * Math.tan(pitchRad));
      const cone = new THREE.ConeGeometry(Math.max(wM, dM) * 0.65, ridgeH, 4);
      cone.rotateY(Math.PI / 4);
      cone.scale(wM / Math.max(wM, dM), 1, dM / Math.max(wM, dM));
      addMesh(cone, primaryMat, 0, ridgeH / 2, 0);
    } else {
      addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
      addMesh(new THREE.BoxGeometry(wM + 0.14, 0.1, dM + 0.14), secondaryMat, 0, hM - 0.05, 0);
    }
  } else if (obj.kind === 'stair') {
    const risers = obj.stairRisers || 12;
    const treadW = wM / risers;
    const stepH = hM / risers;
    const treadGeom = new THREE.BoxGeometry(Math.max(0.24, treadW * 1.15), 0.065, dM);
    for (let s = 0; s < risers; s++) {
      const sx = -wM / 2 + treadW * (s + 0.5);
      const sy = stepH * (s + 1);
      addMesh(treadGeom.clone(), primaryMat, sx, sy, 0);
    }
    treadGeom.dispose();
    const diagLen = Math.hypot(wM, hM);
    const slopeAngle = Math.atan2(hM, wM);
    addMesh(new THREE.BoxGeometry(diagLen, 0.18, 0.09), secondaryMat, 0, hM / 2, -dM * 0.42, 0, 0, slopeAngle);
    addMesh(new THREE.BoxGeometry(diagLen, 0.18, 0.09), secondaryMat, 0, hM / 2, dM * 0.42, 0, 0, slopeAngle);
  } else if (obj.kind === 'furniture') {
    if (obj.furnitureType === 'sofa') {
      addMesh(new THREE.BoxGeometry(wM, 0.14, dM), secondaryMat, 0, 0.07, 0);
      addMesh(new THREE.BoxGeometry(wM - 0.1, 0.24, dM - 0.08), primaryMat, 0, 0.26, 0.03);
      addMesh(new THREE.BoxGeometry(wM, hM - 0.2, 0.22), primaryMat, 0, (hM + 0.16) / 2, -dM / 2 + 0.11);
      addMesh(new THREE.BoxGeometry(0.18, hM * 0.65, dM), primaryMat, -wM / 2 + 0.09, hM * 0.35, 0);
      addMesh(new THREE.BoxGeometry(0.18, hM * 0.65, dM), primaryMat, wM / 2 - 0.09, hM * 0.35, 0);
    } else if (obj.furnitureType === 'bed') {
      addMesh(new THREE.BoxGeometry(wM, 0.22, dM), primaryMat, 0, 0.11, 0);
      addMesh(new THREE.BoxGeometry(wM - 0.14, 0.24, dM - 0.18), secondaryMat, 0, 0.34, 0.04);
      addMesh(new THREE.BoxGeometry(wM + 0.2, hM + 0.35, 0.12), primaryMat, 0, (hM + 0.35) / 2, -dM / 2 + 0.06);
    } else if (obj.furnitureType === 'wardrobe' || obj.furnitureType === 'kitchen-cabinet') {
      addMesh(new THREE.BoxGeometry(wM, hM, dM), primaryMat, 0, hM / 2, 0);
      addMesh(new THREE.BoxGeometry(0.03, hM * 0.65, 0.04), secondaryMat, wM / 2 + 0.02, hM * 0.5, dM * 0.15);
      addMesh(new THREE.BoxGeometry(0.03, hM * 0.65, 0.04), secondaryMat, wM / 2 + 0.02, hM * 0.5, -dM * 0.15);
    } else if (obj.furnitureType === 'curtain') {
      const folds = 6;
      for (let i = 0; i < folds; i++) {
        const fx = -wM / 2 + ((i + 0.5) / folds) * wM;
        addMesh(new THREE.CylinderGeometry(dM * 0.45, dM * 0.45, hM, 10), primaryMat, fx, hM / 2, 0);
      }
    } else if (obj.furnitureType === 'island') {
      addMesh(new THREE.BoxGeometry(wM - 0.08, hM - 0.06, dM - 0.08), secondaryMat, 0, (hM - 0.06) / 2, 0);
      addMesh(new THREE.BoxGeometry(wM, 0.06, dM), primaryMat, 0, hM - 0.03, 0);
    } else {
      addMesh(new THREE.BoxGeometry(wM, 0.11, dM), primaryMat, 0, hM - 0.055, 0);
      addMesh(new THREE.BoxGeometry(0.36, hM - 0.11, dM * 0.66), primaryMat, -wM * 0.3, (hM - 0.11) / 2, 0);
      addMesh(new THREE.BoxGeometry(0.36, hM - 0.11, dM * 0.66), primaryMat, wM * 0.3, (hM - 0.11) / 2, 0);
    }
  } else if (obj.kind === 'electrical-panel') {
    const panelMat = new THREE.MeshStandardMaterial({ color: '#3B4852', roughness: 0.42, metalness: 0.72 });
    const badgeMat = new THREE.MeshStandardMaterial({ color: '#B18B60', roughness: 0.25, metalness: 0.9, emissive: '#5E421B', emissiveIntensity: 0.35 });
    addMesh(new THREE.BoxGeometry(wM, hM, dM), panelMat, 0, hM / 2, 0);
    addMesh(new THREE.BoxGeometry(0.03, hM * 0.72, dM * 0.78), badgeMat, wM / 2 + 0.015, hM * 0.52, 0);
  } else if (obj.kind === 'electrical-device') {
    const isLight = obj.subtype === 'ceiling-light' || obj.subtype === 'emergency-light';
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isLight ? '#FFF4DC' : '#B18B60',
      roughness: isLight ? 0.18 : 0.35,
      metalness: isLight ? 0.1 : 0.8,
      emissive: isLight ? '#FFDFAA' : '#000000',
      emissiveIntensity: isLight ? 0.85 : 0,
    });
    addMesh(new THREE.BoxGeometry(wM, hM, dM), bodyMat, 0, hM / 2, 0);
  } else if (obj.kind === 'plumbing-equipment') {
    const tankMat = new THREE.MeshStandardMaterial({ color: '#28608A', roughness: 0.35, metalness: 0.65 });
    addMesh(new THREE.BoxGeometry(wM, 0.12, dM), secondaryMat, 0, 0.06, 0);
    addMesh(new THREE.CylinderGeometry(wM * 0.32, wM * 0.32, hM * 0.85, 16), tankMat, -wM * 0.12, hM * 0.48, 0);
    addMesh(new THREE.CylinderGeometry(0.14, 0.14, wM * 0.42, 12), primaryMat, wM * 0.24, 0.32, 0, 0, 0, Math.PI / 2);
  } else if (obj.kind === 'plumbing-fixture') {
    addMesh(new THREE.BoxGeometry(wM, hM * 0.88, dM), primaryMat, 0, (hM * 0.88) / 2, 0);
    addMesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), secondaryMat, 0, hM * 0.96, -dM * 0.25);
  } else if (obj.kind === 'hvac-equipment') {
    const ahuMat = new THREE.MeshStandardMaterial({ color: '#396E88', roughness: 0.4, metalness: 0.68 });
    addMesh(new THREE.BoxGeometry(wM, hM, dM), ahuMat, 0, hM / 2, 0);
    addMesh(new THREE.BoxGeometry(wM * 0.35, hM * 0.55, dM + 0.08), secondaryMat, -wM * 0.25, hM * 0.5, 0);
  } else if (obj.kind === 'hvac-terminal') {
    const termMat = new THREE.MeshStandardMaterial({
      color: obj.hvacProps?.ductSystem === 'return' ? '#6D7E8A' : '#2E7D9B',
      roughness: 0.32,
      metalness: 0.72,
    });
    addMesh(new THREE.BoxGeometry(wM, hM, dM), termMat, 0, hM / 2, 0);
  } else if (obj.kind === 'mep') {
    addMesh(new THREE.BoxGeometry(0.65, 0.34, 0.22), primaryMat, -wM * 0.35, 0, 0);
    addMesh(new THREE.CylinderGeometry(0.055, 0.055, wM, 12), primaryMat, 0, 0.08, 0, 0, 0, Math.PI / 2);
    addMesh(new THREE.CylinderGeometry(0.045, 0.045, wM * 0.85, 12), primaryMat, 0, -0.06, 0.12, 0, 0, Math.PI / 2);
  }

  return group;
}

/**
 * Builds 3D geometry for an MEP Route Network (pipes, conduits, trays, rectangular/circular ducts)
 * including spherical/box fittings at bends and directional flow arrow cones.
 */
export function buildRouteNetworkMeshGroup(
  route: MepRouteNetwork,
  renderMode: ViewportRenderMode,
  clippingPlanes: THREE.Plane[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = `route-${route.id}`;
  const segs = getRouteSegments(route);
  if (segs.length === 0) return group;

  const baseColor = ROUTE_SYSTEM_COLORS[route.systemType] || '#B18B60';
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseColor),
    roughness: 0.32,
    metalness: 0.74,
    wireframe: renderMode === 'wireframe',
    transparent: Boolean(route.isProposed) || renderMode === 'xray',
    opacity: route.isProposed ? 0.58 : renderMode === 'xray' ? 0.45 : 1,
    emissive: route.isProposed ? new THREE.Color('#B18B60') : new THREE.Color('#000000'),
    emissiveIntensity: route.isProposed ? 0.35 : 0,
    clippingPlanes: clippingPlanes.length > 0 ? clippingPlanes : [],
  });

  const flangeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#172A35'),
    roughness: 0.42,
    metalness: 0.82,
    transparent: Boolean(route.isProposed),
    opacity: route.isProposed ? 0.58 : 1,
    clippingPlanes: clippingPlanes.length > 0 ? clippingPlanes : [],
  });

  const wM = Math.max(0.028, route.widthMm * MM_TO_M);
  const hM = Math.max(0.028, (route.profile === 'circular' ? route.widthMm : route.heightMm) * MM_TO_M);
  const upVec = new THREE.Vector3(0, 1, 0);

  for (const seg of segs) {
    const a = cadMmToWorldVec({ x: seg.start.x, y: seg.start.y }, seg.start.z);
    const b = cadMmToWorldVec({ x: seg.end.x, y: seg.end.y }, seg.end.z);
    const dir = new THREE.Vector3().subVectors(b, a);
    const lenM = dir.length();
    if (lenM < 0.02) continue;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const dirNorm = dir.clone().normalize();

    if (route.profile === 'circular') {
      const cylGeo = new THREE.CylinderGeometry(wM / 2, wM / 2, lenM, 12);
      const mesh = new THREE.Mesh(cylGeo, mat);
      mesh.position.copy(mid);
      mesh.quaternion.setFromUnitVectors(upVec, dirNorm);
      mesh.castShadow = true;
      mesh.userData.bimId = route.id;
      mesh.layers.enable(1);
      group.add(mesh);
    } else {
      // Rectangular duct or cable tray oriented along segment direction
      const boxGeo = new THREE.BoxGeometry(wM, hM, lenM);
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.position.copy(mid);
      const targetPos = mid.clone().add(dirNorm);
      mesh.lookAt(targetPos);
      mesh.castShadow = true;
      mesh.userData.bimId = route.id;
      mesh.layers.enable(1);
      group.add(mesh);

      // End flange collar on long duct runs
      if (lenM > 0.6 && route.discipline === 'HVAC') {
        const collarGeo = new THREE.BoxGeometry(wM + 0.05, hM + 0.05, 0.045);
        const collar = new THREE.Mesh(collarGeo, flangeMat);
        collar.position.copy(mid);
        collar.lookAt(targetPos);
        collar.userData.bimId = route.id;
        collar.layers.enable(1);
        group.add(collar);
      }
    }

    // Flow direction arrow cone on horizontal/long segments
    if (lenM > 0.7) {
      const flowVec = route.flowDirection === 'reverse' ? dirNorm.clone().negate() : dirNorm;
      const coneGeo = new THREE.ConeGeometry(Math.max(0.035, Math.min(0.11, wM * 0.45)), 0.18, 8);
      const cone = new THREE.Mesh(coneGeo, flangeMat);
      cone.position.copy(mid).addScaledVector(upVec, hM * 0.68);
      cone.quaternion.setFromUnitVectors(upVec, flowVec);
      cone.userData.bimId = route.id;
      cone.layers.enable(1);
      group.add(cone);
    }
  }

  // Elbows & bend fittings at direction changes
  const fittings = getRouteFittings(route);
  for (const fit of fittings) {
    const pos = cadMmToWorldVec({ x: fit.point.x, y: fit.point.y }, fit.point.z);
    const fitGeo =
      route.profile === 'circular'
        ? new THREE.SphereGeometry(wM * 0.66, 12, 12)
        : new THREE.BoxGeometry(wM * 1.12, hM * 1.12, wM * 1.12);
    const mesh = new THREE.Mesh(fitGeo, flangeMat);
    mesh.position.copy(pos);
    mesh.userData.bimId = route.id;
    mesh.layers.enable(1);
    group.add(mesh);
  }

  return group;
}

/**
 * Builds structural support markers (fixed/pinned triangle bases) & gravity load arrows.
 */
export function buildStructuralOverlayGroup(model: CanonicalBuildingModel): THREE.Group {
  const group = new THREE.Group();
  group.name = 'structural-analysis-overlay';
  const sa = model.structuralAnalysis;
  if (!sa || (!sa.showSupports && !sa.showLoadVectors)) return group;

  const supportMat = new THREE.MeshStandardMaterial({ color: '#B18B60', roughness: 0.3, metalness: 0.7 });
  const loadMat = new THREE.MeshStandardMaterial({ color: '#D94F3D', roughness: 0.35, metalness: 0.25 });

  if (sa.showSupports) {
    for (const obj of model.objects) {
      if (!obj.visible) continue;
      if (obj.kind !== 'column' && obj.kind !== 'footing') continue;
      const pos = cadMmToWorldVec({ x: obj.xMm, y: obj.yMm }, obj.zMm);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.36, 4), supportMat);
      cone.position.set(pos.x, pos.y - 0.18, pos.z);
      cone.rotation.y = Math.PI / 4;
      group.add(cone);
    }
  }

  if (sa.showLoadVectors) {
    for (const obj of model.objects) {
      if (!obj.visible || obj.kind !== 'beam') continue;
      const isX = obj.widthMm >= obj.depthMm;
      const span = isX ? obj.widthMm : obj.depthMm;
      const count = Math.max(3, Math.min(9, Math.round(span / 1800)));
      const topZ = obj.zMm + obj.heightMm;
      for (let i = 0; i < count; i++) {
        const offset = -span / 2 + ((i + 0.5) / count) * span;
        const pos = cadMmToWorldVec(
          { x: isX ? obj.xMm + offset : obj.xMm, y: isX ? obj.yMm : obj.yMm + offset },
          topZ + 380
        );
        const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), loadMat);
        arrowShaft.position.copy(pos);
        group.add(arrowShaft);
        const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), loadMat);
        arrowTip.position.set(pos.x, pos.y - 0.26, pos.z);
        arrowTip.rotation.x = Math.PI;
        group.add(arrowTip);
      }
    }
  }

  return group;
}

/**
 * Builds ceiling plenum coordination plane bands to visualize overhead MEP clearances.
 */
export function buildCeilingCoordinationGroup(model: CanonicalBuildingModel): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ceiling-coordination-overlay';
  const cfg = model.ceilingCoordination;
  if (!cfg || !cfg.enabled) return group;

  const activeFloor = model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0];
  const baseMm = activeFloor?.elevationMm ?? 0;

  const plenumMat = new THREE.MeshBasicMaterial({
    color: '#2E7D9B',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const plenumPlane = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 10.0), plenumMat);
  plenumPlane.rotation.x = -Math.PI / 2;
  plenumPlane.position.set(0, (baseMm + cfg.plenumBaseMm) * MM_TO_M, 0);
  group.add(plenumPlane);

  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(15.2, (cfg.slabSoffitMm - cfg.plenumBaseMm) * MM_TO_M, 10.0));
  const edgeMat = new THREE.LineBasicMaterial({ color: '#2E7D9B', transparent: true, opacity: 0.55 });
  const wire = new THREE.LineSegments(edgeGeo, edgeMat);
  wire.position.set(0, (baseMm + (cfg.plenumBaseMm + cfg.slabSoffitMm) / 2) * MM_TO_M, 0);
  group.add(wire);

  return group;
}

/**
 * Renders highlighted 3D clash bounding boxes & centroids from real geometric clash detection.
 */
export function buildClashOverlayGroup(
  clashes: DetectedClash[],
  activeClashId: string | null
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'clash-detection-overlay';
  if (!clashes || clashes.length === 0) return group;

  const getClashColor = (cl: DetectedClash): string => {
    if (cl.status === 'Resolved' || cl.status === 'Approved') return '#16A34A';
    if (cl.status === 'Review') return '#2563EB';
    if (cl.severityTier === 'Critical') return '#DC2626';
    if (cl.severityTier === 'Major') return '#EA580C';
    if (cl.severityTier === 'Minor') return '#0284C7';
    return cl.severity === 'Hard Clash' ? '#DC2626' : '#D97706';
  };

  for (const cl of clashes) {
    const isResolved = cl.status === 'Resolved' || cl.status === 'Approved';
    const isActive = cl.id === activeClashId;
    if (isResolved && !isActive) continue;

    const b = cl.boundsMm;
    const w = Math.max(0.24, (b.maxX - b.minX) * MM_TO_M + (isActive ? 0.14 : 0.06));
    const d = Math.max(0.24, (b.maxY - b.minY) * MM_TO_M + (isActive ? 0.14 : 0.06));
    const h = Math.max(0.24, (b.maxZ - b.minZ) * MM_TO_M + (isActive ? 0.14 : 0.06));
    const pos = cadMmToWorldVec({ x: cl.centerMm.x, y: cl.centerMm.y }, cl.centerMm.z);

    const colorHex = getClashColor(cl);
    const boxGeo = new THREE.BoxGeometry(w, h, d);
    const fillMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: isActive ? 0.42 : 0.18,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(boxGeo, fillMat);
    fillMesh.position.copy(pos);
    fillMesh.userData.clashId = cl.id;
    fillMesh.layers.enable(1);
    group.add(fillMesh);

    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeo),
      new THREE.LineBasicMaterial({ color: isActive ? '#FFFFFF' : colorHex })
    );
    wire.position.copy(pos);
    group.add(wire);

    if (isActive) {
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      beacon.position.copy(pos);
      beacon.userData.clashId = cl.id;
      beacon.layers.enable(1);
      group.add(beacon);
    }
  }

  return group;
}

/**
 * Renders a non-destructive proposed alternative MEP route in emerald green
 * for real-time 3D Original vs Proposed clash resolution comparison.
 */
export function buildProposedRouteOverlayGroup(
  route: MepRouteNetwork | null | undefined,
  clippingPlanes: THREE.Plane[] = []
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'proposed-route-overlay';
  if (!route) return group;

  const isRound = route.profile === 'circular' || route.discipline === 'Plumbing';
  const wM = Math.max(0.032, route.widthMm * MM_TO_M);
  const hM = Math.max(0.032, route.heightMm * MM_TO_M);

  const proposedMat = new THREE.MeshStandardMaterial({
    color: '#10B981',
    emissive: '#059669',
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
    clippingPlanes,
  });

  const wireMat = new THREE.LineBasicMaterial({
    color: '#34D399',
    transparent: true,
    opacity: 0.95,
  });

  const segments = getRouteSegments(route);
  for (const seg of segments) {
    const a = cadMmToWorldVec({ x: seg.start.x, y: seg.start.y }, seg.start.z);
    const b = cadMmToWorldVec({ x: seg.end.x, y: seg.end.y }, seg.end.z);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) continue;

    const geo = isRound
      ? new THREE.CylinderGeometry(wM / 2, wM / 2, len, 14)
      : new THREE.BoxGeometry(wM, hM, len);

    const mesh = new THREE.Mesh(geo, proposedMat);
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    if (isRound) {
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    } else {
      mesh.lookAt(b);
    }
    group.add(mesh);

    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), wireMat);
    group.add(line);
  }

  for (const fit of getRouteFittings(route)) {
    const pos = cadMmToWorldVec({ x: fit.point.x, y: fit.point.y }, fit.point.z);
    const fitGeo = isRound
      ? new THREE.SphereGeometry(wM * 0.65, 12, 12)
      : new THREE.BoxGeometry(wM * 1.15, hM * 1.15, wM * 1.15);
    const fitMesh = new THREE.Mesh(fitGeo, proposedMat);
    fitMesh.position.copy(pos);
    group.add(fitMesh);
  }

  return group;
}

/**
 * Resolves 3D walkthrough movement with wall collision detection & door opening pass-through.
 */
export function resolveWalkthroughMovement(
  currentWorld: THREE.Vector3,
  proposedWorld: THREE.Vector3,
  model: CanonicalBuildingModel,
  eyeHeightM = 1.65,
  playerRadiusM = 0.28
): THREE.Vector3 {
  const result = proposedWorld.clone();

  const playerFeetMm = (currentWorld.y - eyeHeightM) / MM_TO_M;
  const activeFloors = model.floors
    .filter((f) => f.visible)
    .sort((a, b) => a.elevationMm - b.elevationMm);
  let targetFloor = activeFloors[0];
  for (const f of activeFloors) {
    if (f.elevationMm <= playerFeetMm + 650) {
      targetFloor = f;
    }
  }
  const floorElevM = (targetFloor?.elevationMm || 0) * MM_TO_M;
  result.y = floorElevM + eyeHeightM;

  const floorWalls = model.walls.filter(
    (w) => w.visible && (!targetFloor || w.floorId === targetFloor.id)
  );
  const candidateCad = worldVecToCadMm(result).pt;
  const radiusMm = playerRadiusM / MM_TO_M;

  for (const w of floorWalls) {
    const { dir, normal, length } = wallUnitVectors(w);
    if (length < 50) continue;
    const dx = candidateCad.x - w.startMm.x;
    const dy = candidateCad.y - w.startMm.y;
    const u = dx * dir.x + dy * dir.y;
    const v = dx * normal.x + dy * normal.y;
    const minClear = w.thicknessMm / 2 + radiusMm;

    if (u >= -radiusMm && u <= length + radiusMm && Math.abs(v) < minClear) {
      const hostedDoors = model.openings.filter(
        (op) => op.hostWallId === w.id && op.kind === 'door' && op.visible
      );
      const insideDoor = hostedDoors.some(
        (d) =>
          u >= d.offsetAlongWallMm + radiusMm * 0.4 &&
          u <= d.offsetAlongWallMm + d.widthMm - radiusMm * 0.4
      );
      if (insideDoor) continue;

      const sign = v >= 0 ? 1 : -1;
      const pushDist = minClear - Math.abs(v);
      candidateCad.x += normal.x * sign * pushDist;
      candidateCad.y += normal.y * sign * pushDist;
    }
  }

  const pushedWorld = cadMmToWorldVec(candidateCad, targetFloor?.elevationMm || 0);
  result.x = pushedWorld.x;
  result.z = pushedWorld.z;
  return result;
}

export { wallCornersMm };


import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { wallLengthMm } from '../cad/geometry';
import { useBuildingStore } from '../cad/store';
import {
  buildCeilingCoordinationGroup,
  buildClashOverlayGroup,
  buildObjectMeshGroup,
  buildOpeningMeshGroup,
  buildProposedRouteOverlayGroup,
  buildRoomFloorMesh,
  buildRouteNetworkMeshGroup,
  buildStructuralOverlayGroup,
  buildWallMeshGroup,
  cadMmToWorldVec,
  getPhaseOrder,
  LIGHTING_PRESETS,
  MaterialCache,
  MM_TO_M,
  resolveWalkthroughMovement,
  worldVecToCadMm,
} from '../cad/threeEngine';
import {
  CameraPresetId,
  CanonicalBuildingModel,
  DetectedClash,
  LightingPresetId,
  MepRouteNetwork,
  ViewportRenderMode,
} from '../cad/types';

export type CameraPreset = CameraPresetId;

export interface SectionCutConfig {
  enabled: boolean;
  axis: 'horizontal' | 'vertical';
  offsetM: number;
}

export interface ProjectedClashMarker {
  id: string;
  code: string;
  severity: DetectedClash['severity'];
  severityTier?: DetectedClash['severityTier'];
  status: DetectedClash['status'];
  x: number;
  y: number;
  visible: boolean;
}

export interface ThreeBIMViewportProps {
  selectedId?: string;
  onSelect?: (bimId: string) => void;
  xformTool?: 'Select' | 'Move' | 'Rotate' | 'Scale' | 'Measure';
  renderMode?: ViewportRenderMode;
  lightingPreset?: LightingPresetId;
  cameraProjection?: 'perspective' | 'orthographic';
  cameraPreset?: CameraPresetId;
  cameraCommandSeq?: number;
  sectionConfig?: SectionCutConfig;
  exploded?: boolean;
  navMode?: 'Orbit' | 'Pan';
  walkthrough?: boolean;
  walkthroughEyeHeightM?: number;
  zoomCommand?: { seq: number; delta: number };
  showRebar?: boolean;
  showClashes?: boolean;
  focusClashId?: string | null;
  focusClashSeq?: number;
  highlightPair?: { aId: string; bId: string } | null;
  ghostNonHighlighted?: boolean;
  isolatedOverrideIds?: string[] | null;
  proposedRoutePreview?: MepRouteNetwork | null;
  projectedClashes?: DetectedClash[];
  onProjectedClashMarkers?: (markers: ProjectedClashMarker[]) => void;
  onSelectClash?: (clashId: string) => void;
  maxPhaseOrder?: number;
  compact?: boolean;
  readOnly?: boolean;
  modelOverride?: CanonicalBuildingModel;
  componentColorMap?: Record<string, string>;
  ghostUncolored?: boolean;
  focusElementRequest?: { id: string; seq: number } | null;
  onCameraTelemetry?: (label: string) => void;
  onMeasureDistanceMm?: (distMm: number | null) => void;
  measureResetSeq?: number;
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
  onRegisterExportGlb?: (fn: (() => Promise<void>) | null) => void;
  onRegisterExport3D?: (
    fn:
      | ((
          format: 'glb' | 'gltf' | 'obj'
        ) => Promise<{ blob: Blob; filename: string; byteLength: number }>)
      | null
  ) => void;
  sunPathConfig?: {
    enabled: boolean;
    timeHour: number;
    azimuthDeg: number;
  };
}

const _projVec = new THREE.Vector3();

function disposeGroup(group: THREE.Object3D) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
      obj.geometry.dispose();
    }
  });
}

export const ThreeBIMViewport: React.FC<ThreeBIMViewportProps> = ({
  xformTool = 'Select',
  renderMode = 'material',
  lightingPreset = 'afternoon',
  cameraProjection = 'perspective',
  cameraPreset = 'perspective',
  cameraCommandSeq = 0,
  sectionConfig = { enabled: false, axis: 'horizontal', offsetM: 4.5 },
  exploded = false,
  navMode = 'Orbit',
  walkthrough = false,
  walkthroughEyeHeightM = 1.65,
  zoomCommand = { seq: 0, delta: 0 },
  showRebar,
  showClashes = false,
  focusClashId,
  focusClashSeq = 0,
  highlightPair = null,
  ghostNonHighlighted = false,
  isolatedOverrideIds,
  proposedRoutePreview = null,
  projectedClashes,
  onProjectedClashMarkers,
  onSelectClash,
  maxPhaseOrder,
  compact = false,
  readOnly = false,
  modelOverride,
  componentColorMap,
  ghostUncolored = false,
  focusElementRequest = null,
  selectedId,
  onSelect,
  onCameraTelemetry,
  onMeasureDistanceMm,
  measureResetSeq = 0,
  onRegisterCapture,
  onRegisterExportGlb,
  onRegisterExport3D,
  sunPathConfig,
}) => {
  const {
    modelsByProject,
    activeProjectId,
    selectedIds,
    setSelectedIds,
    isolatedIds,
    materialOverrides,
    rebarOverlayVisible,
    activePhaseOrder,
    activeClashId: storeClashId,
    updateObject,
    moveWallNodes,
  } = useBuildingStore();

  const model = modelOverride || modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];
  const effectiveSelectedIds = selectedId !== undefined ? (selectedId ? [selectedId] : []) : selectedIds;
  const effectiveRebar = showRebar !== undefined ? showRebar : rebarOverlayVisible;
  const effectivePhaseOrder = maxPhaseOrder !== undefined ? maxPhaseOrder : activePhaseOrder;
  const effectiveClashId = focusClashId !== undefined ? focusClashId : storeClashId;
  const effectiveIsolatedIds =
    isolatedOverrideIds !== undefined ? isolatedOverrideIds : isolatedIds;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedIdsRef = useRef(effectiveSelectedIds);
  selectedIdsRef.current = effectiveSelectedIds;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const xformToolRef = useRef(xformTool);
  xformToolRef.current = xformTool;
  const walkthroughRef = useRef(walkthrough);
  walkthroughRef.current = walkthrough;
  const eyeHeightRef = useRef(walkthroughEyeHeightM);
  eyeHeightRef.current = walkthroughEyeHeightM;
  const modelRef = useRef(model);
  modelRef.current = model;
  const onTelemetryRef = useRef(onCameraTelemetry);
  onTelemetryRef.current = onCameraTelemetry;
  const onMeasureRef = useRef(onMeasureDistanceMm);
  onMeasureRef.current = onMeasureDistanceMm;
  const showClashesRef = useRef(showClashes);
  showClashesRef.current = showClashes;
  const onSelectClashRef = useRef(onSelectClash);
  onSelectClashRef.current = onSelectClash;
  const projectedClashesRef = useRef(projectedClashes);
  projectedClashesRef.current = projectedClashes;
  const onProjectedMarkersRef = useRef(onProjectedClashMarkers);
  onProjectedMarkersRef.current = onProjectedClashMarkers;
  const lastMarkerKeyRef = useRef('');
  const tempMatOverridesRef = useRef<
    Map<THREE.Mesh, { orig: THREE.Material | THREE.Material[]; clones: THREE.Material[] }>
  >(new Map());

  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    perspCam: THREE.PerspectiveCamera;
    orthoCam: THREE.OrthographicCamera;
    activeCam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
    controls: OrbitControls;
    transformControls: TransformControls;
    materialCache: MaterialCache;
    modelRoot: THREE.Group;
    overlayRoot: THREE.Group;
    floorGroups: Map<string, THREE.Group>;
    componentNodes: Map<string, { sig: string; floorId: string; group: THREE.Group; id: string }>;
    boxHelper: THREE.BoxHelper;
    measureGroup: THREE.Group;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    interiorLights: THREE.PointLight[];
    clipPlane: THREE.Plane;
    sectionFrameGroup: THREE.Group;
    clearMeasure: () => void;
    camTransition: { active: boolean; pos: THREE.Vector3; target: THREE.Vector3 };
    targetExplode: number;
    requestRender: () => void;
    isSoftwareGl: boolean;
  } | null>(null);

  // One-time WebGL mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(200, container.clientWidth || 720);
    const height = Math.max(200, container.clientHeight || 520);

    const isSoftwareGl = (() => {
      const glProbe = document.createElement('canvas').getContext('webgl2');
      if (!glProbe) return true;
      const ext = glProbe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glProbe.RENDERER;
      const gpu = String(glProbe.getParameter(param) || '');
      glProbe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = false;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F7F6F2');
    scene.fog = new THREE.Fog('#F7F6F2', 42, 110);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.74;
    roomEnv.dispose();
    pmrem.dispose();

    const perspCam = new THREE.PerspectiveCamera(42, width / height, 0.1, 220);
    perspCam.position.set(16.5, 11.2, 18.0);

    const orthoHalfH = 9.5;
    const aspect = width / height;
    const orthoCam = new THREE.OrthographicCamera(
      -orthoHalfH * aspect,
      orthoHalfH * aspect,
      orthoHalfH,
      -orthoHalfH,
      0.1,
      220
    );
    orthoCam.position.copy(perspCam.position);

    const controls = new OrbitControls(perspCam, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.8, 0);
    controls.minDistance = 2.0;
    controls.maxDistance = 65;
    controls.maxPolarAngle = Math.PI * 0.495;

    const transformControls = new TransformControls(perspCam, renderer.domElement);
    transformControls.setSize(0.72);
    scene.add(transformControls.getHelper());

    // Studio & Sunlight Rig
    const hemiLight = new THREE.HemisphereLight('#EAF2FA', '#D2C8B6', 0.78);
    hemiLight.position.set(0, 30, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#FFF9F0', 2.4);
    sunLight.position.set(14, 24, 15);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1536;
    sunLight.shadow.mapSize.height = 1536;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -18;
    sunLight.shadow.camera.right = 18;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#DCE8F4', 0.52);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);

    const interior1 = new THREE.PointLight('#FFDFBA', 0.25, 18, 1.4);
    interior1.position.set(-2.5, 2.7, 0.2);
    scene.add(interior1);

    const interior2 = new THREE.PointLight('#FFDFBA', 0.25, 18, 1.4);
    interior2.position.set(2.8, 2.7, 1.5);
    scene.add(interior2);

    const interior3 = new THREE.PointLight('#FFDFBA', 0.25, 18, 1.4);
    interior3.position.set(-2.0, 5.8, -0.4);
    scene.add(interior3);

    // Site Plinth, Radial Contact Shadow & Grid
    const siteGrid = new THREE.GridHelper(36, 36, '#B18B60', '#D0CBC0');
    siteGrid.position.y = -0.245;
    scene.add(siteGrid);

    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const cctx = contactCanvas.getContext('2d');
    if (cctx) {
      const grad = cctx.createRadialGradient(128, 128, 18, 128, 128, 122);
      grad.addColorStop(0, 'rgba(23, 42, 53, 0.28)');
      grad.addColorStop(0.55, 'rgba(23, 42, 53, 0.10)');
      grad.addColorStop(1, 'rgba(23, 42, 53, 0.0)');
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, 256, 256);
    }
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    contactTex.colorSpace = THREE.SRGBColorSpace;
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const contactPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.set(0, -0.242, 0);
    scene.add(contactPlane);

    const groundMat = new THREE.MeshStandardMaterial({
      color: '#ECE7DC',
      roughness: 0.92,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 20), groundMat);
    groundMesh.position.set(0, -0.32, 0);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);

    const overlayRoot = new THREE.Group();
    scene.add(overlayRoot);

    const measureGroup = new THREE.Group();
    scene.add(measureGroup);

    const sectionFrameGroup = new THREE.Group();
    const secGeo = new THREE.PlaneGeometry(24, 18);
    const secMat = new THREE.MeshBasicMaterial({
      color: '#B18B60',
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const secFill = new THREE.Mesh(secGeo, secMat);
    const secEdgeGeo = new THREE.EdgesGeometry(secGeo);
    const secEdgeMat = new THREE.LineBasicMaterial({ color: '#B18B60' });
    const secBorder = new THREE.LineSegments(secEdgeGeo, secEdgeMat);
    sectionFrameGroup.add(secFill);
    sectionFrameGroup.add(secBorder);
    sectionFrameGroup.visible = false;
    scene.add(sectionFrameGroup);

    const boxHelper = new THREE.BoxHelper(new THREE.Object3D(), 0xb18b60);
    boxHelper.visible = false;
    scene.add(boxHelper);

    const materialCache = new MaterialCache();
    materialCache.setMaxAnisotropy(renderer.capabilities.getMaxAnisotropy());

    const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 4.5);

    // On-demand render & transition loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let currentExplode = 0;
    let disposed = false;

    const camTransition = {
      active: false,
      pos: new THREE.Vector3(),
      target: new THREE.Vector3(),
    };

    const clock = new THREE.Clock();
    const keysPressed = new Set<string>();
    let yaw = 0;
    let pitch = 0;
    let isLooking = false;
    let lastLook = { x: 0, y: 0 };
    const measurePts: THREE.Vector3[] = [];

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const eng = engineRef.current;
        if (!eng) return;

        const dt = Math.min(0.05, clock.getDelta() || 0.016);
        let needMore = false;

        // Smooth camera preset transition
        if (camTransition.active && !walkthroughRef.current) {
          eng.activeCam.position.x = THREE.MathUtils.damp(
            eng.activeCam.position.x,
            camTransition.pos.x,
            8,
            dt
          );
          eng.activeCam.position.y = THREE.MathUtils.damp(
            eng.activeCam.position.y,
            camTransition.pos.y,
            8,
            dt
          );
          eng.activeCam.position.z = THREE.MathUtils.damp(
            eng.activeCam.position.z,
            camTransition.pos.z,
            8,
            dt
          );
          eng.controls.target.x = THREE.MathUtils.damp(
            eng.controls.target.x,
            camTransition.target.x,
            8,
            dt
          );
          eng.controls.target.y = THREE.MathUtils.damp(
            eng.controls.target.y,
            camTransition.target.y,
            8,
            dt
          );
          eng.controls.target.z = THREE.MathUtils.damp(
            eng.activeCam === eng.perspCam ? eng.controls.target.z : eng.controls.target.z,
            camTransition.target.z,
            8,
            dt
          );
          if (
            eng.activeCam.position.distanceTo(camTransition.pos) < 0.03 &&
            eng.controls.target.distanceTo(camTransition.target) < 0.03
          ) {
            eng.activeCam.position.copy(camTransition.pos);
            eng.controls.target.copy(camTransition.target);
            camTransition.active = false;
          } else {
            needMore = true;
          }
        }

        // Smooth exploded floor separation
        if (Math.abs(eng.targetExplode - currentExplode) > 0.004) {
          currentExplode = THREE.MathUtils.damp(currentExplode, eng.targetExplode, 7, dt);
          let idx = 0;
          modelRef.current.floors.forEach((fl) => {
            const grp = eng.floorGroups.get(fl.id);
            if (grp) {
              grp.position.y = currentExplode * idx * 2.5;
            }
            idx++;
          });
          needMore = true;
        }

        // Walkthrough WASD movement + collision detection
        if (walkthroughRef.current && keysPressed.size > 0) {
          const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            yaw
          );
          const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            yaw
          );
          const speed = 3.8 * dt;
          const proposed = eng.perspCam.position.clone();
          if (keysPressed.has('w') || keysPressed.has('arrowup')) {
            proposed.addScaledVector(forward, speed);
          }
          if (keysPressed.has('s') || keysPressed.has('arrowdown')) {
            proposed.addScaledVector(forward, -speed);
          }
          if (keysPressed.has('a') || keysPressed.has('arrowleft')) {
            proposed.addScaledVector(right, -speed);
          }
          if (keysPressed.has('d') || keysPressed.has('arrowright')) {
            proposed.addScaledVector(right, speed);
          }

          const resolved = resolveWalkthroughMovement(
            eng.perspCam.position,
            proposed,
            modelRef.current,
            eyeHeightRef.current,
            0.28
          );
          eng.perspCam.position.copy(resolved);
          const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(
            new THREE.Euler(pitch, yaw, 0, 'YXZ')
          );
          eng.controls.target.copy(resolved).addScaledVector(lookDir, 2.0);
          needMore = true;
        }

        const ctrlChanged = eng.controls.update();
        if (ctrlChanged) needMore = true;

        renderer.render(scene, eng.activeCam);

        // Emit live 3D-to-screen coordinates for active clash callout pins
        if (onProjectedMarkersRef.current) {
          const list = projectedClashesRef.current ?? [];
          const w = renderer.domElement.clientWidth || container.clientWidth || 720;
          const h = renderer.domElement.clientHeight || container.clientHeight || 520;
          const markers: ProjectedClashMarker[] = [];
          for (const cl of list) {
            _projVec.copy(cadMmToWorldVec({ x: cl.centerMm.x, y: cl.centerMm.y }, cl.centerMm.z));
            _projVec.project(eng.activeCam);
            const inFrustum =
              _projVec.z >= -1 &&
              _projVec.z <= 1 &&
              _projVec.x >= -1.04 &&
              _projVec.x <= 1.04 &&
              _projVec.y >= -1.04 &&
              _projVec.y <= 1.04;
            const px = Math.round((_projVec.x * 0.5 + 0.5) * w);
            const py = Math.round((-_projVec.y * 0.5 + 0.5) * h);
            markers.push({
              id: cl.id,
              code: cl.code,
              severity: cl.severity,
              severityTier: cl.severityTier,
              status: cl.status,
              x: px,
              y: py,
              visible: inFrustum,
            });
          }
          const sig = markers
            .map((m) => `${m.id}:${m.visible ? 1 : 0}:${m.x}:${m.y}:${m.status}`)
            .join('|');
          if (sig !== lastMarkerKeyRef.current) {
            lastMarkerKeyRef.current = sig;
            onProjectedMarkersRef.current(markers);
          }
        }

        const done = () => {
          renderBusy = false;
          if (needMore || renderDirty || (walkthroughRef.current && keysPressed.size > 0)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    // TransformControls dragging -> sync back to canonical store
    let dragStartWorldPos = new THREE.Vector3();
    let dragWallOrigStart: { x: number; y: number } | null = null;
    let dragWallOrigEnd: { x: number; y: number } | null = null;

    transformControls.addEventListener('dragging-changed', (ev) => {
      controls.enabled = !ev.value;
      const attached = transformControls.object;
      if (ev.value && attached) {
        dragStartWorldPos.copy(attached.position);
        const bimId = attached.userData.bimId as string | undefined;
        const w = bimId ? modelRef.current.walls.find((x) => x.id === bimId) : undefined;
        if (w) {
          dragWallOrigStart = { ...w.startMm };
          dragWallOrigEnd = { ...w.endMm };
        } else {
          dragWallOrigStart = null;
          dragWallOrigEnd = null;
        }
      } else if (!ev.value && attached) {
        const bimId = attached.userData.bimId as string | undefined;
        if (bimId) {
          const obj = modelRef.current.objects.find((o) => o.id === bimId);
          if (obj) {
            const { pt, zMm } = worldVecToCadMm(attached.position);
            const rotDeg = Math.round((-attached.rotation.y * 180) / Math.PI);
            updateObject(obj.id, {
              xMm: pt.x,
              yMm: pt.y,
              zMm: Math.max(-500, zMm),
              rotationDeg: rotDeg,
              widthMm: Math.max(80, Math.round(obj.widthMm * attached.scale.x)),
              depthMm: Math.max(80, Math.round(obj.depthMm * attached.scale.z)),
              heightMm: Math.max(80, Math.round(obj.heightMm * attached.scale.y)),
            });
            attached.scale.set(1, 1, 1);
          } else if (dragWallOrigStart && dragWallOrigEnd) {
            const deltaWorld = new THREE.Vector3().subVectors(
              attached.position,
              dragStartWorldPos
            );
            const dxMm = Math.round(deltaWorld.x / MM_TO_M);
            const dyMm = Math.round(deltaWorld.z / MM_TO_M);
            if (Math.abs(dxMm) > 10 || Math.abs(dyMm) > 10) {
              moveWallNodes(
                bimId,
                { x: dragWallOrigStart.x + dxMm, y: dragWallOrigStart.y + dyMm },
                { x: dragWallOrigEnd.x + dxMm, y: dragWallOrigEnd.y + dyMm }
              );
            }
          }
        }
      }
      requestRender();
    });

    transformControls.addEventListener('change', () => {
      if (transformControls.object && boxHelper.visible) {
        boxHelper.setFromObject(transformControls.object);
      }
      requestRender();
    });

    controls.addEventListener('start', () => {
      camTransition.active = false;
    });

    controls.addEventListener('change', () => {
      requestRender();
      if (onTelemetryRef.current && !walkthroughRef.current) {
        const eng = engineRef.current;
        if (!eng) return;
        const az = Math.round(
          (Math.atan2(eng.activeCam.position.x, eng.activeCam.position.z) * 180) / Math.PI
        );
        const projLabel = eng.activeCam === eng.orthoCam ? 'ORTHO' : 'PERSP';
        onTelemetryRef.current(`CAM: ${projLabel} · ${az >= 0 ? `+${az}` : az}°`);
      }
    });

    // Raycasting for 3D selection & 3D measurement
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (walkthroughRef.current && e.button === 0) {
        isLooking = true;
        lastLook = { x: e.clientX, y: e.clientY };
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (walkthroughRef.current && (isLooking || document.pointerLockElement === renderer.domElement)) {
        const dx = document.pointerLockElement === renderer.domElement ? e.movementX : e.clientX - lastLook.x;
        const dy = document.pointerLockElement === renderer.domElement ? e.movementY : e.clientY - lastLook.y;
        lastLook = { x: e.clientX, y: e.clientY };
        yaw -= dx * 0.004;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.004, -1.1, 1.1);
        const eng = engineRef.current;
        if (eng) {
          eng.perspCam.rotation.set(pitch, yaw, 0, 'YXZ');
          const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(eng.perspCam.rotation);
          eng.controls.target.copy(eng.perspCam.position).addScaledVector(lookDir, 2.0);
          requestRender();
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      isLooking = false;
      if (transformControls.dragging) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      if (walkthroughRef.current) {
        renderer.domElement.requestPointerLock?.();
        return;
      }

      const eng = engineRef.current;
      if (!eng) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, eng.activeCam);
      const targets: THREE.Object3D[] = showClashesRef.current
        ? [eng.overlayRoot, ...modelRoot.children]
        : modelRoot.children;
      const hits = raycaster.intersectObjects(targets, true);

      if (xformToolRef.current === 'Measure' && hits.length > 0) {
        measurePts.push(hits[0].point.clone());
        if (measurePts.length > 2) measurePts.splice(0, measurePts.length - 1);
        disposeGroup(measureGroup);
        measureGroup.clear();
        measurePts.forEach((pt) => {
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 12, 12),
            new THREE.MeshBasicMaterial({ color: '#B18B60' })
          );
          dot.position.copy(pt);
          measureGroup.add(dot);
        });
        if (measurePts.length === 2) {
          const lineGeo = new THREE.BufferGeometry().setFromPoints(measurePts);
          const line = new THREE.Line(
            lineGeo,
            new THREE.LineBasicMaterial({ color: '#B18B60' })
          );
          measureGroup.add(line);
          const dMm = Math.round(measurePts[0].distanceTo(measurePts[1]) / MM_TO_M);
          onMeasureRef.current?.(dMm);
        } else {
          onMeasureRef.current?.(null);
        }
        requestRender();
        return;
      }

      if (hits.length > 0) {
        const clashHit = hits.find((h) => Boolean(h.object.userData.clashId));
        if (clashHit && onSelectClashRef.current) {
          const cid = clashHit.object.userData.clashId as string;
          onSelectClashRef.current(cid);
          return;
        }
        const hitId = hits[0].object.userData.bimId as string | undefined;
        if (hitId) {
          if (onSelectRef.current) {
            onSelectRef.current(hitId);
          } else {
            setSelectedIds(e.shiftKey ? [...selectedIdsRef.current, hitId] : [hitId]);
          }
        }
      } else {
        if (onSelectRef.current) {
          onSelectRef.current('');
        } else {
          setSelectedIds([]);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!walkthroughRef.current) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysPressed.add(k);
        requestRender();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      const eng = engineRef.current;
      if (!entry || !eng) return;
      const w = Math.max(120, entry.contentRect.width);
      const h = Math.max(120, entry.contentRect.height);
      const asp = w / h;
      eng.perspCam.aspect = asp;
      eng.perspCam.updateProjectionMatrix();
      eng.orthoCam.left = -orthoHalfH * asp;
      eng.orthoCam.right = orthoHalfH * asp;
      eng.orthoCam.top = orthoHalfH;
      eng.orthoCam.bottom = -orthoHalfH;
      eng.orthoCam.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    const clearMeasure = () => {
      measurePts.length = 0;
      disposeGroup(measureGroup);
      measureGroup.clear();
      onMeasureRef.current?.(null);
      requestRender();
    };

    engineRef.current = {
      renderer,
      scene,
      perspCam,
      orthoCam,
      activeCam: perspCam,
      controls,
      transformControls,
      materialCache,
      modelRoot,
      overlayRoot,
      floorGroups: new Map(),
      componentNodes: new Map(),
      boxHelper,
      measureGroup,
      sunLight,
      hemiLight,
      interiorLights: [interior1, interior2, interior3],
      clipPlane,
      sectionFrameGroup,
      clearMeasure,
      camTransition,
      targetExplode: 0,
      requestRender,
      isSoftwareGl,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, perspCam);
    }

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      transformControls.dispose();
      controls.dispose();
      materialCache.dispose();
      contactTex.dispose();
      contactMat.dispose();
      contactPlane.geometry.dispose();
      secGeo.dispose();
      secMat.dispose();
      secEdgeGeo.dispose();
      secEdgeMat.dispose();
      groundMat.dispose();
      groundMesh.geometry.dispose();
      envTarget.dispose();
      tempMatOverridesRef.current.forEach(({ orig, clones }, mesh) => {
        mesh.material = orig;
        clones.forEach((c) => c.dispose());
      });
      tempMatOverridesRef.current.clear();
      disposeGroup(modelRoot);
      disposeGroup(overlayRoot);
      disposeGroup(measureGroup);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Register live WebGL snapshot exporter for Render modal & PNG export
  useEffect(() => {
    if (!onRegisterCapture) return;
    onRegisterCapture(() => {
      const eng = engineRef.current;
      if (!eng) return null;
      eng.boxHelper.visible = false;
      eng.transformControls.getHelper().visible = false;
      eng.renderer.render(eng.scene, eng.activeCam);
      const dataUrl = eng.renderer.domElement.toDataURL('image/png');
      eng.boxHelper.visible = selectedIdsRef.current.length > 0;
      eng.transformControls.getHelper().visible = xformToolRef.current !== 'Select';
      eng.requestRender();
      return dataUrl;
    });
    return () => onRegisterCapture(null);
  }, [onRegisterCapture]);

  // Register GLTF (.glb) 3D model exporter
  useEffect(() => {
    if (!onRegisterExportGlb) return;
    onRegisterExportGlb(async () => {
      const eng = engineRef.current;
      if (!eng) return;
      const exporter = new GLTFExporter();
      await new Promise<void>((resolve, reject) => {
        exporter.parse(
          eng.modelRoot,
          (result) => {
            const blob =
              result instanceof ArrayBuffer
                ? new Blob([result], { type: 'model/gltf-binary' })
                : new Blob([JSON.stringify(result, null, 2)], {
                    type: 'model/gltf+json',
                  });
            const ext = result instanceof ArrayBuffer ? 'glb' : 'gltf';
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${modelRef.current.projectId}-3d-bim.${ext}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            resolve();
          },
          (err) => reject(err),
          { binary: true }
        );
      });
    });
    return () => onRegisterExportGlb(null);
  }, [onRegisterExportGlb]);

  // Register structured 3D Blob Exporter (.glb / .gltf / .obj) for built-in preview & downloads
  useEffect(() => {
    if (!onRegisterExport3D) return;
    onRegisterExport3D(async (format) => {
      const eng = engineRef.current;
      if (!eng) throw new Error('3D viewport engine is not ready.');
      const pid = modelRef.current.projectId || 'buildos-model';

      if (format === 'obj') {
        const objExporter = new OBJExporter();
        const objText = objExporter.parse(eng.modelRoot);
        const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
        return { blob, filename: `${pid}-3d-bim.obj`, byteLength: blob.size };
      }

      const gltfExporter = new GLTFExporter();
      return await new Promise<{ blob: Blob; filename: string; byteLength: number }>(
        (resolve, reject) => {
          gltfExporter.parse(
            eng.modelRoot,
            (result) => {
              const isBin = result instanceof ArrayBuffer;
              const blob = isBin
                ? new Blob([result], { type: 'model/gltf-binary' })
                : new Blob([JSON.stringify(result, null, 2)], {
                    type: 'model/gltf+json',
                  });
              const ext = isBin ? 'glb' : 'gltf';
              resolve({ blob, filename: `${pid}-3d-bim.${ext}`, byteLength: blob.size });
            },
            (err) => reject(err),
            { binary: format === 'glb' }
          );
        }
      );
    });
    return () => onRegisterExport3D(null);
  }, [onRegisterExport3D]);

  // Incremental canonical model -> Three.js synchronization
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const layerMap = new Map(model.layers.map((l) => [l.id, l]));
    const floorMap = new Map(model.floors.map((f) => [f.id, f]));
    const activeClips = sectionConfig.enabled ? [eng.clipPlane] : [];
    const overrideKey = JSON.stringify(materialOverrides);

    // Ensure floor groups exist and reflect floor visibility
    model.floors.forEach((fl) => {
      let fg = eng.floorGroups.get(fl.id);
      if (!fg) {
        fg = new THREE.Group();
        fg.name = `floor-${fl.id}`;
        eng.floorGroups.set(fl.id, fg);
        eng.modelRoot.add(fg);
      }
      fg.visible = fl.visible;
    });

    // Restore any temporary clash highlight/ghost materials before syncing nodes
    tempMatOverridesRef.current.forEach(({ orig, clones }, mesh) => {
      mesh.material = orig;
      clones.forEach((c) => c.dispose());
    });
    tempMatOverridesRef.current.clear();

    const isItemVisible = (
      id: string,
      layerId: string,
      visible: boolean,
      phaseId?: import('../cad/types').ConstructionPhaseId
    ) => {
      if (!visible) return false;
      if (getPhaseOrder(phaseId) > effectivePhaseOrder) return false;
      const layer = layerMap.get(layerId as never);
      if (layer && !layer.visible) return false;
      if (
        effectiveIsolatedIds &&
        effectiveIsolatedIds.length > 0 &&
        !effectiveIsolatedIds.includes(id)
      ) {
        return false;
      }
      return true;
    };

    const nextKeys = new Set<string>();

    const syncNode = (
      key: string,
      id: string,
      floorId: string,
      sig: string,
      builder: () => THREE.Group
    ) => {
      nextKeys.add(key);
      const existing = eng.componentNodes.get(key);
      const targetFloorGroup = eng.floorGroups.get(floorId) || eng.modelRoot;
      if (existing && existing.sig === sig) {
        if (existing.group.parent !== targetFloorGroup) {
          targetFloorGroup.add(existing.group);
        }
        return;
      }
      if (existing) {
        existing.group.parent?.remove(existing.group);
        disposeGroup(existing.group);
      }
      const grp = builder();
      grp.userData.bimId = id;
      targetFloorGroup.add(grp);
      eng.componentNodes.set(key, { sig, floorId, group: grp, id });
    };

    // 1. Walls with real cutouts
    model.walls.forEach((w) => {
      if (!isItemVisible(w.id, w.layerId, w.visible, w.phaseId)) return;
      const floorElev = floorMap.get(w.floorId)?.elevationMm ?? w.elevationMm;
      const hosted = model.openings.filter(
        (o) => o.hostWallId === w.id && isItemVisible(o.id, o.layerId, o.visible, o.phaseId)
      );
      const sig = JSON.stringify({
        s: w.startMm,
        e: w.endMm,
        t: w.thicknessMm,
        h: w.heightMm,
        fe: floorElev,
        m: w.materialId,
        rm: renderMode,
        se: sectionConfig.enabled,
        ov: overrideKey,
        holes: hosted.map((o) => [o.id, o.offsetAlongWallMm, o.widthMm, o.heightMm, o.sillElevationMm]),
      });
      syncNode(`wall:${w.id}`, w.id, w.floorId, sig, () => {
        const mat = eng.materialCache.getMaterial(w.materialId, materialOverrides, renderMode, activeClips);
        return buildWallMeshGroup(w, hosted, mat, floorElev);
      });
    });

    // 2. Doors & Windows inside wall cutouts
    model.openings.forEach((op) => {
      if (!isItemVisible(op.id, op.layerId, op.visible, op.phaseId)) return;
      const host = model.walls.find((w) => w.id === op.hostWallId);
      if (!host) return;
      const floorElev = floorMap.get(op.floorId)?.elevationMm ?? host.elevationMm;
      const sig = JSON.stringify({
        op,
        ws: host.startMm,
        we: host.endMm,
        wt: host.thicknessMm,
        fe: floorElev,
        rm: renderMode,
        se: sectionConfig.enabled,
        ov: overrideKey,
      });
      syncNode(`op:${op.id}`, op.id, op.floorId, sig, () => {
        const panelMat = eng.materialCache.getMaterial(op.materialId, materialOverrides, renderMode, activeClips);
        const frameMat = eng.materialCache.getMaterial(op.frameMaterialId, materialOverrides, renderMode, activeClips);
        return buildOpeningMeshGroup(op, host, panelMat, frameMat, floorElev);
      });
    });

    // 3. Room Floor Finishes (visible when Finishes phase or Slab/Base present)
    if (effectivePhaseOrder >= 5 || effectivePhaseOrder >= 1) {
      model.rooms.forEach((rm) => {
        if (!isItemVisible(rm.id, rm.layerId, rm.visible, 'phase-5-finishes') || rm.polygonMm.length < 3) return;
        const floorElev = floorMap.get(rm.floorId)?.elevationMm ?? 0;
        const sig = JSON.stringify({
          p: rm.polygonMm,
          m: rm.materialId,
          fe: floorElev,
          rm: renderMode,
          se: sectionConfig.enabled,
          ov: overrideKey,
        });
        syncNode(`room:${rm.id}`, rm.id, rm.floorId, sig, () => {
          const mat = eng.materialCache.getMaterial(rm.materialId, materialOverrides, renderMode, activeClips);
          return buildRoomFloorMesh(rm, mat, floorElev);
        });
      });
    }

    // 4. Architectural, Structural (with 3D Rebar), MEP Equipment & Interior Objects
    model.objects.forEach((obj) => {
      if (!isItemVisible(obj.id, obj.layerId, obj.visible, obj.phaseId)) return;
      const floorElev = floorMap.get(obj.floorId)?.elevationMm ?? 0;
      const showObjRebar = effectiveRebar || Boolean(obj.structuralProps?.rebarSpec?.showRebar && effectiveRebar);
      const makeConcreteTranslucent =
        effectiveRebar && Boolean(obj.structuralProps?.rebarSpec);
      const sig = JSON.stringify({
        obj,
        fe: floorElev,
        rm: renderMode,
        se: sectionConfig.enabled,
        rb: showObjRebar,
        tr: makeConcreteTranslucent,
        ov: overrideKey,
      });
      syncNode(`obj:${obj.id}`, obj.id, obj.floorId, sig, () => {
        const pMat = eng.materialCache.getMaterial(
          obj.materialId,
          materialOverrides,
          renderMode,
          activeClips,
          makeConcreteTranslucent
        );
        const sMat = eng.materialCache.getMaterial(
          obj.secondaryMaterialId || 'metal',
          materialOverrides,
          renderMode,
          activeClips
        );
        return buildObjectMeshGroup(obj, pMat, sMat, floorElev, {
          showRebar: effectiveRebar,
          clippingPlanes: activeClips,
        });
      });
    });

    // 5. 3D MEP Routing Networks (Electrical Trays/Conduits, Plumbing 5-Networks, HVAC Ducts)
    (model.routes || []).forEach((route) => {
      if (!isItemVisible(route.id, route.layerId, route.visible, route.phaseId)) return;
      const sig = JSON.stringify({
        route,
        rm: renderMode,
        se: sectionConfig.enabled,
      });
      syncNode(`route:${route.id}`, route.id, route.floorId, sig, () => {
        return buildRouteNetworkMeshGroup(route, renderMode, activeClips);
      });
    });

    // Prune removed or hidden components with proper geometry disposal
    eng.componentNodes.forEach((node, key) => {
      if (!nextKeys.has(key)) {
        node.group.parent?.remove(node.group);
        disposeGroup(node.group);
        eng.componentNodes.delete(key);
      }
    });

    // Rebuild coordination overlays (Structural Supports/Loads, Ceiling Plenum Plane, Clash Bounding Boxes, Proposed Route)
    disposeGroup(eng.overlayRoot);
    eng.overlayRoot.clear();
    eng.overlayRoot.add(buildStructuralOverlayGroup(model));
    eng.overlayRoot.add(buildCeilingCoordinationGroup(model));
    if (showClashes) {
      eng.overlayRoot.add(buildClashOverlayGroup(model.clashes || [], effectiveClashId || null));
    }
    if (proposedRoutePreview) {
      eng.overlayRoot.add(buildProposedRouteOverlayGroup(proposedRoutePreview, activeClips));
    }

    eng.requestRender();
  }, [
    model,
    effectiveIsolatedIds,
    renderMode,
    sectionConfig.enabled,
    materialOverrides,
    effectiveRebar,
    effectivePhaseOrder,
    showClashes,
    effectiveClashId,
    proposedRoutePreview,
  ]);

  // Apply non-corrupting clash pair highlight OR revision diff componentColorMap & ghosting
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    tempMatOverridesRef.current.forEach(({ orig, clones }, mesh) => {
      mesh.material = orig;
      clones.forEach((c) => c.dispose());
    });
    tempMatOverridesRef.current.clear();

    const hasColorMap = Boolean(componentColorMap && Object.keys(componentColorMap).length > 0);
    if (!highlightPair && !ghostNonHighlighted && !hasColorMap && !ghostUncolored) {
      eng.requestRender();
      return;
    }

    const tintMaterial = (
      base: THREE.Material,
      colorHex: string | null,
      ghost: boolean
    ): THREE.Material => {
      const cloned = base.clone();
      if (ghost) {
        cloned.transparent = true;
        cloned.opacity = 0.16;
        cloned.depthWrite = false;
      } else if (colorHex) {
        cloned.transparent = false;
        cloned.opacity = 1;
        cloned.depthWrite = true;
        if ('emissive' in cloned && cloned.emissive instanceof THREE.Color) {
          cloned.emissive.set(colorHex);
          if ('emissiveIntensity' in cloned) {
            (cloned as THREE.MeshStandardMaterial).emissiveIntensity = 0.48;
          }
        }
        if ('color' in cloned && cloned.color instanceof THREE.Color) {
          cloned.color.lerp(new THREE.Color(colorHex), 0.55);
        }
      }
      return cloned;
    };

    eng.componentNodes.forEach((node) => {
      const isA = highlightPair && node.id === highlightPair.aId;
      const isB = highlightPair && node.id === highlightPair.bId;
      const mappedHex = componentColorMap ? componentColorMap[node.id] : undefined;

      let targetHex: string | null = null;
      let shouldGhost = false;

      if (isA) targetHex = '#DC2626';
      else if (isB) targetHex = '#0284C7';
      else if (mappedHex) targetHex = mappedHex;
      else if (ghostNonHighlighted || (ghostUncolored && hasColorMap)) shouldGhost = true;

      if (!targetHex && !shouldGhost) return;

      node.group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const orig = child.material;
        if (Array.isArray(orig)) {
          const clones = orig.map((m) => tintMaterial(m, targetHex, shouldGhost));
          tempMatOverridesRef.current.set(child, { orig, clones });
          child.material = clones;
        } else if (orig) {
          const clone = tintMaterial(orig, targetHex, shouldGhost);
          tempMatOverridesRef.current.set(child, { orig, clones: [clone] });
          child.material = clone;
        }
      });
    });

    eng.requestRender();
  }, [
    highlightPair,
    ghostNonHighlighted,
    componentColorMap,
    ghostUncolored,
    model,
    effectiveIsolatedIds,
    renderMode,
    showClashes,
    effectiveClashId,
    proposedRoutePreview,
  ]);

  // Sync Selection Bounding Box + TransformControls Gizmo
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const primaryId = effectiveSelectedIds[0];
    let targetObj: THREE.Object3D | null = null;
    if (primaryId) {
      for (const node of eng.componentNodes.values()) {
        if (node.id === primaryId) {
          targetObj = node.group;
          break;
        }
      }
    }

    if (targetObj) {
      eng.boxHelper.setFromObject(targetObj);
      eng.boxHelper.visible = true;
    } else {
      eng.boxHelper.visible = false;
    }

    if (
      targetObj &&
      !readOnly &&
      !walkthrough &&
      (xformTool === 'Move' || xformTool === 'Rotate' || xformTool === 'Scale')
    ) {
      eng.transformControls.setMode(
        xformTool === 'Move' ? 'translate' : xformTool === 'Rotate' ? 'rotate' : 'scale'
      );
      eng.transformControls.attach(targetObj);
      eng.transformControls.getHelper().visible = true;
    } else {
      eng.transformControls.detach();
      eng.transformControls.getHelper().visible = false;
    }

    eng.requestRender();
  }, [effectiveSelectedIds, xformTool, walkthrough, readOnly, model]);

  // Sync Section Clipping Plane & Section Frame Visualizer
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.renderer.localClippingEnabled = sectionConfig.enabled;
    eng.sectionFrameGroup.visible = sectionConfig.enabled;
    if (sectionConfig.axis === 'horizontal') {
      eng.clipPlane.set(new THREE.Vector3(0, -1, 0), sectionConfig.offsetM);
      eng.sectionFrameGroup.rotation.set(-Math.PI / 2, 0, 0);
      eng.sectionFrameGroup.position.set(0, sectionConfig.offsetM, 0);
    } else {
      eng.clipPlane.set(new THREE.Vector3(-1, 0, 0), sectionConfig.offsetM);
      eng.sectionFrameGroup.rotation.set(0, Math.PI / 2, 0);
      eng.sectionFrameGroup.position.set(sectionConfig.offsetM, 3.2, 0);
    }
    eng.requestRender();
  }, [sectionConfig]);

  // Clear 3D Measurement Line & Markers on Reset or Tool Switch
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (xformTool !== 'Measure' || measureResetSeq > 0) {
      eng.clearMeasure();
    }
  }, [xformTool, measureResetSeq]);

  // Sync Exploded View
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.targetExplode = exploded ? 1 : 0;
    eng.requestRender();
  }, [exploded]);

  // Sync 5 Lighting Presets & Custom Sun-Path Solar Shadow Trajectory
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const cfg = LIGHTING_PRESETS[lightingPreset];
    eng.scene.background = new THREE.Color(cfg.backgroundHex);
    eng.scene.fog = new THREE.Fog(cfg.fogHex, 42, 110);

    if (sunPathConfig?.enabled) {
      // Map solar hour (6.0 to 19.5) onto solar elevation arc (peaks around 12:45)
      const clampedHour = THREE.MathUtils.clamp(sunPathConfig.timeHour, 6, 19.5);
      const dayFraction = (clampedHour - 6) / 13.5; // 0..1
      const elevRad = Math.sin(dayFraction * Math.PI) * (Math.PI * 0.42) + 0.12;
      const azRad = THREE.MathUtils.degToRad(sunPathConfig.azimuthDeg + (dayFraction - 0.5) * 145);
      const radius = 28;
      const sx = Math.cos(elevRad) * Math.sin(azRad) * radius;
      const sy = Math.max(2.5, Math.sin(elevRad) * radius);
      const sz = Math.cos(elevRad) * Math.cos(azRad) * radius;

      eng.sunLight.position.set(sx, sy, sz);
      const isLowSun = clampedHour < 8 || clampedHour > 17;
      eng.sunLight.color.set(isLowSun ? '#FFC58F' : '#FFF9F0');
      eng.sunLight.intensity = isLowSun ? 2.0 : 2.65;
      eng.scene.background = new THREE.Color(isLowSun ? '#EFE6DC' : '#F7F6F2');
      eng.scene.fog = new THREE.Fog(isLowSun ? '#EFE6DC' : '#F7F6F2', 42, 110);
      eng.hemiLight.color.set('#E6F0FA');
      eng.hemiLight.groundColor.set('#CABFA9');
      eng.hemiLight.intensity = isLowSun ? 0.66 : 0.78;
      eng.scene.environmentIntensity = 0.72;
      eng.interiorLights.forEach((l) => {
        l.intensity = isLowSun ? 1.4 : 0.25;
      });
    } else {
      eng.sunLight.position.set(...cfg.sunPos);
      eng.sunLight.color.set(cfg.sunColor);
      eng.sunLight.intensity = cfg.sunIntensity;
      eng.hemiLight.color.set(cfg.hemiSky);
      eng.hemiLight.groundColor.set(cfg.hemiGround);
      eng.hemiLight.intensity = cfg.hemiIntensity;
      eng.scene.environmentIntensity = cfg.envIntensity;
      eng.interiorLights.forEach((l) => {
        l.intensity = cfg.interiorIntensity;
      });
    }
    eng.requestRender();
  }, [lightingPreset, sunPathConfig]);

  // Sync Perspective vs Orthographic Camera
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const prevCam = eng.activeCam;
    const nextCam = cameraProjection === 'orthographic' ? eng.orthoCam : eng.perspCam;
    if (prevCam !== nextCam) {
      nextCam.position.copy(prevCam.position);
      nextCam.quaternion.copy(prevCam.quaternion);
      eng.activeCam = nextCam;
      eng.controls.object = nextCam;
      eng.transformControls.camera = nextCam;
      eng.controls.update();
      eng.requestRender();
    }
  }, [cameraProjection]);

  // Sync Orbit vs Pan
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.controls.mouseButtons =
      navMode === 'Pan'
        ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }
        : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  }, [navMode]);

  // Sync Camera Presets & Walkthrough Entry
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    if (walkthrough) {
      eng.activeCam = eng.perspCam;
      eng.controls.object = eng.perspCam;
      eng.camTransition.active = false;
      eng.perspCam.position.set(-4.2, walkthroughEyeHeightM, 2.2);
      eng.controls.target.set(2.0, walkthroughEyeHeightM - 0.05, 1.2);
      eng.controls.update();
      eng.requestRender();
      return;
    }

    const box = new THREE.Box3().setFromObject(eng.modelRoot);
    const center = new THREE.Vector3(0, 2.0, 0);
    let radius = 14;
    if (!box.isEmpty()) {
      box.getCenter(center);
      const size = new THREE.Vector3();
      box.getSize(size);
      radius = Math.max(8, size.length() * 0.72);
    }

    const pos = new THREE.Vector3(16.5, 11.2, 18.0);
    const tgt = center.clone();

    switch (cameraPreset) {
      case 'iso':
        pos.set(center.x + radius, center.y + radius * 0.9, center.z + radius);
        break;
      case 'top':
        pos.set(center.x, center.y + radius * 1.45, center.z + 0.02);
        break;
      case 'front':
        pos.set(center.x, center.y + 1.2, center.z + radius * 1.25);
        break;
      case 'rear':
        pos.set(center.x, center.y + 1.2, center.z - radius * 1.25);
        break;
      case 'left':
        pos.set(center.x - radius * 1.25, center.y + 1.2, center.z);
        break;
      case 'right':
        pos.set(center.x + radius * 1.25, center.y + 1.2, center.z);
        break;
      case 'eye':
        pos.set(-3.8, 1.7, 8.6);
        tgt.set(0.4, 1.9, 0);
        break;
      case 'fit':
        pos.set(center.x + radius * 0.95, center.y + radius * 0.65, center.z + radius * 1.05);
        break;
      case 'reset':
      case 'perspective':
      default:
        pos.set(16.5, 11.2, 18.0);
        tgt.set(0, 1.8, 0);
        break;
    }

    eng.camTransition.pos.copy(pos);
    eng.camTransition.target.copy(tgt);
    eng.camTransition.active = true;
    eng.requestRender();
  }, [cameraPreset, cameraCommandSeq, walkthrough]);

  // Focus Camera smoothly onto active Clash bounding box when requested
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !effectiveClashId || focusClashSeq === 0) return;
    const clash = (model.clashes || []).find((c) => c.id === effectiveClashId);
    if (!clash) return;
    const tgt = cadMmToWorldVec({ x: clash.centerMm.x, y: clash.centerMm.y }, clash.centerMm.z);
    const pos = tgt.clone().add(new THREE.Vector3(3.6, 2.6, 4.2));
    eng.camTransition.target.copy(tgt);
    eng.camTransition.pos.copy(pos);
    eng.camTransition.active = true;
    eng.requestRender();
  }, [effectiveClashId, focusClashSeq, model.clashes]);

  // Focus Camera smoothly onto requested element ID (used by Version Control Diff Inspector)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !focusElementRequest || focusElementRequest.seq === 0) return;
    for (const node of eng.componentNodes.values()) {
      if (node.id === focusElementRequest.id) {
        const box = new THREE.Box3().setFromObject(node.group);
        if (!box.isEmpty()) {
          const tgt = new THREE.Vector3();
          box.getCenter(tgt);
          const size = new THREE.Vector3();
          box.getSize(size);
          const dist = Math.max(3.8, size.length() * 1.45);
          const pos = tgt.clone().add(new THREE.Vector3(dist * 0.72, dist * 0.56, dist * 0.78));
          eng.camTransition.target.copy(tgt);
          eng.camTransition.pos.copy(pos);
          eng.camTransition.active = true;
          eng.requestRender();
        }
        break;
      }
    }
  }, [focusElementRequest]);

  // Zoom +/- Command
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || zoomCommand.seq === 0) return;
    if (eng.activeCam === eng.orthoCam) {
      eng.orthoCam.zoom = THREE.MathUtils.clamp(
        eng.orthoCam.zoom * (zoomCommand.delta > 0 ? 1.15 : 0.86),
        0.35,
        4.5
      );
      eng.orthoCam.updateProjectionMatrix();
    } else {
      const offset = new THREE.Vector3().subVectors(eng.activeCam.position, eng.controls.target);
      const scale = zoomCommand.delta > 0 ? 0.84 : 1.18;
      offset.setLength(THREE.MathUtils.clamp(offset.length() * scale, 2.5, 55));
      eng.activeCam.position.copy(eng.controls.target).add(offset);
    }
    eng.controls.update();
    eng.requestRender();
  }, [zoomCommand]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full ${compact ? 'min-h-[200px]' : 'min-h-[280px]'} relative select-none cursor-grab active:cursor-grabbing`}
      aria-label={`Interactive Three.js 3D BIM model of ${model.projectName}`}
    />
  );
};

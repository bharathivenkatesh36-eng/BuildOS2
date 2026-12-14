import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type CameraPreset = 'perspective' | 'iso' | 'top' | 'eye';

interface ThreeBIMViewportProps {
  selectedId: string;
  onSelect: (bimId: string) => void;
  floorVisibility: {
    roof: boolean;
    l2: boolean;
    l1: boolean;
  };
  sectionCut: boolean;
  exploded: boolean;
  interiorCutaway: boolean;
  twilight: boolean;
  navMode: 'Orbit' | 'Pan';
  walkthrough: boolean;
  cameraPreset: CameraPreset;
  zoomCommand: { seq: number; delta: number };
  onCameraTelemetry?: (label: string) => void;
}

export const ThreeBIMViewport: React.FC<ThreeBIMViewportProps> = ({
  selectedId,
  onSelect,
  floorVisibility,
  sectionCut,
  exploded,
  interiorCutaway,
  twilight,
  navMode,
  walkthrough,
  cameraPreset,
  zoomCommand,
  onCameraTelemetry,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const walkthroughRef = useRef(walkthrough);
  walkthroughRef.current = walkthrough;

  const onTelemetryRef = useRef(onCameraTelemetry);
  onTelemetryRef.current = onCameraTelemetry;

  // Refs for imperative sync from props without recreating WebGL context
  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    level1Group: THREE.Group;
    level2Group: THREE.Group;
    roofGroup: THREE.Group;
    ambientLight: THREE.AmbientLight;
    sunLight: THREE.DirectionalLight;
    interiorGlow1: THREE.PointLight;
    interiorGlow2: THREE.PointLight;
    clipPlane: THREE.Plane;
    wallMat: THREE.MeshStandardMaterial;
    bimMeshes: Map<string, THREE.Mesh[]>;
    boxHelper: THREE.BoxHelper | null;
    targetExplode: number;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 520;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const gl = renderer.getContext();
    const rendererName = gl
      ? String(gl.getParameter(gl.RENDERER) || '').toLowerCase()
      : '';
    const isSoftwareGl =
      rendererName.includes('swiftshader') ||
      rendererName.includes('llvmpipe') ||
      rendererName.includes('software');

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F7F6F2');

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.set(16.5, 11.2, 18.0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.8, 0);
    controls.minDistance = 4;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.49;

    // Lights
    const ambientLight = new THREE.AmbientLight('#FFFFFF', 0.48);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight('#FFF7EC', 2.2);
    sunLight.position.set(16, 22, 14);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    sunLight.shadow.camera.left = -16;
    sunLight.shadow.camera.right = 16;
    sunLight.shadow.camera.top = 16;
    sunLight.shadow.camera.bottom = -16;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#D1E5F4', 0.65);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    const interiorGlow1 = new THREE.PointLight('#FFDFBA', 0.2, 16);
    interiorGlow1.position.set(-1.5, 2.7, 0.5);
    scene.add(interiorGlow1);

    const interiorGlow2 = new THREE.PointLight('#FFDFBA', 0.2, 16);
    interiorGlow2.position.set(2.5, 5.8, -0.5);
    scene.add(interiorGlow2);

    // Clipping plane for Section Cutaway
    const clipPlane = new THREE.Plane(new THREE.Vector3(-0.35, -0.82, -0.45).normalize(), 6.1);

    // Ground architectural plinth & grid
    const siteGrid = new THREE.GridHelper(32, 32, '#B18B60', '#CBC6BA');
    siteGrid.position.y = -0.22;
    scene.add(siteGrid);

    const sitePlinthMat = new THREE.MeshStandardMaterial({
      color: '#EAE4D8',
      roughness: 0.9,
      metalness: 0.02,
    });
    const sitePlinth = new THREE.Mesh(new THREE.BoxGeometry(20, 0.2, 14), sitePlinthMat);
    sitePlinth.position.set(0, -0.32, 0);
    sitePlinth.receiveShadow = true;
    scene.add(sitePlinth);

    // Shared Materials
    const travertineMat = new THREE.MeshStandardMaterial({
      color: '#EAE4D8',
      roughness: 0.72,
      metalness: 0.04,
      transparent: false,
      opacity: 1,
    });
    const slabMat = new THREE.MeshStandardMaterial({
      color: '#D8D1C4',
      roughness: 0.78,
      metalness: 0.03,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#172A35',
      roughness: 0.34,
      metalness: 0.85,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#B18B60',
      roughness: 0.26,
      metalness: 0.88,
    });
    const oakMat = new THREE.MeshStandardMaterial({
      color: '#9F7A52',
      roughness: 0.58,
      metalness: 0.05,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#D1E5F4',
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#A85F3C',
      roughness: 0.25,
      metalness: 0.9,
    });

    const bimMeshes = new Map<string, THREE.Mesh[]>();
    const registerBim = (id: string, mesh: THREE.Mesh) => {
      mesh.userData.bimId = id;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const list = bimMeshes.get(id) || [];
      list.push(mesh);
      bimMeshes.set(id, list);
    };

    // === LEVEL 1: MAIN PAVILION ===
    const level1Group = new THREE.Group();
    scene.add(level1Group);

    // RM-101 Floor Slab
    const l1Slab = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.24, 9.6), slabMat);
    l1Slab.position.set(0, -0.12, 0);
    registerBim('RM-101', l1Slab);
    level1Group.add(l1Slab);

    // W-104 South Perimeter Wall (Left solid travertine wing + North retaining wall + West flank)
    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 0.26), travertineMat);
    wallLeft.position.set(-5.3, 1.6, 4.65);
    registerBim('W-104', wallLeft);
    level1Group.add(wallLeft);

    const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.2, 0.3), travertineMat);
    wallNorth.position.set(0, 1.6, -4.65);
    registerBim('W-104', wallNorth);
    level1Group.add(wallNorth);

    const wallWest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 9.3), travertineMat);
    wallWest.position.set(-7.26, 1.6, 0);
    registerBim('W-104', wallWest);
    level1Group.add(wallWest);

    const wallEast = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.2, 5.2), travertineMat);
    wallEast.position.set(7.26, 1.6, -2.0);
    registerBim('W-104', wallEast);
    level1Group.add(wallEast);

    // WN-101 South Curtain Glazing + Bronze Mullions
    const glassMain = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.05, 0.08), glassMat);
    glassMain.position.set(0.3, 1.55, 4.65);
    registerBim('WN-101', glassMain);
    level1Group.add(glassMain);

    for (let i = -3; i <= 3; i += 1.7) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.15, 0.14), bronzeMat);
      mullion.position.set(0.3 + i, 1.58, 4.65);
      registerBim('WN-101', mullion);
      level1Group.add(mullion);
    }

    // D-101 Bronze Pivot Entry Door
    const pivotDoor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.9, 0.1), bronzeMat);
    pivotDoor.position.set(4.8, 1.45, 4.65);
    pivotDoor.rotation.y = 0.28; // slightly ajar architectural pivot presentation
    registerBim('D-101', pivotDoor);
    level1Group.add(pivotDoor);

    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 3.05, 0.18), steelMat);
    doorFrame.position.set(4.8, 1.52, 4.65);
    // Keep thin frame non-solid by placing side jambs instead
    doorFrame.scale.set(0.08, 1, 1);
    doorFrame.position.set(4.08, 1.52, 4.65);
    registerBim('D-101', doorFrame);
    level1Group.add(doorFrame);

    // C-202 Structural Steel Columns
    const colPositions: [number, number][] = [
      [-2.8, 0.2],
      [2.2, 0.2],
      [6.8, 4.4],
      [2.2, -2.8],
    ];
    colPositions.forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.4, 0.32), steelMat);
      col.position.set(cx, 1.7, cz);
      registerBim('C-202', col);
      level1Group.add(col);
    });

    // ST-101 Floating White Oak Stair Flight
    for (let s = 0; s < 10; s++) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.32), oakMat);
      tread.position.set(4.9, 0.28 + s * 0.32, -1.6 - s * 0.28);
      registerBim('ST-101', tread);
      level1Group.add(tread);
    }
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 4.1), steelMat);
    stringer.position.set(4.3, 1.75, -2.85);
    stringer.rotation.x = Math.atan2(3.2, 2.8);
    registerBim('ST-101', stringer);
    level1Group.add(stringer);

    // FN-101 Monolithic Travertine Dining Table + Benches
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 1.15), travertineMat);
    tableTop.position.set(-1.1, 0.76, 1.5);
    registerBim('FN-101', tableTop);
    level1Group.add(tableTop);

    const tableBase1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.78), travertineMat);
    tableBase1.position.set(-2.0, 0.34, 1.5);
    registerBim('FN-101', tableBase1);
    level1Group.add(tableBase1);

    const tableBase2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.78), travertineMat);
    tableBase2.position.set(-0.2, 0.34, 1.5);
    registerBim('FN-101', tableBase2);
    level1Group.add(tableBase2);

    // === LEVEL 2: UPPER SUITE ===
    const level2Group = new THREE.Group();
    scene.add(level2Group);

    // Upper floor slab (covers west & north wing, leaving double-height living void on south-east)
    const l2SlabMain = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 9.6), slabMat);
    l2SlabMain.position.set(-3.1, 3.4, 0);
    registerBim('RM-101', l2SlabMain);
    level2Group.add(l2SlabMain);

    const l2SlabNorthBridge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.26, 4.6), slabMat);
    l2SlabNorthBridge.position.set(4.3, 3.4, -2.5);
    registerBim('RM-101', l2SlabNorthBridge);
    level2Group.add(l2SlabNorthBridge);

    // Upper suite walls
    const l2WallSouth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.1, 0.24), travertineMat);
    l2WallSouth.position.set(-3.8, 5.05, 4.65);
    registerBim('W-104', l2WallSouth);
    level2Group.add(l2WallSouth);

    const l2WallNorth = new THREE.Mesh(new THREE.BoxGeometry(14.8, 3.1, 0.26), travertineMat);
    l2WallNorth.position.set(0, 5.05, -4.65);
    registerBim('W-104', l2WallNorth);
    level2Group.add(l2WallNorth);

    const l2Glass = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.95, 0.08), glassMat);
    l2Glass.position.set(2.0, 5.0, 4.65);
    registerBim('WN-101', l2Glass);
    level2Group.add(l2Glass);

    // Glass mezzanine guardrail overlooking double-height pavilion
    const mezzRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 5.0), glassMat);
    mezzRail.position.set(1.2, 4.05, 2.1);
    registerBim('WN-101', mezzRail);
    level2Group.add(mezzRail);

    // MEP-100 Copper Hydronic Manifold & Trunk Lines (under Level 2 slab)
    const manifoldBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.22), copperMat);
    manifoldBox.position.set(2.2, 2.95, -0.4);
    registerBim('MEP-100', manifoldBox);
    level2Group.add(manifoldBox);

    const trunkPipe1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 8.8, 12),
      copperMat
    );
    trunkPipe1.rotation.z = Math.PI / 2;
    trunkPipe1.position.set(-1.6, 3.05, -0.4);
    registerBim('MEP-100', trunkPipe1);
    level2Group.add(trunkPipe1);

    const trunkPipe2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 4.6, 12),
      copperMat
    );
    trunkPipe2.rotation.x = Math.PI / 2;
    trunkPipe2.position.set(2.2, 3.05, 1.8);
    registerBim('MEP-100', trunkPipe2);
    level2Group.add(trunkPipe2);

    // === ROOF: CANTILEVER DECK ===
    const roofGroup = new THREE.Group();
    scene.add(roofGroup);

    const roofMain = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.34, 11.2), slabMat);
    roofMain.position.set(0.4, 6.75, 0);
    registerBim('W-104', roofMain);
    roofGroup.add(roofMain);

    const roofFascia = new THREE.Mesh(new THREE.BoxGeometry(16.72, 0.14, 11.32), bronzeMat);
    roofFascia.position.set(0.4, 6.86, 0);
    registerBim('WN-101', roofFascia);
    roofGroup.add(roofFascia);

    // Apply clipping plane to travertine & roof slab materials dynamically later
    const boxHelper = new THREE.BoxHelper(wallLeft, 0xb18b60);
    boxHelper.visible = true;
    scene.add(boxHelper);

    let rafId = 0;
    let renderNeeded = true;
    let currentExplode = 0;
    const keysPressed = new Set<string>();

    const requestRender = () => {
      renderNeeded = true;
    };

    const updateSelectionHighlight = (id: string) => {
      // Reset all emissive tints
      bimMeshes.forEach((meshes) => {
        meshes.forEach((m) => {
          const mat = m.material;
          if (mat instanceof THREE.MeshStandardMaterial && mat !== travertineMat) {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        });
      });

      const targetList = bimMeshes.get(id);
      if (targetList && targetList.length > 0) {
        const primaryMesh = targetList[0];
        boxHelper.setFromObject(primaryMesh);
        boxHelper.visible = true;
      } else {
        boxHelper.visible = false;
      }
      requestRender();
    };

    updateSelectionHighlight(selectedIdRef.current);

    controls.addEventListener('change', () => {
      requestRender();
      if (onTelemetryRef.current && !walkthroughRef.current) {
        const az = Math.round(
          (Math.atan2(camera.position.x, camera.position.z) * 180) / Math.PI
        );
        onTelemetryRef.current(`CAM: PERSPECTIVE · ${az >= 0 ? `+${az}` : az}°`);
      }
    });

    // Pointer raycast for BIM selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Dragged camera

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const pickables: THREE.Object3D[] = [];
      bimMeshes.forEach((list) => {
        list.forEach((m) => {
          if (m.visible) pickables.push(m);
        });
      });

      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.bimId as string | undefined;
        if (hitId) {
          onSelectRef.current(hitId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Keyboard WASD walkthrough listener
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!walkthroughRef.current) return;
      if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        keysPressed.add(e.key.toLowerCase());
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
      if (!entry) return;
      const w = Math.max(100, entry.contentRect.width);
      const h = Math.max(100, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      level1Group,
      level2Group,
      roofGroup,
      ambientLight,
      sunLight,
      interiorGlow1,
      interiorGlow2,
      clipPlane,
      wallMat: travertineMat,
      bimMeshes,
      boxHelper,
      targetExplode: 0,
      requestRender,
    };

    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);

      const refs = sceneRefs.current;
      if (!refs) return;

      // Exploded view interpolation
      const diff = refs.targetExplode - currentExplode;
      if (Math.abs(diff) > 0.005) {
        currentExplode += diff * 0.12;
        level2Group.position.y = currentExplode * 2.4;
        roofGroup.position.y = currentExplode * 4.8;
        if (boxHelper.visible) {
          const activeList = bimMeshes.get(selectedIdRef.current);
          if (activeList && activeList[0]) boxHelper.setFromObject(activeList[0]);
        }
        renderNeeded = true;
      }

      // Walkthrough movement
      if (walkthroughRef.current && keysPressed.size > 0) {
        camera.getWorldDirection(forwardVec);
        forwardVec.y = 0;
        forwardVec.normalize();
        rightVec.crossVectors(forwardVec, camera.up).normalize();
        const step = 0.14;
        if (keysPressed.has('w') || keysPressed.has('arrowup')) {
          camera.position.addScaledVector(forwardVec, step);
          controls.target.addScaledVector(forwardVec, step);
        }
        if (keysPressed.has('s') || keysPressed.has('arrowdown')) {
          camera.position.addScaledVector(forwardVec, -step);
          controls.target.addScaledVector(forwardVec, -step);
        }
        if (keysPressed.has('a') || keysPressed.has('arrowleft')) {
          camera.position.addScaledVector(rightVec, -step);
          controls.target.addScaledVector(rightVec, -step);
        }
        if (keysPressed.has('d') || keysPressed.has('arrowright')) {
          camera.position.addScaledVector(rightVec, step);
          controls.target.addScaledVector(rightVec, step);
        }
        renderNeeded = true;
      }

      const moved = controls.update();
      if (moved || renderNeeded) {
        renderer.render(scene, camera);
        renderNeeded = false;
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      controls.dispose();
      envTarget.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Sync Selection BoxHelper
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !refs.boxHelper) return;
    const list = refs.bimMeshes.get(selectedId);
    if (list && list.length > 0) {
      refs.boxHelper.setFromObject(list[0]);
      refs.boxHelper.visible = true;
    } else {
      refs.boxHelper.visible = false;
    }
    refs.requestRender();
  }, [selectedId]);

  // Sync Floor Visibility
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.roofGroup.visible = floorVisibility.roof;
    refs.level2Group.visible = floorVisibility.l2;
    refs.level1Group.visible = floorVisibility.l1;
    refs.requestRender();
  }, [floorVisibility]);

  // Sync Section Cutaway & Interior X-Ray
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.renderer.localClippingEnabled = sectionCut;
    refs.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material;
        if (mat instanceof THREE.MeshStandardMaterial) {
          mat.clippingPlanes = sectionCut ? [refs.clipPlane] : [];
          mat.needsUpdate = true;
        }
      }
    });

    refs.wallMat.transparent = interiorCutaway;
    refs.wallMat.opacity = interiorCutaway ? 0.24 : 1.0;
    refs.wallMat.depthWrite = !interiorCutaway;
    refs.wallMat.needsUpdate = true;

    refs.requestRender();
  }, [sectionCut, interiorCutaway]);

  // Sync Exploded View
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.targetExplode = exploded ? 1 : 0;
    refs.requestRender();
  }, [exploded]);

  // Sync Daylight / Twilight Lighting
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (twilight) {
      refs.scene.background = new THREE.Color('#0A1E28');
      refs.ambientLight.intensity = 0.22;
      refs.sunLight.intensity = 0.45;
      refs.sunLight.color.set('#9DB7D4');
      refs.interiorGlow1.intensity = 7.5;
      refs.interiorGlow2.intensity = 6.0;
      refs.scene.environmentIntensity = 0.28;
    } else {
      refs.scene.background = new THREE.Color('#F7F6F2');
      refs.ambientLight.intensity = 0.48;
      refs.sunLight.intensity = 2.2;
      refs.sunLight.color.set('#FFF7EC');
      refs.interiorGlow1.intensity = 0.2;
      refs.interiorGlow2.intensity = 0.2;
      refs.scene.environmentIntensity = 0.72;
    }
    refs.requestRender();
  }, [twilight]);

  // Sync Orbit vs Pan navMode
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (navMode === 'Pan') {
      refs.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
    } else {
      refs.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
    }
  }, [navMode]);

  // Sync Camera Presets & Walkthrough
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    if (walkthrough) {
      refs.camera.position.set(-4.5, 1.65, 2.5);
      refs.controls.target.set(2.5, 1.55, 1.2);
      refs.controls.update();
      refs.requestRender();
      return;
    }

    if (cameraPreset === 'perspective') {
      refs.camera.position.set(16.5, 11.2, 18.0);
      refs.controls.target.set(0, 1.8, 0);
    } else if (cameraPreset === 'iso') {
      refs.camera.position.set(15.0, 15.0, 15.0);
      refs.controls.target.set(0, 2.0, 0);
    } else if (cameraPreset === 'top') {
      refs.camera.position.set(0.01, 24.0, 0.01);
      refs.controls.target.set(0, 0, 0);
    } else if (cameraPreset === 'eye') {
      refs.camera.position.set(-4.2, 1.7, 7.6);
      refs.controls.target.set(0.5, 1.8, 0.0);
    }
    refs.controls.update();
    refs.requestRender();
  }, [cameraPreset, walkthrough]);

  // Zoom +/- Buttons
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || zoomCommand.seq === 0) return;
    const offset = new THREE.Vector3().subVectors(refs.camera.position, refs.controls.target);
    const scale = zoomCommand.delta > 0 ? 0.85 : 1.18;
    const nextLen = THREE.MathUtils.clamp(offset.length() * scale, 4.5, 38);
    offset.setLength(nextLen);
    refs.camera.position.copy(refs.controls.target).add(offset);
    refs.controls.update();
    refs.requestRender();
  }, [zoomCommand]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[500px] relative select-none cursor-grab active:cursor-grabbing"
      aria-label="Interactive Three.js 3D BIM model of Sonoran Ridge Residence"
    />
  );
};

import React, { useMemo, useRef, useState } from 'react';
import { formatLength } from '../../cad/geometry';
import { useBuildingStore } from '../../cad/store';
import {
  CameraPresetId,
  CONSTRUCTION_PHASES,
  LightingPresetId,
  ViewportRenderMode,
} from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { GlbPreviewModal } from '../../components/GlbPreviewModal';
import { InspectorPanel } from '../../components/InspectorPanel';
import { SectionCutConfig, ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { WorkspaceSplitView } from '../../components/WorkspaceSplitView';
import { useBuildOS } from '../../context/BuildOSContext';

function downloadDataUrl(filename: string, dataUrl: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(filename, url);
  URL.revokeObjectURL(url);
}

export const Workspace3D: React.FC = () => {
  const { navigate, activeProject } = useBuildOS();

  const {
    modelsByProject,
    activeProjectId,
    selectedIds,
    setSelectedIds,
    workspaceMode,
    setWorkspaceMode,
    activePhaseOrder,
    setActivePhaseOrder,
    rebarOverlayVisible,
    setRebarOverlayVisible,
    updateCeilingCoordination,
    runClashCheck,
    lastSavedAt,
    undo,
    redo,
    canUndo,
    canRedo,
    toggleFloorVisibility,
    isolateFloor,
    setActiveFloor,
    addWall,
    addOpening,
    addObject,
  } = useBuildingStore();

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];

  const [xformTool, setXformTool] = useState<'Select' | 'Move' | 'Rotate' | 'Scale' | 'Measure'>(
    'Select'
  );
  const [navMode, setNavMode] = useState<'Orbit' | 'Pan'>('Orbit');
  const [renderMode, setRenderMode] = useState<ViewportRenderMode>('material');
  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>('afternoon');
  const [cameraProjection, setCameraProjection] = useState<'perspective' | 'orthographic'>(
    'perspective'
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('perspective');
  const [cameraCommandSeq, setCameraCommandSeq] = useState(0);
  const [sectionConfig, setSectionConfig] = useState<SectionCutConfig>({
    enabled: false,
    axis: 'horizontal',
    offsetM: 3.4,
  });
  const [exploded, setExploded] = useState(false);
  const [walkthrough, setWalkthrough] = useState(false);
  const [walkthroughEyeHeightM, setWalkthroughEyeHeightM] = useState(1.65);
  const [zoom3d, setZoom3d] = useState(100);
  const [zoomCmd, setZoomCmd] = useState({ seq: 0, delta: 0 });
  const [telemetry, setTelemetry] = useState('CAM: PERSPECTIVE');
  const [measuredDistanceMm, setMeasuredDistanceMm] = useState<number | null>(null);
  const [measureResetSeq, setMeasureResetSeq] = useState(0);
  const [isolateAssembly, setIsolateAssembly] = useState(false);
  const [hierarchyCategory, setHierarchyCategory] = useState<
    'all' | 'walls' | 'openings' | 'rooms' | 'structure' | 'interior'
  >('all');

  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [capturedSnapshotUrl, setCapturedSnapshotUrl] = useState<string | null>(null);
  const [export3dModalOpen, setExport3dModalOpen] = useState(false);
  const [export3dBlob, setExport3dBlob] = useState<Blob | null>(null);
  const [export3dLoading, setExport3dLoading] = useState(false);
  const [export3dError, setExport3dError] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [showClashes, setShowClashes] = useState(true);
  const [hierarchyOpen, setHierarchyOpen] = useState(true);
  const [quickAddOpen, setQuickAddOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [sunPath, setSunPath] = useState<{
    enabled: boolean;
    timeHour: number;
    azimuthDeg: number;
  }>({
    enabled: false,
    timeHour: 14.5,
    azimuthDeg: 215,
  });
  const captureFnRef = useRef<(() => string | null) | null>(null);
  const exportGlbFnRef = useRef<(() => Promise<void>) | null>(null);
  const export3dFnRef = useRef<
    | ((format: 'glb' | 'gltf' | 'obj') => Promise<{ blob: Blob; filename: string; byteLength: number }>)
    | null
  >(null);

  const highlightPair = useMemo(() => {
    if (!isolateAssembly) return null;
    if (selectedIds.length > 0) {
      return { aId: selectedIds[0], bId: selectedIds[1] || '' };
    }
    const firstClash = model.clashes?.[0];
    if (firstClash) {
      return { aId: firstClash.elementAId, bId: firstClash.elementBId };
    }
    return null;
  }, [isolateAssembly, selectedIds, model.clashes]);

  const activeFloor = useMemo(
    () => model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0],
    [model.floors, model.activeFloorId]
  );

  const hierarchyRows = useMemo(() => {
    const rows: { id: string; code: string; label: string; icon: string; cat: string }[] = [];
    for (const w of model.walls) {
      rows.push({ id: w.id, code: w.code, label: w.name, icon: 'architecture', cat: 'walls' });
    }
    for (const op of model.openings) {
      rows.push({
        id: op.id,
        code: op.code,
        label: op.name,
        icon: op.kind === 'door' ? 'door_front' : 'window',
        cat: 'openings',
      });
    }
    for (const r of model.rooms) {
      rows.push({
        id: r.id,
        code: `${r.areaSqM.toFixed(0)}m²`,
        label: r.name,
        icon: 'meeting_room',
        cat: 'rooms',
      });
    }
    for (const o of model.objects) {
      const cat =
        o.kind === 'column' ||
        o.kind === 'beam' ||
        o.kind === 'slab' ||
        o.kind === 'roof' ||
        o.kind === 'footing' ||
        o.kind === 'pedestal' ||
        o.kind === 'bracing'
          ? 'structure'
          : 'interior';
      const icon =
        o.kind === 'column' || o.kind === 'pedestal'
          ? 'view_column'
          : o.kind === 'beam' || o.kind === 'bracing'
          ? 'view_stream'
          : o.kind === 'footing'
          ? 'foundation'
          : o.kind === 'slab'
          ? 'layers'
          : o.kind === 'roof'
          ? 'roofing'
          : o.kind === 'stair'
          ? 'stairs'
          : o.kind === 'electrical-panel' || o.kind === 'electrical-device'
          ? 'bolt'
          : o.kind === 'plumbing-equipment' || o.kind === 'plumbing-fixture'
          ? 'plumbing'
          : o.kind === 'hvac-equipment' || o.kind === 'hvac-terminal' || o.kind === 'mep'
          ? 'air'
          : 'chair';
      rows.push({ id: o.id, code: o.code, label: o.name, icon, cat });
    }
    for (const rt of model.routes || []) {
      rows.push({
        id: rt.id,
        code: rt.code,
        label: rt.name,
        icon: rt.discipline === 'Electrical' ? 'bolt' : rt.discipline === 'HVAC' ? 'air' : 'plumbing',
        cat: 'interior',
      });
    }
    return hierarchyCategory === 'all' ? rows : rows.filter((r) => r.cat === hierarchyCategory);
  }, [model.walls, model.openings, model.rooms, model.objects, model.routes, hierarchyCategory]);

  const handleZoom = (delta: number) => {
    setZoom3d((prev) => Math.max(50, Math.min(200, prev + delta)));
    setZoomCmd((prev) => ({ seq: prev.seq + 1, delta }));
  };

  const triggerCamera = (preset: CameraPresetId) => {
    setWalkthrough(false);
    setCameraPreset(preset);
    setCameraCommandSeq((s) => s + 1);
  };

  const handleOpenRender = () => {
    const snap = captureFnRef.current?.() || null;
    setCapturedSnapshotUrl(snap);
    setRenderModalOpen(true);
  };

  const handleExport = () => {
    downloadJson(`${model.projectId}-bim-model.json`, model);
    setExportToast(`Exported canonical BIM model (${model.walls.length} walls, ${model.objects.length} objects).`);
    setTimeout(() => setExportToast(null), 3200);
  };

  const handleExportGlb = async () => {
    setExport3dModalOpen(true);
    setExport3dError(null);
    setExport3dBlob(null);
    if (!export3dFnRef.current) {
      setExport3dError('Switch to 3D Building mode to preview and export .GLB / .OBJ files.');
      return;
    }
    setExport3dLoading(true);
    try {
      const res = await export3dFnRef.current('glb');
      setExport3dBlob(res.blob);
    } catch {
      setExport3dError('Unable to build .GLB package in this session.');
    } finally {
      setExport3dLoading(false);
    }
  };

  const handleDownload3dFormat = async (format: 'glb' | 'gltf' | 'obj') => {
    try {
      let blob: Blob;
      let filename: string;
      if (format === 'glb' && export3dBlob) {
        blob = export3dBlob;
        filename = `${model.projectId}-3d-bim.glb`;
      } else if (export3dFnRef.current) {
        const res = await export3dFnRef.current(format);
        blob = res.blob;
        filename = res.filename;
      } else {
        return;
      }
      const url = URL.createObjectURL(blob);
      downloadDataUrl(filename, url);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportToast(`Downloaded ${filename} (${Math.max(1, Math.round(blob.size / 1024))} KB).`);
      setTimeout(() => setExportToast(null), 3500);
    } catch {
      setExportToast(`Unable to export .${format.toUpperCase()} in this session.`);
      setTimeout(() => setExportToast(null), 3200);
    }
  };

  const quickCreateIn3D = (
    kind: 'wall' | 'column' | 'door' | 'window' | 'slab' | 'stair' | 'roof' | 'furniture' | 'mep'
  ) => {
    const offset = (model.objects.length % 5) * 400;
    if (kind === 'wall') {
      addWall({ x: 3200 + offset, y: 2400 }, { x: 6800 + offset, y: 2400 });
      return;
    }
    if (kind === 'door' || kind === 'window') {
      const host =
        model.walls.find((w) => w.floorId === model.activeFloorId) || model.walls[0];
      if (host) {
        addOpening(kind, host.id, 1800 + (offset % 1200));
      }
      return;
    }
    if (kind === 'column') {
      addObject({
        kind: 'column',
        name: 'Structural Column (3D Added)',
        layerId: 'structure',
        xMm: 4800 + offset,
        yMm: 4800,
        zMm: activeFloor.elevationMm,
        widthMm: 350,
        depthMm: 350,
        heightMm: activeFloor.floorToFloorMm,
        rotationDeg: 0,
        materialId: 'metal',
      });
    } else if (kind === 'slab') {
      addObject({
        kind: 'slab',
        name: 'Architectural Terrace Slab',
        layerId: 'structure',
        xMm: 7400,
        yMm: 5200,
        zMm: activeFloor.elevationMm,
        widthMm: 4200,
        depthMm: 3200,
        heightMm: 220,
        rotationDeg: 0,
        materialId: 'concrete',
      });
    } else if (kind === 'stair') {
      addObject({
        kind: 'stair',
        name: 'Architectural Stair Flight',
        layerId: 'architecture',
        xMm: 10200,
        yMm: 3200 + offset,
        zMm: activeFloor.elevationMm,
        widthMm: 2600,
        depthMm: 1150,
        heightMm: activeFloor.floorToFloorMm,
        rotationDeg: 0,
        materialId: 'oak',
        secondaryMaterialId: 'metal',
        stairRisers: 14,
      });
    } else if (kind === 'roof') {
      addObject({
        kind: 'roof',
        name: 'Cantilever Roof Canopy',
        layerId: 'architecture',
        xMm: 7400,
        yMm: 4800,
        zMm: activeFloor.elevationMm + activeFloor.floorToFloorMm,
        widthMm: 7200,
        depthMm: 4800,
        heightMm: 320,
        rotationDeg: 0,
        materialId: 'travertine',
        roofStyle: 'cantilever',
        roofPitchDeg: 10,
      });
    } else if (kind === 'mep') {
      addObject({
        kind: 'mep',
        name: 'MEP Hydronic & Duct Run',
        layerId: 'hvac',
        xMm: 5400 + offset,
        yMm: 3400,
        zMm: activeFloor.elevationMm + 2700,
        widthMm: 1800,
        depthMm: 360,
        heightMm: 280,
        rotationDeg: 0,
        materialId: 'metal',
        mepSystem: 'HVAC',
      });
    } else {
      addObject({
        kind: 'furniture',
        name: 'Lounge Sofa Assembly',
        layerId: 'furniture',
        xMm: 3600 + offset,
        yMm: 6200,
        zMm: activeFloor.elevationMm,
        widthMm: 2400,
        depthMm: 950,
        heightMm: 780,
        rotationDeg: 0,
        materialId: 'travertine',
        secondaryMaterialId: 'oak',
        furnitureType: 'sofa',
      });
    }
  };

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface font-body min-h-0 lg:overflow-hidden">
        {/* Top Technical 3D Toolbar */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-3 py-1 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] text-bronze-80 uppercase tracking-wide">
              {workspaceMode === 'split' ? '2D + 3D SPLIT' : '3D BIM VIEWPORT'}
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-navy-20 rounded-xs font-mono text-[10px] text-warm-ivory">
              <span className="w-1.5 h-1.5 rounded-full bg-bronze-80" />
              {lastSavedAt}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {workspaceMode !== 'split' && (
              <>
                <div className="flex items-center border-r border-navy-20 pr-1.5 mr-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={undo}
                    disabled={!canUndo()}
                    aria-label="Undo"
                    title="Undo"
                    className="p-1 rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={redo}
                    disabled={!canRedo()}
                    aria-label="Redo"
                    title="Redo"
                    className="p-1 rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">redo</span>
                  </button>
                </div>

                {/* Transform + Measure Tools */}
                <div className="flex flex-wrap items-center gap-1 border-r border-navy-20 pr-1.5 mr-0.5">
                  {(
                    [
                      ['Select', 'near_me'],
                      ['Move', 'open_with'],
                      ['Rotate', 'rotate_right'],
                      ['Scale', 'aspect_ratio'],
                      ['Measure', 'straighten'],
                    ] as const
                  ).map(([tool, icon]) => {
                    const active = xformTool === tool;
                    return (
                      <button
                        key={tool}
                        type="button"
                        onClick={() => {
                          setXformTool(tool);
                          if (tool !== 'Measure') setMeasuredDistanceMm(null);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-xs font-label text-[10px] uppercase cursor-pointer ${
                          active
                            ? 'bg-light-secondary text-light-on-secondary'
                            : 'bg-navy-20 text-warm-ivory hover:text-white'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          {icon}
                        </span>
                        <span className="hidden xl:inline">{tool}</span>
                        <span className="xl:hidden">{tool === 'Measure' ? 'Meas' : tool}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Projection Toggle + Render Snapshot + Walkthrough */}
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCameraProjection((p) =>
                        p === 'perspective' ? 'orthographic' : 'perspective'
                      )
                    }
                    title="Toggle Perspective vs Orthographic Projection"
                    className="inline-flex items-center gap-1 px-2 py-1 bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">deployed_code</span>
                    <span>{cameraProjection === 'perspective' ? 'Persp' : 'Ortho'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenRender}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      photo_camera
                    </span>
                    <span>Render</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={walkthrough}
                    onClick={() => setWalkthrough((w) => !w)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      walkthrough
                        ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                        : 'bg-navy-20 border-navy-20 text-warm-ivory hover:text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      directions_walk
                    </span>
                    <span className="hidden sm:inline">Walk</span>
                  </button>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => void handleExportGlb()}
              title="Download binary glTF 3D model (.glb)"
              className="inline-flex items-center gap-1 px-2 py-1 bg-bronze-40 border border-bronze-40 text-white hover:bg-bronze-30 rounded-xs font-label text-[10px] uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                view_in_ar
              </span>
              <span>.GLB</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1 px-2 py-1 bg-navy-20 border border-warm-ivory/30 text-warm-ivory hover:text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                ios_share
              </span>
              <span>JSON</span>
            </button>

            {/* Unified Workspace Mode Switcher: 2D | 3D | Split */}
            <div className="inline-flex border border-warm-ivory/30 rounded-xs overflow-hidden ml-1">
              <button
                type="button"
                onClick={() => {
                  setWorkspaceMode('2d');
                  navigate('studio-2d');
                }}
                className="px-2 py-1 bg-navy-20 text-warm-ivory hover:text-white font-label text-[10px] uppercase cursor-pointer"
              >
                2D Design
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('3d')}
                className={`px-2 py-1 font-label text-[10px] uppercase border-x border-warm-ivory/20 cursor-pointer ${
                  workspaceMode !== 'split'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-navy-20 text-warm-ivory hover:text-white'
                }`}
              >
                3D Building
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('split')}
                className={`px-2 py-1 font-label text-[10px] uppercase cursor-pointer ${
                  workspaceMode === 'split'
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-navy-20 text-warm-ivory hover:text-white'
                }`}
              >
                Split View
              </button>
            </div>
          </div>
        </header>

        {/* Body: Split View OR 3D BIM Workspace */}
        {workspaceMode === 'split' ? (
          <WorkspaceSplitView
            onInspect2DOnly={() => {
              setWorkspaceMode('2d');
              navigate('studio-2d');
            }}
            onInspect3DOnly={() => setWorkspaceMode('3d')}
          />
        ) : (
          <div className="flex-1 flex flex-col lg:flex-row bg-light-surface min-h-0 lg:overflow-hidden">
            {/* Left Panel: Collapsible BIM Add + Dynamic Scene Hierarchy + Floor Visibility */}
            {hierarchyOpen && (
              <aside className="w-full lg:w-[224px] xl:w-[244px] shrink-0 lg:h-full bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col min-h-0 overflow-hidden">
                <div className="px-2.5 py-1.5 border-b border-light-outline-variant flex flex-col gap-1.5 shrink-0">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setQuickAddOpen((v) => !v)}
                      className="flex items-center gap-1 font-label text-[10px] uppercase text-light-outline hover:text-deep-navy cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {quickAddOpen ? 'expand_less' : 'expand_more'}
                      </span>
                      <span>Quick Add · {activeFloor.shortLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setHierarchyOpen(false)}
                      title="Collapse Hierarchy Panel"
                      aria-label="Collapse Hierarchy Panel"
                      className="p-0.5 text-light-outline hover:text-deep-navy rounded-xs cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">left_panel_close</span>
                    </button>
                  </div>
                  {quickAddOpen && (
                    <div className="grid grid-cols-5 lg:grid-cols-3 gap-1">
                      {(
                        [
                          ['wall', 'architecture', '+Wall'],
                          ['column', 'view_column', '+Col'],
                          ['door', 'door_front', '+Door'],
                          ['window', 'window', '+Win'],
                          ['slab', 'layers', '+Slab'],
                          ['stair', 'stairs', '+Stair'],
                          ['roof', 'roofing', '+Roof'],
                          ['furniture', 'chair', '+Furn'],
                          ['mep', 'plumbing', '+MEP'],
                        ] as const
                      ).map(([kind, icon, label]) => (
                        <button
                          key={kind}
                          type="button"
                          title={`Add ${kind} to ${activeFloor.shortLabel}`}
                          onClick={() => quickCreateIn3D(kind)}
                          className="px-1 py-1 rounded-xs border border-light-outline-variant hover:border-muted-bronze hover:bg-light-surface-container-low flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px] text-light-primary">
                            {icon}
                          </span>
                          <span className="font-mono text-[9px] leading-none text-light-outline">
                            {label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="px-2.5 py-1 border-b border-light-outline-variant flex items-center justify-between gap-1 shrink-0">
                  <span className="font-label text-[10px] uppercase text-light-on-surface">
                    Hierarchy
                  </span>
                  <select
                    aria-label="Filter hierarchy"
                    value={hierarchyCategory}
                    onChange={(e) =>
                      setHierarchyCategory(
                        e.target.value as
                          | 'all'
                          | 'walls'
                          | 'openings'
                          | 'rooms'
                          | 'structure'
                          | 'interior'
                      )
                    }
                    className="bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[10px] px-1 py-0.5 max-w-[110px]"
                  >
                    <option value="all">
                      All ({model.walls.length + model.openings.length + model.rooms.length + model.objects.length})
                    </option>
                    <option value="walls">Walls ({model.walls.length})</option>
                    <option value="openings">Openings ({model.openings.length})</option>
                    <option value="rooms">Rooms ({model.rooms.length})</option>
                    <option value="structure">Structure</option>
                    <option value="interior">Interior/MEP</option>
                  </select>
                </div>

                <nav
                  aria-label="3D scene hierarchy"
                  className="p-1.5 flex flex-col gap-0.5 overflow-y-auto flex-1 min-h-0 max-h-[220px] lg:max-h-none"
                >
                  {hierarchyRows.map((item) => {
                    const active = selectedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedIds([item.id])}
                        className={`px-2 py-1 rounded-xs flex items-center justify-between text-left cursor-pointer shrink-0 ${
                          active
                            ? 'bg-light-surface-container border border-muted-bronze'
                            : 'hover:bg-light-surface-container-low border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`material-symbols-outlined text-[14px] ${
                              active ? 'text-bronze-40' : 'text-light-primary'
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="font-body text-[11px] text-light-on-surface truncate">
                            {item.label}
                          </span>
                        </span>
                        <span
                          className={`font-mono text-[9px] shrink-0 ${
                            active ? 'text-bronze-40' : 'text-light-outline'
                          }`}
                        >
                          {item.code}
                        </span>
                      </button>
                    );
                  })}
                </nav>

                {/* Floor Visibility & Isolation */}
                <div className="mt-auto px-2.5 py-2 border-t border-light-outline-variant bg-light-surface-container-low flex flex-col gap-1 shrink-0">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      FLOOR VISIBILITY
                    </span>
                    <button
                      type="button"
                      onClick={() => isolateFloor(null)}
                      className="font-mono text-[10px] text-light-primary hover:underline cursor-pointer"
                    >
                      Show All
                    </button>
                  </div>
                  {model.floors.map((fl) => (
                    <div
                      key={fl.id}
                      className="flex items-center justify-between py-0.5 gap-1"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFloor(fl.id)}
                        className={`text-left font-body text-[11px] truncate flex-1 cursor-pointer ${
                          model.activeFloorId === fl.id
                            ? 'text-bronze-40 font-semibold'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {fl.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => isolateFloor(fl.id)}
                        title="Isolate floor"
                        className="px-1 border border-light-outline-variant rounded-xs font-mono text-[9px] cursor-pointer"
                      >
                        Iso
                      </button>
                      <input
                        type="checkbox"
                        aria-label={`Toggle ${fl.name} visibility`}
                        checked={fl.visible}
                        onChange={() => toggleFloorVisibility(fl.id)}
                        className="rounded-xs border-light-outline text-light-primary focus:ring-0 cursor-pointer"
                      />
                    </div>
                  ))}
                </div>
              </aside>
            )}

            {/* Center: Single Compact Viewport Control Bar + Full-Height Three.js Viewport */}
            <main className="flex-1 min-w-0 min-h-[360px] lg:min-h-0 relative flex flex-col overflow-hidden bg-light-surface">
              {/* Consolidated Compact Render / Section / Coordination / Lighting Strip */}
              <div className="px-2.5 py-1 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-1.5 shrink-0">
                <div className="flex flex-wrap items-center gap-1">
                  {!hierarchyOpen && (
                    <button
                      type="button"
                      onClick={() => setHierarchyOpen(true)}
                      title="Show Scene Hierarchy"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-label text-[10px] uppercase text-deep-navy cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">left_panel_open</span>
                      <span>Hierarchy</span>
                    </button>
                  )}

                  {/* Viewport Render Mode: Material | Wireframe | X-Ray */}
                  <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden">
                    {(
                      [
                        ['material', 'Material'],
                        ['wireframe', 'Wireframe'],
                        ['xray', 'X-Ray'],
                      ] as const
                    ).map(([mode, lbl]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setRenderMode(mode)}
                        className={`px-2 py-0.5 font-mono text-[10px] uppercase cursor-pointer ${
                          renderMode === mode
                            ? 'bg-light-primary text-white'
                            : 'bg-white text-light-outline hover:text-light-on-surface'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-pressed={sectionConfig.enabled}
                    onClick={() =>
                      setSectionConfig((s) => ({ ...s, enabled: !s.enabled }))
                    }
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      sectionConfig.enabled
                        ? 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                        : 'bg-white border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">content_cut</span>
                    <span>Section</span>
                  </button>

                  {sectionConfig.enabled && (
                    <div className="inline-flex items-center gap-1 bg-white border border-light-outline-variant rounded-xs px-1.5 py-0.5">
                      <select
                        aria-label="Section axis"
                        value={sectionConfig.axis}
                        onChange={(e) =>
                          setSectionConfig((s) => ({
                            ...s,
                            axis: e.target.value as 'horizontal' | 'vertical',
                          }))
                        }
                        className="font-mono text-[10px] text-deep-navy bg-transparent focus:outline-none"
                      >
                        <option value="horizontal">Horiz (Y)</option>
                        <option value="vertical">Vert (X)</option>
                      </select>
                      <input
                        type="range"
                        aria-label="Section cut offset"
                        min={-2}
                        max={10}
                        step={0.1}
                        value={sectionConfig.offsetM}
                        onChange={(e) =>
                          setSectionConfig((s) => ({
                            ...s,
                            offsetM: parseFloat(e.target.value),
                          }))
                        }
                        className="w-16 accent-muted-bronze cursor-pointer"
                      />
                      <span className="font-mono text-[10px] text-bronze-40 tabular-nums">
                        {sectionConfig.offsetM.toFixed(1)}m
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    aria-pressed={exploded}
                    onClick={() => setExploded((v) => !v)}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      exploded
                        ? 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                        : 'bg-white border-light-outline-variant hover:border-light-primary text-light-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">unfold_more</span>
                    <span>Explode</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={rebarOverlayVisible}
                    onClick={() => setRebarOverlayVisible(!rebarOverlayVisible)}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      rebarOverlayVisible
                        ? 'bg-light-surface-container border-muted-bronze text-deep-navy'
                        : 'bg-white border-light-outline-variant text-light-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">foundation</span>
                    <span>Rebar</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={model.ceilingCoordination.enabled}
                    onClick={() =>
                      updateCeilingCoordination({ enabled: !model.ceilingCoordination.enabled })
                    }
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      model.ceilingCoordination.enabled
                        ? 'bg-light-surface-container border-muted-bronze text-deep-navy'
                        : 'bg-white border-light-outline-variant text-light-outline'
                    }`}
                  >
                    <span>Ceiling</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={showClashes}
                    onClick={() => {
                      if (!showClashes) runClashCheck();
                      setShowClashes((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      showClashes
                        ? 'bg-amber-50 border-muted-bronze text-deep-navy'
                        : 'bg-white border-light-outline-variant text-light-outline'
                    }`}
                  >
                    <span>Clashes</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={isolateAssembly}
                    onClick={() => setIsolateAssembly((v) => !v)}
                    title="Ghost non-selected or non-clashing surrounding elements"
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase cursor-pointer border ${
                      isolateAssembly
                        ? 'bg-deep-navy border-muted-bronze text-bronze-80'
                        : 'bg-white border-light-outline-variant text-light-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[13px]">filter_center_focus</span>
                    <span>Isolate</span>
                  </button>

                  <label className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy">
                    <span>4D P{activePhaseOrder}</span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      title={CONSTRUCTION_PHASES[activePhaseOrder - 1]?.label}
                      value={activePhaseOrder}
                      onChange={(e) => setActivePhaseOrder(Number(e.target.value))}
                      className="w-12 accent-muted-bronze cursor-pointer"
                    />
                  </label>
                </div>

                {/* Lighting Presets + Inspector Collapse Toggle */}
                <div className="flex items-center gap-1.5">
                  <div className="hidden 2xl:inline-flex border border-light-outline-variant rounded-xs overflow-hidden bg-white">
                    {(
                      [
                        ['morning', 'Morning'],
                        ['afternoon', 'Afternoon'],
                        ['sunset', 'Sunset'],
                        ['twilight', 'Twilight'],
                        ['night', 'Night'],
                      ] as const
                    ).map(([id, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSunPath((s) => ({ ...s, enabled: false }));
                          setLightingPreset(id);
                        }}
                        className={`px-2 py-0.5 font-mono text-[10px] border-r last:border-r-0 border-light-outline-variant cursor-pointer ${
                          lightingPreset === id
                            ? 'bg-deep-navy text-white'
                            : 'text-deep-navy hover:bg-light-surface-container-low'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <select
                    aria-label="Lighting preset"
                    value={lightingPreset}
                    onChange={(e) => {
                      setSunPath((s) => ({ ...s, enabled: false }));
                      setLightingPreset(e.target.value as LightingPresetId);
                    }}
                    className="2xl:hidden px-1.5 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy cursor-pointer"
                  >
                    <option value="morning">Sun: Morning</option>
                    <option value="afternoon">Sun: Afternoon</option>
                    <option value="sunset">Sun: Sunset</option>
                    <option value="twilight">Sun: Twilight</option>
                    <option value="night">Sun: Night</option>
                  </select>

                  <button
                    type="button"
                    aria-pressed={sunPath.enabled}
                    onClick={() => setSunPath((s) => ({ ...s, enabled: !s.enabled }))}
                    title="Interactive Sun-Path Solar Shadow Study"
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 border rounded-xs font-label text-[10px] uppercase cursor-pointer ${
                      sunPath.enabled
                        ? 'bg-bronze-95 border-muted-bronze text-deep-navy'
                        : 'bg-white border-light-outline-variant text-deep-navy hover:border-muted-bronze'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">wb_sunny</span>
                    <span>Sun Path</span>
                  </button>

                  {sunPath.enabled && (
                    <div className="inline-flex items-center gap-2 bg-white border border-light-outline-variant rounded-xs px-2 py-0.5">
                      <label className="inline-flex items-center gap-1 font-mono text-[10px] text-deep-navy">
                        <span>
                          {String(Math.floor(sunPath.timeHour)).padStart(2, '0')}:
                          {sunPath.timeHour % 1 >= 0.5 ? '30' : '00'}
                        </span>
                        <input
                          type="range"
                          aria-label="Solar time of day"
                          min={6}
                          max={19.5}
                          step={0.5}
                          value={sunPath.timeHour}
                          onChange={(e) =>
                            setSunPath((s) => ({ ...s, timeHour: parseFloat(e.target.value) }))
                          }
                          className="w-16 accent-[#B18B60] cursor-pointer"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1 font-mono text-[10px] text-bronze-40">
                        <span>{sunPath.azimuthDeg}°</span>
                        <input
                          type="range"
                          aria-label="Solar azimuth"
                          min={0}
                          max={360}
                          step={5}
                          value={sunPath.azimuthDeg}
                          onChange={(e) =>
                            setSunPath((s) => ({ ...s, azimuthDeg: parseInt(e.target.value, 10) }))
                          }
                          className="w-14 accent-[#172A35] cursor-pointer"
                        />
                      </label>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setInspectorOpen((v) => !v)}
                    title={inspectorOpen ? 'Hide Inspector Panel' : 'Show Inspector Panel'}
                    aria-label={inspectorOpen ? 'Hide Inspector Panel' : 'Show Inspector Panel'}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 border rounded-xs font-label text-[10px] uppercase cursor-pointer ${
                      inspectorOpen
                        ? 'bg-white border-light-outline-variant text-deep-navy hover:border-muted-bronze'
                        : 'bg-deep-navy border-deep-navy text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {inspectorOpen ? 'right_panel_close' : 'right_panel_open'}
                    </span>
                    <span className="hidden sm:inline">Inspector</span>
                  </button>
                </div>
              </div>

              {/* Interactive WebGL Viewport */}
              <div className="relative flex-1 min-h-0 overflow-hidden bg-light-surface-container-low">
                {/* Top-Left Telemetry & Active Measure Badge */}
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 z-10">
                  <div className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs flex items-center gap-2">
                    <span className="font-mono text-[10px] text-deep-navy">{telemetry}</span>
                    <span className="font-mono text-[10px] text-bronze-40">
                      REV {model.revision}
                    </span>
                  </div>
                  {xformTool === 'Measure' && (
                    <div className="px-2.5 py-1 bg-deep-navy text-white border border-muted-bronze rounded-xs font-mono text-[10px] flex items-center gap-2">
                      <span>
                        {measuredDistanceMm !== null
                          ? `MEASURED: ${formatLength(measuredDistanceMm, model.unitMode)} (${(
                              measuredDistanceMm / 1000
                            ).toFixed(2)} m)`
                          : 'CLICK TWO POINTS IN 3D TO MEASURE'}
                      </span>
                      {measuredDistanceMm !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setMeasuredDistanceMm(null);
                            setMeasureResetSeq((s) => s + 1);
                          }}
                          className="px-1.5 py-0.5 bg-navy-20 border border-warm-ivory/30 rounded-xs text-[9px] text-bronze-80 hover:text-white cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Top-Right Orbit / Pan / Zoom / Fit */}
                <div className="absolute top-3 right-3 bg-white border border-light-outline-variant rounded-xs z-10 flex items-center overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setNavMode('Orbit')}
                    className={`px-2 py-1 font-label text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer ${
                      navMode === 'Orbit'
                        ? 'bg-deep-navy text-white'
                        : 'text-deep-navy hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">3d_rotation</span>
                    <span>Orbit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavMode('Pan')}
                    className={`px-2 py-1 font-label text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer ${
                      navMode === 'Pan'
                        ? 'bg-deep-navy text-white'
                        : 'text-deep-navy hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">pan_tool</span>
                    <span>Pan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZoom(-15)}
                    aria-label="Zoom out"
                    className="px-1.5 py-1 text-deep-navy hover:bg-light-surface-container-low border-l border-light-outline-variant cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">zoom_out</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerCamera('fit')}
                    title="Fit building extents"
                    className="px-1.5 py-1 font-mono text-[10px] text-deep-navy hover:bg-light-surface-container-low cursor-pointer"
                  >
                    {zoom3d}%
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZoom(15)}
                    aria-label="Zoom in"
                    className="px-1.5 py-1 text-deep-navy hover:bg-light-surface-container-low cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">zoom_in</span>
                  </button>
                </div>

                <ThreeBIMViewport
                  xformTool={xformTool}
                  renderMode={renderMode}
                  lightingPreset={lightingPreset}
                  cameraProjection={cameraProjection}
                  cameraPreset={cameraPreset}
                  cameraCommandSeq={cameraCommandSeq}
                  sectionConfig={sectionConfig}
                  exploded={exploded}
                  navMode={navMode}
                  walkthrough={walkthrough}
                  walkthroughEyeHeightM={walkthroughEyeHeightM}
                  zoomCommand={zoomCmd}
                  showRebar={rebarOverlayVisible}
                  showClashes={showClashes}
                  highlightPair={highlightPair}
                  ghostNonHighlighted={isolateAssembly}
                  maxPhaseOrder={activePhaseOrder}
                  measureResetSeq={measureResetSeq}
                  sunPathConfig={sunPath}
                  onCameraTelemetry={setTelemetry}
                  onMeasureDistanceMm={setMeasuredDistanceMm}
                  onRegisterCapture={(fn) => {
                    captureFnRef.current = fn;
                  }}
                  onRegisterExportGlb={(fn) => {
                    exportGlbFnRef.current = fn;
                  }}
                  onRegisterExport3D={(fn) => {
                    export3dFnRef.current = fn;
                  }}
                />

                {/* Walkthrough Interactive HUD */}
                {walkthrough && (
                  <div className="absolute bottom-14 left-3 bg-deep-navy text-warm-ivory border border-muted-bronze px-3 py-2 rounded-xs z-20 flex flex-wrap items-center gap-3">
                    <span className="material-symbols-outlined text-[18px] text-bronze-80">
                      directions_walk
                    </span>
                    <span className="font-mono text-[10px] text-white">
                      WALKTHROUGH · WASD / ARROWS TO MOVE · DRAG MOUSE TO LOOK
                    </span>
                    <label className="flex items-center gap-1.5 font-mono text-[10px] text-bronze-80">
                      <span>EYE {walkthroughEyeHeightM.toFixed(2)}m</span>
                      <input
                        type="range"
                        min={1.2}
                        max={2.0}
                        step={0.05}
                        value={walkthroughEyeHeightM}
                        onChange={(e) => setWalkthroughEyeHeightM(parseFloat(e.target.value))}
                        className="w-20 accent-muted-bronze cursor-pointer"
                      />
                    </label>
                  </div>
                )}

                {/* Camera Presets Bar (Bottom-Right) */}
                <div className="absolute bottom-3 right-3 bg-white border border-light-outline-variant rounded-xs z-10 flex flex-wrap items-center overflow-hidden">
                  {(
                    [
                      ['perspective', 'Persp'],
                      ['iso', 'Iso'],
                      ['top', 'Top'],
                      ['front', 'Front'],
                      ['rear', 'Rear'],
                      ['left', 'Left'],
                      ['right', 'Right'],
                      ['eye', 'Eye'],
                      ['reset', 'Reset'],
                    ] as const
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => triggerCamera(preset)}
                      className={`px-2 py-1 font-mono text-[10px] cursor-pointer border-r last:border-r-0 border-light-outline-variant ${
                        cameraPreset === preset && !walkthrough
                          ? 'bg-deep-navy text-white'
                          : 'text-deep-navy hover:bg-light-surface-container-low'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {exportToast && (
                  <div className="absolute bottom-14 right-3 bg-deep-navy text-white border border-muted-bronze px-3 py-2 rounded-xs z-20 font-mono text-[10px]">
                    {exportToast}
                  </div>
                )}
              </div>
            </main>

            {/* Right Unified Inspector (independently scrollable so 3D viewport stays pinned) */}
            {inspectorOpen && (
              <div className="w-full lg:w-[292px] xl:w-[316px] shrink-0 min-h-0 lg:h-full overflow-hidden">
                <InspectorPanel onRequest3DFit={() => triggerCamera('fit')} />
              </div>
            )}
          </div>
        )}

        {/* Live WebGL Render Snapshot Modal */}
        {renderModalOpen && (
          <div className="fixed inset-0 bg-deep-navy/70 z-40 flex items-center justify-center p-gutter-md">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs w-full max-w-2xl overflow-hidden shadow-2xl">
              <div className="px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary flex items-center justify-between">
                <span className="font-label text-label-md uppercase">
                  Live WebGL Viewport Render · {activeProject.name}
                </span>
                <button
                  type="button"
                  onClick={() => setRenderModalOpen(false)}
                  aria-label="Close render preview"
                  className="text-warm-ivory hover:text-white cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
              <div className="relative bg-light-surface-container-low">
                {capturedSnapshotUrl ? (
                  <img
                    src={capturedSnapshotUrl}
                    alt={`Live 3D BIM Render of ${activeProject.name}`}
                    className="w-full max-h-[420px] object-contain bg-deep-navy/5"
                  />
                ) : (
                  <div className="h-72 flex items-center justify-center font-mono text-mono-sm text-light-outline">
                    Capturing live WebGL frame...
                  </div>
                )}
                <div className="p-gutter-md flex flex-wrap items-center justify-between gap-2 bg-light-surface-container-low border-t border-light-outline-variant">
                  <span className="font-mono text-mono-sm text-light-on-surface uppercase">
                    LIGHTING: {lightingPreset} · MODE: {renderMode} · REV {model.revision}
                  </span>
                  {capturedSnapshotUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadDataUrl(
                          `${model.projectId}-3d-render-${lightingPreset}.png`,
                          capturedSnapshotUrl
                        )
                      }
                      className="px-gutter-md py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer"
                    >
                      Download PNG
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Built-In 3D Export (.GLB / .GLTF / .OBJ) & Live GLTF Verification Modal */}
        <GlbPreviewModal
          open={export3dModalOpen}
          onClose={() => setExport3dModalOpen(false)}
          projectName={activeProject.name}
          glbBlob={export3dBlob}
          loading={export3dLoading}
          error={export3dError}
          onDownload={handleDownload3dFormat}
        />

        {/* Bottom Technical CAD Status Strip */}
        <footer className="bg-light-primary text-light-on-primary border-t border-navy-20 px-3 py-1 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-warm-ivory">
            <span>Tool: {xformTool}</span>
            <span>Lighting: {lightingPreset.toUpperCase()}</span>
            <span>Mode: {renderMode.toUpperCase()}</span>
            <span>
              Floors: {model.floors.filter((f) => f.visible).length}/{model.floors.length}
            </span>
          </div>
          <span className="font-mono text-[11px] text-bronze-80">
            {activeProject.name.toUpperCase()} · {model.walls.length} WALLS ·{' '}
            {model.openings.length} OPENINGS · {model.rooms.length} ROOMS
          </span>
        </footer>
      </div>
    </AppShell>
  );
};

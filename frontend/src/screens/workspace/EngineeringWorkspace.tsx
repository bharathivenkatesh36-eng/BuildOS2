import React, { useEffect, useMemo, useState } from 'react';
import { computeRouteLengthMm, getComponentPortMm, traceSystemGraph } from '../../cad/routingEngine';
import { MATERIAL_LIST } from '../../cad/materials';
import { useBuildingStore } from '../../cad/store';
import {
  BuildingObjectComponent,
  CameraPresetId,
  CONSTRUCTION_PHASES,
  DisciplineId,
  MaterialId,
  MepSystemType,
  PlumbingNetworkId,
  ToolId,
} from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { CadCanvas2D, MepDevicePreset } from '../../components/CadCanvas2D';
import { InspectorPanel } from '../../components/InspectorPanel';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { useBuildOS } from '../../context/BuildOSContext';
import { INITIAL_DISCIPLINES } from '../../data/part2Data';
import { DisciplineData, DisciplineName } from '../../types/buildos';

const DISCIPLINE_TABS: { id: DisciplineId; uiName: DisciplineName; icon: string }[] = [
  { id: 'Architecture', uiName: 'Architecture', icon: 'architecture' },
  { id: 'Structural', uiName: 'Structural', icon: 'foundation' },
  { id: 'Electrical', uiName: 'Electrical', icon: 'bolt' },
  { id: 'Plumbing', uiName: 'Plumbing', icon: 'plumbing' },
  { id: 'HVAC', uiName: 'HVAC', icon: 'air' },
  { id: 'Interior', uiName: 'Interior Design', icon: 'chair' },
];

type EngViewMode = 'split' | '2d' | '3d' | 'elevations' | 'graph-schedules';

export const EngineeringWorkspace: React.FC = () => {
  const { navigate, activeProject, activeRole } = useBuildOS();

  const {
    modelsByProject,
    activeProjectId,
    selectedIds,
    setSelectedIds,
    activeTool,
    setActiveTool,
    activeDiscipline,
    setActiveDiscipline,
    activePhaseOrder,
    setActivePhaseOrder,
    rebarOverlayVisible,
    setRebarOverlayVisible,
    activeRouteSystemType,
    setActiveRouteSystemType,
    activeRouteElevationMm,
    setActiveRouteElevationMm,
    snapEnabled,
    setSnapEnabled,
    setGridSnapEnabled,
    gridVisible,
    setGridVisible,
    orthoLock,
    setOrthoLock,
    updateStructuralAnalysis,
    updateCeilingCoordination,
    updateRoom,
    generateAutoRoute,
    addConnection,
    runClashCheck,
    resetActiveProjectToSample,
  } = useBuildingStore();

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];
  const activeFloor = useMemo(
    () => model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0],
    [model.floors, model.activeFloorId]
  );

  const [viewMode, setViewMode] = useState<EngViewMode>('split');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('iso');
  const [cameraCommandSeq, setCameraCommandSeq] = useState(0);
  const [showClashes, setShowClashes] = useState(true);
  const [phasingPlaying, setPhasingPlaying] = useState(false);

  // Discipline presets
  const [mepDevicePreset, setMepDevicePreset] = useState<MepDevicePreset | undefined>(undefined);
  const [interiorPreset, setInteriorPreset] =
    useState<BuildingObjectComponent['furnitureType']>('dining-table');
  const [autoRouteStatus, setAutoRouteStatus] = useState<string | null>(null);

  // Engineering Tasks / Comments / Sign-Off state per discipline
  const [disciplines, setDisciplines] =
    useState<Record<DisciplineName, DisciplineData>>(INITIAL_DISCIPLINES);
  const [commentText, setCommentText] = useState('');

  const activeTabMeta =
    DISCIPLINE_TABS.find((t) => t.id === activeDiscipline) || DISCIPLINE_TABS[0];
  const d = disciplines[activeTabMeta.uiName];
  const isReadOnly = activeRole === 'Reviewer';

  // 4D Construction Phasing Playback timer
  useEffect(() => {
    if (!phasingPlaying) return;
    const timer = setInterval(() => {
      const next = useBuildingStore.getState().activePhaseOrder >= 5 ? 1 : useBuildingStore.getState().activePhaseOrder + 1;
      setActivePhaseOrder(next);
    }, 1500);
    return () => clearInterval(timer);
  }, [phasingPlaying, setActivePhaseOrder]);

  const handleSelectDiscipline = (id: DisciplineId) => {
    setActiveDiscipline(id);
    setActiveTool('select');
    if (id === 'Structural') {
      setRebarOverlayVisible(true);
    }
    if (id === 'Electrical') {
      setActiveRouteSystemType('conduit');
      setActiveRouteElevationMm(2950);
    } else if (id === 'Plumbing') {
      setActiveRouteSystemType('cold-water');
      setActiveRouteElevationMm(2800);
    } else if (id === 'HVAC') {
      setActiveRouteSystemType('supply-duct');
      setActiveRouteElevationMm(2850);
    }
  };

  const triggerCamera = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraCommandSeq((s) => s + 1);
  };

  const handleAutoRouteForDiscipline = (disc: 'Electrical' | 'Plumbing' | 'HVAC') => {
    const floorObjs = model.objects.filter((o) => o.floorId === model.activeFloorId);
    let source: BuildingObjectComponent | undefined;
    let target: BuildingObjectComponent | undefined;
    let systemType: MepSystemType = activeRouteSystemType;
    let widthMm = 40;
    let heightMm = 40;
    let slopePct = 0;

    if (disc === 'Electrical') {
      source = floorObjs.find((o) => o.kind === 'electrical-panel');
      target =
        floorObjs.find((o) => o.id === selectedIds[0] && o.kind === 'electrical-device') ||
        floorObjs.find((o) => o.kind === 'electrical-device');
      systemType = activeRouteSystemType === 'cable-tray' ? 'cable-tray' : 'conduit';
      widthMm = systemType === 'cable-tray' ? 240 : 32;
      heightMm = systemType === 'cable-tray' ? 65 : 32;
    } else if (disc === 'Plumbing') {
      source = floorObjs.find((o) => o.kind === 'plumbing-equipment');
      target =
        floorObjs.find((o) => o.id === selectedIds[0] && o.kind === 'plumbing-fixture') ||
        floorObjs.find((o) => o.kind === 'plumbing-fixture');
      systemType =
        activeRouteSystemType === 'hot-water' ||
        activeRouteSystemType === 'drainage' ||
        activeRouteSystemType === 'sewage' ||
        activeRouteSystemType === 'vent'
          ? activeRouteSystemType
          : 'cold-water';
      widthMm = systemType === 'drainage' || systemType === 'sewage' ? 110 : 40;
      heightMm = widthMm;
      slopePct = systemType === 'drainage' || systemType === 'sewage' ? 1.5 : 0;
    } else {
      source = floorObjs.find((o) => o.kind === 'hvac-equipment');
      target =
        floorObjs.find((o) => o.id === selectedIds[0] && o.kind === 'hvac-terminal') ||
        floorObjs.find((o) => o.kind === 'hvac-terminal');
      systemType = activeRouteSystemType === 'return-duct' ? 'return-duct' : 'supply-duct';
      widthMm = 380;
      heightMm = 220;
    }

    if (!source || !target) {
      setAutoRouteStatus(
        `Place a ${disc} source equipment unit and terminal/fixture on ${activeFloor.shortLabel} first.`
      );
      setTimeout(() => setAutoRouteStatus(null), 3500);
      return;
    }

    const startPt = {
      ...getComponentPortMm(source, activeFloor.elevationMm),
      z: activeFloor.elevationMm + activeRouteElevationMm,
    };
    const endPt = {
      ...getComponentPortMm(target, activeFloor.elevationMm),
      z: activeFloor.elevationMm + activeRouteElevationMm,
    };

    const route = generateAutoRoute({
      discipline: disc,
      systemType,
      name: `Auto ${systemType.replace('-', ' ').toUpperCase()} (${source.code}→${target.code})`,
      startMm: startPt,
      endMm: endPt,
      widthMm,
      heightMm,
      slopePct,
      connectedSourceId: source.id,
      connectedTargetId: target.id,
    });
    addConnection({
      discipline: disc,
      fromId: source.id,
      toId: target.id,
      relation: `auto-routed via ${route.code}`,
      cableOrLineSpec: `${systemType} ${widthMm}mm`,
    });
    runClashCheck();
    setSelectedIds([route.id]);
    setAutoRouteStatus(
      `Auto-routed ${route.code} (${(computeRouteLengthMm(route) / 1000).toFixed(1)}m) avoiding structural columns.`
    );
    setTimeout(() => setAutoRouteStatus(null), 3600);
  };

  function handleToggleTaskStatus(idx: number) {
    if (isReadOnly) return;
    setDisciplines((prev) => {
      const curDisc = prev[activeTabMeta.uiName];
      const nextTasks = curDisc.tasks.map((t, i) => {
        if (i !== idx) return t;
        const nextStatus =
          t.status === 'Open' ? 'In Review' : t.status === 'In Review' ? 'Done' : 'Open';
        return { ...t, status: nextStatus };
      });
      return { ...prev, [activeTabMeta.uiName]: { ...curDisc, tasks: nextTasks } };
    });
  }

  function handlePostComment() {
    const val = commentText.trim();
    if (!val) return;
    setDisciplines((prev) => {
      const curDisc = prev[activeTabMeta.uiName];
      return {
        ...prev,
        [activeTabMeta.uiName]: {
          ...curDisc,
          comments: [
            ...curDisc.comments,
            { author: activeRole, role: activeTabMeta.uiName, text: val },
          ],
        },
      };
    });
    setCommentText('');
  }

  function handleSignOff() {
    if (isReadOnly) return;
    setDisciplines((prev) => {
      const curDisc = prev[activeTabMeta.uiName];
      const nextBadge = curDisc.badge === 'Approved' ? 'In Review' : 'Approved';
      return {
        ...prev,
        [activeTabMeta.uiName]: {
          ...curDisc,
          badge: nextBadge,
          review: `Review: ${nextBadge} · REV ${model.revision}`,
        },
      };
    });
  }

  const openClashesCount = (model.clashes || []).filter((c) => c.status === 'Open').length;
  const activePhase = CONSTRUCTION_PHASES[activePhaseOrder - 1] || CONSTRUCTION_PHASES[4];
  const selectedRoom = model.rooms.find((r) => r.id === selectedIds[0]) || model.rooms[0];

  const scheduleSummary = useMemo(() => {
    const rebarKg = model.objects.reduce((acc, o) => {
      const spec = o.structuralProps?.rebarSpec;
      if (!spec) return acc;
      const barArea = (Math.PI * Math.pow(spec.mainBarDiaMm, 2)) / 4;
      const barLenM = Math.max(o.widthMm, o.heightMm) / 1000;
      return acc + spec.mainBarCount * barArea * 0.00785 * barLenM;
    }, 0);
    const elecWatts = model.objects
      .filter((o) => o.discipline === 'Electrical' || o.kind === 'electrical-device')
      .reduce((acc, o) => acc + (o.electricalProps?.ratedWatts || 0), 0);
    const totalPipeM =
      (model.routes || [])
        .filter((r) => r.discipline === 'Plumbing')
        .reduce((acc, r) => acc + computeRouteLengthMm(r), 0) / 1000;
    const totalCfm = model.objects
      .filter((o) => o.kind === 'hvac-terminal')
      .reduce((acc, o) => acc + (o.hvacProps?.airflowCfm || 0), 0);
    return { rebarKg: Math.round(rebarKg), elecKw: (elecWatts / 1000).toFixed(2), totalPipeM: totalPipeM.toFixed(1), totalCfm };
  }, [model.objects, model.routes]);

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface min-h-0">
        {/* Top 6-Discipline Engineering Switcher */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <nav aria-label="Engineering Disciplines" className="flex items-center gap-gutter-xs overflow-x-auto py-0.5">
            {DISCIPLINE_TABS.map((disc) => {
              const active = disc.id === activeDiscipline;
              return (
                <button
                  key={disc.id}
                  type="button"
                  onClick={() => handleSelectDiscipline(disc.id)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'text-warm-ivory hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{disc.icon}</span>
                  <span>{disc.uiName}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => {
                runClashCheck();
                navigate('clash-detection');
              }}
              className="px-gutter-sm py-gutter-xs bg-navy-20 text-bronze-80 hover:text-white rounded-xs font-mono text-mono-sm uppercase cursor-pointer"
            >
              Clashes: {openClashesCount} Open →
            </button>
            <button
              type="button"
              onClick={() => navigate('cost-estimation')}
              className="px-gutter-sm py-gutter-xs bg-navy-20 text-warm-ivory hover:text-white rounded-xs font-mono text-mono-sm uppercase cursor-pointer"
            >
              Takeoff BOQ →
            </button>
          </div>
        </header>

        {/* Main 3-Pane Multidisciplinary BIM Workbench */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] bg-light-surface min-h-0 lg:overflow-hidden">
          {/* Left Panel: Discipline Tools, Modeling Presets, Routing & Load Setup */}
          <aside className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col min-h-0 overflow-y-auto">
            <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between shrink-0">
              <span className="font-label text-label-md uppercase text-deep-navy">
                {activeTabMeta.uiName} Tools
              </span>
              <span className="font-mono text-mono-sm text-bronze-40">REV {model.revision}</span>
            </div>

            <div className="p-gutter-sm flex flex-col gap-gutter-sm">
              {/* ARCHITECTURE TOOLS */}
              {activeDiscipline === 'Architecture' && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['select', 'near_me', 'Select'],
                        ['wall', 'architecture', 'Wall'],
                        ['door', 'door_front', 'Door'],
                        ['window', 'window', 'Window'],
                        ['stair', 'stairs', 'Stair'],
                        ['roof', 'roofing', 'Roof'],
                        ['room', 'crop_square', 'Room'],
                        ['linear-dim', 'straighten', 'Dim'],
                      ] as [ToolId, string, string][]
                    ).map(([id, icon, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTool(id)}
                        className={`p-2 rounded-xs border flex flex-col items-center gap-0.5 cursor-pointer ${
                          activeTool === id
                            ? 'bg-ivory-95 border-muted-bronze text-deep-navy'
                            : 'bg-soft-stone border-light-outline-variant hover:border-deep-navy'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px] text-deep-navy">
                          {icon}
                        </span>
                        <span className="font-mono text-[10px]">{lbl}</span>
                      </button>
                    ))}
                  </div>
                  <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-1.5">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      Live 3D Elevation Views
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['front', 'North Elevation'],
                          ['rear', 'South Elevation'],
                          ['left', 'West Elevation'],
                          ['right', 'East Elevation'],
                        ] as [CameraPresetId, string][]
                      ).map(([p, lbl]) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setViewMode('elevations');
                            triggerCamera(p);
                          }}
                          className="px-2 py-1 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-mono text-[10px] cursor-pointer"
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* STRUCTURAL TOOLS + REBAR + LOAD SETUP */}
              {activeDiscipline === 'Structural' && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['select', 'near_me', 'Select'],
                        ['footing', 'foundation', 'Footing'],
                        ['column', 'view_column', 'Column'],
                        ['beam', 'view_stream', 'Beam'],
                        ['slab', 'layers', 'Slab'],
                        ['bracing', 'grid_4x4', 'X-Brace'],
                      ] as [ToolId, string, string][]
                    ).map(([id, icon, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTool(id)}
                        className={`p-2 rounded-xs border flex flex-col items-center gap-0.5 cursor-pointer ${
                          activeTool === id
                            ? 'bg-ivory-95 border-muted-bronze text-deep-navy'
                            : 'bg-soft-stone border-light-outline-variant hover:border-deep-navy'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px] text-deep-navy">
                          {icon}
                        </span>
                        <span className="font-mono text-[10px]">{lbl}</span>
                      </button>
                    ))}
                  </div>

                  <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-2">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      3D Structural Overlays
                    </span>
                    <label className="flex items-center justify-between font-body text-body-sm cursor-pointer">
                      <span>3D Rebar &amp; Stirrups X-Ray</span>
                      <input
                        type="checkbox"
                        checked={rebarOverlayVisible}
                        onChange={(e) => setRebarOverlayVisible(e.target.checked)}
                      />
                    </label>
                    <label className="flex items-center justify-between font-body text-body-sm cursor-pointer">
                      <span>Boundary Support Cones</span>
                      <input
                        type="checkbox"
                        checked={model.structuralAnalysis.showSupports}
                        onChange={(e) => updateStructuralAnalysis({ showSupports: e.target.checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between font-body text-body-sm cursor-pointer">
                      <span>Gravity Load Arrows</span>
                      <input
                        type="checkbox"
                        checked={model.structuralAnalysis.showLoadVectors}
                        onChange={(e) =>
                          updateStructuralAnalysis({ showLoadVectors: e.target.checked })
                        }
                      />
                    </label>
                  </div>

                  <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-2">
                    <span className="font-label text-[10px] uppercase text-deep-navy">
                      Load Coordination Setup
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="flex flex-col gap-0.5">
                        <span className="font-mono text-[9px] text-light-outline">Dead kPa</span>
                        <input
                          type="number"
                          step={0.5}
                          value={model.structuralAnalysis.deadLoadKpa}
                          onChange={(e) =>
                            updateStructuralAnalysis({ deadLoadKpa: Number(e.target.value) || 0 })
                          }
                          className="px-1.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="font-mono text-[9px] text-light-outline">Live kPa</span>
                        <input
                          type="number"
                          step={0.5}
                          value={model.structuralAnalysis.liveLoadKpa}
                          onChange={(e) =>
                            updateStructuralAnalysis({ liveLoadKpa: Number(e.target.value) || 0 })
                          }
                          className="px-1.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="font-mono text-[9px] text-light-outline">Wind kPa</span>
                        <input
                          type="number"
                          step={0.2}
                          value={model.structuralAnalysis.windLoadKpa}
                          onChange={(e) =>
                            updateStructuralAnalysis({ windLoadKpa: Number(e.target.value) || 0 })
                          }
                          className="px-1.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                        />
                      </label>
                    </div>
                    <select
                      value={model.structuralAnalysis.loadCombination}
                      onChange={(e) =>
                        updateStructuralAnalysis({
                          loadCombination: e.target.value as '1.2D + 1.6L' | '1.4D' | '1.2D + 1.0L + 1.0W',
                        })
                      }
                      className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                    >
                      <option value="1.2D + 1.6L">Combo: 1.2D + 1.6L (Gravity)</option>
                      <option value="1.4D">Combo: 1.4D (Dead Only)</option>
                      <option value="1.2D + 1.0L + 1.0W">Combo: 1.2D + 1.0L + 1.0W</option>
                    </select>
                    <p className="font-mono text-[9px] text-light-outline leading-relaxed">
                      Preliminary load &amp; rebar coordination setup ({scheduleSummary.rebarKg} kg modeled steel). Not a code-certified FEA proof.
                    </p>
                  </div>
                </>
              )}

              {/* ELECTRICAL TOOLS */}
              {activeDiscipline === 'Electrical' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTool('select')}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'select'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Select / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMepDevicePreset({
                          kind: 'electrical-panel',
                          name: 'Sub-Distribution Board (SDB)',
                          layerId: 'electrical',
                          discipline: 'Electrical',
                          widthMm: 600,
                          depthMm: 220,
                          heightMm: 950,
                          zOffsetMm: 1200,
                          materialId: 'metal',
                          ratedWatts: 18000,
                        });
                        setActiveTool('mep-device');
                      }}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'mep-device' && mepDevicePreset?.kind === 'electrical-panel'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      + DB Panel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMepDevicePreset({
                          kind: 'electrical-device',
                          name: 'LED Architectural Troffer',
                          layerId: 'electrical',
                          discipline: 'Electrical',
                          widthMm: 600,
                          depthMm: 600,
                          heightMm: 80,
                          zOffsetMm: 2920,
                          materialId: 'metal',
                          ratedWatts: 42,
                        });
                        setActiveTool('mep-device');
                      }}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'mep-device' && mepDevicePreset?.kind === 'electrical-device'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      + Luminaire
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRouteSystemType('conduit');
                        setActiveTool('route-conduit');
                      }}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'route-conduit'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Route Conduit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRouteSystemType('cable-tray');
                        setActiveTool('route-tray');
                      }}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'route-tray'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Route Cable Tray
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAutoRouteForDiscipline('Electrical')}
                      className="p-2 rounded-xs bg-deep-navy text-white font-label text-[10px] uppercase cursor-pointer"
                    >
                      Auto-Route DB→Load
                    </button>
                  </div>
                  <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] flex justify-between">
                    <span>Connected Load</span>
                    <span className="text-deep-navy">{scheduleSummary.elecKw} kW</span>
                  </div>
                </>
              )}

              {/* PLUMBING 5-NETWORK TOOLS */}
              {activeDiscipline === 'Plumbing' && (
                <>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      Isolated Plumbing Network
                    </span>
                    <select
                      value={activeRouteSystemType}
                      onChange={(e) => setActiveRouteSystemType(e.target.value as MepSystemType)}
                      className="px-2 py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[11px]"
                    >
                      <option value="cold-water">Cold Water (Blue)</option>
                      <option value="hot-water">Hot Water (Copper)</option>
                      <option value="drainage">Drainage (1.5% Slope)</option>
                      <option value="sewage">Sewage Stack (1.5% Slope)</option>
                      <option value="vent">Sanitary Vent Pipe</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTool('select')}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'select'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Select / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTool('route-pipe')}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'route-pipe'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Draw 3D Pipe
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMepDevicePreset({
                          kind: 'plumbing-equipment',
                          name: 'Duplex Domestic Booster Pump',
                          layerId: 'plumbing',
                          discipline: 'Plumbing',
                          widthMm: 820,
                          depthMm: 600,
                          heightMm: 900,
                          zOffsetMm: 0,
                          materialId: 'metal',
                          plumbingNetwork: 'Cold Water',
                        });
                        setActiveTool('mep-device');
                      }}
                      className="p-2 rounded-xs border bg-soft-stone border-light-outline-variant hover:border-muted-bronze font-mono text-[10px] cursor-pointer"
                    >
                      + Booster Pump
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const netMap: Record<string, PlumbingNetworkId> = {
                          'cold-water': 'Cold Water',
                          'hot-water': 'Hot Water',
                          drainage: 'Drainage',
                          sewage: 'Sewage',
                          vent: 'Vent',
                        };
                        setMepDevicePreset({
                          kind: 'plumbing-fixture',
                          name: 'Commercial Wash Basin / WC',
                          layerId: 'plumbing',
                          discipline: 'Plumbing',
                          widthMm: 620,
                          depthMm: 540,
                          heightMm: 850,
                          zOffsetMm: 0,
                          materialId: 'ceramic',
                          plumbingNetwork: netMap[activeRouteSystemType] || 'Cold Water',
                        });
                        setActiveTool('mep-device');
                      }}
                      className="p-2 rounded-xs border bg-soft-stone border-light-outline-variant hover:border-muted-bronze font-mono text-[10px] cursor-pointer"
                    >
                      + Plumbing Fixture
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAutoRouteForDiscipline('Plumbing')}
                    className="w-full py-2 bg-deep-navy text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Auto-Route Pump → Fixture
                  </button>
                  <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] flex justify-between">
                    <span>Total Piping Length</span>
                    <span className="text-deep-navy">{scheduleSummary.totalPipeM} m</span>
                  </div>
                </>
              )}

              {/* HVAC DUCTWORK & AIRFLOW TOOLS */}
              {activeDiscipline === 'HVAC' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveTool('select')}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'select'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Select / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRouteSystemType('supply-duct');
                        setActiveTool('route-duct');
                      }}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'route-duct' && activeRouteSystemType === 'supply-duct'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Supply Duct
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRouteSystemType('return-duct');
                        setActiveTool('route-duct');
                      }}
                      className={`p-2 rounded-xs border font-mono text-[10px] cursor-pointer ${
                        activeTool === 'route-duct' && activeRouteSystemType === 'return-duct'
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant'
                      }`}
                    >
                      Return Duct
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMepDevicePreset({
                          kind: 'hvac-equipment',
                          name: 'Packaged Inverter AHU',
                          layerId: 'hvac',
                          discipline: 'HVAC',
                          widthMm: 1400,
                          depthMm: 900,
                          heightMm: 1100,
                          zOffsetMm: 2250,
                          materialId: 'metal',
                          hvacCfm: 1400,
                        });
                        setActiveTool('mep-device');
                      }}
                      className="p-2 rounded-xs border bg-soft-stone border-light-outline-variant hover:border-muted-bronze font-mono text-[10px] cursor-pointer"
                    >
                      + AHU Unit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMepDevicePreset({
                          kind: 'hvac-terminal',
                          name: 'Linear Slot Supply Diffuser',
                          layerId: 'hvac',
                          discipline: 'HVAC',
                          widthMm: 1200,
                          depthMm: 260,
                          heightMm: 120,
                          zOffsetMm: 2780,
                          materialId: 'metal',
                          hvacCfm: 420,
                        });
                        setActiveTool('mep-device');
                      }}
                      className="p-2 rounded-xs border bg-soft-stone border-light-outline-variant hover:border-muted-bronze font-mono text-[10px] cursor-pointer"
                    >
                      + Diffuser
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAutoRouteForDiscipline('HVAC')}
                      className="p-2 rounded-xs bg-deep-navy text-white font-label text-[10px] uppercase cursor-pointer"
                    >
                      Auto-Route AHU
                    </button>
                  </div>
                  <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] flex justify-between">
                    <span>Supply Airflow Total</span>
                    <span className="text-deep-navy">{scheduleSummary.totalCfm} CFM</span>
                  </div>
                </>
              )}

              {/* INTERIOR DESIGN & ROOM FINISH CUSTOMIZATION */}
              {activeDiscipline === 'Interior' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['dining-table', 'Dining Table'],
                        ['sofa', 'Lounge Sofa'],
                        ['bed', 'King Bed'],
                        ['island', 'Kitchen Island'],
                        ['wardrobe', 'Oak Wardrobe'],
                        ['kitchen-cabinet', 'Kitchen Millwork'],
                        ['curtain', 'Drapery Curtain'],
                        ['pendant-light', 'Linear Pendant'],
                      ] as [NonNullable<BuildingObjectComponent['furnitureType']>, string][]
                    ).map(([preset, lbl]) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setInteriorPreset(preset);
                          setActiveTool('furniture');
                        }}
                        className={`p-2 rounded-xs border font-mono text-[10px] text-left cursor-pointer ${
                          activeTool === 'furniture' && interiorPreset === preset
                            ? 'bg-ivory-95 border-muted-bronze text-deep-navy'
                            : 'bg-soft-stone border-light-outline-variant hover:border-deep-navy'
                        }`}
                      >
                        + {lbl}
                      </button>
                    ))}
                  </div>

                  {selectedRoom && (
                    <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-2">
                      <span className="font-label text-[10px] uppercase text-bronze-40">
                        Room Palette · {selectedRoom.name}
                      </span>
                      <label className="flex flex-col gap-0.5">
                        <span className="font-mono text-[9px] text-light-outline">Floor Finish</span>
                        <select
                          value={selectedRoom.materialId}
                          onChange={(e) =>
                            updateRoom(selectedRoom.id, { materialId: e.target.value as MaterialId })
                          }
                          className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px]"
                        >
                          {MATERIAL_LIST.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="font-mono text-[9px] text-light-outline">Wall Finish</span>
                        <select
                          value={selectedRoom.wallFinishMaterialId || 'plaster'}
                          onChange={(e) =>
                            updateRoom(selectedRoom.id, {
                              wallFinishMaterialId: e.target.value as MaterialId,
                            })
                          }
                          className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px]"
                        >
                          {MATERIAL_LIST.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="font-mono text-[9px] text-light-outline">
                          Room Mood Lighting ({Math.round((selectedRoom.interiorLightingLevel ?? 0.8) * 100)}%)
                        </span>
                        <input
                          type="range"
                          min={0.2}
                          max={1.4}
                          step={0.05}
                          value={selectedRoom.interiorLightingLevel ?? 0.8}
                          onChange={(e) =>
                            updateRoom(selectedRoom.id, {
                              interiorLightingLevel: parseFloat(e.target.value),
                            })
                          }
                          className="accent-muted-bronze cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </>
              )}

              {/* Route Elevation Control for MEP Disciplines */}
              {(activeDiscipline === 'Electrical' ||
                activeDiscipline === 'Plumbing' ||
                activeDiscipline === 'HVAC') && (
                <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-light-outline uppercase">Routing Elevation Z</span>
                    <span className="text-deep-navy">+{activeRouteElevationMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={400}
                    max={3300}
                    step={50}
                    value={activeRouteElevationMm}
                    onChange={(e) => setActiveRouteElevationMm(Number(e.target.value))}
                    className="accent-muted-bronze cursor-pointer"
                  />
                </div>
              )}

              {autoRouteStatus && (
                <div className="p-2 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px]">
                  {autoRouteStatus}
                </div>
              )}

              {/* Discipline Components Inventory List */}
              <div className="border-t border-light-outline-variant pt-2 flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-label text-[10px] uppercase text-light-outline">
                    Model Items ({activeDiscipline})
                  </span>
                  <button
                    type="button"
                    onClick={resetActiveProjectToSample}
                    className="font-mono text-[9px] text-bronze-40 hover:underline cursor-pointer"
                  >
                    Reset Demo
                  </button>
                </div>
                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                  {model.objects
                    .filter((o) => !o.discipline || o.discipline === activeDiscipline)
                    .slice(0, 14)
                    .map((obj) => (
                      <button
                        key={obj.id}
                        type="button"
                        onClick={() => setSelectedIds([obj.id])}
                        className={`px-2 py-1.5 rounded-xs border text-left flex items-center justify-between cursor-pointer ${
                          selectedIds.includes(obj.id)
                            ? 'bg-ivory-95 border-muted-bronze'
                            : 'bg-soft-stone border-light-outline-variant hover:border-deep-navy'
                        }`}
                      >
                        <span className="font-body text-[12px] text-deep-navy truncate">
                          {obj.name}
                        </span>
                        <span className="font-mono text-[10px] text-bronze-40 shrink-0 ml-1">
                          {obj.code}
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </aside>

          {/* Center Panel: Live 2D + 3D Coordination + Ceiling Mode + 4D Phasing + Schedules */}
          <div className="lg:col-span-6 p-gutter-sm flex flex-col gap-gutter-sm min-h-0 overflow-y-auto">
            {/* Viewport View Mode & Coordination Bar */}
            <div className="bg-white border border-light-outline-variant rounded-xs p-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden">
                {(
                  [
                    ['split', 'Split 2D+3D'],
                    ['2d', '2D Plan'],
                    ['3d', '3D BIM'],
                    ['elevations', 'Elevations'],
                    ['graph-schedules', 'System Graph & Schedules'],
                  ] as [EngViewMode, string][]
                ).map(([vm, lbl]) => (
                  <button
                    key={vm}
                    type="button"
                    onClick={() => {
                      setViewMode(vm);
                      if (vm === 'elevations') triggerCamera('front');
                    }}
                    className={`px-2.5 py-1 font-label text-[10px] uppercase cursor-pointer ${
                      viewMode === vm
                        ? 'bg-deep-navy text-white'
                        : 'bg-soft-stone text-deep-navy hover:bg-ivory-95'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !snapEnabled;
                    setSnapEnabled(next);
                    if (next) setGridSnapEnabled(true);
                  }}
                  aria-pressed={snapEnabled}
                  className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer transition-colors ${
                    snapEnabled
                      ? 'bg-deep-navy border-deep-navy text-bronze-80'
                      : 'bg-white border-light-outline-variant text-light-outline'
                  }`}
                >
                  Snap {snapEnabled ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => setGridVisible(!gridVisible)}
                  aria-pressed={gridVisible}
                  className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
                    gridVisible
                      ? 'bg-ivory-95 border-muted-bronze text-deep-navy'
                      : 'bg-white border-light-outline-variant text-light-outline'
                  }`}
                >
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setOrthoLock(!orthoLock)}
                  aria-pressed={orthoLock}
                  className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
                    orthoLock
                      ? 'bg-deep-navy border-deep-navy text-bronze-80'
                      : 'bg-white border-light-outline-variant text-light-outline'
                  }`}
                >
                  Ortho
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateCeilingCoordination({ enabled: !model.ceilingCoordination.enabled })
                  }
                  className={`px-2 py-1 rounded-xs border font-mono text-[10px] cursor-pointer ${
                    model.ceilingCoordination.enabled
                      ? 'bg-ivory-95 border-muted-bronze text-deep-navy'
                      : 'bg-white border-light-outline-variant text-light-outline'
                  }`}
                >
                  Ceiling Plenum ({model.ceilingCoordination.plenumBaseMm}mm)
                </button>
                <button
                  type="button"
                  onClick={() => setShowClashes((v) => !v)}
                  className={`px-2 py-1 rounded-xs border font-mono text-[10px] cursor-pointer ${
                    showClashes
                      ? 'bg-amber-50 border-muted-bronze text-deep-navy'
                      : 'bg-white border-light-outline-variant text-light-outline'
                  }`}
                >
                  Clashes ({openClashesCount})
                </button>
              </div>
            </div>

            {/* 4D Construction Phasing Scrubber + Ceiling Plenum Height Strip */}
            <div className="bg-white border border-light-outline-variant rounded-xs px-3 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 flex-1 min-w-[230px]">
                <button
                  type="button"
                  onClick={() => setPhasingPlaying((p) => !p)}
                  aria-label="Play 4D phasing sequence"
                  className="px-2 py-1 bg-deep-navy text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                >
                  {phasingPlaying ? 'Pause' : '4D Play'}
                </button>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={activePhaseOrder}
                  onChange={(e) => {
                    setPhasingPlaying(false);
                    setActivePhaseOrder(Number(e.target.value));
                  }}
                  className="w-28 accent-muted-bronze cursor-pointer"
                />
                <span className="font-mono text-[10px] text-deep-navy truncate">
                  {activePhase.label}
                </span>
              </div>

              {model.ceilingCoordination.enabled && (
                <label className="flex items-center gap-2 font-mono text-[10px] text-bronze-40">
                  <span>Plenum: {model.ceilingCoordination.plenumBaseMm}mm</span>
                  <input
                    type="range"
                    min={2400}
                    max={3150}
                    step={50}
                    value={model.ceilingCoordination.plenumBaseMm}
                    onChange={(e) =>
                      updateCeilingCoordination({ plenumBaseMm: Number(e.target.value) })
                    }
                    className="w-24 accent-muted-bronze cursor-pointer"
                  />
                </label>
              )}
            </div>

            {/* LIVE INTERACTIVE VIEWPORTS */}
            {viewMode === 'split' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm min-h-[370px] flex-1">
                <div className="border border-light-outline-variant rounded-xs overflow-hidden flex flex-col bg-white min-h-[340px]">
                  <div className="px-2.5 py-1 bg-soft-stone border-b border-light-outline-variant font-mono text-[10px] flex justify-between">
                    <span>2D PLAN &amp; ROUTING · {activeFloor.shortLabel}</span>
                    <span className="text-bronze-40">{activeTool.toUpperCase()}</span>
                  </div>
                  <CadCanvas2D
                    compact
                    furniturePreset={interiorPreset}
                    mepDevicePreset={mepDevicePreset}
                  />
                </div>
                <div className="border border-light-outline-variant rounded-xs overflow-hidden flex flex-col bg-white min-h-[340px]">
                  <div className="px-2.5 py-1 bg-soft-stone border-b border-light-outline-variant font-mono text-[10px] flex justify-between">
                    <span>LIVE 3D BIM COORDINATION</span>
                    <span className="text-bronze-40">
                      {rebarOverlayVisible ? 'REBAR X-RAY' : 'FULL MODEL'}
                    </span>
                  </div>
                  <div className="relative flex-1 min-h-[300px]">
                    <ThreeBIMViewport
                      renderMode={rebarOverlayVisible ? 'material' : 'material'}
                      cameraPreset={cameraPreset}
                      cameraCommandSeq={cameraCommandSeq}
                      showRebar={rebarOverlayVisible}
                      showClashes={showClashes}
                      maxPhaseOrder={activePhaseOrder}
                    />
                  </div>
                </div>
              </div>
            )}

            {viewMode === '2d' && (
              <div className="border border-light-outline-variant rounded-xs overflow-hidden flex flex-col bg-white min-h-[420px] flex-1">
                <CadCanvas2D
                  furniturePreset={interiorPreset}
                  mepDevicePreset={mepDevicePreset}
                />
              </div>
            )}

            {(viewMode === '3d' || viewMode === 'elevations') && (
              <div className="border border-light-outline-variant rounded-xs overflow-hidden flex flex-col bg-white min-h-[420px] flex-1 relative">
                {viewMode === 'elevations' && (
                  <div className="px-3 py-1.5 bg-soft-stone border-b border-light-outline-variant flex flex-wrap gap-1.5">
                    {(
                      [
                        ['front', 'North'],
                        ['rear', 'South'],
                        ['left', 'West'],
                        ['right', 'East'],
                        ['top', 'Plan Roof'],
                        ['iso', 'Axonometric'],
                      ] as [CameraPresetId, string][]
                    ).map(([p, lbl]) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => triggerCamera(p)}
                        className={`px-2 py-0.5 rounded-xs font-mono text-[10px] cursor-pointer ${
                          cameraPreset === p
                            ? 'bg-deep-navy text-white'
                            : 'bg-white border border-light-outline-variant'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
                <div className="relative flex-1 min-h-[380px]">
                  <ThreeBIMViewport
                    cameraPreset={cameraPreset}
                    cameraCommandSeq={cameraCommandSeq}
                    cameraProjection={viewMode === 'elevations' ? 'orthographic' : 'perspective'}
                    showRebar={rebarOverlayVisible}
                    showClashes={showClashes}
                    maxPhaseOrder={activePhaseOrder}
                  />
                </div>
              </div>
            )}

            {viewMode === 'graph-schedules' && (
              <div className="flex flex-col gap-gutter-sm">
                <section className="bg-white border border-light-outline-variant rounded-xs p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between border-b border-light-outline-variant pb-1.5">
                    <span className="font-label text-label-sm uppercase text-deep-navy">
                      System Connection Graph (Electrical / Plumbing / HVAC)
                    </span>
                    <span className="font-mono text-[10px] text-bronze-40">
                      {(model.connections || []).length} LINKS
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {(model.connections || []).map((edge) => {
                      const fromObj = model.objects.find((o) => o.id === edge.fromId);
                      const toObj = model.objects.find((o) => o.id === edge.toId);
                      const traced = traceSystemGraph(model, edge.fromId);
                      return (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => setSelectedIds([edge.fromId, edge.toId])}
                          className="p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-left flex flex-col gap-0.5 cursor-pointer"
                        >
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="text-bronze-40 uppercase">{edge.discipline}</span>
                            <span className="text-light-outline">
                              Chain: {traced.connectedNodeIds.length} nodes
                            </span>
                          </div>
                          <span className="font-body text-[12px] text-deep-navy">
                            {fromObj?.code || edge.fromId} → {toObj?.code || edge.toId} ({edge.relation})
                          </span>
                          {edge.cableOrLineSpec && (
                            <span className="font-mono text-[10px] text-light-outline">
                              Spec: {edge.cableOrLineSpec}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-white border border-light-outline-variant rounded-xs overflow-hidden">
                  <div className="px-3 py-2 bg-soft-stone border-b border-light-outline-variant font-label text-label-sm uppercase text-deep-navy">
                    Live BIM Schedule · {activeProject.name}
                  </div>
                  <div className="overflow-x-auto max-h-60">
                    <table className="w-full text-left border-collapse font-body text-[12px]">
                      <thead className="bg-soft-stone border-b border-light-outline-variant">
                        <tr>
                          <th className="px-2.5 py-1.5 font-label text-[10px] uppercase">Code</th>
                          <th className="px-2.5 py-1.5 font-label text-[10px] uppercase">Component</th>
                          <th className="px-2.5 py-1.5 font-label text-[10px] uppercase">Discipline</th>
                          <th className="px-2.5 py-1.5 font-label text-[10px] uppercase">Z Elev</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {model.objects.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedIds([o.id])}
                            className="hover:bg-soft-stone cursor-pointer"
                          >
                            <td className="px-2.5 py-1.5 font-mono text-[11px] text-bronze-40">{o.code}</td>
                            <td className="px-2.5 py-1.5 text-deep-navy">{o.name}</td>
                            <td className="px-2.5 py-1.5">{o.discipline || o.kind}</td>
                            <td className="px-2.5 py-1.5 font-mono text-[11px]">{o.zMm} mm</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* Coordination Tasks & Thread Strip */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm shrink-0">
              <section className="bg-white border border-light-outline-variant rounded-xs p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-1">
                  <span className="font-label text-label-sm uppercase text-deep-navy">
                    Discipline Tasks
                  </span>
                  <span className="font-mono text-[10px] text-light-outline">{d.tasks.length}</span>
                </div>
                <div className="flex flex-col divide-y divide-light-outline-variant">
                  {d.tasks.map((t, idx) => (
                    <div key={t.title} className="py-1 flex items-center justify-between gap-2">
                      <span className="font-body text-[12px] text-deep-navy truncate">{t.title}</span>
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => handleToggleTaskStatus(idx)}
                        className={`px-2 py-0.5 border rounded-xs font-mono text-[10px] shrink-0 cursor-pointer ${
                          t.status === 'Done'
                            ? 'bg-success text-white border-success'
                            : 'bg-soft-stone border-light-outline-variant text-deep-navy'
                        }`}
                      >
                        {t.status}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-light-outline-variant rounded-xs p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-1">
                  <span className="font-label text-label-sm uppercase text-deep-navy">
                    Review Thread
                  </span>
                  <span
                    className={`font-mono text-[10px] ${
                      d.badge === 'Approved' ? 'text-success' : 'text-bronze-40'
                    }`}
                  >
                    {d.badge}
                  </span>
                </div>
                <div className="flex flex-col gap-1 max-h-20 overflow-y-auto">
                  {d.comments.map((c, idx) => (
                    <div key={idx} className="font-body text-[11px] text-charcoal">
                      <strong className="text-deep-navy">{c.author}:</strong> {c.text}
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handlePostComment();
                  }}
                  className="flex items-center gap-1.5 mt-auto"
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add engineering note..."
                    className="flex-1 px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-[12px]"
                  />
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={handleSignOff}
                      className="px-2.5 py-1 bg-deep-navy text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                    >
                      {d.badge === 'Approved' ? 'Signed' : 'Sign Off'}
                    </button>
                  )}
                </form>
              </section>
            </div>
          </div>

          {/* Right Panel: Live Parametric Inspector synced with 2D & 3D Selection */}
          <div className="lg:col-span-3 min-h-0">
            <InspectorPanel />
          </div>
        </div>
      </div>
    </AppShell>
  );
};

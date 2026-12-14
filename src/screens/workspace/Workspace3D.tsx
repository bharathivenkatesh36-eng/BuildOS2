import React, { useMemo, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { CameraPreset, ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';

interface BimCatalogEntry {
  id: string;
  name: string;
  type: string;
  w: string;
  h: string;
  t: string;
  pos: string;
  rot: string;
  mat: string;
  info: [string, string][];
}

const BIM_CATALOG: Record<string, BimCatalogEntry> = {
  'W-104': {
    id: 'W-104',
    name: 'South Perimeter Wall',
    type: 'ARCHITECTURAL WALL',
    w: '14800',
    h: '3200',
    t: '240',
    pos: '1.2, 9.6, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'Honed Travertine + Insulated Core',
    info: [
      ['Canonical 2D Sheet', 'A-101'],
      ['Fire Rating', '2-Hr UL'],
      ['Acoustic STC', '54 dB'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'D-101': {
    id: 'D-101',
    name: 'Bronze Pivot Entry Door',
    type: 'ARCHITECTURAL DOOR',
    w: '1200',
    h: '2800',
    t: '65',
    pos: '7.4, 9.6, 0.0 m',
    rot: '0° · 0° · 90°',
    mat: 'Architectural Bronze',
    info: [
      ['Canonical 2D Sheet', 'A-101'],
      ['Swing Type', 'Offset Pivot'],
      ['Hardware', 'Concealed Closer'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'WN-101': {
    id: 'WN-101',
    name: 'South Curtain Glazing',
    type: 'EXTERIOR WINDOW',
    w: '3800',
    h: '3000',
    t: '150',
    pos: '2.3, 9.6, 0.2 m',
    rot: '0° · 0° · 0°',
    mat: 'Low-Iron Laminated Glazing',
    info: [
      ['Canonical 2D Sheet', 'A-101'],
      ['U-Factor', '0.24 Btu'],
      ['SHGC', '0.28'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'C-202': {
    id: 'C-202',
    name: 'W14x90 Steel Column B-2',
    type: 'STRUCTURAL ELEMENT',
    w: '350',
    h: '3600',
    t: '350',
    pos: '6.2, 4.8, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'ASTM A992 Structural Steel',
    info: [
      ['Canonical 2D Sheet', 'A-101'],
      ['Section', 'W14x90'],
      ['Yield Strength', '345 MPa'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'ST-101': {
    id: 'ST-101',
    name: 'Floating Oak Stair Flight',
    type: 'VERTICAL CIRCULATION',
    w: '1100',
    h: '3600',
    t: '300',
    pos: '11.8, 1.1, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'White Oak + Steel Stringer',
    info: [
      ['Canonical 2D Sheet', 'A-101'],
      ['Riser / Tread', '175 / 280 mm'],
      ['Guardrail', 'Low-Iron Glass'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'FN-101': {
    id: 'FN-101',
    name: 'Monolithic Travertine Table',
    type: 'INTERIOR FURNITURE',
    w: '2800',
    h: '750',
    t: '1100',
    pos: '9.4, 6.1, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'Honed Travertine + Insulated Core',
    info: [
      ['Canonical 2D Sheet', 'A-101'],
      ['Seating', '10 Persons'],
      ['Weight', '410 kg'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'MEP-100': {
    id: 'MEP-100',
    name: 'Copper Hydronic Manifold',
    type: 'MEP COMPONENT',
    w: '800',
    h: '450',
    t: '120',
    pos: '6.2, 4.8, 2.8 m',
    rot: '0° · 0° · 0°',
    mat: 'Type L Copper Manifold',
    info: [
      ['Canonical 2D Sheet', 'M-101'],
      ['Loop Count', '8 Zones'],
      ['Flow Rate', '14 GPM'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'RM-101': {
    id: 'RM-101',
    name: 'Great Room & Primary Suite',
    type: 'ROOM VOLUME',
    w: '6200',
    h: '3600',
    t: '0',
    pos: '0.0, 0.0, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'Honed Travertine + Insulated Core',
    info: [
      ['Canonical 2D Sheet', 'A-101 / A-102'],
      ['Total Area', '107.0 m²'],
      ['HVAC Zone', 'Z1 + Z4'],
      ['Clash Status', '0 Clashes'],
    ],
  },
  'BLD-01': {
    id: 'BLD-01',
    name: 'Sonoran Ridge Residence',
    type: 'BUILDING ASSEMBLY',
    w: '14800',
    h: '7200',
    t: '9600',
    pos: '0.0, 0.0, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'Honed Travertine + Insulated Core',
    info: [
      ['Total Levels', '2F + Roof Deck'],
      ['Gross Area', '1,058 m²'],
      ['Revision', 'REV 04.2'],
      ['Clash Status', '0 Critical'],
    ],
  },
  'FLR-ALL': {
    id: 'FLR-ALL',
    name: 'All Floor Planes (L1–Roof)',
    type: 'STORIES GROUP',
    w: '14800',
    h: '7200',
    t: '9600',
    pos: '0.0, 0.0, 0.0 m',
    rot: '0° · 0° · 0°',
    mat: 'Honed Travertine + Insulated Core',
    info: [
      ['Level 01', 'EL. +0.00m'],
      ['Level 02', 'EL. +3.60m'],
      ['Roof Deck', 'EL. +7.20m'],
      ['Sync State', '2D/3D Locked'],
    ],
  },
};

const MATERIAL_OPTIONS = [
  'Honed Travertine + Insulated Core',
  'Architectural Bronze',
  'ASTM A992 Structural Steel',
  'Low-Iron Laminated Glazing',
  'White Oak + Steel Stringer',
  'Type L Copper Manifold',
];

const HIERARCHY_ITEMS = [
  { id: 'BLD-01', icon: 'home', label: 'Building', code: '2F' },
  { id: 'FLR-ALL', icon: 'layers', label: 'Floors', code: '3' },
  { id: 'RM-101', icon: 'meeting_room', label: 'Rooms', code: '5' },
  { id: 'W-104', icon: 'architecture', label: 'Walls', code: 'W-104' },
  { id: 'D-101', icon: 'door_front', label: 'Doors', code: 'D-101' },
  { id: 'WN-101', icon: 'window', label: 'Windows', code: 'WN-101' },
  { id: 'C-202', icon: 'view_column', label: 'Structural elements', code: 'C-202' },
  { id: 'FN-101', icon: 'chair', label: 'Furniture', code: 'FN-101' },
  { id: 'MEP-100', icon: 'plumbing', label: 'MEP components', code: 'MEP' },
];

export const Workspace3D: React.FC = () => {
  const { navigate, activeProject, selectedElementId, setSelectedElementId, updateElement } =
    useBuildOS();

  const activeBimId = BIM_CATALOG[selectedElementId] ? selectedElementId : 'W-104';

  const [xformTool, setXformTool] = useState<'Select' | 'Move' | 'Rotate' | 'Scale' | 'Measure'>(
    'Select'
  );
  const [navMode, setNavMode] = useState<'Orbit' | 'Pan'>('Orbit');
  const [rightTab, setRightTab] = useState<'Properties' | 'Navigator'>('Properties');
  const [viewportMode, setViewportMode] = useState<'webgl' | 'photoreal'>('webgl');
  const [sectionCut, setSectionCut] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [interiorCutaway, setInteriorCutaway] = useState(false);
  const [twilight, setTwilight] = useState(false);
  const [renderQuality, setRenderQuality] = useState('Quality: Photoreal');
  const [walkthrough, setWalkthrough] = useState(false);
  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [zoom3d, setZoom3d] = useState(100);
  const [zoomCmd, setZoomCmd] = useState({ seq: 0, delta: 0 });
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('perspective');
  const [telemetry, setTelemetry] = useState('CAM: PERSPECTIVE SW · 35°');

  const [floorVis, setFloorVis] = useState({
    roof: true,
    l2: true,
    l1: true,
  });

  const [materialsByBim, setMaterialsByBim] = useState<Record<string, string>>({});
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const [history, setHistory] = useState<string[]>(['W-104']);
  const [historyIdx, setHistoryIdx] = useState(0);

  const selectedEntry = useMemo(() => {
    const base = BIM_CATALOG[activeBimId] || BIM_CATALOG['W-104'];
    return {
      ...base,
      mat: materialsByBim[base.id] || base.mat,
      visible: !hiddenIds[base.id],
    };
  }, [activeBimId, materialsByBim, hiddenIds]);

  const handleSelectBim = (id: string) => {
    const resolved = BIM_CATALOG[id] ? id : 'W-104';
    if (resolved !== activeBimId) {
      const nextHist = [...history.slice(0, historyIdx + 1), resolved];
      setHistory(nextHist);
      setHistoryIdx(nextHist.length - 1);
    }
    setSelectedElementId(resolved);
  };

  const handleUndo = () => {
    if (historyIdx > 0) {
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setSelectedElementId(history[nextIdx]);
    }
  };

  const handleRedo = () => {
    if (historyIdx < history.length - 1) {
      const nextIdx = historyIdx + 1;
      setHistoryIdx(nextIdx);
      setSelectedElementId(history[nextIdx]);
    }
  };

  const handleMaterialChange = (nextMat: string) => {
    setMaterialsByBim((prev) => ({ ...prev, [activeBimId]: nextMat }));
    updateElement(activeBimId, { material: nextMat });
  };

  const handleZoom = (delta: number) => {
    setZoom3d((prev) => Math.max(70, Math.min(140, prev + delta)));
    setZoomCmd((prev) => ({ seq: prev.seq + 1, delta }));
  };

  const handleExport = () => {
    setExportToast('IFC 4.3 + glTF 2.0 3D package exported for Sonoran Ridge Residence.');
    setTimeout(() => setExportToast(null), 3200);
  };

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface font-body">
        {/* Top Technical 3D Toolbar */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 uppercase">
              3D BIM VIEWPORT
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 rounded-xs font-mono text-mono-sm text-warm-ivory">
              <span className="w-1.5 h-1.5 rounded-full bg-bronze-80" />
              Saved
            </span>
          </div>

        {/* Undo/Redo & 3D Transform Tools */}
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <div className="flex items-center border-r border-navy-20 pr-gutter-sm mr-gutter-xs gap-gutter-xs">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIdx === 0}
              aria-label="Undo"
              title="Undo"
              className="p-gutter-xs rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIdx >= history.length - 1}
              aria-label="Redo"
              title="Redo"
              className="p-gutter-xs rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">redo</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs border-r border-navy-20 pr-gutter-sm mr-gutter-xs">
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
                  onClick={() => setXformTool(tool)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer transition-colors duration-state-change ${
                    active
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'bg-navy-20 text-warm-ivory hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {icon}
                  </span>
                  <span>{tool}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setRenderModalOpen(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                photo_camera
              </span>
              <span>Render</span>
            </button>
            <button
              type="button"
              aria-pressed={walkthrough}
              onClick={() => {
                setWalkthrough((w) => !w);
                setViewportMode('webgl');
              }}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                walkthrough
                  ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                  : 'bg-navy-20 border-navy-20 text-warm-ivory hover:text-white'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                directions_walk
              </span>
              <span>Walkthrough</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-warm-ivory/30 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                ios_share
              </span>
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('studio-2d')}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs border border-light-secondary hover:bg-bronze-80 font-label text-label-sm uppercase transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                grid_view
              </span>
              <span>2D / 3D</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Pane 3D BIM Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        {/* Left Panel: BIM Modeling Toolbox + Scene Hierarchy */}
        <aside className="lg:col-span-2 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
          <div className="p-gutter-sm border-b border-light-outline-variant flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between px-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Design &amp; View
              </span>
              <span className="font-mono text-mono-sm text-bronze-40">BIM</span>
            </div>
            <div className="grid grid-cols-4 gap-gutter-xs">
              {[
                ['W-104', 'architecture', 'Wall Tool'],
                ['C-202', 'view_column', 'Column Tool'],
                ['D-101', 'door_front', 'Door Tool'],
                ['WN-101', 'window', 'Window Tool'],
                ['ST-101', 'stairs', 'Stair Tool'],
                ['RM-101', 'layers', 'Zone / Slab'],
                ['FN-101', 'chair', 'Object / Furniture'],
                ['MEP-100', 'plumbing', 'MEP Routing'],
              ].map(([bimId, icon, label]) => (
                <button
                  key={bimId}
                  type="button"
                  title={label}
                  onClick={() => handleSelectBim(bimId)}
                  className={`p-gutter-xs rounded-xs border flex items-center justify-center cursor-pointer ${
                    activeBimId === bimId
                      ? 'border-muted-bronze bg-light-surface-container'
                      : 'border-light-outline-variant hover:border-light-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px] text-light-primary">
                    {icon}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Scene Hierarchy
            </span>
            <span className="font-mono text-mono-sm text-light-outline">CANONICAL</span>
          </div>

          <nav aria-label="3D scene hierarchy" className="p-gutter-sm flex flex-col gap-gutter-xs overflow-y-auto">
            {HIERARCHY_ITEMS.map((item) => {
              const active = activeBimId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectBim(item.id)}
                  className={`px-gutter-sm py-gutter-xs rounded-xs flex items-center justify-between text-left cursor-pointer transition-colors duration-state-change ${
                    active
                      ? 'bg-light-surface-container border border-muted-bronze'
                      : 'hover:bg-light-surface-container-low border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-gutter-xs min-w-0">
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        active ? 'text-bronze-40' : 'text-light-primary'
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface truncate">
                      {item.label}
                    </span>
                  </span>
                  <span
                    className={`font-mono text-mono-sm shrink-0 ${
                      active ? 'text-bronze-40' : 'text-light-outline'
                    }`}
                  >
                    {item.code}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Floor Visibility Controls */}
          <div className="mt-auto p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              FLOOR VISIBILITY
            </span>
            {(
              [
                ['roof', 'Roof · Cantilever Deck'],
                ['l2', 'Level 02 · Upper Suite'],
                ['l1', 'Level 01 · Main Pavilion'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between py-gutter-xs cursor-pointer"
              >
                <span className="font-body text-body-sm text-light-on-surface">{label}</span>
                <input
                  type="checkbox"
                  checked={floorVis[key]}
                  onChange={(e) =>
                    setFloorVis((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="rounded-xs border-light-outline text-light-primary focus:ring-0"
                />
              </label>
            ))}
          </div>
        </aside>

        {/* Center: Document Tabs + Interactive 3D Viewport */}
        <main className="lg:col-span-7 relative flex flex-col overflow-hidden bg-light-surface">
          {/* ArchiCAD-style View Tabs Strip */}
          <div className="bg-light-surface-container border-b border-light-outline-variant px-gutter-sm pt-gutter-xs flex flex-wrap items-center justify-between gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => navigate('studio-2d')}
                className="px-gutter-md py-gutter-xs bg-light-surface-container-low border border-b-0 border-light-outline-variant rounded-t-xs font-body text-body-sm text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                1. Level 01 — Floor Plan
              </button>
              <span className="px-gutter-md py-gutter-xs bg-light-surface-container-lowest border border-b-0 border-muted-bronze rounded-t-xs font-body text-body-sm text-light-on-surface">
                3D / All
              </span>
              <button
                type="button"
                onClick={() => navigate('application-workspace')}
                className="px-gutter-md py-gutter-xs bg-light-surface-container-low border border-b-0 border-light-outline-variant rounded-t-xs font-body text-body-sm text-light-outline hover:text-light-on-surface cursor-pointer"
              >
                Coordination Center
              </button>
              <button
                type="button"
                onClick={() => navigate('drawing-import')}
                className="hidden sm:inline px-gutter-md py-gutter-xs bg-light-surface-container-low border border-b-0 border-light-outline-variant rounded-t-xs font-body text-body-sm text-light-outline hover:text-light-on-surface cursor-pointer"
              >
                Title Sheet A-101
              </button>
            </div>

            {/* Viewport Engine Mode Toggle (Interactive WebGL vs Photoreal Cutaway) */}
            <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden mb-1">
              <button
                type="button"
                onClick={() => setViewportMode('webgl')}
                className={`px-gutter-sm py-0.5 font-mono text-mono-sm uppercase cursor-pointer ${
                  viewportMode === 'webgl'
                    ? 'bg-light-primary text-white'
                    : 'bg-white text-light-outline hover:text-light-on-surface'
                }`}
              >
                Live 3D BIM
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('photoreal')}
                className={`px-gutter-sm py-0.5 font-mono text-mono-sm uppercase cursor-pointer ${
                  viewportMode === 'photoreal'
                    ? 'bg-light-primary text-white'
                    : 'bg-white text-light-outline hover:text-light-on-surface'
                }`}
              >
                Photoreal
              </button>
            </div>
          </div>

          {/* Compact 3D Viewport Control Strip */}
          <div className="px-gutter-md py-gutter-xs bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                aria-pressed={sectionCut}
                onClick={() => setSectionCut((v) => !v)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                  sectionCut
                    ? 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  content_cut
                </span>
                <span>Section View</span>
              </button>
              <button
                type="button"
                aria-pressed={exploded}
                onClick={() => setExploded((v) => !v)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                  exploded
                    ? 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                    : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  unfold_more
                </span>
                <span>Exploded View</span>
              </button>
              <button
                type="button"
                aria-pressed={interiorCutaway}
                onClick={() => setInteriorCutaway((v) => !v)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                  interiorCutaway
                    ? 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                    : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  layers
                </span>
                <span>{interiorCutaway ? 'X-Ray Active' : 'Interior Cutaway'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                aria-pressed={twilight}
                onClick={() => setTwilight((t) => !t)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer border ${
                  twilight
                    ? 'bg-light-primary text-warm-ivory border-muted-bronze'
                    : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {twilight ? 'dark_mode' : 'light_mode'}
                </span>
                <span>{twilight ? 'Twilight' : 'Daylight'}</span>
              </button>
              <select
                value={renderQuality}
                onChange={(e) => setRenderQuality(e.target.value)}
                aria-label="Render quality"
                className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface focus:ring-0"
              >
                <option>Quality: Photoreal</option>
                <option>Quality: Standard</option>
                <option>Quality: Draft</option>
              </select>
            </div>
          </div>

          {/* 3D Viewport Surface */}
          <div
            className={`relative flex-1 flex items-center justify-center min-h-[540px] overflow-hidden transition-colors duration-state-change ${
              twilight ? 'bg-navy-10' : 'bg-light-surface-container-low'
            }`}
          >
            {/* Top-Left Camera Telemetry */}
            <div className="absolute top-gutter-md left-gutter-md px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs z-10 flex items-center gap-gutter-md">
              <span className="font-mono text-mono-sm text-light-on-surface">{telemetry}</span>
              <span className="font-mono text-mono-sm text-bronze-40">14,800 × 9,600 mm</span>
            </div>

            {/* Top-Right Navigation Mode (Orbit, Pan, Zoom) */}
            <div className="absolute top-gutter-md right-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs z-10 flex items-center">
              <button
                type="button"
                onClick={() => setNavMode('Orbit')}
                className={`px-gutter-sm py-gutter-xs font-label text-label-sm uppercase inline-flex items-center gap-gutter-xs cursor-pointer ${
                  navMode === 'Orbit'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  3d_rotation
                </span>
                <span>Orbit</span>
              </button>
              <button
                type="button"
                onClick={() => setNavMode('Pan')}
                className={`px-gutter-sm py-gutter-xs font-label text-label-sm uppercase inline-flex items-center gap-gutter-xs cursor-pointer ${
                  navMode === 'Pan'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'text-light-on-surface hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  pan_tool
                </span>
                <span>Pan</span>
              </button>
              <button
                type="button"
                onClick={() => handleZoom(-10)}
                aria-label="Zoom out"
                className="px-gutter-xs py-gutter-xs text-light-on-surface hover:bg-light-surface-container-low border-l border-light-outline-variant cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">zoom_out</span>
              </button>
              <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface tabular-nums">
                {zoom3d}%
              </span>
              <button
                type="button"
                onClick={() => handleZoom(10)}
                aria-label="Zoom in"
                className="px-gutter-xs py-gutter-xs text-light-on-surface hover:bg-light-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">zoom_in</span>
              </button>
            </div>

            {viewportMode === 'webgl' ? (
              <div className="w-full h-full min-h-[540px]">
                <ThreeBIMViewport
                  selectedId={activeBimId}
                  onSelect={handleSelectBim}
                  floorVisibility={floorVis}
                  sectionCut={sectionCut}
                  exploded={exploded}
                  interiorCutaway={interiorCutaway}
                  twilight={twilight}
                  navMode={navMode}
                  walkthrough={walkthrough}
                  cameraPreset={cameraPreset}
                  zoomCommand={zoomCmd}
                  onCameraTelemetry={setTelemetry}
                />
              </div>
            ) : (
              /* Photoreal Cutaway Mode with SVG Interactive Hotspots */
              <div
                style={{ transform: `scale(${zoom3d / 100})` }}
                className="relative w-full max-w-[820px] m-gutter-md transition-transform duration-state-change origin-center border border-light-outline-variant bg-white"
              >
                <ImageWithFallback
                  src={IMAGES.bim_3d_cutaway}
                  alt="Realistic 3D BIM cutaway of Sonoran Ridge Residence showing travertine walls, steel mullions, floating stair, and interior rooms"
                  className={`w-full h-auto block select-none transition-all duration-state-change ${
                    twilight ? 'brightness-75 contrast-110' : ''
                  }`}
                />
                <svg viewBox="0 0 1000 562" className="absolute inset-0 w-full h-full">
                  <g fontFamily="Spline Sans Mono, monospace" fontSize="11" fill="#172A35" textAnchor="middle">
                    <circle cx="90" cy="445" r="13" fill="#FFFFFF" stroke="#172A35" strokeWidth="1.2" />
                    <text x="90" y="449">W</text>
                    <circle cx="910" cy="445" r="13" fill="#FFFFFF" stroke="#172A35" strokeWidth="1.2" />
                    <text x="910" y="449">E</text>
                    <circle cx="430" cy="528" r="13" fill="#FFFFFF" stroke="#172A35" strokeWidth="1.2" />
                    <text x="430" y="532">S</text>
                  </g>

                  <g
                    onClick={() => handleSelectBim('W-104')}
                    className="cursor-pointer"
                  >
                    <polygon
                      points="128,112 248,130 248,442 128,415"
                      fill="#B18B60"
                      fillOpacity={activeBimId === 'W-104' ? 0.2 : 0.05}
                      stroke="#B18B60"
                      strokeWidth={activeBimId === 'W-104' ? 2.4 : 1}
                    />
                  </g>
                  <g onClick={() => handleSelectBim('WN-101')} className="cursor-pointer">
                    <polygon
                      points="256,125 430,115 430,455 256,442"
                      fill="#B18B60"
                      fillOpacity={activeBimId === 'WN-101' ? 0.2 : 0.04}
                      stroke="#B18B60"
                      strokeWidth={activeBimId === 'WN-101' ? 2.4 : 1}
                    />
                  </g>
                  <g onClick={() => handleSelectBim('C-202')} className="cursor-pointer">
                    <rect
                      x="615"
                      y="140"
                      width="22"
                      height="310"
                      fill="#B18B60"
                      fillOpacity={activeBimId === 'C-202' ? 0.22 : 0.05}
                      stroke="#B18B60"
                      strokeWidth={activeBimId === 'C-202' ? 2.4 : 1}
                    />
                  </g>
                  <g onClick={() => handleSelectBim('ST-101')} className="cursor-pointer">
                    <polygon
                      points="455,390 605,255 615,290 475,410"
                      fill="#B18B60"
                      fillOpacity={activeBimId === 'ST-101' ? 0.22 : 0.05}
                      stroke="#B18B60"
                      strokeWidth={activeBimId === 'ST-101' ? 2.4 : 1}
                    />
                  </g>
                  <g onClick={() => handleSelectBim('FN-101')} className="cursor-pointer">
                    <rect
                      x="570"
                      y="345"
                      width="180"
                      height="80"
                      fill="#B18B60"
                      fillOpacity={activeBimId === 'FN-101' ? 0.22 : 0.04}
                      stroke="#B18B60"
                      strokeWidth={activeBimId === 'FN-101' ? 2.4 : 1}
                    />
                  </g>
                </svg>
              </div>
            )}

            {/* Walkthrough HUD Overlay */}
            {walkthrough && (
              <div className="absolute bottom-gutter-md left-gutter-md bg-light-primary text-light-on-primary border border-muted-bronze px-gutter-md py-gutter-sm rounded-xs z-20 flex items-center gap-gutter-md">
                <span
                  className="material-symbols-outlined text-[18px] text-bronze-80"
                  aria-hidden="true"
                >
                  directions_walk
                </span>
                <span className="font-mono text-mono-sm text-white">
                  WALKTHROUGH ACTIVE · EYE EL. +1.65 M · USE WASD TO NAVIGATE
                </span>
              </div>
            )}

            {/* Camera Presets Bar (Bottom-Right inside viewport) */}
            <div className="absolute bottom-gutter-md right-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs z-10 flex items-center overflow-hidden">
              {(
                [
                  ['perspective', 'Perspective SW'],
                  ['iso', 'Isometric'],
                  ['top', 'Top Plan'],
                  ['eye', 'Human Eye'],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setWalkthrough(false);
                    setViewportMode('webgl');
                    setCameraPreset(preset);
                    setTelemetry(`CAM: ${label.toUpperCase()}`);
                  }}
                  className={`px-gutter-sm py-1 font-mono text-mono-sm cursor-pointer border-r last:border-r-0 border-light-outline-variant ${
                    cameraPreset === preset && !walkthrough
                      ? 'bg-light-primary text-white'
                      : 'text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {exportToast && (
              <div className="absolute bottom-14 right-gutter-md bg-light-primary text-white border border-muted-bronze px-gutter-md py-gutter-sm rounded-xs z-20 font-mono text-mono-sm">
                {exportToast}
              </div>
            )}
          </div>
        </main>

        {/* Right Panel: Properties & Project Navigator Tabs */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col">
          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setRightTab('Properties')}
                className={`px-gutter-sm py-gutter-xs font-label text-label-sm uppercase cursor-pointer ${
                  rightTab === 'Properties'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant'
                }`}
              >
                Properties
              </button>
              <button
                type="button"
                onClick={() => setRightTab('Navigator')}
                className={`px-gutter-sm py-gutter-xs font-label text-label-sm uppercase cursor-pointer ${
                  rightTab === 'Navigator'
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant'
                }`}
              >
                Navigator
              </button>
            </div>
            <span className="font-mono text-mono-sm text-bronze-40">{selectedEntry.id}</span>
          </div>

          {rightTab === 'Properties' ? (
            <div className="p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-bronze-40">
                    {selectedEntry.type}
                  </span>
                  <span className="px-gutter-xs py-gutter-xs bg-light-surface-container rounded-xs font-mono text-mono-sm text-light-on-surface">
                    2D/3D Synced
                  </span>
                </div>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  {selectedEntry.name}
                </h2>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Dimensions (mm)
                </span>
                <div className="grid grid-cols-3 gap-gutter-xs">
                  <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-label-sm uppercase text-light-outline block">
                      W
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {selectedEntry.w}
                    </span>
                  </div>
                  <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-label-sm uppercase text-light-outline block">
                      H
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {selectedEntry.h}
                    </span>
                  </div>
                  <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-label-sm uppercase text-light-outline block">
                      T
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {selectedEntry.t}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm grid grid-cols-2 gap-gutter-xs">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Position (X, Y, Z)
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {selectedEntry.pos}
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Rotation
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {selectedEntry.rot}
                  </span>
                </div>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="p3d-mat"
                    className="font-label text-label-sm uppercase text-light-outline"
                  >
                    Material
                  </label>
                  <select
                    id="p3d-mat"
                    value={selectedEntry.mat}
                    onChange={(e) => handleMaterialChange(e.target.value)}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:ring-0"
                  >
                    {MATERIAL_OPTIONS.map((mat) => (
                      <option key={mat} value={mat}>
                        {mat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-on-surface">
                    Visibility
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setHiddenIds((prev) => ({
                        ...prev,
                        [selectedEntry.id]: !prev[selectedEntry.id],
                      }))
                    }
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                      selectedEntry.visible
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container text-light-outline border border-light-outline-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      {selectedEntry.visible ? 'visibility' : 'visibility_off'}
                    </span>
                    <span>{selectedEntry.visible ? 'Visible' : 'Isolated'}</span>
                  </button>
                </div>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Component Information
                </span>
                <div className="flex flex-col divide-y divide-light-outline-variant">
                  {selectedEntry.info.map(([k, v]) => (
                    <div key={k} className="py-gutter-xs flex items-center justify-between">
                      <span className="font-body text-body-sm text-light-outline">{k}</span>
                      <span
                        className={`font-mono text-mono-sm ${
                          v === '0 Clashes'
                            ? 'text-success'
                            : k === 'Canonical 2D Sheet'
                            ? 'text-bronze-40'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {v}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40">Stories</span>
                <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
                  <button
                    type="button"
                    onClick={() => setFloorVis({ roof: true, l2: false, l1: false })}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low hover:bg-light-surface-container rounded-xs flex justify-between cursor-pointer"
                  >
                    <span>3. Roof Cantilever</span>
                    <span className="font-mono text-mono-sm text-light-outline">+7.20m</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFloorVis({ roof: false, l2: true, l1: false })}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low hover:bg-light-surface-container rounded-xs flex justify-between cursor-pointer"
                  >
                    <span>2. Upper Suite</span>
                    <span className="font-mono text-mono-sm text-light-outline">+3.60m</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFloorVis({ roof: true, l2: true, l1: true })}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container border border-muted-bronze rounded-xs flex justify-between cursor-pointer"
                  >
                    <span>1. Main Pavilion</span>
                    <span className="font-mono text-mono-sm text-bronze-40">+0.00m</span>
                  </button>
                  <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-low rounded-xs flex justify-between">
                    <span>-1. Foundation Slab</span>
                    <span className="font-mono text-mono-sm text-light-outline">-0.45m</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  Elevations &amp; Cameras
                </span>
                <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
                  <button
                    type="button"
                    onClick={() => setCameraPreset('top')}
                    className="text-left px-gutter-sm py-gutter-xs hover:bg-light-surface-container-low rounded-xs cursor-pointer"
                  >
                    Facade North · Plan Cut
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraPreset('eye')}
                    className="text-left px-gutter-sm py-gutter-xs hover:bg-light-surface-container-low rounded-xs cursor-pointer"
                  >
                    Facade South · Courtyard
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraPreset('perspective')}
                    className="text-left px-gutter-sm py-gutter-xs bg-light-surface-container-low rounded-xs cursor-pointer"
                  >
                    General Perspective · 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraPreset('iso')}
                    className="text-left px-gutter-sm py-gutter-xs hover:bg-light-surface-container-low rounded-xs cursor-pointer"
                  >
                    Camera 01 · Isometric SW
                  </button>
                </div>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40">Schedules</span>
                <button
                  type="button"
                  onClick={() => navigate('engineering')}
                  className="text-left px-gutter-sm py-gutter-xs bg-light-surface-container-low hover:bg-light-surface-container rounded-xs font-body text-body-sm cursor-pointer"
                >
                  00_AR Area Schedule L1/L2
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Render Preview Modal */}
      {renderModalOpen && (
        <div className="fixed inset-0 bg-deep-navy/70 z-40 flex items-center justify-center p-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs w-full max-w-2xl overflow-hidden">
            <div className="px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary flex items-center justify-between">
              <span className="font-label text-label-md uppercase">
                Photoreal Architectural Render · Sonoran Ridge Residence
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
            <div className="relative">
              <ImageWithFallback
                src={IMAGES.bim_3d_cutaway}
                alt="Architectural 3D BIM Render"
                className="w-full h-72 object-cover"
              />
              <div className="p-gutter-md flex items-center justify-between bg-light-surface-container-low border-t border-light-outline-variant">
                <span className="font-mono text-mono-sm text-light-on-surface">
                  3840 × 2160 · {twilight ? 'TWILIGHT' : 'DAYLIGHT'} · {renderQuality.toUpperCase()}
                </span>
                <span className="font-mono text-mono-sm text-success">Ready in Canvas Export</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Technical CAD Status Strip */}
      <footer className="bg-light-primary text-light-on-primary border-t border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-md font-mono text-mono-sm text-warm-ivory">
          <span>Scale 1 : 90</span>
          <span>Tool: {xformTool}</span>
          <span>Layer: 01 Architectural</span>
          <span>
            Display:{' '}
            {floorVis.roof && floorVis.l2 && floorVis.l1 ? 'Entire Model' : 'Filtered Floors'}
          </span>
        </div>
        <span className="font-mono text-mono-sm text-bronze-80">
          CANONICAL MODEL: {activeProject.name.toUpperCase()} · SYNCED WITH 2D SHEET A-101
        </span>
      </footer>
      </div>
    </AppShell>
  );
};

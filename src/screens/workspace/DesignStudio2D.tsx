import React, { useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';

interface CadElementData {
  id: string;
  name: string;
  type: string;
  w: number;
  h: number;
  t: number;
  rot: number;
  pos: string;
  mat: string;
  box: [number, number, number, number];
  specs: [string, string][];
}

const INITIAL_CAD_ELEMENTS: Record<string, CadElementData> = {
  'W-104': {
    id: 'W-104',
    name: 'South Perimeter Wall',
    type: 'ARCHITECTURAL WALL',
    w: 14800,
    h: 3200,
    t: 240,
    rot: 0,
    pos: '1,200 mm · 9,600 mm',
    mat: 'Honed Travertine + Insulated Core',
    box: [112, 442, 656, 16],
    specs: [
      ['Fire Rating', '2-Hr UL'],
      ['Acoustic STC', '54 dB'],
      ['Structural Role', 'Load-Bearing'],
      ['Wall Nodes', 'N-03 ↔ N-04'],
    ],
  },
  'W-101': {
    id: 'W-101',
    name: 'North Perimeter Wall',
    type: 'ARCHITECTURAL WALL',
    w: 14800,
    h: 3200,
    t: 240,
    rot: 0,
    pos: '1,200 mm · 0 mm',
    mat: 'Honed Travertine + Insulated Core',
    box: [112, 92, 656, 16],
    specs: [
      ['Fire Rating', '2-Hr UL'],
      ['Acoustic STC', '54 dB'],
      ['Structural Role', 'Load-Bearing'],
      ['Wall Nodes', 'N-01 ↔ N-02'],
    ],
  },
  'W-102': {
    id: 'W-102',
    name: 'West Boundary Wall',
    type: 'ARCHITECTURAL WALL',
    w: 9600,
    h: 3200,
    t: 240,
    rot: 90,
    pos: '0 mm · 0 mm',
    mat: 'Honed Travertine + Insulated Core',
    box: [112, 92, 16, 366],
    specs: [
      ['Fire Rating', '2-Hr UL'],
      ['Acoustic STC', '54 dB'],
      ['Structural Role', 'Shear Core'],
      ['Wall Nodes', 'N-01 ↔ N-03'],
    ],
  },
  'W-103': {
    id: 'W-103',
    name: 'East Terrace Wall',
    type: 'ARCHITECTURAL WALL',
    w: 9600,
    h: 3200,
    t: 240,
    rot: 90,
    pos: '14,800 mm · 0 mm',
    mat: 'Honed Travertine + Insulated Core',
    box: [752, 92, 16, 366],
    specs: [
      ['Fire Rating', '2-Hr UL'],
      ['Acoustic STC', '52 dB'],
      ['Structural Role', 'Envelope'],
      ['Wall Nodes', 'N-02 ↔ N-04'],
    ],
  },
  'D-101': {
    id: 'D-101',
    name: 'Bronze Pivot Entry Door',
    type: 'ARCHITECTURAL DOOR',
    w: 1200,
    h: 2800,
    t: 65,
    rot: 90,
    pos: '7,400 mm · 9,600 mm',
    mat: 'Architectural Bronze',
    box: [466, 386, 62, 72],
    specs: [
      ['Swing Type', 'Offset Pivot'],
      ['Hardware', 'Concealed Closer'],
      ['Threshold', 'Flush Travertine'],
      ['Clear Opening', '1,120 mm'],
    ],
  },
  'WN-101': {
    id: 'WN-101',
    name: 'South Curtain Glazing',
    type: 'EXTERIOR WINDOW',
    w: 3800,
    h: 3000,
    t: 150,
    rot: 0,
    pos: '2,350 mm · 9,600 mm',
    mat: 'Low-Iron Laminated Glazing',
    box: [163, 443, 174, 14],
    specs: [
      ['U-Factor', '0.24 Btu'],
      ['SHGC', '0.28'],
      ['Mullion Finish', 'Muted Bronze'],
      ['Wind Load', '65 psf'],
    ],
  },
  'C-202': {
    id: 'C-202',
    name: 'W14x90 Steel Column Grid B-2',
    type: 'STRUCTURAL COLUMN',
    w: 350,
    h: 3600,
    t: 350,
    rot: 0,
    pos: '6,200 mm · 4,800 mm',
    mat: 'ASTM A992 Structural Steel',
    box: [370, 280, 20, 20],
    specs: [
      ['Section', 'W14x90'],
      ['Yield Strength', '345 MPa'],
      ['Base Plate', '500 × 500 mm'],
      ['Grid Ref', 'B-2'],
    ],
  },
  'ST-101': {
    id: 'ST-101',
    name: 'Floating Steel Stair Flight',
    type: 'VERTICAL CIRCULATION',
    w: 1100,
    h: 3600,
    t: 300,
    rot: 0,
    pos: '11,800 mm · 1,100 mm',
    mat: 'White Oak + Steel Stringer',
    box: [632, 111, 116, 64],
    specs: [
      ['Riser / Tread', '175 / 280 mm'],
      ['Tread Count', '18 Risers'],
      ['Guardrail', 'Low-Iron Glass'],
      ['Clearance', '2,400 mm'],
    ],
  },
  'FN-101': {
    id: 'FN-101',
    name: 'Monolithic Travertine Table',
    type: 'INTERIOR FURNITURE',
    w: 2800,
    h: 750,
    t: 1100,
    rot: 0,
    pos: '9,400 mm · 6,100 mm',
    mat: 'Honed Travertine + Insulated Core',
    box: [592, 328, 116, 68],
    specs: [
      ['Seating', '10 Persons'],
      ['Edge Profile', 'Bullnose 20 mm'],
      ['Weight', '410 kg'],
      ['Clearance', '1,200 mm'],
    ],
  },
  'RM-101': {
    id: 'RM-101',
    name: 'Great Room Pavilion',
    type: 'ROOM ZONE',
    w: 6200,
    h: 3200,
    t: 0,
    rot: 0,
    pos: '0 mm · 0 mm',
    mat: 'Honed Travertine + Insulated Core',
    box: [124, 104, 252, 342],
    specs: [
      ['Net Area', '64.2 m²'],
      ['Ceiling Height', '3,600 mm'],
      ['Finish', 'Honed Limestone'],
      ['Zone', 'HVAC-Z1'],
    ],
  },
};

interface PlacedObject {
  id: string;
  label: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const DesignStudio2D: React.FC = () => {
  const {
    navigate,
    activeProject,
    selectedElementId,
    setSelectedElementId,
    stagedComponents,
  } = useBuildOS();

  const [cadMap, setCadMap] = useState<Record<string, CadElementData>>(INITIAL_CAD_ELEMENTS);
  const [placedObjects, setPlacedObjects] = useState<PlacedObject[]>([]);
  const [undoStack, setUndoStack] = useState<PlacedObject[][]>([]);
  const [redoStack, setRedoStack] = useState<PlacedObject[][]>([]);

  const [activeTool, setActiveTool] = useState('Select');
  const [floor, setFloor] = useState<1 | 2 | 3>(1);
  const [zoomPct, setZoomPct] = useState(100);
  const [gridOn, setGridOn] = useState(true);
  const [snapOn, setSnapOn] = useState(true);
  const [preview3dOpen, setPreview3dOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportToast, setExportToast] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [cursorCoords, setCursorCoords] = useState({ x: 6420, y: 3180 });
  const [penStyle, setPenStyle] = useState<'Square' | 'Beveled' | 'Round'>('Square');
  const [posMode, setPosMode] = useState<'Rel' | 'Abs'>('Abs');
  const [lineStyle, setLineStyle] = useState('Solid');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const activeData = cadMap[selectedElementId] || cadMap['W-104'];

  const markSavedNow = () => setSaveLabel('Saved · Just now');

  const handleSelect = (id: string) => {
    setSelectedElementId(id);
    setContextMenu(null);
  };

  const handleFieldChange = (patch: Partial<CadElementData>) => {
    setCadMap((prev) => ({
      ...prev,
      [activeData.id]: { ...prev[activeData.id], ...patch },
    }));
    markSavedNow();
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    setContextMenu(null);
    if (activeTool === 'Select') return;

    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 880;
    const rawY = ((e.clientY - rect.top) / rect.height) * 560;
    const x = snapOn ? Math.round(rawX / 20) * 20 : Math.round(rawX);
    const y = snapOn ? Math.round(rawY / 20) * 20 : Math.round(rawY);

    const newItem: PlacedObject = {
      id: `OBJ-${placedObjects.length + 1}`,
      label: activeTool,
      kind: activeTool,
      x: x - 30,
      y: y - 10,
      w: activeTool === 'Walls' ? 140 : activeTool === 'Rooms' ? 120 : 60,
      h: activeTool === 'Walls' ? 12 : activeTool === 'Rooms' ? 90 : 32,
    };

    setUndoStack((s) => [...s, placedObjects]);
    setRedoStack([]);
    setPlacedObjects((prev) => [...prev, newItem]);
    markSavedNow();
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, placedObjects]);
    setPlacedObjects(previous);
    setUndoStack((u) => u.slice(0, -1));
    markSavedNow();
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, placedObjects]);
    setPlacedObjects(next);
    setRedoStack((r) => r.slice(0, -1));
    markSavedNow();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) return;
      const k = e.key.toLowerCase();
      if (k === 'v') setActiveTool('Select');
      if (k === 'w') setActiveTool('Walls');
      if (k === 'd') setActiveTool('Doors');
      if (k === 'n') setActiveTool('Windows');
      if (k === 'r') setActiveTool('Rooms');
      if (k === 'm') setActiveTool('Measurement tools');
      if (k === 'g') setGridOn((g) => !g);
      if (k === '3') setPreview3dOpen((p) => !p);
      if (k === 'escape') {
        setShortcutsOpen(false);
        setContextMenu(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const sheetTitle =
    floor === 1
      ? 'A-101 · LEVEL 01 MAIN PAVILION'
      : floor === 2
      ? 'A-102 · LEVEL 02 UPPER SUITE'
      : 'A-103 · ROOF CANTILEVER DECK';

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Top Technical CAD Ribbon */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 uppercase">
              2D DRAFTING CAD
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 rounded-xs font-mono text-mono-sm text-warm-ivory">
              <span className="w-1.5 h-1.5 rounded-full bg-bronze-80" />
              {saveLabel}
            </span>
          </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <div className="flex items-center border-r border-navy-20 pr-gutter-sm mr-gutter-xs gap-gutter-xs">
            <button
              type="button"
              onClick={handleUndo}
              title="Undo"
              className="p-gutter-xs rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">undo</span>
            </button>
            <button
              type="button"
              onClick={handleRedo}
              title="Redo"
              className="p-gutter-xs rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">redo</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs border-r border-navy-20 pr-gutter-sm mr-gutter-xs">
            {[
              { id: 'Select', label: 'Select', icon: 'near_me' },
              { id: 'Walls', label: 'Wall', icon: 'architecture' },
              { id: 'Doors', label: 'Door', icon: 'door_front' },
              { id: 'Windows', label: 'Window', icon: 'window' },
              { id: 'Rooms', label: 'Room', icon: 'crop_square' },
              { id: 'Measurement tools', label: 'Dimension', icon: 'straighten' },
            ].map((tool) => {
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveTool(tool.id)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                    active
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'bg-navy-20 text-warm-ivory hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">{tool.icon}</span>
                  <span>{tool.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-gutter-xs border-r border-navy-20 pr-gutter-sm mr-gutter-xs">
            <button
              type="button"
              onClick={() => setGridOn((g) => !g)}
              aria-pressed={gridOn}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer ${
                gridOn
                  ? 'bg-navy-20 border-muted-bronze text-white'
                  : 'bg-navy-10 border-navy-20 text-warm-ivory/60'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">grid_on</span>
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setSnapOn((s) => !s)}
              aria-pressed={snapOn}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer ${
                snapOn
                  ? 'bg-navy-20 border-muted-bronze text-white'
                  : 'bg-navy-10 border-navy-20 text-warm-ivory/60'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">center_focus_strong</span>
              <span className="hidden sm:inline">Snap</span>
            </button>
            <div className="flex items-center bg-navy-20 rounded-xs border border-navy-20">
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(60, z - 10))}
                aria-label="Zoom out"
                className="px-gutter-xs py-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">zoom_out</span>
              </button>
              <span className="px-gutter-xs font-mono text-mono-sm text-white tabular-nums">
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(150, z + 10))}
                aria-label="Zoom in"
                className="px-gutter-xs py-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">zoom_in</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => {
                setExportToast(true);
                setTimeout(() => setExportToast(false), 3200);
              }}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-warm-ivory/30 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">ios_share</span>
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => setPreview3dOpen((p) => !p)}
              aria-pressed={preview3dOpen}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs border border-light-secondary hover:bg-bronze-80 font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">view_in_ar</span>
              <span>3D Preview</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        {/* Left Tools */}
        <aside className="lg:col-span-2 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Drafting Tools
            </span>
            <span className="font-mono text-mono-sm text-light-outline">2D CAD</span>
          </div>

          <div className="p-gutter-sm flex flex-col gap-gutter-md overflow-y-auto">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline px-gutter-xs">
                Drafting
              </span>
              <div className="grid grid-cols-6 lg:grid-cols-3 gap-gutter-xs">
                {[
                  ['Select', 'near_me', 'V'],
                  ['Walls', 'architecture', 'W'],
                  ['Doors', 'door_front', 'D'],
                  ['Windows', 'window', 'N'],
                  ['Rooms', 'crop_square', 'R'],
                  ['Columns', 'view_column', 'C'],
                  ['Stairs', 'stairs', 'S'],
                  ['Furniture', 'chair', 'F'],
                  ['Text Annotation', 'title', 'T'],
                ].map(([id, icon, key]) => {
                  const active = activeTool === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTool(id)}
                      title={`${id} (${key})`}
                      className={`p-gutter-xs rounded-xs border flex flex-col items-center justify-center gap-gutter-xs cursor-pointer ${
                        active
                          ? 'border-muted-bronze bg-light-surface-container'
                          : 'border-light-outline-variant hover:bg-light-surface-container-low'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px] text-light-primary">
                        {icon}
                      </span>
                      <span className="font-mono text-mono-sm text-light-outline">{key}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline px-gutter-xs">
                Dimension Tools
              </span>
              <div className="grid grid-cols-3 gap-gutter-xs">
                {[
                  ['Measurement tools', 'straighten'],
                  ['Angular Dimension', 'square_foot'],
                  ['Area Measure', 'polyline'],
                ].map(([id, icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTool(id)}
                    title={id}
                    className={`p-gutter-xs rounded-xs border flex items-center justify-center cursor-pointer ${
                      activeTool === id
                        ? 'border-muted-bronze bg-light-surface-container'
                        : 'border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px] text-light-primary">
                      {icon}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline px-gutter-xs">
                Advanced Tools
              </span>
              <div className="grid grid-cols-3 gap-gutter-xs">
                {[
                  ['Trim / Split', 'content_cut'],
                  ['Mirror', 'flip'],
                  ['Offset', 'dynamic_feed'],
                  ['Join', 'join_inner'],
                  ['Rotate', 'rotate_right'],
                  ['Lock', 'lock'],
                ].map(([id, icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'Rotate') {
                        handleFieldChange({ rot: (activeData.rot + 90) % 360 });
                      } else {
                        setActiveTool(id);
                      }
                    }}
                    title={id}
                    className={`p-gutter-xs rounded-xs border flex items-center justify-center cursor-pointer ${
                      activeTool === id
                        ? 'border-muted-bronze bg-light-surface-container'
                        : 'border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px] text-light-primary">
                      {icon}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {stagedComponents.length > 0 && (
              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40 px-gutter-xs">
                  Staged Components ({stagedComponents.length})
                </span>
                {stagedComponents.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setActiveTool(sc.name)}
                    className="text-left px-gutter-xs py-1 bg-light-surface-container-low border border-muted-bronze/60 rounded-xs font-mono text-mono-sm truncate cursor-pointer"
                  >
                    + {sc.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-auto p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low hidden lg:flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm uppercase text-bronze-40">ACTIVE TOOL</span>
              <span className="font-mono text-mono-sm text-light-on-surface truncate max-w-[90px]">
                {activeTool}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {activeTool === 'Select'
                ? 'Click any element to inspect stroke, pen style, or BIM properties.'
                : `Click anywhere on the sheet to place "${activeTool}".`}
            </p>
            <button
              type="button"
              onClick={() => navigate('component-library')}
              className="inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase text-light-primary hover:text-bronze-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">layers</span>
              <span>Component Library</span>
            </button>
          </div>
        </aside>

        {/* Center Canvas */}
        <main className="lg:col-span-7 bg-light-surface-container-lowest relative flex flex-col overflow-hidden">
          <div className="px-gutter-md py-gutter-xs bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-md">
              <span className="font-label text-label-sm uppercase text-light-outline">
                ACTIVE SHEET
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface">{sheetTitle}</span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-bronze-40">
                <span className="w-2 h-2 bg-muted-bronze inline-block rounded-none" />
                Wall Nodes Active
              </span>
              <button
                type="button"
                onClick={() => navigate('workspace-3d')}
                className="font-mono text-mono-sm text-light-primary hover:text-bronze-40 underline cursor-pointer"
              >
                2D/3D Synced →
              </button>
            </div>
          </div>

          <div className="hidden sm:flex items-center bg-light-surface-container-low border-b border-light-outline-variant pl-6 pr-gutter-md py-gutter-xs justify-between font-mono text-mono-sm text-light-outline select-none">
            <span>0m</span><span>2m</span><span>4m</span><span>6m</span><span>8m</span>
            <span>10m</span><span>12m</span><span>14m</span><span>16m</span>
          </div>

          <div className="relative flex-1 flex overflow-hidden">
            <div className="hidden sm:flex flex-col justify-between items-center bg-light-surface-container-low border-r border-light-outline-variant px-gutter-xs py-gutter-md font-mono text-mono-sm text-light-outline select-none">
              <span>0m</span><span>2m</span><span>4m</span><span>6m</span><span>8m</span>
              <span>10m</span>
            </div>

            <div
              className={`relative flex-1 overflow-auto flex items-center justify-center p-gutter-lg min-h-[520px] ${
                gridOn ? 'cad-grid-bg-major' : ''
              }`}
              onClick={() => setContextMenu(null)}
            >
              <div
                style={{ transform: `scale(${zoomPct / 100})` }}
                className="w-full max-w-[820px] transition-transform duration-state-change origin-center"
              >
                <svg
                  viewBox="0 0 880 560"
                  onClick={handleSvgClick}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const mx = Math.round(((e.clientX - rect.left) / rect.width) * 16000);
                    const my = Math.round(((e.clientY - rect.top) / rect.height) * 10000);
                    setCursorCoords({ x: mx, y: my });
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    const parentRect = e.currentTarget.parentElement?.parentElement?.getBoundingClientRect();
                    if (parentRect) {
                      setContextMenu({
                        x: Math.min(e.clientX - parentRect.left, parentRect.width - 200),
                        y: Math.min(e.clientY - parentRect.top, parentRect.height - 160),
                      });
                    }
                  }}
                  className="w-full h-auto select-none bg-white border border-light-outline-variant"
                >
                  <defs>
                    <pattern
                      id="wall-hatch"
                      width="6"
                      height="6"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        stroke="#172A35"
                        strokeWidth="0.6"
                        strokeOpacity="0.25"
                      />
                    </pattern>
                  </defs>

                  {/* Structural Grid */}
                  {gridOn && (
                    <g stroke="#C7C7C3" strokeWidth="0.75" strokeDasharray="4 4">
                      <line x1="120" y1="45" x2="120" y2="515" />
                      <line x1="380" y1="45" x2="380" y2="515" />
                      <line x1="620" y1="45" x2="620" y2="515" />
                      <line x1="760" y1="45" x2="760" y2="515" />
                      <line x1="65" y1="100" x2="815" y2="100" />
                      <line x1="65" y1="290" x2="815" y2="290" />
                      <line x1="65" y1="450" x2="815" y2="450" />
                    </g>
                  )}

                  {/* Grid Bubbles */}
                  <g fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#5E5F5C" textAnchor="middle">
                    <circle cx="120" cy="30" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="120" y="34">A</text>
                    <circle cx="380" cy="30" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="380" y="34">B</text>
                    <circle cx="620" cy="30" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="620" y="34">C</text>
                    <circle cx="760" cy="30" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="760" y="34">D</text>
                    <circle cx="45" cy="100" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="45" y="104">1</text>
                    <circle cx="45" cy="290" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="45" y="294">2</text>
                    <circle cx="45" cy="450" r="10" fill="#F7F6F2" stroke="#C7C7C3" /><text x="45" y="454">3</text>
                  </g>

                  {floor === 1 && (
                    <g>
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('RM-101'); }}>
                        <rect x="126" y="106" width="248" height="338" fill="#F7F6F2" fillOpacity="0.65" />
                        <text x="250" y="248" textAnchor="middle" fontFamily="Alata, sans-serif" fontSize="11" letterSpacing="1.4" fill="#172A35">GREAT ROOM</text>
                        <text x="250" y="264" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#785832">64.2 m² · +0.00 M</text>
                      </g>
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('RM-101'); }}>
                        <rect x="386" y="106" width="228" height="178" fill="#EAE4D8" fillOpacity="0.38" />
                        <text x="500" y="188" textAnchor="middle" fontFamily="Alata, sans-serif" fontSize="11" letterSpacing="1.4" fill="#172A35">COURTYARD GALLERY</text>
                        <text x="500" y="204" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#785832">38.5 m² · +0.00 M</text>
                      </g>
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('RM-101'); }}>
                        <rect x="386" y="296" width="368" height="148" fill="#F7F6F2" fillOpacity="0.5" />
                        <text x="476" y="346" textAnchor="middle" fontFamily="Alata, sans-serif" fontSize="11" letterSpacing="1.4" fill="#172A35">CULINARY STUDIO</text>
                        <text x="476" y="362" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#785832">46.4 m² · +0.00 M</text>
                      </g>

                      <rect x="114" y="94" width="652" height="12" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('W-101'); }} />
                      <rect x="114" y="94" width="12" height="362" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('W-102'); }} />
                      <rect x="754" y="94" width="12" height="362" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('W-103'); }} />
                      <rect x="114" y="444" width="652" height="12" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('W-104'); }} />

                      <rect x="376" y="106" width="8" height="184" fill="#EAE4D8" stroke="#172A35" strokeWidth="1.2" />
                      <rect x="376" y="286" width="244" height="8" fill="#EAE4D8" stroke="#172A35" strokeWidth="1.2" />

                      {/* Door */}
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('D-101'); }}>
                        <rect x="470" y="442" width="56" height="16" fill="#FFFFFF" />
                        <line x1="470" y1="444" x2="470" y2="390" stroke="#B18B60" strokeWidth="2" />
                        <path d="M470,390 A54,54 0 0,1 524,444" fill="none" stroke="#B18B60" strokeWidth="1" strokeDasharray="3 2" />
                      </g>

                      {/* Window */}
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('WN-101'); }}>
                        <rect x="165" y="445" width="170" height="10" fill="#FFFFFF" stroke="#172A35" strokeWidth="1" />
                        <line x1="165" y1="450" x2="335" y2="450" stroke="#B18B60" strokeWidth="1.6" />
                        <line x1="222" y1="445" x2="222" y2="455" stroke="#172A35" strokeWidth="1" />
                        <line x1="278" y1="445" x2="278" y2="455" stroke="#172A35" strokeWidth="1" />
                      </g>

                      {/* Columns */}
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('C-202'); }}>
                        <rect x="373" y="283" width="14" height="14" fill="#172A35" />
                        <rect x="613" y="283" width="14" height="14" fill="#172A35" />
                      </g>

                      {/* Stairs */}
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('ST-101'); }}>
                        <rect x="635" y="114" width="110" height="58" fill="#FFFFFF" stroke="#172A35" strokeWidth="1.2" />
                        {[650, 665, 680, 695, 710, 725].map((tx) => (
                          <line key={tx} x1={tx} y1="114" x2={tx} y2="172" stroke="#172A35" strokeWidth="0.9" />
                        ))}
                        <line x1="642" y1="143" x2="736" y2="143" stroke="#B18B60" strokeWidth="1.2" />
                        <polyline points="730,139 736,143 730,147" fill="none" stroke="#B18B60" strokeWidth="1.2" />
                      </g>

                      {/* Furniture */}
                      <g className="cursor-pointer" onClick={(e) => { e.stopPropagation(); handleSelect('FN-101'); }}>
                        <rect x="595" y="340" width="110" height="44" fill="#EAE4D8" stroke="#172A35" strokeWidth="1" />
                        {[611, 641, 671].map((cx) => (
                          <React.Fragment key={cx}>
                            <rect x={cx} y="331" width="18" height="6" fill="none" stroke="#5E5F5C" strokeWidth="0.9" />
                            <rect x={cx} y="387" width="18" height="6" fill="none" stroke="#5E5F5C" strokeWidth="0.9" />
                          </React.Fragment>
                        ))}
                      </g>
                    </g>
                  )}

                  {floor === 2 && (
                    <g>
                      <rect x="126" y="106" width="360" height="230" fill="#F7F6F2" fillOpacity="0.7" />
                      <text x="306" y="216" textAnchor="middle" fontFamily="Alata, sans-serif" fontSize="11" letterSpacing="1.4" fill="#172A35">PRIMARY SUITE</text>
                      <text x="306" y="232" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#785832">42.8 m² · +3.60 M</text>
                      <rect x="492" y="106" width="262" height="230" fill="#EAE4D8" fillOpacity="0.45" />
                      <text x="623" y="216" textAnchor="middle" fontFamily="Alata, sans-serif" fontSize="11" letterSpacing="1.4" fill="#172A35">CANTILEVER TERRACE</text>
                      <text x="623" y="232" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#785832">26.0 m² · +3.60 M</text>
                      <rect x="114" y="94" width="652" height="12" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" />
                      <rect x="114" y="94" width="12" height="252" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" />
                      <rect x="114" y="336" width="652" height="12" fill="url(#wall-hatch)" stroke="#172A35" strokeWidth="1.5" />
                      <rect x="754" y="94" width="12" height="252" fill="none" stroke="#172A35" strokeWidth="1" strokeDasharray="4 3" />
                      <rect x="484" y="106" width="8" height="230" fill="#EAE4D8" stroke="#172A35" strokeWidth="1.2" />
                    </g>
                  )}

                  {floor === 3 && (
                    <g>
                      <rect x="104" y="84" width="672" height="382" fill="#F7F6F2" fillOpacity="0.55" stroke="#172A35" strokeWidth="1.5" />
                      <rect x="240" y="160" width="180" height="90" fill="#FFFFFF" stroke="#B18B60" strokeWidth="1.5" />
                      <line x1="240" y1="160" x2="420" y2="250" stroke="#C7C7C3" strokeWidth="1" />
                      <line x1="420" y1="160" x2="240" y2="250" stroke="#C7C7C3" strokeWidth="1" />
                      <text x="330" y="210" textAnchor="middle" fontFamily="Alata, sans-serif" fontSize="11" letterSpacing="1.4" fill="#172A35">SKYLIGHT WELL</text>
                      <text x="560" y="300" textAnchor="middle" fontFamily="Spline Sans Mono, monospace" fontSize="10" fill="#785832">SOLAR CANOPY · EL. +7.20 M</text>
                    </g>
                  )}

                  {/* User placed elements */}
                  {placedObjects.map((po) => (
                    <g key={po.id}>
                      <rect
                        x={po.x}
                        y={po.y}
                        width={po.w}
                        height={po.h}
                        fill="#EAE4D8"
                        fillOpacity="0.6"
                        stroke="#B18B60"
                        strokeWidth="1.5"
                      />
                      <text
                        x={po.x + po.w / 2}
                        y={po.y - 4}
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize="9"
                        fill="#785832"
                      >
                        {po.label}
                      </text>
                    </g>
                  ))}

                  {/* Dimension Annotations */}
                  <g stroke="#172A35" strokeWidth="0.8" fill="#172A35" fontFamily="Spline Sans Mono, monospace" fontSize="10">
                    <line x1="114" y1="68" x2="766" y2="68" />
                    <line x1="114" y1="62" x2="114" y2="74" />
                    <line x1="766" y1="62" x2="766" y2="74" />
                    <rect x="404" y="59" width="72" height="16" fill="#FFFFFF" stroke="none" />
                    <text x="440" y="71" textAnchor="middle" stroke="none">14,800 mm</text>
                    <line x1="792" y1="94" x2="792" y2="456" />
                    <line x1="786" y1="94" x2="798" y2="94" />
                    <line x1="786" y1="456" x2="798" y2="456" />
                    <rect x="764" y="266" width="56" height="16" fill="#FFFFFF" stroke="none" />
                    <text x="792" y="278" textAnchor="middle" stroke="none">9,600 mm</text>
                  </g>

                  {/* Wall Connection Nodes */}
                  <g>
                    {[
                      [120, 100],
                      [760, 100],
                      [120, 450],
                      [760, 450],
                      [380, 290],
                      [620, 290],
                    ].map(([cx, cy], i) => (
                      <circle
                        key={i}
                        cx={cx}
                        cy={cy}
                        r="3.5"
                        fill="#FFFFFF"
                        stroke="#B18B60"
                        strokeWidth="1.5"
                      />
                    ))}
                  </g>

                  {/* Active Selection Overlay */}
                  {floor === 1 && (
                    <g>
                      <rect
                        x={activeData.box[0]}
                        y={activeData.box[1]}
                        width={activeData.box[2]}
                        height={activeData.box[3]}
                        fill="none"
                        stroke="#B18B60"
                        strokeWidth="2"
                      />
                      {[
                        [activeData.box[0] - 3, activeData.box[1] - 3],
                        [activeData.box[0] + activeData.box[2] / 2 - 3, activeData.box[1] - 3],
                        [activeData.box[0] + activeData.box[2] - 3, activeData.box[1] - 3],
                        [activeData.box[0] - 3, activeData.box[1] + activeData.box[3] - 3],
                        [activeData.box[0] + activeData.box[2] / 2 - 3, activeData.box[1] + activeData.box[3] - 3],
                        [activeData.box[0] + activeData.box[2] - 3, activeData.box[1] + activeData.box[3] - 3],
                      ].map(([hx, hy], idx) => (
                        <rect
                          key={idx}
                          x={hx}
                          y={hy}
                          width="6"
                          height="6"
                          fill="#FFFFFF"
                          stroke="#B18B60"
                          strokeWidth="1.5"
                        />
                      ))}
                    </g>
                  )}
                </svg>
              </div>

              {/* Synced 3D Floating Preview */}
              {preview3dOpen && (
                <div className="absolute bottom-gutter-md right-gutter-md w-72 bg-light-surface-container-lowest border border-light-primary rounded-xs z-20 overflow-hidden shadow-lg">
                  <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase">
                      2D / 3D Synced Viewport
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreview3dOpen(false)}
                      className="text-warm-ivory hover:text-white cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </div>
                  <div className="relative h-40 bg-light-primary">
                    <ImageWithFallback
                      src={IMAGES.bim_3d_cutaway}
                      alt="Synchronized 3D architectural BIM model"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-deep-navy/85 via-deep-navy/25 to-transparent flex flex-col justify-end p-gutter-sm">
                      <span className="font-mono text-mono-sm text-bronze-80">
                        LOCKED IN 3D: {activeData.id}
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="font-body text-body-sm text-white">{activeData.name}</span>
                        <button
                          type="button"
                          onClick={() => navigate('workspace-3d')}
                          className="font-mono text-mono-sm text-bronze-80 underline cursor-pointer"
                        >
                          Open 3D
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Context Menu */}
              {contextMenu && (
                <div
                  style={{ left: contextMenu.x, top: contextMenu.y }}
                  className="absolute bg-light-surface-container-lowest border border-light-outline-variant rounded-xs py-gutter-xs w-48 z-30 shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedObjects((p) => [
                        ...p,
                        {
                          id: `DUP-${p.length + 1}`,
                          label: activeData.id,
                          kind: 'Duplicate',
                          x: activeData.box[0] + 20,
                          y: activeData.box[1] + 20,
                          w: activeData.box[2],
                          h: activeData.box[3],
                        },
                      ]);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-gutter-md py-gutter-xs hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                  >
                    <span>Duplicate</span>
                    <span className="font-mono text-mono-sm text-light-outline">⌘D</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleFieldChange({ rot: (activeData.rot + 90) % 360 });
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-gutter-md py-gutter-xs hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                  >
                    <span>Rotate 90°</span>
                    <span className="font-mono text-mono-sm text-light-outline">Space</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu(null);
                      navigate('workspace-3d');
                    }}
                    className="w-full text-left px-gutter-md py-gutter-xs hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                  >
                    <span>Inspect in 3D</span>
                    <span className="font-mono text-mono-sm text-light-outline">3</span>
                  </button>
                  <div className="my-gutter-xs border-t border-light-outline-variant" />
                  <button
                    type="button"
                    onClick={() => {
                      handleUndo();
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-gutter-md py-gutter-xs hover:bg-light-surface-container-low font-body text-body-sm text-error flex items-center justify-between cursor-pointer"
                  >
                    <span>Delete Last Placed</span>
                    <span className="font-mono text-mono-sm text-error">Del</span>
                  </button>
                </div>
              )}

              {exportToast && (
                <div className="absolute top-gutter-md right-gutter-md bg-light-primary text-light-on-primary border border-muted-bronze px-gutter-md py-gutter-sm rounded-xs z-20 flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-[18px] text-bronze-80">
                    check_circle
                  </span>
                  <span className="font-body text-body-sm text-white">
                    Sheet A-101 staged for DWG / IFC export via Canvas Toolbar.
                  </span>
                </div>
              )}
            </div>
          </div>
        </main>

        {/* Right Properties Inspector */}
        <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col">
          <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
            <span className="font-label text-label-md uppercase text-light-on-surface">
              Properties Inspector
            </span>
            <span className="font-mono text-mono-sm text-bronze-40">{activeData.id}</span>
          </div>

          <div className="p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  {activeData.type}
                </span>
                <span className="px-gutter-xs py-gutter-xs bg-light-surface-container rounded-xs font-mono text-mono-sm text-light-on-surface">
                  2D/3D Synced
                </span>
              </div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                {activeData.name}
              </h2>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Stroke &amp; Line Options
              </span>
              <div className="grid grid-cols-3 gap-gutter-xs items-center">
                <div className="flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="w-4 h-4 bg-light-primary border border-light-outline-variant rounded-xs shrink-0" />
                  <span className="font-mono text-mono-sm text-light-on-surface">100%</span>
                </div>
                <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-light-outline">Pt</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">2.0</span>
                </div>
                <select
                  aria-label="Line style"
                  value={lineStyle}
                  onChange={(e) => {
                    setLineStyle(e.target.value);
                    markSavedNow();
                  }}
                  className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface focus:outline-none"
                >
                  <option>Solid</option>
                  <option>Dashed</option>
                  <option>Center</option>
                </select>
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                End Marks
              </span>
              <div className="grid grid-cols-2 gap-gutter-xs">
                <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-light-outline">Start</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">100%</span>
                </div>
                <div className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-light-outline">End</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">100%</span>
                </div>
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Resize &amp; Position
                </span>
                <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden">
                  {(['Rel', 'Abs'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPosMode(m)}
                      className={`px-gutter-xs py-gutter-xs font-label text-label-sm cursor-pointer ${
                        posMode === m
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-outline'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-xs">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Width (mm)
                  </span>
                  <input
                    type="number"
                    value={activeData.w}
                    onChange={(e) => handleFieldChange({ w: Number(e.target.value) || 0 })}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Height (mm)
                  </span>
                  <input
                    type="number"
                    value={activeData.h}
                    onChange={(e) => handleFieldChange({ h: Number(e.target.value) || 0 })}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Thickness (mm)
                  </span>
                  <input
                    type="number"
                    value={activeData.t}
                    onChange={(e) => handleFieldChange({ t: Number(e.target.value) || 0 })}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Angle (A°)
                  </span>
                  <input
                    type="text"
                    value={`${activeData.rot}°`}
                    onChange={(e) =>
                      handleFieldChange({ rot: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface tabular-nums"
                  />
                </label>
                <label className="col-span-2 flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    Position (X, Y)
                  </span>
                  <input
                    type="text"
                    value={activeData.pos}
                    onChange={(e) => handleFieldChange({ pos: e.target.value })}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface tabular-nums"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-gutter-xs pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => setActiveTool('Select')}
                  className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Select Point
                </button>
                <button
                  type="button"
                  onClick={markSavedNow}
                  className="px-gutter-sm py-gutter-xs bg-light-primary border border-light-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase text-light-on-primary cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Pen Style
              </span>
              <div className="grid grid-cols-3 gap-gutter-xs">
                {(['Square', 'Beveled', 'Round'] as const).map((ps) => (
                  <button
                    key={ps}
                    type="button"
                    onClick={() => setPenStyle(ps)}
                    className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm border cursor-pointer ${
                      penStyle === ps
                        ? 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                        : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant'
                    }`}
                  >
                    {ps}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <label className="font-label text-label-sm uppercase text-light-outline">
                Material
              </label>
              <select
                value={activeData.mat}
                onChange={(e) => handleFieldChange({ mat: e.target.value })}
                className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface"
              >
                <option>Honed Travertine + Insulated Core</option>
                <option>Architectural Bronze</option>
                <option>ASTM A992 Structural Steel</option>
                <option>Low-Iron Laminated Glazing</option>
                <option>White Oak + Steel Stringer</option>
              </select>
            </div>

            <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Object-Specific Properties
              </span>
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {activeData.specs.map(([k, v]) => (
                  <div key={k} className="py-gutter-xs flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-outline">{k}</span>
                    <span className="font-mono text-mono-sm text-light-on-surface">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Floor Selector & Readout */}
      <footer className="bg-light-primary text-light-on-primary border-t border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <span className="font-label text-label-sm uppercase text-warm-ivory/70 mr-gutter-xs">
            Floor:
          </span>
          {[
            { num: 1 as const, label: 'Level 01 · Main Pavilion' },
            { num: 2 as const, label: 'Level 02 · Upper Suite' },
            { num: 3 as const, label: 'Roof · Cantilever Deck' },
          ].map((fl) => (
            <button
              key={fl.num}
              type="button"
              onClick={() => setFloor(fl.num)}
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                floor === fl.num
                  ? 'bg-light-secondary text-light-on-secondary'
                  : 'bg-navy-20 text-warm-ivory hover:text-white'
              }`}
            >
              {fl.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-mono-sm text-warm-ivory tabular-nums">
          Ready · Tool: {activeTool} · Snap: {snapOn ? 'Grid & Endpoints' : 'Off'} · X{' '}
          {cursorCoords.x.toLocaleString()} Y {cursorCoords.y.toLocaleString()} mm
        </span>

        <div className="flex items-center gap-gutter-sm">
          <select
            aria-label="Measurement scale"
            className="bg-navy-20 border border-navy-20 text-white rounded-xs px-gutter-sm py-gutter-xs font-mono text-mono-sm focus:outline-none"
          >
            <option>Scale 1 : 50 (mm)</option>
            <option>Scale 1 : 100 (mm)</option>
            <option>Scale 1/4&quot; = 1&apos;-0&quot;</option>
          </select>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 text-warm-ivory hover:text-white rounded-xs font-mono text-mono-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]">keyboard</span>
            <span>Shortcuts</span>
          </button>
        </div>
      </footer>

      {shortcutsOpen && (
        <div className="fixed inset-0 bg-deep-navy/60 z-40 flex items-center justify-center p-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs w-full max-w-md p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Studio Keyboard Shortcuts
              </h3>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="text-light-outline hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
              {[
                ['Select Tool', 'V'],
                ['Draw Wall', 'W'],
                ['Add Door', 'D'],
                ['Add Window', 'N'],
                ['Add Room', 'R'],
                ['Dimension', 'M'],
                ['Toggle Grid', 'G'],
                ['3D Preview', '3'],
              ].map(([l, k]) => (
                <div
                  key={l}
                  className="flex justify-between py-gutter-xs border-b border-light-outline-variant"
                >
                  <span>{l}</span>
                  <span className="font-mono text-mono-sm text-bronze-40">{k}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      </div>
    </AppShell>
  );
};

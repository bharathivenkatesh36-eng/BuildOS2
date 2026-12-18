import React, { useEffect, useMemo, useState } from 'react';
import { exportFloorToDXF, exportModelToIFC } from '../../cad/exporters';
import { exportFloorToSVG, formatLength } from '../../cad/geometry';
import { useBuildingStore } from '../../cad/store';
import { BuildingObjectComponent, Point2D, ToolId } from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { CadCanvas2D } from '../../components/CadCanvas2D';
import { InspectorPanel } from '../../components/InspectorPanel';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { WorkspaceSplitView } from '../../components/WorkspaceSplitView';
import { useBuildOS } from '../../context/BuildOSContext';
import { exportFloorSheetToPdf } from '../../services/documentExportService';

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DesignStudio2D: React.FC = () => {
  const { navigate, stagedComponents } = useBuildOS();

  const {
    modelsByProject,
    activeProjectId,
    selectedIds,
    activeTool,
    setActiveTool,
    workspaceMode,
    setWorkspaceMode,
    snapEnabled,
    setSnapEnabled,
    setGridSnapEnabled,
    gridVisible,
    setGridVisible,
    orthoLock,
    setOrthoLock,
    lastSavedAt,
    setUnitMode,
    setGridSizeMm,
    setActiveFloor,
    addFloor,
    undo,
    redo,
    canUndo,
    canRedo,
    duplicateIds,
    mirrorIds,
    rotateIds,
    groupSelected,
    ungroupSelected,
    toggleLockIds,
    underlaysByProject,
    setBlueprintUnderlay,
    detectRoomsOnActiveFloor,
  } = useBuildingStore();

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];
  const activeUnderlay = underlaysByProject[activeProjectId] || null;

  const [cursorCoords, setCursorCoords] = useState<Point2D>({ x: 6420, y: 3180 });
  const [preview3dOpen, setPreview3dOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [underlayMenuOpen, setUnderlayMenuOpen] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [furniturePreset, setFurniturePreset] =
    useState<BuildingObjectComponent['furnitureType']>('dining-table');
  const [roofPreset, setRoofPreset] =
    useState<BuildingObjectComponent['roofStyle']>('cantilever');

  const activeFloor = useMemo(
    () => model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0],
    [model.floors, model.activeFloorId]
  );

  const floorRoomsCount = useMemo(
    () => model.rooms.filter((r) => r.floorId === model.activeFloorId && r.visible).length,
    [model.rooms, model.activeFloorId]
  );

  const floorWallsCount = useMemo(
    () => model.walls.filter((w) => w.floorId === model.activeFloorId && w.visible).length,
    [model.walls, model.activeFloorId]
  );

  const dispatch2DView = (action: 'in' | 'out' | 'fit') => {
    window.dispatchEvent(new CustomEvent('buildos-2d-view', { detail: { action } }));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.key === 'F3' || (e.shiftKey && e.key.toLowerCase() === 's')) {
        e.preventDefault();
        const next = !snapEnabled;
        setSnapEnabled(next);
        if (next) setGridSnapEnabled(true);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      const k = e.key.toLowerCase();
      if (k === 'v') setActiveTool('select');
      if (k === 'w') setActiveTool('wall');
      if (k === 'd') setActiveTool('door');
      if (k === 'n') setActiveTool('window');
      if (k === 'r') setActiveTool('room');
      if (k === 'c') setActiveTool('column');
      if (k === 'b') setActiveTool('beam');
      if (k === 's') setActiveTool('stair');
      if (k === 'f') setActiveTool('furniture');
      if (k === 't') setActiveTool('text');
      if (k === 'm') setActiveTool('linear-dim');
      if (k === 'g') setGridVisible(!gridVisible);
      if (k === 'o') setOrthoLock(!orthoLock);
      if (k === '3') setPreview3dOpen((p) => !p);
      if (k === 'escape') {
        setShortcutsOpen(false);
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gridVisible,
    orthoLock,
    snapEnabled,
    setActiveTool,
    setGridVisible,
    setOrthoLock,
    setSnapEnabled,
    setGridSnapEnabled,
  ]);

  const handleExportSvg = () => {
    const svg = exportFloorToSVG(model, model.activeFloorId);
    downloadTextFile(
      `${model.projectId}-${model.activeFloorId}.svg`,
      svg,
      'image/svg+xml;charset=utf-8'
    );
    setExportMenuOpen(false);
    setExportMessage(`Exported ${activeFloor.shortLabel} vector floor plan (.SVG)`);
    setTimeout(() => setExportMessage(null), 3200);
  };

  const handleExportJson = () => {
    downloadTextFile(
      `${model.projectId}-canonical-bim.json`,
      JSON.stringify(model, null, 2),
      'application/json;charset=utf-8'
    );
    setExportMenuOpen(false);
    setExportMessage('Exported canonical BIM model (.JSON)');
    setTimeout(() => setExportMessage(null), 3200);
  };

  const handleExportDxf = () => {
    const dxf = exportFloorToDXF(model, model.activeFloorId);
    downloadTextFile(
      `${model.projectId}-${model.activeFloorId}.dxf`,
      dxf,
      'application/dxf;charset=utf-8'
    );
    setExportMenuOpen(false);
    setExportMessage(`Exported ${activeFloor.shortLabel} AutoCAD drawing (.DXF)`);
    setTimeout(() => setExportMessage(null), 3200);
  };

  const handleExportIfc = () => {
    const ifc = exportModelToIFC(model);
    downloadTextFile(
      `${model.projectId}-building.ifc`,
      ifc,
      'application/x-step;charset=utf-8'
    );
    setExportMenuOpen(false);
    setExportMessage('Exported ISO-10303-21 IFC4 BIM model (.IFC)');
    setTimeout(() => setExportMessage(null), 3200);
  };

  const handleExportPdf = () => {
    exportFloorSheetToPdf(model, model.activeFloorId);
    setExportMenuOpen(false);
    setExportMessage(`Exported ${activeFloor.shortLabel} architectural floor sheet (.PDF)`);
    setTimeout(() => setExportMessage(null), 3200);
  };

  const handleStagedComponentClick = (discipline: string, category: string) => {
    const disc = discipline.toLowerCase();
    const cat = category.toLowerCase();
    if (cat.includes('door')) setActiveTool('door');
    else if (cat.includes('window') || cat.includes('glazing')) setActiveTool('window');
    else if (cat.includes('stair')) setActiveTool('stair');
    else if (cat.includes('beam')) setActiveTool('beam');
    else if (cat.includes('column') || disc === 'structural') setActiveTool('column');
    else if (cat.includes('roof')) setActiveTool('roof');
    else if (cat.includes('slab')) setActiveTool('slab');
    else if (disc === 'hvac' || disc === 'plumbing' || disc === 'electrical') setActiveTool('mep');
    else setActiveTool('furniture');
  };

  const primaryRibbonTools: { id: ToolId; label: string; icon: string }[] = [
    { id: 'select', label: 'Select', icon: 'near_me' },
    { id: 'wall', label: 'Wall', icon: 'architecture' },
    { id: 'door', label: 'Door', icon: 'door_front' },
    { id: 'window', label: 'Window', icon: 'window' },
    { id: 'room', label: 'Room', icon: 'crop_square' },
    { id: 'linear-dim', label: 'Dimension', icon: 'straighten' },
  ];

  const draftingTools: { id: ToolId; label: string; icon: string; keyHint: string }[] = [
    { id: 'select', label: 'Select', icon: 'near_me', keyHint: 'V' },
    { id: 'wall', label: 'Wall', icon: 'architecture', keyHint: 'W' },
    { id: 'door', label: 'Door', icon: 'door_front', keyHint: 'D' },
    { id: 'window', label: 'Window', icon: 'window', keyHint: 'N' },
    { id: 'room', label: 'Room', icon: 'crop_square', keyHint: 'R' },
    { id: 'footing', label: 'Footing', icon: 'foundation', keyHint: 'FT' },
    { id: 'column', label: 'Column', icon: 'view_column', keyHint: 'C' },
    { id: 'beam', label: 'Beam', icon: 'view_stream', keyHint: 'B' },
    { id: 'bracing', label: 'Brace', icon: 'grid_4x4', keyHint: 'BR' },
    { id: 'slab', label: 'Slab', icon: 'layers', keyHint: 'SL' },
    { id: 'stair', label: 'Stair', icon: 'stairs', keyHint: 'S' },
    { id: 'roof', label: 'Roof', icon: 'roofing', keyHint: 'RF' },
    { id: 'furniture', label: 'Furniture', icon: 'chair', keyHint: 'F' },
    { id: 'route-conduit', label: 'Conduit', icon: 'bolt', keyHint: 'EL' },
    { id: 'route-pipe', label: 'Pipe', icon: 'plumbing', keyHint: 'PL' },
    { id: 'route-duct', label: 'Duct', icon: 'air', keyHint: 'HV' },
    { id: 'mep-device', label: 'Device', icon: 'hub', keyHint: 'DV' },
    { id: 'text', label: 'Text', icon: 'title', keyHint: 'T' },
  ];

  const sheetCode =
    activeFloor.levelNumber === 1
      ? 'A-101'
      : activeFloor.levelNumber === 2
      ? 'A-102'
      : `A-10${activeFloor.levelNumber}`;

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface min-h-0">
        {/* Top Technical CAD Ribbon */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 uppercase">
              {workspaceMode === 'split' ? '2D + 3D SPLIT STUDIO' : '2D DRAFTING CAD'}
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 rounded-xs font-mono text-mono-sm text-warm-ivory">
              <span className="w-1.5 h-1.5 rounded-full bg-bronze-80" />
              {lastSavedAt}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            {workspaceMode !== 'split' && (
              <>
                {/* Undo / Redo */}
                <div className="flex items-center border-r border-navy-20 pr-gutter-sm mr-gutter-xs gap-gutter-xs">
                  <button
                    type="button"
                    onClick={undo}
                    disabled={!canUndo()}
                    title="Undo (Ctrl+Z)"
                    className="p-gutter-xs rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">undo</span>
                  </button>
                  <button
                    type="button"
                    onClick={redo}
                    disabled={!canRedo()}
                    title="Redo (Ctrl+Y)"
                    className="p-gutter-xs rounded-xs text-warm-ivory hover:bg-navy-20 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">redo</span>
                  </button>
                </div>

                {/* Primary CAD Tools */}
                <div className="flex flex-wrap items-center gap-gutter-xs border-r border-navy-20 pr-gutter-sm mr-gutter-xs">
                  {primaryRibbonTools.map((tool) => {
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

                {/* Grid / Snap / Ortho / Zoom */}
                <div className="flex items-center gap-gutter-xs border-r border-navy-20 pr-gutter-sm mr-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setGridVisible(!gridVisible)}
                    aria-pressed={gridVisible}
                    title="Toggle Drafting Grid (G)"
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                      gridVisible
                        ? 'bg-muted-bronze/20 border-muted-bronze text-bronze-80'
                        : 'bg-navy-10 border-navy-20 text-warm-ivory/45 hover:text-warm-ivory'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">grid_on</span>
                    <span className="hidden sm:inline">Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !snapEnabled;
                      setSnapEnabled(next);
                      if (next) setGridSnapEnabled(true);
                    }}
                    aria-pressed={snapEnabled}
                    title="Toggle Object, Intersection & Grid Snap (F3 or Shift+S)"
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                      snapEnabled
                        ? 'bg-light-secondary text-light-on-secondary border-light-secondary shadow-xs'
                        : 'bg-navy-10 border-navy-20 text-warm-ivory/45 hover:text-warm-ivory'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      center_focus_strong
                    </span>
                    <span className="hidden sm:inline">Snap</span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        snapEnabled ? 'bg-deep-navy' : 'bg-warm-ivory/30'
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrthoLock(!orthoLock)}
                    aria-pressed={orthoLock}
                    title="45°/90° Orthogonal Angle Lock (O)"
                    className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                      orthoLock
                        ? 'bg-light-secondary text-light-on-secondary border-light-secondary shadow-xs'
                        : 'bg-navy-10 border-navy-20 text-warm-ivory/45 hover:text-warm-ivory'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">straighten</span>
                    <span className="hidden md:inline">Ortho</span>
                  </button>

                  <div className="flex items-center bg-navy-20 rounded-xs border border-navy-20">
                    <button
                      type="button"
                      onClick={() => dispatch2DView('out')}
                      aria-label="Zoom out"
                      className="px-gutter-xs py-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">zoom_out</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch2DView('fit')}
                      title="Fit model extents"
                      className="px-gutter-xs font-mono text-mono-sm text-white hover:text-bronze-80 cursor-pointer"
                    >
                      FIT
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch2DView('in')}
                      aria-label="Zoom in"
                      className="px-gutter-xs py-gutter-xs text-warm-ivory hover:text-white cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">zoom_in</span>
                    </button>
                  </div>

                  {/* Underlay Trace Control */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setUnderlayMenuOpen((v) => !v)}
                      title="Calibrate & toggle blueprint tracing underlay"
                      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer transition-colors ${
                        activeUnderlay?.visible
                          ? 'bg-muted-bronze/25 border-muted-bronze text-bronze-80'
                          : 'bg-navy-10 border-navy-20 text-warm-ivory/75 hover:text-warm-ivory'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">layers</span>
                      <span className="hidden md:inline">Underlay</span>
                    </button>
                    {underlayMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-72 bg-white text-deep-navy border border-light-outline-variant rounded-xs shadow-xl z-40 p-3 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between border-b border-light-outline-variant pb-1.5">
                          <span className="font-label text-label-sm uppercase text-deep-navy">
                            Blueprint Tracing Underlay
                          </span>
                          <button
                            type="button"
                            onClick={() => setUnderlayMenuOpen(false)}
                            className="text-light-outline hover:text-deep-navy cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[16px]">close</span>
                          </button>
                        </div>
                        {activeUnderlay ? (
                          <>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[10px] text-charcoal truncate">
                                {activeUnderlay.filename}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setBlueprintUnderlay(activeProjectId, {
                                    ...activeUnderlay,
                                    visible: !activeUnderlay.visible,
                                  })
                                }
                                className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase cursor-pointer ${
                                  activeUnderlay.visible
                                    ? 'bg-deep-navy text-white'
                                    : 'bg-light-surface-container text-charcoal'
                                }`}
                              >
                                {activeUnderlay.visible ? 'Visible' : 'Hidden'}
                              </button>
                            </div>
                            <label className="flex flex-col gap-1">
                              <div className="flex justify-between font-mono text-[10px] text-light-outline">
                                <span>Opacity</span>
                                <span>{Math.round((activeUnderlay.opacity ?? 0.65) * 100)}%</span>
                              </div>
                              <input
                                type="range"
                                min={10}
                                max={100}
                                value={Math.round((activeUnderlay.opacity ?? 0.65) * 100)}
                                onChange={(e) =>
                                  setBlueprintUnderlay(activeProjectId, {
                                    ...activeUnderlay,
                                    opacity: Number(e.target.value) / 100,
                                  })
                                }
                                className="accent-muted-bronze cursor-pointer"
                              />
                            </label>
                            <label className="flex flex-col gap-1">
                              <div className="flex justify-between font-mono text-[10px] text-light-outline">
                                <span>Calibration Scale</span>
                                <span>{activeUnderlay.scalePct}%</span>
                              </div>
                              <input
                                type="range"
                                min={40}
                                max={220}
                                value={activeUnderlay.scalePct}
                                onChange={(e) =>
                                  setBlueprintUnderlay(activeProjectId, {
                                    ...activeUnderlay,
                                    scalePct: Number(e.target.value),
                                  })
                                }
                                className="accent-muted-bronze cursor-pointer"
                              />
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="flex flex-col gap-0.5 font-mono text-[10px] text-light-outline">
                                Offset X (mm)
                                <input
                                  type="number"
                                  step={250}
                                  value={activeUnderlay.offsetXMm}
                                  onChange={(e) =>
                                    setBlueprintUnderlay(activeProjectId, {
                                      ...activeUnderlay,
                                      offsetXMm: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="px-2 py-1 border border-light-outline-variant rounded-xs text-deep-navy bg-white"
                                />
                              </label>
                              <label className="flex flex-col gap-0.5 font-mono text-[10px] text-light-outline">
                                Offset Y (mm)
                                <input
                                  type="number"
                                  step={250}
                                  value={activeUnderlay.offsetYMm}
                                  onChange={(e) =>
                                    setBlueprintUnderlay(activeProjectId, {
                                      ...activeUnderlay,
                                      offsetYMm: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="px-2 py-1 border border-light-outline-variant rounded-xs text-deep-navy bg-white"
                                />
                              </label>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setBlueprintUnderlay(activeProjectId, null);
                                setUnderlayMenuOpen(false);
                              }}
                              className="px-2.5 py-1 border border-error/40 text-error hover:bg-error/10 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                            >
                              Clear Underlay
                            </button>
                          </>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <p className="font-body text-[12px] text-charcoal/80">
                              No raster floor plan loaded on this project yet. Upload a PNG/JPG blueprint to trace walls in 2D.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setUnderlayMenuOpen(false);
                                navigate('drawing-import');
                              }}
                              className="px-2.5 py-1.5 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                            >
                              Open Drawing Import →
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Export + 3D Preview + Workspace Switcher */}
            <div className="flex items-center gap-gutter-xs relative">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-warm-ivory/30 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">ios_share</span>
                  <span>Export</span>
                </button>
                {exportMenuOpen && (
                  <div className="absolute right-0 mt-1 w-56 bg-white text-deep-navy border border-light-outline-variant rounded-xs shadow-xl z-30 py-1">
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="w-full text-left px-3 py-1.5 font-body text-body-sm hover:bg-light-surface-container-low cursor-pointer font-medium text-deep-navy"
                    >
                      Download Floor Sheet (.PDF)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSvg}
                      className="w-full text-left px-3 py-1.5 font-body text-body-sm hover:bg-light-surface-container-low cursor-pointer"
                    >
                      Download Floor Plan (.SVG)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportDxf}
                      className="w-full text-left px-3 py-1.5 font-body text-body-sm hover:bg-light-surface-container-low cursor-pointer"
                    >
                      Export CAD Drawing (.DXF)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportIfc}
                      className="w-full text-left px-3 py-1.5 font-body text-body-sm hover:bg-light-surface-container-low cursor-pointer"
                    >
                      Export OpenBIM Model (.IFC)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full text-left px-3 py-1.5 font-body text-body-sm hover:bg-light-surface-container-low cursor-pointer"
                    >
                      Export Canonical BIM (.JSON)
                    </button>
                  </div>
                )}
              </div>

              {workspaceMode !== 'split' && (
                <button
                  type="button"
                  onClick={() => setPreview3dOpen((p) => !p)}
                  aria-pressed={preview3dOpen}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs border font-label text-label-sm uppercase cursor-pointer ${
                    preview3dOpen
                      ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                      : 'bg-navy-20 border-navy-20 text-warm-ivory hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">view_in_ar</span>
                  <span className="hidden sm:inline">3D Preview</span>
                </button>
              )}

              {/* Unified Workspace Mode Switcher: 2D | 3D | Split */}
              <div className="inline-flex border border-warm-ivory/30 rounded-xs overflow-hidden ml-1">
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('2d')}
                  className={`px-2 py-1 font-label text-[10px] uppercase cursor-pointer ${
                    workspaceMode !== 'split'
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'bg-navy-20 text-warm-ivory hover:text-white'
                  }`}
                >
                  2D Design
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceMode('3d');
                    navigate('workspace-3d');
                  }}
                  className="px-2 py-1 bg-navy-20 text-warm-ivory hover:text-white font-label text-[10px] uppercase border-x border-warm-ivory/20 cursor-pointer"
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
          </div>
        </header>

        {/* Body: Split View OR Classic 3-Pane 2D Studio */}
        {workspaceMode === 'split' ? (
          <WorkspaceSplitView
            onInspect2DOnly={() => setWorkspaceMode('2d')}
            onInspect3DOnly={() => {
              setWorkspaceMode('3d');
              navigate('workspace-3d');
            }}
          />
        ) : (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface min-h-0 lg:overflow-hidden">
            {/* Left Tools Sidebar */}
            <aside className="lg:col-span-2 lg:h-full overflow-hidden bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col min-h-0">
              <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between shrink-0">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Drafting Tools
                </span>
                <span className="font-mono text-mono-sm text-light-outline">2D CAD</span>
              </div>

              <div className="p-gutter-sm flex flex-col gap-gutter-md overflow-y-auto flex-1">
                {/* Architectural & Structural Tools */}
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline px-gutter-xs">
                    Architectural &amp; BIM
                  </span>
                  <div className="grid grid-cols-6 lg:grid-cols-3 gap-gutter-xs">
                    {draftingTools.map((t) => {
                      const active = activeTool === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTool(t.id)}
                          title={`${t.label} (${t.keyHint})`}
                          className={`p-gutter-xs rounded-xs border flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                            active
                              ? 'border-muted-bronze bg-light-surface-container'
                              : 'border-light-outline-variant hover:bg-light-surface-container-low'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px] text-light-primary">
                            {t.icon}
                          </span>
                          <span className="font-mono text-[9px] text-light-outline truncate max-w-full">
                            {t.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Contextual Preset Picker for Furniture or Roof */}
                {activeTool === 'furniture' && (
                  <div className="p-2 bg-light-surface-container-low border border-muted-bronze/60 rounded-xs flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      Furniture Preset
                    </span>
                    <select
                      value={furniturePreset}
                      onChange={(e) =>
                        setFurniturePreset(
                          e.target.value as BuildingObjectComponent['furnitureType']
                        )
                      }
                      className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
                    >
                      <option value="dining-table">Dining Table</option>
                      <option value="sofa">Lounge Sofa</option>
                      <option value="bed">Primary Bed</option>
                      <option value="desk">Studio Desk</option>
                      <option value="island">Kitchen Island</option>
                      <option value="chair">Accent Chair</option>
                      <option value="wardrobe">Oak Wardrobe</option>
                      <option value="kitchen-cabinet">Kitchen Millwork</option>
                      <option value="curtain">Sheer Curtain</option>
                      <option value="vanity">Bath Vanity</option>
                      <option value="pendant-light">Linear Pendant</option>
                    </select>
                  </div>
                )}

                {activeTool === 'roof' && (
                  <div className="p-2 bg-light-surface-container-low border border-muted-bronze/60 rounded-xs flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      Roof Profile
                    </span>
                    <select
                      value={roofPreset}
                      onChange={(e) =>
                        setRoofPreset(e.target.value as BuildingObjectComponent['roofStyle'])
                      }
                      className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
                    >
                      <option value="cantilever">Cantilever Deck</option>
                      <option value="flat">Flat Parapet Roof</option>
                      <option value="gable">Gable Pitched</option>
                      <option value="hip">Hip Roof</option>
                    </select>
                  </div>
                )}

                {/* Dimension & Measurement Tools */}
                <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline px-gutter-xs">
                    Dimension Tools
                  </span>
                  <div className="grid grid-cols-3 gap-gutter-xs">
                    {(
                      [
                        ['linear-dim', 'straighten', 'Linear'],
                        ['angular-dim', 'square_foot', 'Angle'],
                        ['area-measure', 'polyline', 'Area'],
                      ] as const
                    ).map(([id, icon, lbl]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setActiveTool(id)}
                        title={lbl}
                        className={`p-gutter-xs rounded-xs border flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                          activeTool === id
                            ? 'border-muted-bronze bg-light-surface-container'
                            : 'border-light-outline-variant hover:bg-light-surface-container-low'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[17px] text-light-primary">
                          {icon}
                        </span>
                        <span className="font-mono text-[9px] text-light-outline">{lbl}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Modify & CAD Operations */}
                <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline px-gutter-xs">
                    Modify &amp; Advanced
                  </span>
                  <div className="grid grid-cols-3 gap-gutter-xs">
                    {[
                      { id: 'split', icon: 'content_cut', label: 'Split', mode: 'tool' as const },
                      { id: 'trim', icon: 'cut', label: 'Trim', mode: 'tool' as const },
                      { id: 'offset', icon: 'dynamic_feed', label: 'Offset', mode: 'tool' as const },
                      { id: 'join', icon: 'join_inner', label: 'Join', mode: 'tool' as const },
                      { id: 'mirror', icon: 'flip', label: 'Mirror', mode: 'action' as const },
                      { id: 'rotate', icon: 'rotate_right', label: 'Rot 90°', mode: 'action' as const },
                      { id: 'dup', icon: 'content_copy', label: 'Dup', mode: 'action' as const },
                      { id: 'group', icon: 'workspaces', label: 'Group', mode: 'action' as const },
                      { id: 'lock', icon: 'lock', label: 'Lock', mode: 'action' as const },
                    ].map((item) => {
                      const isToolActive = item.mode === 'tool' && activeTool === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.mode === 'tool') {
                              setActiveTool(item.id as ToolId);
                            } else if (item.id === 'mirror') {
                              mirrorIds(undefined, 'x');
                            } else if (item.id === 'rotate') {
                              rotateIds(undefined, 90);
                            } else if (item.id === 'dup') {
                              duplicateIds();
                            } else if (item.id === 'group') {
                              if (selectedIds.length >= 2) groupSelected();
                              else ungroupSelected();
                            } else if (item.id === 'lock') {
                              toggleLockIds();
                            }
                          }}
                          title={item.label}
                          className={`p-gutter-xs rounded-xs border flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                            isToolActive
                              ? 'border-muted-bronze bg-light-surface-container'
                              : 'border-light-outline-variant hover:bg-light-surface-container-low'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[17px] text-light-primary">
                            {item.icon}
                          </span>
                          <span className="font-mono text-[9px] text-light-outline">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Staged Library Components */}
                {stagedComponents.length > 0 && (
                  <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm uppercase text-bronze-40 px-gutter-xs">
                      Staged Components ({stagedComponents.length})
                    </span>
                    {stagedComponents.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => handleStagedComponentClick(sc.discipline, sc.category)}
                        className="text-left px-gutter-xs py-1 bg-light-surface-container-low border border-muted-bronze/60 rounded-xs font-mono text-mono-sm truncate cursor-pointer hover:bg-light-surface-container"
                      >
                        + {sc.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-auto p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low hidden lg:flex flex-col gap-gutter-xs shrink-0">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-bronze-40">
                    ACTIVE TOOL
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface uppercase truncate max-w-[95px]">
                    {activeTool}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {activeTool === 'select'
                    ? 'Click or drag box to multi-select, drag wall handles, or right-click for CAD actions.'
                    : activeTool === 'wall'
                    ? 'Click start then click/drag end. Type exact mm length anytime while drafting.'
                    : activeTool === 'door' || activeTool === 'window'
                    ? 'Hover over any wall to snap and host opening.'
                    : `Click sheet to draft ${activeTool}.`}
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

            {/* Center Interactive Vector CAD Canvas */}
            <main className="lg:col-span-7 bg-light-surface-container-lowest relative flex flex-col overflow-hidden min-h-[360px] lg:min-h-0">
              <div className="px-gutter-md py-gutter-xs bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
                <div className="flex items-center gap-gutter-md">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    ACTIVE SHEET
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    {sheetCode} · {activeFloor.name.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                    {floorWallsCount} Walls · {floorRoomsCount} Rooms
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const found = detectRoomsOnActiveFloor();
                      setExportMessage(`Auto-detected ${found} enclosed room zone(s) on ${activeFloor.shortLabel}`);
                      setTimeout(() => setExportMessage(null), 2800);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[13px] text-bronze-40">
                      auto_awesome_mosaic
                    </span>
                    <span>Detect Rooms</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('split')}
                    className="font-mono text-mono-sm text-light-primary hover:text-bronze-40 underline cursor-pointer"
                  >
                    Open 2D+3D Split →
                  </button>
                </div>
              </div>

              <CadCanvas2D
                furniturePreset={furniturePreset}
                roofPreset={roofPreset}
                onCursorCoordsChange={setCursorCoords}
                onInspectIn3D={() => {
                  setWorkspaceMode('3d');
                  navigate('workspace-3d');
                }}
              />

              {/* Real Live Embedded 3D Preview Floating Window (replaces static photo) */}
              {preview3dOpen && (
                <div className="absolute bottom-gutter-md right-16 w-80 bg-light-surface-container-lowest border border-light-primary rounded-xs z-20 overflow-hidden shadow-xl">
                  <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase">
                      Live 3D BIM Sync Preview
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setWorkspaceMode('3d');
                          navigate('workspace-3d');
                        }}
                        className="font-mono text-[10px] text-bronze-80 underline cursor-pointer"
                      >
                        Full 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreview3dOpen(false)}
                        className="text-warm-ivory hover:text-white cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    </div>
                  </div>
                  <div className="relative h-48 bg-light-surface-container-low">
                    <ThreeBIMViewport
                      renderMode="material"
                      lightingPreset="afternoon"
                      cameraPreset="perspective"
                    />
                  </div>
                </div>
              )}

              {exportMessage && (
                <div className="absolute top-14 right-gutter-md bg-light-primary text-light-on-primary border border-muted-bronze px-gutter-md py-gutter-sm rounded-xs z-20 flex items-center gap-gutter-sm shadow-lg">
                  <span className="material-symbols-outlined text-[18px] text-bronze-80">
                    check_circle
                  </span>
                  <span className="font-body text-body-sm text-white">{exportMessage}</span>
                </div>
              )}
            </main>

            {/* Right Inspector */}
            <div className="lg:col-span-3 min-h-0 lg:h-full overflow-hidden">
              <InspectorPanel />
            </div>
          </div>
        )}

        {/* Bottom Floor Selector & Live CAD Readout */}
        <footer className="bg-light-primary text-light-on-primary border-t border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-warm-ivory/70 mr-gutter-xs">
              Floor:
            </span>
            {model.floors.map((fl) => (
              <button
                key={fl.id}
                type="button"
                onClick={() => setActiveFloor(fl.id)}
                className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                  model.activeFloorId === fl.id
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'bg-navy-20 text-warm-ivory hover:text-white'
                }`}
              >
                {fl.shortLabel}
              </button>
            ))}
            <button
              type="button"
              onClick={() => addFloor()}
              title="Add new story level"
              className="px-2 py-gutter-xs bg-navy-20 border border-warm-ivory/30 text-bronze-80 hover:text-white rounded-xs font-mono text-mono-sm cursor-pointer"
            >
              + Level
            </button>
          </div>

          <span className="font-mono text-mono-sm text-warm-ivory tabular-nums">
            Tool: {activeTool.toUpperCase()} · Snap: {snapEnabled ? 'Active' : 'Off'} · Ortho:{' '}
            {orthoLock ? 'On' : 'Off'} · X {formatLength(cursorCoords.x, model.unitMode)} Y{' '}
            {formatLength(cursorCoords.y, model.unitMode)}
          </span>

          <div className="flex items-center gap-gutter-xs">
            <select
              aria-label="Unit system"
              value={model.unitMode}
              onChange={(e) => setUnitMode(e.target.value as 'metric' | 'imperial')}
              className="bg-navy-20 border border-navy-20 text-white rounded-xs px-gutter-sm py-gutter-xs font-mono text-mono-sm focus:outline-none"
            >
              <option value="metric">Units: Metric (mm)</option>
              <option value="imperial">Units: Imperial (ft-in)</option>
            </select>
            <select
              aria-label="Grid spacing"
              value={model.gridSizeMm}
              onChange={(e) => setGridSizeMm(Number(e.target.value))}
              className="bg-navy-20 border border-navy-20 text-white rounded-xs px-gutter-sm py-gutter-xs font-mono text-mono-sm focus:outline-none"
            >
              <option value={250}>Grid: 250 mm</option>
              <option value={500}>Grid: 500 mm</option>
              <option value={1000}>Grid: 1,000 mm</option>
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
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs w-full max-w-lg p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  2D Drafting Studio Keyboard Shortcuts
                </h3>
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(false)}
                  className="text-light-outline hover:text-light-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-gutter-md gap-y-gutter-xs font-body text-body-sm">
                {[
                  ['Select / Multi-Select', 'V'],
                  ['Draw Wall', 'W'],
                  ['Place Door (on Wall)', 'D'],
                  ['Place Window (on Wall)', 'N'],
                  ['Room Zone', 'R'],
                  ['Column / Beam', 'C / B'],
                  ['Stair / Furniture / Text', 'S / F / T'],
                  ['Linear Dimension', 'M'],
                  ['Toggle Grid / Ortho', 'G / O'],
                  ['Toggle Snap', 'F3 / Shift+S'],
                  ['Live 3D Preview', '3'],
                  ['Pan Canvas', 'Space + Drag'],
                  ['Undo / Redo', 'Ctrl+Z / Y'],
                  ['Copy / Paste / Dup', 'Ctrl+C / V / D'],
                  ['Delete Selected', 'Del / Backspace'],
                ].map(([l, k]) => (
                  <div
                    key={l}
                    className="flex justify-between py-1 border-b border-light-outline-variant"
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

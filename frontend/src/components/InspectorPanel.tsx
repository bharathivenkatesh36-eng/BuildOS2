import React, { useState } from 'react';
import {
  computePolygonBoundsMm,
  formatLength,
  wallAngleDeg,
  wallLengthMm,
} from '../cad/geometry';
import { MATERIAL_LIST, resolveMaterial } from '../cad/materials';
import { useBuildingStore } from '../cad/store';
import {
  computeRouteLengthMm,
  computeRouteSurfaceAreaSqM,
  getRouteFittings,
  traceSystemGraph,
} from '../cad/routingEngine';
import {
  DoorSwingDirection,
  LayerId,
  MaterialId,
  MepSystemType,
  PenCapStyle,
  PlumbingNetworkId,
  StructuralRole,
  WallLineStyle,
  WindowStyle,
} from '../cad/types';

export interface InspectorPanelProps {
  defaultTab?: 'Properties' | 'Materials' | 'Layers';
  onRequest3DFit?: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  defaultTab = 'Properties',
}) => {
  const {
    modelsByProject,
    activeProjectId,
    selectedIds,
    materialOverrides,
    isolatedIds,
    updateWall,
    moveWallNodes,
    splitWall,
    offsetWall,
    updateOpening,
    updateObject,
    updateRoute,
    deleteRoute,
    acceptProposedRoute,
    updateRoom,
    updateAnnotation,
    updateMaterialPreset,
    setActiveLayer,
    toggleLayerVisibility,
    toggleLayerLock,
    setActiveFloor,
    toggleFloorVisibility,
    isolateFloor,
    addFloor,
    toggleLockIds,
    toggleHideIds,
    isolateSelection,
    unhideAll,
    deleteIds,
    duplicateIds,
    rotateIds,
    mirrorIds,
    groupSelected,
    ungroupSelected,
    setSelectedIds,
  } = useBuildingStore();

  const [tab, setTab] = useState<'Properties' | 'Materials' | 'Layers'>(defaultTab);
  const [editingMaterialId, setEditingMaterialId] = useState<MaterialId>('travertine');

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];
  const primaryId = selectedIds[0];

  const wall = primaryId ? model.walls.find((w) => w.id === primaryId) : undefined;
  const opening = primaryId ? model.openings.find((o) => o.id === primaryId) : undefined;
  const room = primaryId ? model.rooms.find((r) => r.id === primaryId) : undefined;
  const obj = primaryId ? model.objects.find((o) => o.id === primaryId) : undefined;
  const route = primaryId ? (model.routes || []).find((r) => r.id === primaryId) : undefined;
  const ann = primaryId ? model.annotations.find((a) => a.id === primaryId) : undefined;

  const activeMatId: MaterialId =
    wall?.materialId ||
    opening?.materialId ||
    room?.materialId ||
    obj?.materialId ||
    route?.materialId ||
    editingMaterialId;
  const currentMat = resolveMaterial(activeMatId, materialOverrides);

  const applyMaterialToSelection = (matId: MaterialId) => {
    setEditingMaterialId(matId);
    for (const id of selectedIds) {
      if (model.walls.some((w) => w.id === id)) updateWall(id, { materialId: matId });
      else if (model.openings.some((o) => o.id === id)) updateOpening(id, { materialId: matId });
      else if (model.rooms.some((r) => r.id === id)) updateRoom(id, { materialId: matId });
      else if (model.objects.some((o) => o.id === id)) updateObject(id, { materialId: matId });
      else if ((model.routes || []).some((r) => r.id === id)) updateRoute(id, { materialId: matId });
    }
  };

  const applyWallLength = (newLenMm: number) => {
    if (!wall || newLenMm < 120) return;
    const curLen = wallLengthMm(wall) || 1;
    const ux = (wall.endMm.x - wall.startMm.x) / curLen;
    const uy = (wall.endMm.y - wall.startMm.y) / curLen;
    moveWallNodes(wall.id, wall.startMm, {
      x: Math.round(wall.startMm.x + ux * newLenMm),
      y: Math.round(wall.startMm.y + uy * newLenMm),
    });
  };

  const applyWallAngle = (newDeg: number) => {
    if (!wall) return;
    const len = wallLengthMm(wall);
    const rad = (newDeg * Math.PI) / 180;
    moveWallNodes(wall.id, wall.startMm, {
      x: Math.round(wall.startMm.x + Math.cos(rad) * len),
      y: Math.round(wall.startMm.y + Math.sin(rad) * len),
    });
  };

  return (
    <aside className="bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col h-full overflow-hidden">
      {/* Inspector Header Tabs */}
      <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between gap-2 shrink-0">
        <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden">
          {(['Properties', 'Materials', 'Layers'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-2.5 py-1 font-label text-label-sm uppercase cursor-pointer ${
                tab === t
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="font-mono text-mono-sm text-bronze-40 truncate">
          {selectedIds.length > 1
            ? `${selectedIds.length} SEL`
            : primaryId || model.buildingName.slice(0, 10).toUpperCase()}
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="p-gutter-md flex flex-col gap-gutter-md overflow-y-auto flex-1">
        {tab === 'Properties' && (
          <>
            {/* Multi-selection batch inspector */}
            {selectedIds.length > 1 && (
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-bronze-40">
                    Multi-Selection ({selectedIds.length})
                  </span>
                  <span className="px-2 py-0.5 bg-light-surface-container rounded-xs font-mono text-[10px]">
                    2D/3D Synced
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => duplicateIds()}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateIds(undefined, 90)}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => mirrorIds(undefined, 'x')}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Mirror X
                  </button>
                  <button
                    type="button"
                    onClick={groupSelected}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Group
                  </button>
                  <button
                    type="button"
                    onClick={ungroupSelected}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Ungroup
                  </button>
                  <button
                    type="button"
                    onClick={() => isolateSelection(selectedIds)}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Isolate
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLockIds()}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Lock/Unlock
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteIds()}
                    className="px-2 py-1.5 border border-error/40 text-error hover:bg-error/5 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Delete All
                  </button>
                </div>
              </div>
            )}

            {/* Empty Selection Summary */}
            {selectedIds.length === 0 && (
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  Canonical Model Overview
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  {model.projectName}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Click any wall, door, window, room, column, stair, or furniture item in 2D or 3D to edit parametric dimensions and materials in real time.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-light-outline-variant">
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      Walls
                    </span>
                    <span className="font-mono text-mono-md text-deep-navy">{model.walls.length}</span>
                  </div>
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      Openings
                    </span>
                    <span className="font-mono text-mono-md text-deep-navy">
                      {model.openings.length}
                    </span>
                  </div>
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      Detected Rooms
                    </span>
                    <span className="font-mono text-mono-md text-deep-navy">{model.rooms.length}</span>
                  </div>
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      BIM Objects
                    </span>
                    <span className="font-mono text-mono-md text-deep-navy">{model.objects.length}</span>
                  </div>
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      MEP Routes
                    </span>
                    <span className="font-mono text-mono-md text-deep-navy">
                      {(model.routes || []).length}
                    </span>
                  </div>
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      Active Clashes
                    </span>
                    <span className="font-mono text-mono-md text-deep-navy">
                      {(model.clashes || []).filter((c) => c.status === 'Open').length}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* WALL INSPECTOR */}
            {selectedIds.length === 1 && wall && (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-bronze-40">
                      ARCHITECTURAL WALL
                    </span>
                    <span className="px-2 py-0.5 bg-light-surface-container rounded-xs font-mono text-[10px] text-deep-navy">
                      2D/3D Synced
                    </span>
                  </div>
                  <input
                    type="text"
                    value={wall.name}
                    onChange={(e) => updateWall(wall.id, { name: e.target.value })}
                    className="font-headline text-headline-sm text-light-on-surface bg-transparent border-b border-transparent focus:border-muted-bronze focus:outline-none"
                  />
                </div>

                {/* Parametric Length / Height / Thickness / Angle */}
                <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Length (mm)
                    </span>
                    <input
                      type="number"
                      min={120}
                      step={50}
                      value={Math.round(wallLengthMm(wall))}
                      onChange={(e) => applyWallLength(Number(e.target.value))}
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Height (mm)
                    </span>
                    <input
                      type="number"
                      min={400}
                      max={12000}
                      step={50}
                      value={wall.heightMm}
                      onChange={(e) =>
                        updateWall(wall.id, { heightMm: Math.max(400, Number(e.target.value) || 2400) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Thickness (mm)
                    </span>
                    <input
                      type="number"
                      min={60}
                      max={900}
                      step={10}
                      value={wall.thicknessMm}
                      onChange={(e) =>
                        updateWall(wall.id, { thicknessMm: Math.max(60, Number(e.target.value) || 200) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Angle (°)
                    </span>
                    <input
                      type="number"
                      step={1}
                      value={Math.round(wallAngleDeg(wall))}
                      onChange={(e) => applyWallAngle(Number(e.target.value))}
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                </div>

                {/* Structural Role & Drafting Style */}
                <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Structural Role
                    </span>
                    <select
                      value={wall.structuralRole}
                      onChange={(e) =>
                        updateWall(wall.id, { structuralRole: e.target.value as StructuralRole })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                    >
                      <option>Load-Bearing</option>
                      <option>Partition</option>
                      <option>Shear Core</option>
                      <option>Envelope</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Line Style
                    </span>
                    <select
                      value={wall.lineStyle}
                      onChange={(e) =>
                        updateWall(wall.id, { lineStyle: e.target.value as WallLineStyle })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                    >
                      <option>Solid</option>
                      <option>Dashed</option>
                      <option>Center</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-label text-[10px] uppercase text-light-outline">
                    Corner / End Cap Style
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['Square', 'Beveled', 'Round'] as PenCapStyle[]).map((cs) => (
                      <button
                        key={cs}
                        type="button"
                        onClick={() => updateWall(wall.id, { capStyle: cs })}
                        className={`px-2 py-1 rounded-xs border font-label text-[10px] uppercase cursor-pointer ${
                          wall.capStyle === cs
                            ? 'bg-light-surface-container border-muted-bronze text-deep-navy'
                            : 'bg-light-surface-container-low border-light-outline-variant text-light-outline'
                        }`}
                      >
                        {cs}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Material Dropdown */}
                <label className="flex flex-col gap-1 border-t border-light-outline-variant pt-3">
                  <span className="font-label text-[10px] uppercase text-light-outline">
                    BIM Surface Material
                  </span>
                  <select
                    value={wall.materialId}
                    onChange={(e) => updateWall(wall.id, { materialId: e.target.value as MaterialId })}
                    className="px-2.5 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                  >
                    {MATERIAL_LIST.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.category})
                      </option>
                    ))}
                  </select>
                </label>

                {/* Wall Operations */}
                <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      splitWall(wall.id, {
                        x: (wall.startMm.x + wall.endMm.x) / 2,
                        y: (wall.startMm.y + wall.endMm.y) / 2,
                      })
                    }
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Split Center
                  </button>
                  <button
                    type="button"
                    onClick={() => offsetWall(wall.id, 600)}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Offset 600mm
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLockIds([wall.id])}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    {wall.locked ? 'Unlock' : 'Lock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => isolateSelection(isolatedIds ? null : [wall.id])}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    {isolatedIds ? 'End Isolate' : 'Isolate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleHideIds([wall.id])}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Hide
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteIds([wall.id])}
                    className="px-2 py-1.5 border border-error/40 text-error hover:bg-error/5 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* OPENING (DOOR / WINDOW) INSPECTOR */}
            {selectedIds.length === 1 && opening && (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-bronze-40">
                      {opening.kind === 'door' ? 'HOSTED DOOR ASSEMBLY' : 'HOSTED GLAZED WINDOW'}
                    </span>
                    <span className="font-mono text-[10px] text-light-outline">
                      Host: {opening.hostWallId}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={opening.name}
                    onChange={(e) => updateOpening(opening.id, { name: e.target.value })}
                    className="font-headline text-headline-sm text-light-on-surface bg-transparent border-b border-transparent focus:border-muted-bronze focus:outline-none"
                  />
                </div>

                <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Width (mm)
                    </span>
                    <input
                      type="number"
                      min={450}
                      step={50}
                      value={opening.widthMm}
                      onChange={(e) =>
                        updateOpening(opening.id, { widthMm: Math.max(450, Number(e.target.value) || 900) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Height (mm)
                    </span>
                    <input
                      type="number"
                      min={600}
                      step={50}
                      value={opening.heightMm}
                      onChange={(e) =>
                        updateOpening(opening.id, { heightMm: Math.max(600, Number(e.target.value) || 2100) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Wall Offset (mm)
                    </span>
                    <input
                      type="number"
                      min={40}
                      step={50}
                      value={opening.offsetAlongWallMm}
                      onChange={(e) =>
                        updateOpening(opening.id, { offsetAlongWallMm: Number(e.target.value) || 0 })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  {opening.kind === 'window' ? (
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Sill Height (mm)
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={opening.sillElevationMm}
                        onChange={(e) =>
                          updateOpening(opening.id, {
                            sillElevationMm: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </label>
                  ) : (
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Swing Mode
                      </span>
                      <select
                        value={opening.swingDirection || 'left-in'}
                        onChange={(e) =>
                          updateOpening(opening.id, {
                            swingDirection: e.target.value as DoorSwingDirection,
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                      >
                        <option value="left-in">Left Inward</option>
                        <option value="left-out">Left Outward</option>
                        <option value="right-in">Right Inward</option>
                        <option value="right-out">Right Outward</option>
                        <option value="pivot">Architectural Pivot</option>
                      </select>
                    </label>
                  )}
                </div>

                {opening.kind === 'window' && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Window Type
                      </span>
                      <select
                        value={opening.windowStyle || 'Curtain Glazing'}
                        onChange={(e) =>
                          updateOpening(opening.id, { windowStyle: e.target.value as WindowStyle })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                      >
                        <option>Curtain Glazing</option>
                        <option>Casement</option>
                        <option>Fixed Picture</option>
                        <option>Clerestory</option>
                        <option>Sliding</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Mullions
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={opening.mullionCount ?? 2}
                        onChange={(e) =>
                          updateOpening(opening.id, {
                            mullionCount: Math.max(0, Math.min(12, Number(e.target.value) || 0)),
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </label>
                  </div>
                )}

                <label className="flex flex-col gap-1 border-t border-light-outline-variant pt-3">
                  <span className="font-label text-[10px] uppercase text-light-outline">
                    Material
                  </span>
                  <select
                    value={opening.materialId}
                    onChange={(e) =>
                      updateOpening(opening.id, { materialId: e.target.value as MaterialId })
                    }
                    className="px-2.5 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                  >
                    {MATERIAL_LIST.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex justify-end gap-2 pt-2 border-t border-light-outline-variant">
                  <button
                    type="button"
                    onClick={() => deleteIds([opening.id])}
                    className="px-3 py-1.5 border border-error/40 text-error hover:bg-error/5 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Delete Opening
                  </button>
                </div>
              </div>
            )}

            {/* ROOM INSPECTOR */}
            {selectedIds.length === 1 && room && (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-bronze-40">
                      {room.isAutoDetected ? 'AUTO-DETECTED ROOM ZONE' : 'CUSTOM ROOM BOUNDARY'}
                    </span>
                    <span className="font-mono text-[10px] text-success">
                      {room.areaSqM.toFixed(2)} m²
                    </span>
                  </div>
                  <input
                    type="text"
                    value={room.name}
                    onChange={(e) => updateRoom(room.id, { name: e.target.value })}
                    className="font-headline text-headline-sm text-light-on-surface bg-transparent border-b border-transparent focus:border-muted-bronze focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-light-outline-variant pt-3">
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      Net Floor Area
                    </span>
                    <span className="font-mono text-mono-sm text-deep-navy">
                      {room.areaSqM.toFixed(2)} m²
                    </span>
                  </div>
                  <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                    <span className="font-label text-[10px] uppercase text-light-outline block">
                      Perimeter
                    </span>
                    <span className="font-mono text-mono-sm text-deep-navy">
                      {formatLength(room.perimeterMm, model.unitMode)}
                    </span>
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Room Type
                    </span>
                    <input
                      type="text"
                      value={room.roomType}
                      onChange={(e) => updateRoom(room.id, { roomType: e.target.value })}
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Ceiling Height (mm)
                    </span>
                    <input
                      type="number"
                      step={100}
                      value={room.ceilingHeightMm}
                      onChange={(e) =>
                        updateRoom(room.id, { ceilingHeightMm: Number(e.target.value) || 3200 })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[10px] uppercase text-light-outline">
                    Floor Finish Material
                  </span>
                  <select
                    value={room.materialId}
                    onChange={(e) => updateRoom(room.id, { materialId: e.target.value as MaterialId })}
                    className="px-2.5 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                  >
                    {MATERIAL_LIST.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Wall Finish Override
                    </span>
                    <select
                      value={room.wallFinishMaterialId || 'plaster'}
                      onChange={(e) =>
                        updateRoom(room.id, { wallFinishMaterialId: e.target.value as MaterialId })
                      }
                      className="px-2 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                    >
                      {MATERIAL_LIST.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Ceiling Finish
                    </span>
                    <select
                      value={room.ceilingFinishMaterialId || 'plaster'}
                      onChange={(e) =>
                        updateRoom(room.id, { ceilingFinishMaterialId: e.target.value as MaterialId })
                      }
                      className="px-2 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                    >
                      {MATERIAL_LIST.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-light-outline uppercase">Interior Ambient Lighting</span>
                    <span className="text-deep-navy">
                      {Math.round((room.interiorLightingLevel ?? 0.8) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.4}
                    step={0.05}
                    value={room.interiorLightingLevel ?? 0.8}
                    onChange={(e) =>
                      updateRoom(room.id, { interiorLightingLevel: parseFloat(e.target.value) })
                    }
                    className="accent-muted-bronze cursor-pointer"
                  />
                </label>

                <div className="text-[11px] font-mono text-light-outline bg-light-surface-container-low p-2 rounded-xs border border-light-outline-variant">
                  Bounding Envelope: {formatLength(room.boundingWidthMm, model.unitMode)} ×{' '}
                  {formatLength(room.boundingDepthMm, model.unitMode)} · Center (
                  {Math.round(computePolygonBoundsMm(room.polygonMm).centroid.x)},{' '}
                  {Math.round(computePolygonBoundsMm(room.polygonMm).centroid.y)})
                </div>
              </div>
            )}

            {/* OBJECT INSPECTOR (Columns, Beams, Slabs, Stairs, Roofs, Furniture, MEP) */}
            {selectedIds.length === 1 && obj && (
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-bronze-40">
                      {obj.kind.toUpperCase()} COMPONENT
                    </span>
                    <span className="px-2 py-0.5 bg-light-surface-container rounded-xs font-mono text-[10px]">
                      2D/3D Synced
                    </span>
                  </div>
                  <input
                    type="text"
                    value={obj.name}
                    onChange={(e) => updateObject(obj.id, { name: e.target.value })}
                    className="font-headline text-headline-sm text-light-on-surface bg-transparent border-b border-transparent focus:border-muted-bronze focus:outline-none"
                  />
                </div>

                <div className="border-t border-light-outline-variant pt-3 grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      W (mm)
                    </span>
                    <input
                      type="number"
                      step={50}
                      value={obj.widthMm}
                      onChange={(e) =>
                        updateObject(obj.id, { widthMm: Math.max(100, Number(e.target.value) || 300) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      D (mm)
                    </span>
                    <input
                      type="number"
                      step={50}
                      value={obj.depthMm}
                      onChange={(e) =>
                        updateObject(obj.id, { depthMm: Math.max(100, Number(e.target.value) || 300) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      H (mm)
                    </span>
                    <input
                      type="number"
                      step={50}
                      value={obj.heightMm}
                      onChange={(e) =>
                        updateObject(obj.id, { heightMm: Math.max(50, Number(e.target.value) || 300) })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Position X (mm)
                    </span>
                    <input
                      type="number"
                      step={100}
                      value={obj.xMm}
                      onChange={(e) => updateObject(obj.id, { xMm: Number(e.target.value) || 0 })}
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Position Y (mm)
                    </span>
                    <input
                      type="number"
                      step={100}
                      value={obj.yMm}
                      onChange={(e) => updateObject(obj.id, { yMm: Number(e.target.value) || 0 })}
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Elevation Z (mm)
                    </span>
                    <input
                      type="number"
                      step={50}
                      value={obj.zMm}
                      onChange={(e) => updateObject(obj.id, { zMm: Number(e.target.value) || 0 })}
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Rotation (°)
                    </span>
                    <input
                      type="number"
                      step={15}
                      value={obj.rotationDeg}
                      onChange={(e) =>
                        updateObject(obj.id, { rotationDeg: Number(e.target.value) || 0 })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                </div>

                {obj.kind === 'stair' && (
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Riser / Tread Count
                    </span>
                    <input
                      type="number"
                      min={4}
                      max={30}
                      value={obj.stairRisers || 12}
                      onChange={(e) =>
                        updateObject(obj.id, {
                          stairRisers: Math.max(4, Math.min(30, Number(e.target.value) || 12)),
                        })
                      }
                      className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                    />
                  </label>
                )}

                {obj.kind === 'roof' && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Roof Profile
                      </span>
                      <select
                        value={obj.roofStyle || 'cantilever'}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            roofStyle: e.target.value as 'flat' | 'cantilever' | 'gable' | 'hip',
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                      >
                        <option value="cantilever">Cantilever Deck</option>
                        <option value="flat">Flat Parapet</option>
                        <option value="gable">Architectural Gable</option>
                        <option value="hip">Hip Pavilion</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Pitch (°)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={45}
                        value={obj.roofPitchDeg ?? 0}
                        onChange={(e) =>
                          updateObject(obj.id, { roofPitchDeg: Number(e.target.value) || 0 })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                  </div>
                )}

                {/* Structural Reinforcement & Loads Inspector */}
                {(obj.kind === 'column' ||
                  obj.kind === 'beam' ||
                  obj.kind === 'slab' ||
                  obj.kind === 'footing' ||
                  obj.kind === 'pedestal' ||
                  obj.kind === 'bracing' ||
                  obj.kind === 'shear-wall' ||
                  obj.kind === 'retaining-wall') && (
                  <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
                    <span className="font-label text-[10px] uppercase text-bronze-40">
                      Structural & Reinforcement Spec
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[10px] uppercase text-light-outline">
                          Concrete / Section
                        </span>
                        <input
                          type="text"
                          value={
                            obj.structuralProps?.concreteGrade ||
                            obj.structuralProps?.steelSection ||
                            'C35/45'
                          }
                          onChange={(e) =>
                            updateObject(obj.id, {
                              structuralProps: {
                                ...(obj.structuralProps || {}),
                                concreteGrade: e.target.value,
                              },
                            })
                          }
                          className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[10px] uppercase text-light-outline">
                          Design Load (kN)
                        </span>
                        <input
                          type="number"
                          step={10}
                          value={obj.structuralProps?.loadKn ?? 240}
                          onChange={(e) =>
                            updateObject(obj.id, {
                              structuralProps: {
                                ...(obj.structuralProps || {}),
                                loadKn: Number(e.target.value) || 0,
                              },
                            })
                          }
                          className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                        />
                      </label>
                    </div>
                    {obj.structuralProps?.rebarSpec && (
                      <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase text-deep-navy">
                            3D Rebar Cage
                          </span>
                          <label className="flex items-center gap-1.5 font-mono text-[10px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={obj.structuralProps.rebarSpec.showRebar}
                              onChange={(e) =>
                                updateObject(obj.id, {
                                  structuralProps: {
                                    ...obj.structuralProps,
                                    rebarSpec: {
                                      ...obj.structuralProps!.rebarSpec!,
                                      showRebar: e.target.checked,
                                    },
                                  },
                                })
                              }
                            />
                            Show 3D Bars
                          </label>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <label className="flex flex-col gap-0.5">
                            <span className="font-mono text-[9px] text-light-outline">Bar Ø mm</span>
                            <input
                              type="number"
                              min={10}
                              max={40}
                              step={2}
                              value={obj.structuralProps.rebarSpec.mainBarDiaMm}
                              onChange={(e) =>
                                updateObject(obj.id, {
                                  structuralProps: {
                                    ...obj.structuralProps,
                                    rebarSpec: {
                                      ...obj.structuralProps!.rebarSpec!,
                                      mainBarDiaMm: Number(e.target.value) || 16,
                                    },
                                  },
                                })
                              }
                              className="px-1.5 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                            />
                          </label>
                          <label className="flex flex-col gap-0.5">
                            <span className="font-mono text-[9px] text-light-outline">Bar Qty</span>
                            <input
                              type="number"
                              min={4}
                              max={24}
                              value={obj.structuralProps.rebarSpec.mainBarCount}
                              onChange={(e) =>
                                updateObject(obj.id, {
                                  structuralProps: {
                                    ...obj.structuralProps,
                                    rebarSpec: {
                                      ...obj.structuralProps!.rebarSpec!,
                                      mainBarCount: Number(e.target.value) || 6,
                                    },
                                  },
                                })
                              }
                              className="px-1.5 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                            />
                          </label>
                          <label className="flex flex-col gap-0.5">
                            <span className="font-mono text-[9px] text-light-outline">Stirrup mm</span>
                            <input
                              type="number"
                              min={75}
                              max={400}
                              step={25}
                              value={obj.structuralProps.rebarSpec.stirrupSpacingMm}
                              onChange={(e) =>
                                updateObject(obj.id, {
                                  structuralProps: {
                                    ...obj.structuralProps,
                                    rebarSpec: {
                                      ...obj.structuralProps!.rebarSpec!,
                                      stirrupSpacingMm: Number(e.target.value) || 150,
                                    },
                                  },
                                })
                              }
                              className="px-1.5 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Electrical Engineering Properties */}
                {(obj.kind === 'electrical-panel' || obj.kind === 'electrical-device') && (
                  <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Circuit ID
                      </span>
                      <input
                        type="text"
                        value={obj.electricalProps?.circuitId || 'CKT-01'}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            electricalProps: { ...(obj.electricalProps || {}), circuitId: e.target.value },
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Connected Load (W)
                      </span>
                      <input
                        type="number"
                        step={50}
                        value={obj.electricalProps?.ratedWatts ?? 120}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            electricalProps: {
                              ...(obj.electricalProps || {}),
                              ratedWatts: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                  </div>
                )}

                {/* Plumbing Engineering Properties */}
                {(obj.kind === 'plumbing-fixture' || obj.kind === 'plumbing-equipment') && (
                  <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Network
                      </span>
                      <select
                        value={obj.plumbingProps?.network || 'Cold Water'}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            plumbingProps: {
                              ...(obj.plumbingProps || {}),
                              network: e.target.value as PlumbingNetworkId,
                            },
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                      >
                        <option>Cold Water</option>
                        <option>Hot Water</option>
                        <option>Drainage</option>
                        <option>Sewage</option>
                        <option>Vent</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Flow (L/min)
                      </span>
                      <input
                        type="number"
                        step={2}
                        value={obj.plumbingProps?.flowLpm ?? 18}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            plumbingProps: {
                              ...(obj.plumbingProps || {}),
                              flowLpm: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                  </div>
                )}

                {/* HVAC Engineering Properties */}
                {(obj.kind === 'hvac-equipment' || obj.kind === 'hvac-terminal' || obj.kind === 'mep') && (
                  <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Airflow (CFM)
                      </span>
                      <input
                        type="number"
                        step={50}
                        value={obj.hvacProps?.airflowCfm ?? 320}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            hvacProps: {
                              ...(obj.hvacProps || {}),
                              airflowCfm: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Cooling (kW)
                      </span>
                      <input
                        type="number"
                        step={1}
                        value={obj.hvacProps?.coolingKw ?? 0}
                        onChange={(e) =>
                          updateObject(obj.id, {
                            hvacProps: {
                              ...(obj.hvacProps || {}),
                              coolingKw: Number(e.target.value) || 0,
                            },
                          })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                  </div>
                )}

                {/* Connected System Graph Chain for this Component */}
                {(() => {
                  const graph = traceSystemGraph(model, obj.id);
                  if (graph.upstream.length === 0 && graph.downstream.length === 0) return null;
                  return (
                    <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-1.5">
                      <span className="font-label text-[10px] uppercase text-bronze-40">
                        System Connection Graph
                      </span>
                      {graph.upstream.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelectedIds([e.fromId])}
                          className="text-left px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[10px] hover:border-muted-bronze cursor-pointer"
                        >
                          ← From {e.fromId} ({e.relation})
                        </button>
                      ))}
                      {graph.downstream.map((e) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => setSelectedIds([e.toId])}
                          className="text-left px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[10px] hover:border-muted-bronze cursor-pointer"
                        >
                          → Feeds {e.toId} ({e.relation})
                        </button>
                      ))}
                    </div>
                  );
                })()}

                <label className="flex flex-col gap-1 border-t border-light-outline-variant pt-3">
                  <span className="font-label text-[10px] uppercase text-light-outline">
                    Material
                  </span>
                  <select
                    value={obj.materialId}
                    onChange={(e) =>
                      updateObject(obj.id, { materialId: e.target.value as MaterialId })
                    }
                    className="px-2.5 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                  >
                    {MATERIAL_LIST.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="border-t border-light-outline-variant pt-3 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => duplicateIds([obj.id])}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => rotateIds([obj.id], 90)}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLockIds([obj.id])}
                    className="px-2 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    {obj.locked ? 'Unlock' : 'Lock'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteIds([obj.id])}
                    className="px-2 py-1.5 border border-error/40 text-error hover:bg-error/5 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {/* 3D MEP ROUTE NETWORK INSPECTOR */}
            {selectedIds.length === 1 && route && (() => {
              const totalLenMm = computeRouteLengthMm(route);
              const areaSqM = computeRouteSurfaceAreaSqM(route);
              const fittings = getRouteFittings(route);
              const avgElevMm = Math.round(
                route.pointsMm.reduce((acc, p) => acc + p.z, 0) / Math.max(1, route.pointsMm.length)
              );
              return (
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-sm uppercase text-bronze-40">
                        {route.discipline} 3D ROUTE
                      </span>
                      <span className="px-2 py-0.5 bg-light-surface-container rounded-xs font-mono text-[10px] text-deep-navy">
                        {route.isProposed ? 'AI PROPOSED' : route.code}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={route.name}
                      onChange={(e) => updateRoute(route.id, { name: e.target.value })}
                      className="font-headline text-headline-sm text-light-on-surface bg-transparent border-b border-transparent focus:border-muted-bronze focus:outline-none"
                    />
                  </div>

                  {route.isProposed && (
                    <div className="p-2.5 bg-amber-50 border border-muted-bronze rounded-xs flex flex-col gap-2">
                      <span className="font-mono text-[10px] text-deep-navy">
                        Proposed route pending engineering approval.
                      </span>
                      <button
                        type="button"
                        onClick={() => acceptProposedRoute(route.id)}
                        className="px-2.5 py-1.5 bg-deep-navy text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                      >
                        Approve & Commit to 3D Model
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 border-t border-light-outline-variant pt-3">
                    <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                      <span className="font-label text-[9px] uppercase text-light-outline block">
                        Run Length
                      </span>
                      <span className="font-mono text-[11px] text-deep-navy">
                        {(totalLenMm / 1000).toFixed(2)} m
                      </span>
                    </div>
                    <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                      <span className="font-label text-[9px] uppercase text-light-outline block">
                        Fittings
                      </span>
                      <span className="font-mono text-[11px] text-deep-navy">{fittings.length} bends</span>
                    </div>
                    <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                      <span className="font-label text-[9px] uppercase text-light-outline block">
                        Surface Area
                      </span>
                      <span className="font-mono text-[11px] text-deep-navy">{areaSqM.toFixed(1)} m²</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        System Type
                      </span>
                      <select
                        value={route.systemType}
                        onChange={(e) =>
                          updateRoute(route.id, { systemType: e.target.value as MepSystemType })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
                      >
                        <option value="conduit">EMT Conduit</option>
                        <option value="cable-tray">Cable Tray</option>
                        <option value="cold-water">Cold Water</option>
                        <option value="hot-water">Hot Water</option>
                        <option value="drainage">Drainage</option>
                        <option value="sewage">Sewage</option>
                        <option value="vent">Vent</option>
                        <option value="supply-duct">Supply Duct</option>
                        <option value="return-duct">Return Duct</option>
                        <option value="exhaust-duct">Exhaust Duct</option>
                        <option value="fresh-air-duct">Fresh Air Duct</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Elevation Z (mm)
                      </span>
                      <input
                        type="number"
                        step={50}
                        value={avgElevMm}
                        onChange={(e) => {
                          const targetZ = Number(e.target.value) || 0;
                          const delta = targetZ - avgElevMm;
                          updateRoute(route.id, {
                            pointsMm: route.pointsMm.map((p) => ({ ...p, z: p.z + delta })),
                          });
                        }}
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        {route.profile === 'circular' ? 'Diameter (mm)' : 'Width (mm)'}
                      </span>
                      <input
                        type="number"
                        min={16}
                        step={10}
                        value={route.widthMm}
                        onChange={(e) => {
                          const w = Math.max(16, Number(e.target.value) || 40);
                          updateRoute(
                            route.id,
                            route.profile === 'circular' ? { widthMm: w, heightMm: w } : { widthMm: w }
                          );
                        }}
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Slope (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={0.5}
                        value={route.slopePct}
                        onChange={(e) =>
                          updateRoute(route.id, { slopePct: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
                    <button
                      type="button"
                      onClick={() =>
                        updateRoute(route.id, {
                          flowDirection: route.flowDirection === 'forward' ? 'reverse' : 'forward',
                        })
                      }
                      className="px-2.5 py-1.5 border border-light-outline-variant hover:border-light-primary rounded-xs font-label text-[10px] uppercase cursor-pointer"
                    >
                      Flip Flow ({route.flowDirection})
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRoute(route.id)}
                      className="px-2.5 py-1.5 border border-error/40 text-error hover:bg-error/5 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                    >
                      Delete Route
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* ANNOTATION INSPECTOR */}
            {selectedIds.length === 1 && ann && (
              <div className="flex flex-col gap-gutter-md">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  {ann.kind.toUpperCase()} ANNOTATION
                </span>
                {ann.kind === 'text' && (
                  <>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Label Text
                      </span>
                      <input
                        type="text"
                        value={ann.text || ''}
                        onChange={(e) => updateAnnotation(ann.id, { text: e.target.value })}
                        className="px-2 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[10px] uppercase text-light-outline">
                        Text Scale (mm)
                      </span>
                      <input
                        type="number"
                        step={20}
                        min={100}
                        value={ann.fontSizeMm || 240}
                        onChange={(e) =>
                          updateAnnotation(ann.id, { fontSizeMm: Number(e.target.value) || 240 })
                        }
                        className="px-2 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                      />
                    </label>
                  </>
                )}
                {ann.kind === 'linear-dim' && (
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[10px] uppercase text-light-outline">
                      Dimension Offset (mm)
                    </span>
                    <input
                      type="number"
                      step={100}
                      value={ann.offsetMm ?? 550}
                      onChange={(e) =>
                        updateAnnotation(ann.id, { offsetMm: Number(e.target.value) || 0 })
                      }
                      className="px-2 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => deleteIds([ann.id])}
                  className="px-3 py-1.5 border border-error/40 text-error hover:bg-error/5 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                >
                  Delete Annotation
                </button>
              </div>
            )}
          </>
        )}

        {/* MATERIALS & PBR CUSTOMIZER TAB */}
        {tab === 'Materials' && (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm uppercase text-bronze-40">
                PBR Architectural Materials
              </span>
              {selectedIds.length > 0 && (
                <span className="font-mono text-[10px] text-deep-navy">Click swatch to apply</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MATERIAL_LIST.map((baseMat) => {
                const mat = resolveMaterial(baseMat.id, materialOverrides);
                const isSelectedMat = activeMatId === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => applyMaterialToSelection(mat.id)}
                    className={`p-2 rounded-xs border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                      isSelectedMat
                        ? 'border-muted-bronze bg-light-surface-container'
                        : 'border-light-outline-variant hover:border-light-primary bg-light-surface-container-low'
                    }`}
                  >
                    <span
                      style={{
                        background: `linear-gradient(135deg, ${mat.colorHex} 60%, ${mat.accentHex} 100%)`,
                      }}
                      className="w-7 h-7 rounded-xs border border-light-outline-variant shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-body text-[11px] text-deep-navy block truncate">
                        {mat.name}
                      </span>
                      <span className="font-mono text-[9px] text-light-outline uppercase">
                        {mat.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live PBR Tuning Sliders */}
            <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm uppercase text-deep-navy">
                  Tune: {currentMat.name}
                </span>
                <input
                  type="color"
                  aria-label="Material tint color"
                  value={currentMat.colorHex}
                  onChange={(e) =>
                    updateMaterialPreset(currentMat.id, { colorHex: e.target.value })
                  }
                  className="w-7 h-5 border border-light-outline-variant rounded-xs cursor-pointer"
                />
              </div>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-light-outline uppercase">Roughness</span>
                  <span className="text-deep-navy">{currentMat.roughness.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={1}
                  step={0.02}
                  value={currentMat.roughness}
                  onChange={(e) =>
                    updateMaterialPreset(currentMat.id, { roughness: parseFloat(e.target.value) })
                  }
                  className="accent-muted-bronze cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-light-outline uppercase">Metalness</span>
                  <span className="text-deep-navy">{currentMat.metalness.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={currentMat.metalness}
                  onChange={(e) =>
                    updateMaterialPreset(currentMat.id, { metalness: parseFloat(e.target.value) })
                  }
                  className="accent-muted-bronze cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-light-outline uppercase">Opacity</span>
                  <span className="text-deep-navy">{currentMat.opacity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={currentMat.opacity}
                  onChange={(e) =>
                    updateMaterialPreset(currentMat.id, { opacity: parseFloat(e.target.value) })
                  }
                  className="accent-muted-bronze cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-light-outline uppercase">Texture Scale</span>
                  <span className="text-deep-navy">{currentMat.textureScale.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={3}
                  step={0.1}
                  value={currentMat.textureScale}
                  onChange={(e) =>
                    updateMaterialPreset(currentMat.id, { textureScale: parseFloat(e.target.value) })
                  }
                  className="accent-muted-bronze cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* LAYERS & FLOORS TAB */}
        {tab === 'Layers' && (
          <div className="flex flex-col gap-gutter-md">
            {/* Building Floors */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  Building Floors
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => isolateFloor(null)}
                    className="px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-[9px] uppercase cursor-pointer"
                  >
                    Show All
                  </button>
                  <button
                    type="button"
                    onClick={() => addFloor()}
                    className="px-1.5 py-0.5 bg-deep-navy text-white rounded-xs font-mono text-[9px] uppercase cursor-pointer"
                  >
                    + Floor
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                {model.floors.map((fl) => {
                  const isActive = model.activeFloorId === fl.id;
                  return (
                    <div
                      key={fl.id}
                      className={`p-2 rounded-xs border flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-light-surface-container border-muted-bronze'
                          : 'bg-light-surface-container-low border-light-outline-variant'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveFloor(fl.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <span className="font-body text-body-sm text-deep-navy block truncate">
                          {fl.name}
                        </span>
                        <span className="font-mono text-[10px] text-light-outline">
                          EL. +{(fl.elevationMm / 1000).toFixed(2)}m · H {fl.floorToFloorMm}mm
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => isolateFloor(fl.id)}
                          title="Isolate floor"
                          className="px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-[9px] uppercase cursor-pointer"
                        >
                          Iso
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFloorVisibility(fl.id)}
                          title="Toggle visibility"
                          className="p-1 text-deep-navy cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {fl.visible ? 'visibility' : 'visibility_off'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* CAD Discipline Layers */}
            <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  CAD Layers
                </span>
                <button
                  type="button"
                  onClick={unhideAll}
                  className="font-mono text-[10px] text-bronze-40 hover:underline cursor-pointer"
                >
                  Unhide All
                </button>
              </div>
              <div className="flex flex-col divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs">
                {model.layers.map((layer) => {
                  const isActive = model.activeLayerId === layer.id;
                  return (
                    <div
                      key={layer.id}
                      className={`px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                        isActive ? 'bg-light-surface-container' : 'bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveLayer(layer.id as LayerId)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          style={{ backgroundColor: layer.color }}
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                        />
                        <span className="font-body text-body-sm text-deep-navy truncate">
                          {layer.name}
                        </span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleLayerLock(layer.id)}
                          title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                          className={`p-1 rounded-xs cursor-pointer ${
                            layer.locked ? 'text-error' : 'text-light-outline'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            {layer.locked ? 'lock' : 'lock_open'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLayerVisibility(layer.id)}
                          title={layer.visible ? 'Hide layer' : 'Show layer'}
                          className="p-1 text-deep-navy cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            {layer.visible ? 'visibility' : 'visibility_off'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

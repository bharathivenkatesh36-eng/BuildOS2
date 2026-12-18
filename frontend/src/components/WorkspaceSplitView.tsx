import React, { useCallback, useEffect, useRef, useState } from 'react';
import { formatLength } from '../cad/geometry';
import { useBuildingStore } from '../cad/store';
import {
  CameraPresetId,
  LightingPresetId,
  Point2D,
  ToolId,
  ViewportRenderMode,
} from '../cad/types';
import { CadCanvas2D } from './CadCanvas2D';
import { InspectorPanel } from './InspectorPanel';
import { SectionCutConfig, ThreeBIMViewport } from './ThreeBIMViewport';

export interface WorkspaceSplitViewProps {
  onInspect2DOnly: () => void;
  onInspect3DOnly: () => void;
}

export const WorkspaceSplitView: React.FC<WorkspaceSplitViewProps> = ({
  onInspect2DOnly,
  onInspect3DOnly,
}) => {
  const {
    modelsByProject,
    activeProjectId,
    activeTool,
    setActiveTool,
    snapEnabled,
    setSnapEnabled,
    setGridSnapEnabled,
    gridVisible,
    setGridVisible,
    orthoLock,
    setOrthoLock,
    setActiveFloor,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useBuildingStore();

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];

  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [isResizing, setIsResizing] = useState(false);

  const [cursorMm, setCursorMm] = useState<Point2D>({ x: 7400, y: 4800 });
  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>('afternoon');
  const [renderMode, setRenderMode] = useState<ViewportRenderMode>('material');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('perspective');
  const [cameraSeq, setCameraSeq] = useState(0);
  const [xformTool, setXformTool] = useState<'Select' | 'Move' | 'Rotate' | 'Scale'>('Select');
  const [exploded, setExploded] = useState(false);
  const [sectionConfig, setSectionConfig] = useState<SectionCutConfig>({
    enabled: false,
    axis: 'horizontal',
    offsetM: 3.4,
  });
  const [telemetry, setTelemetry] = useState('CAM: PERSPECTIVE');

  const handlePointerMove = useCallback(
    (e: PointerEvent) => {
      if (!isResizing || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const next = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(25, Math.min(75, Math.round(next * 10) / 10)));
    },
    [isResizing]
  );

  useEffect(() => {
    if (!isResizing) return;
    const stop = () => setIsResizing(false);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stop);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stop);
    };
  }, [isResizing, handlePointerMove]);

  const splitTools: { id: ToolId; label: string; icon: string }[] = [
    { id: 'select', label: 'Select', icon: 'near_me' },
    { id: 'wall', label: 'Wall', icon: 'architecture' },
    { id: 'door', label: 'Door', icon: 'door_front' },
    { id: 'window', label: 'Window', icon: 'window' },
    { id: 'room', label: 'Room', icon: 'crop_square' },
    { id: 'column', label: 'Col', icon: 'view_column' },
    { id: 'stair', label: 'Stair', icon: 'stairs' },
    { id: 'furniture', label: 'Furn', icon: 'chair' },
    { id: 'linear-dim', label: 'Dim', icon: 'straighten' },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-light-surface">
      {/* Split Workspace Sub-Toolbar */}
      <div className="px-3 py-1 bg-light-surface-container border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo()}
            title="Undo"
            className="p-1.5 bg-white border border-light-outline-variant rounded-xs text-deep-navy hover:border-muted-bronze disabled:opacity-40 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">undo</span>
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo()}
            title="Redo"
            className="p-1.5 bg-white border border-light-outline-variant rounded-xs text-deep-navy hover:border-muted-bronze disabled:opacity-40 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">redo</span>
          </button>

          <span className="h-5 w-px bg-light-outline-variant mx-1" />

          {splitTools.map((tool) => {
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-xs font-label text-[10px] uppercase border cursor-pointer ${
                  active
                    ? 'bg-light-primary text-white border-light-primary'
                    : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">{tool.icon}</span>
                <span className="hidden md:inline">{tool.label}</span>
              </button>
            );
          })}

          <span className="h-5 w-px bg-light-outline-variant mx-1" />

          <button
            type="button"
            onClick={() => setGridVisible(!gridVisible)}
            aria-pressed={gridVisible}
            className={`px-2 py-1 rounded-xs font-mono text-[10px] uppercase border cursor-pointer transition-colors ${
              gridVisible
                ? 'bg-ivory-95 border-muted-bronze text-deep-navy font-semibold'
                : 'bg-white border-light-outline-variant text-light-outline/60'
            }`}
          >
            Grid
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !snapEnabled;
              setSnapEnabled(next);
              if (next) setGridSnapEnabled(true);
            }}
            aria-pressed={snapEnabled}
            title="Toggle Object, Intersection & Grid Snap"
            className={`px-2 py-1 rounded-xs font-mono text-[10px] uppercase border cursor-pointer transition-colors ${
              snapEnabled
                ? 'bg-deep-navy border-deep-navy text-bronze-80 font-semibold'
                : 'bg-white border-light-outline-variant text-light-outline/60'
            }`}
          >
            Snap {snapEnabled ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => setOrthoLock(!orthoLock)}
            aria-pressed={orthoLock}
            className={`px-2 py-1 rounded-xs font-mono text-[10px] uppercase border cursor-pointer transition-colors ${
              orthoLock
                ? 'bg-deep-navy border-deep-navy text-bronze-80 font-semibold'
                : 'bg-white border-light-outline-variant text-light-outline/60'
            }`}
          >
            Ortho
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <select
            aria-label="Active floor"
            value={model.activeFloorId}
            onChange={(e) => setActiveFloor(e.target.value)}
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            {model.floors.map((fl) => (
              <option key={fl.id} value={fl.id}>
                {fl.shortLabel} (+{(fl.elevationMm / 1000).toFixed(1)}m)
              </option>
            ))}
          </select>

          <select
            aria-label="3D Lighting preset"
            value={lightingPreset}
            onChange={(e) => setLightingPreset(e.target.value as LightingPresetId)}
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            <option value="morning">Morning Sun</option>
            <option value="afternoon">Afternoon Sun</option>
            <option value="sunset">Golden Sunset</option>
            <option value="twilight">Architectural Twilight</option>
            <option value="night">Night Interior</option>
          </select>

          <select
            aria-label="3D Render mode"
            value={renderMode}
            onChange={(e) => setRenderMode(e.target.value as ViewportRenderMode)}
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            <option value="material">Material</option>
            <option value="wireframe">Wireframe</option>
            <option value="xray">X-Ray</option>
          </select>

          <button
            type="button"
            onClick={() =>
              setSectionConfig((s) => ({ ...s, enabled: !s.enabled }))
            }
            className={`px-2 py-1 rounded-xs font-mono text-[10px] uppercase border cursor-pointer ${
              sectionConfig.enabled
                ? 'bg-light-primary text-white border-light-primary'
                : 'bg-white text-deep-navy border-light-outline-variant'
            }`}
          >
            Section
          </button>

          <button
            type="button"
            onClick={() => setExploded((v) => !v)}
            className={`px-2 py-1 rounded-xs font-mono text-[10px] uppercase border cursor-pointer ${
              exploded
                ? 'bg-light-primary text-white border-light-primary'
                : 'bg-white text-deep-navy border-light-outline-variant'
            }`}
          >
            Explode
          </button>

          <button
            type="button"
            onClick={() => setSplitPct(50)}
            title="Reset 50/50 split"
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-bronze-40 cursor-pointer"
          >
            {Math.round(splitPct)}/{Math.round(100 - splitPct)}
          </button>
        </div>
      </div>

      {/* Main Split Body + Right Inspector */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div
          ref={splitContainerRef}
          className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-[360px] lg:min-h-0 overflow-hidden relative"
        >
          {/* Left Pane: 2D CAD */}
          <div
            style={{ flexBasis: `${splitPct}%` }}
            className="flex flex-col min-w-0 min-h-[300px] lg:min-h-0 border-b lg:border-b-0 border-light-outline-variant shrink-0 grow-0"
          >
            <div className="px-3 py-1.5 bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-deep-navy font-semibold">
                  2D Drafting Sheet
                </span>
                <span className="font-mono text-[10px] text-light-outline tabular-nums">
                  X {formatLength(cursorMm.x, model.unitMode)} · Y {formatLength(cursorMm.y, model.unitMode)}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent('buildos-2d-view', { detail: { action: 'fit' } }))
                  }
                  className="px-1.5 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] cursor-pointer"
                >
                  Fit
                </button>
                <button
                  type="button"
                  onClick={onInspect2DOnly}
                  className="px-1.5 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] text-bronze-40 hover:border-muted-bronze cursor-pointer"
                >
                  Expand 2D
                </button>
              </div>
            </div>

            <CadCanvas2D
              compact
              onCursorCoordsChange={setCursorMm}
              onInspectIn3D={onInspect3DOnly}
            />
          </div>

          {/* Draggable Horizontal Divider */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize 2D and 3D split panes"
            onPointerDown={() => setIsResizing(true)}
            className={`hidden lg:flex w-2 bg-light-surface-container hover:bg-muted-bronze/40 border-x border-light-outline-variant items-center justify-center cursor-col-resize shrink-0 z-10 select-none ${
              isResizing ? 'bg-muted-bronze/50' : ''
            }`}
          >
            <div className="w-0.5 h-10 bg-muted-bronze rounded-xs" />
          </div>

          {/* Right Pane: Real-time 3D BIM */}
          <div className="flex-1 flex flex-col min-w-0 min-h-[300px] lg:min-h-0 relative bg-light-surface-container-low">
            <div className="px-3 py-1.5 bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[10px] uppercase text-deep-navy font-semibold">
                  Live 3D BIM
                </span>
                <span className="font-mono text-[10px] text-light-outline truncate">
                  {telemetry}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {(['Select', 'Move', 'Rotate', 'Scale'] as const).map((xt) => (
                  <button
                    key={xt}
                    type="button"
                    onClick={() => setXformTool(xt)}
                    className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] border cursor-pointer ${
                      xformTool === xt
                        ? 'bg-deep-navy text-white border-deep-navy'
                        : 'bg-white text-deep-navy border-light-outline-variant'
                    }`}
                  >
                    {xt}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCameraPreset('fit');
                    setCameraSeq((s) => s + 1);
                  }}
                  className="px-1.5 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] cursor-pointer"
                >
                  Fit
                </button>
                <button
                  type="button"
                  onClick={onInspect3DOnly}
                  className="px-1.5 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] text-bronze-40 hover:border-muted-bronze cursor-pointer"
                >
                  Expand 3D
                </button>
              </div>
            </div>

            <div className="flex-1 relative min-h-0">
              <ThreeBIMViewport
                xformTool={xformTool}
                renderMode={renderMode}
                lightingPreset={lightingPreset}
                cameraPreset={cameraPreset}
                cameraCommandSeq={cameraSeq}
                sectionConfig={sectionConfig}
                exploded={exploded}
                onCameraTelemetry={setTelemetry}
              />

              {/* Compact Camera Preset Pill Strip */}
              <div className="absolute bottom-2.5 right-2.5 bg-white border border-light-outline-variant rounded-xs flex items-center overflow-hidden z-10">
                {(
                  [
                    ['perspective', 'Persp'],
                    ['iso', 'Iso'],
                    ['top', 'Top'],
                    ['front', 'Front'],
                    ['eye', 'Eye'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setCameraPreset(id);
                      setCameraSeq((s) => s + 1);
                    }}
                    className={`px-2 py-1 font-mono text-[10px] border-r last:border-r-0 border-light-outline-variant cursor-pointer ${
                      cameraPreset === id
                        ? 'bg-deep-navy text-white'
                        : 'text-deep-navy hover:bg-light-surface-container-low'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Unified Live Inspector */}
        <div className="w-full lg:w-[290px] xl:w-[310px] shrink-0 min-h-0 lg:h-full overflow-hidden">
          <InspectorPanel
            onRequest3DFit={() => {
              setCameraPreset('fit');
              setCameraSeq((s) => s + 1);
            }}
          />
        </div>
      </div>
    </div>
  );
};

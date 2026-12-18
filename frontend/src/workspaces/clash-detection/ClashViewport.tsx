import React, { useState } from 'react';
import {
  Box,
  Compass,
  Eye,
  Focus,
  Layers,
  Maximize2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Ruler,
  Scissors,
  Sparkles,
} from 'lucide-react';
import {
  CameraPresetId,
  DetectedClash,
  MepRouteNetwork,
  ViewportRenderMode,
} from '../../cad/types';
import {
  ProjectedClashMarker,
  SectionCutConfig,
  ThreeBIMViewport,
} from '../../components/ThreeBIMViewport';

export type IsolationScope = 'all' | 'pair' | 'a' | 'b';
export type CompareViewMode = 'original' | 'proposed' | 'split';

interface ClashViewportProps {
  clashes: DetectedClash[];
  activeClash: DetectedClash | null;
  isolationScope: IsolationScope;
  onChangeIsolationScope: (scope: IsolationScope) => void;
  ghostContext: boolean;
  onToggleGhostContext: () => void;
  proposedRoutePreview: MepRouteNetwork | null;
  compareMode: CompareViewMode;
  onChangeCompareMode: (mode: CompareViewMode) => void;
  onSelectClash: (clashId: string) => void;
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}

const CAMERA_PRESETS: { id: CameraPresetId; label: string }[] = [
  { id: 'iso', label: 'Iso' },
  { id: 'top', label: 'Top' },
  { id: 'front', label: 'Front' },
  { id: 'rear', label: 'Rear' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'fit', label: 'Fit' },
  { id: 'reset', label: 'Reset' },
];

export const ClashViewport: React.FC<ClashViewportProps> = ({
  clashes,
  activeClash,
  isolationScope,
  onChangeIsolationScope,
  ghostContext,
  onToggleGhostContext,
  proposedRoutePreview,
  compareMode,
  onChangeCompareMode,
  onSelectClash,
  onRegisterCapture,
}) => {
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('perspective');
  const [cameraSeq, setCameraSeq] = useState(0);
  const [cameraProjection, setCameraProjection] = useState<'perspective' | 'orthographic'>('perspective');
  const [navMode, setNavMode] = useState<'Orbit' | 'Pan'>('Orbit');
  const [renderMode, setRenderMode] = useState<ViewportRenderMode>('material');
  const [exploded, setExploded] = useState(false);
  const [xformTool, setXformTool] = useState<'Select' | 'Measure'>('Select');
  const [measuredMm, setMeasuredMm] = useState<number | null>(null);
  const [zoomCommand, setZoomCommand] = useState({ seq: 0, delta: 0 });
  const [focusClashSeq, setFocusClashSeq] = useState(1);
  const [showPins, setShowPins] = useState(true);
  const [markers, setMarkers] = useState<ProjectedClashMarker[]>([]);
  const [telemetry, setTelemetry] = useState('CAM: PERSP · +42°');
  const [sectionConfig, setSectionConfig] = useState<SectionCutConfig>({
    enabled: false,
    axis: 'horizontal',
    offsetM: 3.2,
  });

  const highlightPair = activeClash
    ? { aId: activeClash.elementAId, bId: activeClash.elementBId }
    : null;

  const isolatedOverrideIds = React.useMemo(() => {
    if (!activeClash || isolationScope === 'all') return null;
    if (isolationScope === 'a') return [activeClash.elementAId];
    if (isolationScope === 'b') return [activeClash.elementBId];
    return [activeClash.elementAId, activeClash.elementBId];
  }, [activeClash, isolationScope]);

  const effectiveProposedRoute =
    proposedRoutePreview && (compareMode === 'proposed' || compareMode === 'split')
      ? proposedRoutePreview
      : null;

  const handleSmartSection = () => {
    if (sectionConfig.enabled) {
      setSectionConfig((s) => ({ ...s, enabled: false }));
      return;
    }
    const offsetM = activeClash
      ? Number(((activeClash.centerMm.z + 320) / 1000).toFixed(2))
      : 3.2;
    setSectionConfig({
      enabled: true,
      axis: 'horizontal',
      offsetM,
    });
  };

  const triggerPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    setCameraSeq((s) => s + 1);
  };

  const visibleMarkers = showPins
    ? markers.filter((m) => m.visible && m.status !== 'Resolved' && m.status !== 'Approved')
    : [];

  return (
    <main className="flex-1 flex flex-col bg-light-surface relative overflow-hidden min-w-0">
      {/* Poised Single-Row 3D Control Ribbon */}
      <div className="px-3 py-1.5 bg-white border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            aria-label="Camera preset"
            value={cameraPreset}
            onChange={(e) => triggerPreset(e.target.value as CameraPresetId)}
            className="h-7 px-2 text-[10px] font-mono uppercase rounded-xs border border-light-outline-variant bg-soft-stone text-deep-navy focus:outline-none cursor-pointer"
          >
            <option value="perspective">View: Perspective</option>
            {CAMERA_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                View: {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() =>
              setCameraProjection((p) => (p === 'perspective' ? 'orthographic' : 'perspective'))
            }
            className="h-7 px-2 text-[10px] font-mono rounded-xs border border-light-outline-variant bg-white text-deep-navy hover:border-muted-bronze cursor-pointer"
          >
            {cameraProjection === 'perspective' ? 'Persp' : 'Ortho'}
          </button>

          <button
            type="button"
            onClick={() => setNavMode((m) => (m === 'Orbit' ? 'Pan' : 'Orbit'))}
            className={`h-7 px-2 text-[10px] font-body rounded-xs border flex items-center gap-1 cursor-pointer ${
              navMode === 'Pan'
                ? 'bg-muted-bronze text-deep-navy border-muted-bronze font-medium'
                : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
            }`}
          >
            <Move className="w-3 h-3" /> {navMode}
          </button>

          <span className="w-px h-4 bg-light-outline-variant mx-0.5" />

          <button
            type="button"
            onClick={() => setExploded((v) => !v)}
            className={`h-7 px-2 text-[10px] font-body rounded-xs border flex items-center gap-1 cursor-pointer ${
              exploded
                ? 'bg-deep-navy text-white border-deep-navy'
                : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
            }`}
          >
            <Layers className="w-3 h-3" /> Explode
          </button>

          <button
            type="button"
            onClick={() => {
              setXformTool((t) => (t === 'Measure' ? 'Select' : 'Measure'));
              setMeasuredMm(null);
            }}
            className={`h-7 px-2 text-[10px] font-body rounded-xs border flex items-center gap-1 cursor-pointer ${
              xformTool === 'Measure'
                ? 'bg-muted-bronze text-deep-navy border-muted-bronze font-medium'
                : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
            }`}
          >
            <Ruler className="w-3 h-3" /> Measure
          </button>

          <button
            type="button"
            onClick={handleSmartSection}
            className={`h-7 px-2 text-[10px] font-body rounded-xs border flex items-center gap-1 cursor-pointer ${
              sectionConfig.enabled
                ? 'bg-deep-navy text-white border-deep-navy'
                : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
            }`}
            title="Auto-slice building geometry right at active clash elevation"
          >
            <Scissors className="w-3 h-3" /> Section
          </button>
        </div>

        {/* Isolation & Display Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center border border-light-outline-variant rounded-xs overflow-hidden bg-soft-stone">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'pair', label: 'Pair' },
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={opt.id !== 'all' && !activeClash}
                onClick={() => onChangeIsolationScope(opt.id)}
                className={`h-7 px-2 text-[10px] font-mono uppercase disabled:opacity-40 cursor-pointer ${
                  isolationScope === opt.id
                    ? 'bg-deep-navy text-white'
                    : 'text-deep-navy hover:bg-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleGhostContext}
            className={`h-7 px-2 text-[10px] font-body rounded-xs border flex items-center gap-1 cursor-pointer ${
              ghostContext
                ? 'bg-deep-navy text-white border-deep-navy'
                : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
            }`}
            title="Make non-clashing building elements translucent"
          >
            <Eye className="w-3 h-3" /> Ghost
          </button>

          <button
            type="button"
            onClick={() => setShowPins((v) => !v)}
            className={`h-7 px-2 text-[10px] font-mono rounded-xs border cursor-pointer ${
              showPins
                ? 'bg-ivory-95 text-bronze-30 border-muted-bronze'
                : 'bg-white text-deep-navy border-light-outline-variant'
            }`}
          >
            Pins
          </button>

          <select
            aria-label="3D Render Mode"
            value={renderMode}
            onChange={(e) => setRenderMode(e.target.value as ViewportRenderMode)}
            className="h-7 px-2 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy cursor-pointer"
          >
            <option value="material">PBR</option>
            <option value="shaded">Shaded</option>
            <option value="xray">X-Ray</option>
            <option value="wireframe">Wireframe</option>
          </select>
        </div>
      </div>

      {/* Section Cut & Proposed Route Banner */}
      {(sectionConfig.enabled || proposedRoutePreview || measuredMm !== null) && (
        <div className="px-3 py-1.5 bg-deep-navy text-white flex flex-wrap items-center justify-between gap-3 text-[10px] z-20 border-b border-white/10">
          {sectionConfig.enabled && (
            <div className="flex items-center gap-2">
              <Scissors className="w-3.5 h-3.5 text-muted-bronze" />
              <span className="font-mono uppercase">Section Cut:</span>
              <select
                value={sectionConfig.axis}
                onChange={(e) =>
                  setSectionConfig((s) => ({
                    ...s,
                    axis: e.target.value as 'horizontal' | 'vertical',
                  }))
                }
                className="bg-white/10 border border-white/25 rounded-[2px] px-1.5 py-0.5 text-[10px]"
              >
                <option value="horizontal" className="text-deep-navy">
                  Horizontal (Z)
                </option>
                <option value="vertical" className="text-deep-navy">
                  Vertical (X)
                </option>
              </select>
              <input
                type="range"
                min={-1}
                max={8}
                step={0.05}
                value={sectionConfig.offsetM}
                onChange={(e) =>
                  setSectionConfig((s) => ({ ...s, offsetM: Number(e.target.value) }))
                }
                className="w-32 accent-muted-bronze"
              />
              <span className="font-mono text-warm-ivory">
                {Math.round(sectionConfig.offsetM * 1000)} mm
              </span>
            </div>
          )}

          {proposedRoutePreview && (
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-medium text-emerald-300">
                Resolution Preview Active:
              </span>
              <div className="flex border border-white/25 rounded-[2px] overflow-hidden">
                {(
                  [
                    { id: 'original', label: 'Original Only' },
                    { id: 'split', label: 'Original + Proposed' },
                    { id: 'proposed', label: 'Proposed Focus' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onChangeCompareMode(m.id)}
                    className={`px-2 py-0.5 text-[10px] ${
                      compareMode === m.id
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'bg-transparent text-warm-ivory hover:bg-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {xformTool === 'Measure' && (
            <div className="font-mono text-warm-ivory">
              {measuredMm !== null
                ? `3D Point-to-Point Distance: ${measuredMm} mm (${(measuredMm / 1000).toFixed(3)} m)`
                : 'Click 2 points in 3D geometry to measure distance'}
            </div>
          )}
        </div>
      )}

      {/* Interactive Three.js BIM Viewport */}
      <div className="flex-1 relative overflow-hidden">
        <ThreeBIMViewport
          xformTool={xformTool}
          renderMode={renderMode}
          cameraProjection={cameraProjection}
          cameraPreset={cameraPreset}
          cameraCommandSeq={cameraSeq}
          sectionConfig={sectionConfig}
          exploded={exploded}
          navMode={navMode}
          zoomCommand={zoomCommand}
          showClashes
          focusClashId={activeClash?.id || null}
          focusClashSeq={focusClashSeq}
          highlightPair={highlightPair}
          ghostNonHighlighted={ghostContext}
          isolatedOverrideIds={isolatedOverrideIds}
          proposedRoutePreview={effectiveProposedRoute}
          projectedClashes={clashes}
          onProjectedClashMarkers={setMarkers}
          onSelectClash={(cid) => {
            onSelectClash(cid);
            setFocusClashSeq((s) => s + 1);
          }}
          onCameraTelemetry={setTelemetry}
          onMeasureDistanceMm={setMeasuredMm}
          onRegisterCapture={onRegisterCapture}
        />

        {/* Real 3D-Projected Clash Markers (No static image percentages) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {visibleMarkers.map((m) => {
            const isSelected = m.id === activeClash?.id;
            const pinBg =
              m.severityTier === 'Critical' || m.severity === 'Hard Clash'
                ? 'bg-[#DC2626] border-white'
                : m.severityTier === 'Major'
                  ? 'bg-[#EA580C] border-white'
                  : 'bg-[#D97706] border-white';
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onSelectClash(m.id);
                  setFocusClashSeq((s) => s + 1);
                }}
                style={{
                  transform: `translate(${m.x}px, ${m.y}px) translate(-50%, -100%)`,
                }}
                className={`pointer-events-auto absolute top-0 left-0 px-1.5 py-0.5 rounded-[2px] border text-[10px] font-mono font-bold text-white shadow-sm flex items-center gap-1 transition-transform ${pinBg} ${
                  isSelected ? 'ring-2 ring-deep-navy scale-110 z-20' : 'opacity-90 hover:opacity-100'
                }`}
              >
                <span className="w-1.5 h-1.5 bg-white rounded-full" />
                {m.code}
              </button>
            );
          })}
        </div>

        {/* Highlight Legend & Active Clash HUD (solid background, no backdrop-blur over WebGL) */}
        {activeClash && (
          <div className="absolute top-3 left-3 bg-[#172A35]/95 text-white border border-white/15 rounded-[2px] px-3 py-2 shadow-sm max-w-xs z-20">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-mono font-bold text-muted-bronze">
                {activeClash.code} · {activeClash.severity}
              </span>
              <button
                onClick={() => setFocusClashSeq((s) => s + 1)}
                className="flex items-center gap-1 px-1.5 py-0.5 bg-white/10 hover:bg-white/20 rounded-[2px] text-[10px]"
              >
                <Focus className="w-3 h-3" /> Zoom Clash
              </button>
            </div>
            <div className="mt-1 space-y-0.5 text-[10px]">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#DC2626] rounded-[1px] shrink-0" />
                <span className="truncate">
                  A: {activeClash.elementAName} ({activeClash.disciplineA})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#0284C7] rounded-[1px] shrink-0" />
                <span className="truncate">
                  B: {activeClash.elementBName} ({activeClash.disciplineB})
                </span>
              </div>
              {effectiveProposedRoute && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#10B981] rounded-[1px] shrink-0" />
                  <span className="truncate text-emerald-300">
                    Proposed Clean Route Overlay
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bottom-Right Zoom & Telemetry Controls */}
        <div className="absolute bottom-3 right-3 flex items-center gap-1.5 z-20">
          <div className="px-2.5 py-1 bg-[#172A35]/95 text-warm-ivory border border-white/15 rounded-[2px] text-[10px] font-mono flex items-center gap-1.5">
            <Compass className="w-3 h-3 text-muted-bronze" />
            <span>{telemetry}</span>
          </div>
          <div className="flex items-center bg-[#172A35]/95 border border-white/15 rounded-[2px] overflow-hidden text-white">
            <button
              aria-label="Zoom In"
              onClick={() => setZoomCommand((z) => ({ seq: z.seq + 1, delta: 1 }))}
              className="p-1.5 hover:bg-white/10"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              aria-label="Zoom Out"
              onClick={() => setZoomCommand((z) => ({ seq: z.seq + 1, delta: -1 }))}
              className="p-1.5 hover:bg-white/10 border-l border-white/15"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              aria-label="Fit All"
              onClick={() => triggerPreset('fit')}
              className="p-1.5 hover:bg-white/10 border-l border-white/15"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              aria-label="Reset Camera"
              onClick={() => triggerPreset('reset')}
              className="p-1.5 hover:bg-white/10 border-l border-white/15"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Live 3D Coordinate Footer */}
      <div className="px-3 py-1 bg-white border-t border-[#C6BDB0] flex items-center justify-between text-[10px] font-mono text-charcoal/70">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <Box className="w-3 h-3 text-muted-bronze" />
            Real-Time 3D WebGL Coordination
          </span>
          {activeClash && (
            <span>
              Centroid: ({Math.round(activeClash.centerMm.x)},{' '}
              {Math.round(activeClash.centerMm.y)},{' '}
              {Math.round(activeClash.centerMm.z)}) mm
            </span>
          )}
        </div>
        <span>
          {activeClash
            ? `Overlap: ${activeClash.overlapVolumeCm3 ?? 0} cm³ · Gap: ${Math.round(
                activeClash.clearanceMm
              )} mm`
            : 'Click any 3D clash box or pin to inspect'}
        </span>
      </div>
    </main>
  );
};

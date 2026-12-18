import React, { useMemo, useState } from 'react';
import type {
  CameraPresetId,
  CanonicalBuildingModel,
  DisciplineId,
} from '../../cad/types';
import type {
  BimRevisionSnapshot,
  ComparisonColorConfig,
  RevisionDiffResult,
} from '../../engines/version-control/types';
import { ThreeBIMViewport } from '../ThreeBIMViewport';
import { PlanDiff2DViewport } from './PlanDiff2DViewport';

export type ComparisonViewMode =
  | 'overlay-3d'
  | 'side-by-side-3d'
  | 'overlay-2d'
  | 'side-by-side-2d';

interface ModelComparisonProps {
  baseRevision: BimRevisionSnapshot;
  targetRevision: BimRevisionSnapshot;
  diff: RevisionDiffResult;
  colors: ComparisonColorConfig;
  onUpdateColors: (patch: Partial<ComparisonColorConfig>) => void;
  selectedComponentId: string | null;
  onSelectComponent: (id: string) => void;
  focusElementRequest: { id: string; seq: number } | null;
  onFocusElement: (id: string) => void;
  disciplineFilter: 'All' | DisciplineId;
  onDisciplineFilterChange: (d: 'All' | DisciplineId) => void;
  componentOnly: boolean;
  onComponentOnlyChange: (v: boolean) => void;
}

const DISCIPLINE_OPTIONS: Array<'All' | DisciplineId> = [
  'All',
  'Architecture',
  'Structural',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Interior',
];

function buildOverlayCompositeModel(
  baseModel: CanonicalBuildingModel,
  targetModel: CanonicalBuildingModel,
  diff: RevisionDiffResult
): CanonicalBuildingModel {
  const removedIds = new Set(
    diff.componentChanges.filter((c) => c.changeKind === 'removed').map((c) => c.id)
  );
  if (removedIds.size === 0) return targetModel;

  const extraWalls = baseModel.walls.filter((w) => removedIds.has(w.id));
  const extraOpenings = baseModel.openings.filter((o) => removedIds.has(o.id));
  const extraObjects = baseModel.objects.filter((o) => removedIds.has(o.id));
  const extraRoutes = (baseModel.routes || []).filter((r) => removedIds.has(r.id));

  return {
    ...targetModel,
    walls: [...targetModel.walls, ...extraWalls],
    openings: [...targetModel.openings, ...extraOpenings],
    objects: [...targetModel.objects, ...extraObjects],
    routes: [...(targetModel.routes || []), ...extraRoutes],
  };
}

export const ModelComparison: React.FC<ModelComparisonProps> = ({
  baseRevision,
  targetRevision,
  diff,
  colors,
  onUpdateColors,
  selectedComponentId,
  onSelectComponent,
  focusElementRequest,
  onFocusElement,
  disciplineFilter,
  onDisciplineFilterChange,
  componentOnly,
  onComponentOnlyChange,
}) => {
  const [viewMode, setViewMode] = useState<ComparisonViewMode>('overlay-3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('perspective');
  const [cameraSeq, setCameraSeq] = useState(0);
  const [showLegendConfig, setShowLegendConfig] = useState(false);

  const floors =
    targetRevision.model.floors.length > 0
      ? targetRevision.model.floors
      : baseRevision.model.floors;
  const [activeFloorId, setActiveFloorId] = useState<string>(floors[0]?.id || 'fl-1');

  const overlayModel = useMemo(
    () => buildOverlayCompositeModel(baseRevision.model, targetRevision.model, diff),
    [baseRevision.model, targetRevision.model, diff]
  );

  // Build color map per component ID for 3D WebGL highlighting
  const { targetColorMap, baseColorMap, isolatedIds } = useMemo(() => {
    const tMap: Record<string, string> = {};
    const bMap: Record<string, string> = {};
    const changedSet = new Set<string>();

    for (const c of diff.componentChanges) {
      if (disciplineFilter !== 'All' && c.discipline !== disciplineFilter) continue;
      changedSet.add(c.id);
      if (c.changeKind === 'added') {
        tMap[c.id] = colors.added;
      } else if (c.changeKind === 'removed') {
        bMap[c.id] = colors.removed;
        tMap[c.id] = colors.removed;
      } else {
        bMap[c.id] = colors.modified;
        tMap[c.id] = colors.modified;
      }
    }

    for (const r of diff.relationshipChanges) {
      if (disciplineFilter !== 'All' && r.discipline !== disciplineFilter) continue;
      if (r.kind === 'system-connection' || r.kind === 'mep-route') {
        for (const id of r.affectedIds) {
          changedSet.add(id);
          if (!tMap[id]) tMap[id] = colors.changedConnection;
          if (!bMap[id]) bMap[id] = colors.changedConnection;
        }
      }
    }

    const iso =
      componentOnly && changedSet.size > 0 ? Array.from(changedSet) : null;

    return { targetColorMap: tMap, baseColorMap: bMap, isolatedIds: iso };
  }, [diff, colors, disciplineFilter, componentOnly]);

  const is3D = viewMode === 'overlay-3d' || viewMode === 'side-by-side-3d';

  return (
    <div className="flex flex-col h-full min-h-[440px] bg-white border border-light-outline-variant rounded-xs overflow-hidden">
      {/* Toolbar */}
      <div className="px-3 py-2.5 bg-ivory-95/50 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden bg-white">
          {(
            [
              { id: 'overlay-3d', label: 'Overlay 3D', icon: 'view_in_ar' },
              { id: 'side-by-side-3d', label: 'Split 3D', icon: 'splitscreen' },
              { id: 'overlay-2d', label: 'Overlay 2D', icon: 'layers' },
              { id: 'side-by-side-2d', label: 'Split 2D', icon: 'grid_view' },
            ] as Array<{ id: ComparisonViewMode; label: string; icon: string }>
          ).map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`px-2.5 py-1 font-mono text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer transition-colors ${
                idx > 0 ? 'border-l border-light-outline-variant' : ''
              } ${
                viewMode === tab.id
                  ? 'bg-deep-navy text-warm-ivory font-medium'
                  : 'bg-white text-charcoal hover:bg-soft-stone'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!is3D && (
            <select
              value={activeFloorId}
              onChange={(e) => setActiveFloorId(e.target.value)}
              aria-label="Comparison Floor"
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
            >
              {floors.map((fl) => (
                <option key={fl.id} value={fl.id}>
                  {fl.shortLabel}
                </option>
              ))}
            </select>
          )}

          <select
            value={disciplineFilter}
            onChange={(e) => onDisciplineFilterChange(e.target.value as 'All' | DisciplineId)}
            aria-label="Filter comparison by discipline"
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            {DISCIPLINE_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d === 'All' ? 'All Disciplines' : d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onComponentOnlyChange(!componentOnly)}
            className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
              componentOnly
                ? 'bg-muted-bronze text-deep-navy border-muted-bronze font-semibold'
                : 'bg-white text-charcoal border-light-outline-variant hover:bg-ivory-95'
            }`}
            title="Isolate changed components only"
          >
            Changed Only
          </button>

          {is3D && (
            <div className="flex items-center gap-1 border-l border-light-outline-variant pl-1.5">
              <select
                value={cameraPreset}
                onChange={(e) => {
                  setCameraPreset(e.target.value as CameraPresetId);
                  setCameraSeq((s) => s + 1);
                }}
                aria-label="Camera preset"
                className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
              >
                <option value="perspective">View: Persp</option>
                <option value="iso">View: Iso</option>
                <option value="top">View: Top</option>
              </select>
              {selectedComponentId && (
                <button
                  type="button"
                  onClick={() => onFocusElement(selectedComponentId)}
                  className="px-2 py-1 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase hover:bg-navy-20 cursor-pointer inline-flex items-center gap-0.5"
                >
                  <span className="material-symbols-outlined text-[12px]">center_focus_strong</span>
                  Focus
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowLegendConfig((v) => !v)}
            className={`px-2 py-1 border rounded-xs font-mono text-[10px] uppercase cursor-pointer transition-colors ${
              showLegendConfig
                ? 'bg-deep-navy text-warm-ivory border-deep-navy'
                : 'bg-white border-light-outline-variant text-charcoal hover:bg-ivory-95'
            }`}
            title="Customize comparison colors"
          >
            Colors
          </button>
        </div>
      </div>

      {/* Configurable Color Legend Bar */}
      <div className="px-3 py-1.5 bg-soft-stone/70 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-deep-navy">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: colors.added }} />
            Added ({diff.summary.addedCount})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: colors.removed }} />
            Removed ({diff.summary.removedCount})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: colors.modified }} />
            Modified / Moved ({diff.summary.modifiedCount + diff.summary.movedCount})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: colors.changedConnection }} />
            Connections ({diff.summary.relationshipCount})
          </span>
          <span className="inline-flex items-center gap-1.5 text-charcoal/70">
            <span className="w-2.5 h-2.5 rounded-xs inline-block border border-light-outline-variant" style={{ backgroundColor: colors.unchanged }} />
            Unchanged
          </span>
        </div>
        <span className="font-mono text-[10px] text-bronze-30 tabular-nums">
          {baseRevision.revisionLabel} → {targetRevision.revisionLabel}
        </span>
      </div>

      {showLegendConfig && (
        <div className="px-3 py-2 bg-soft-stone border-b border-light-outline-variant flex flex-wrap items-center gap-4 text-[11px] font-mono shrink-0">
          {(
            [
              { key: 'added', label: 'Added' },
              { key: 'removed', label: 'Removed' },
              { key: 'modified', label: 'Modified' },
              { key: 'changedConnection', label: 'Connections' },
              { key: 'unchanged', label: 'Unchanged' },
            ] as Array<{ key: keyof ComparisonColorConfig; label: string }>
          ).map((item) => (
            <label key={item.key} className="inline-flex items-center gap-1.5 cursor-pointer text-deep-navy">
              <input
                type="color"
                value={colors[item.key]}
                onChange={(e) => onUpdateColors({ [item.key]: e.target.value })}
                className="w-5 h-5 border border-light-outline-variant rounded-xs cursor-pointer bg-transparent"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      )}

      {/* Viewport Area */}
      <div className="flex-1 min-h-[320px] p-2 bg-soft-stone/50">
        {viewMode === 'overlay-3d' && (
          <div className="relative h-full min-h-[320px] border border-light-outline-variant rounded-xs overflow-hidden bg-soft-stone">
            <ThreeBIMViewport
              readOnly
              compact
              modelOverride={overlayModel}
              componentColorMap={targetColorMap}
              ghostUncolored={!componentOnly}
              isolatedOverrideIds={isolatedIds}
              selectedId={selectedComponentId || ''}
              onSelect={(id) => id && onSelectComponent(id)}
              cameraPreset={cameraPreset}
              cameraCommandSeq={cameraSeq}
              focusElementRequest={focusElementRequest}
            />
            <div className="pointer-events-none absolute top-2 left-2 bg-white/95 border border-light-outline-variant px-2.5 py-1 rounded-xs font-mono text-[10px] text-deep-navy">
              3D OVERLAY DIFF · {baseRevision.revisionLabel} (GHOSTED REMOVALS) + {targetRevision.revisionLabel}
            </div>
          </div>
        )}

        {viewMode === 'side-by-side-3d' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 h-full min-h-[320px]">
            <div className="relative h-full min-h-[300px] border border-light-outline-variant rounded-xs overflow-hidden bg-soft-stone">
              <ThreeBIMViewport
                readOnly
                compact
                modelOverride={baseRevision.model}
                componentColorMap={baseColorMap}
                ghostUncolored={!componentOnly}
                isolatedOverrideIds={isolatedIds}
                selectedId={selectedComponentId || ''}
                onSelect={(id) => id && onSelectComponent(id)}
                cameraPreset={cameraPreset}
                cameraCommandSeq={cameraSeq}
                focusElementRequest={focusElementRequest}
              />
              <div className="pointer-events-none absolute top-2 left-2 bg-white/95 border border-light-outline-variant px-2 py-0.5 rounded-xs font-mono text-[10px] text-deep-navy">
                A · BASELINE · {baseRevision.revisionLabel}
              </div>
            </div>
            <div className="relative h-full min-h-[300px] border border-light-outline-variant rounded-xs overflow-hidden bg-soft-stone">
              <ThreeBIMViewport
                readOnly
                compact
                modelOverride={targetRevision.model}
                componentColorMap={targetColorMap}
                ghostUncolored={!componentOnly}
                isolatedOverrideIds={isolatedIds}
                selectedId={selectedComponentId || ''}
                onSelect={(id) => id && onSelectComponent(id)}
                cameraPreset={cameraPreset}
                cameraCommandSeq={cameraSeq}
                focusElementRequest={focusElementRequest}
              />
              <div className="pointer-events-none absolute top-2 left-2 bg-deep-navy/95 text-warm-ivory px-2 py-0.5 rounded-xs font-mono text-[10px]">
                B · TARGET · {targetRevision.revisionLabel}
              </div>
            </div>
          </div>
        )}

        {(viewMode === 'overlay-2d' || viewMode === 'side-by-side-2d') && (
          <div className="h-full min-h-[320px]">
            <PlanDiff2DViewport
              baseModel={baseRevision.model}
              targetModel={targetRevision.model}
              diff={diff}
              mode={viewMode === 'overlay-2d' ? 'overlay' : 'side-by-side'}
              floorId={activeFloorId}
              disciplineFilter={disciplineFilter}
              componentOnly={componentOnly}
              colors={colors}
              selectedComponentId={selectedComponentId}
              onSelectComponent={onSelectComponent}
            />
          </div>
        )}
      </div>
    </div>
  );
};

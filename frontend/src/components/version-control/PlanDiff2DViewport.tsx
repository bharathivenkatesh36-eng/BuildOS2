import React, { useMemo, useState } from 'react';
import { getOpeningWorldPose, wallCornersMm } from '../../cad/geometry';
import type { CanonicalBuildingModel } from '../../cad/types';
import type { ComparisonColorConfig, RevisionDiffResult } from '../../engines/version-control/types';

interface PlanDiff2DViewportProps {
  baseModel: CanonicalBuildingModel;
  targetModel: CanonicalBuildingModel;
  diff: RevisionDiffResult;
  mode: 'side-by-side' | 'overlay';
  floorId: string;
  disciplineFilter: string;
  componentOnly: boolean;
  colors: ComparisonColorConfig;
  selectedComponentId: string | null;
  onSelectComponent: (id: string) => void;
}

function getObjectStroke(
  id: string,
  statusMap: Map<string, 'added' | 'removed' | 'modified' | 'moved' | 'connection'>,
  colors: ComparisonColorConfig,
  fallback = '#475569'
): { color: string; opacity: number; dashed: boolean } {
  const st = statusMap.get(id);
  if (st === 'added') return { color: colors.added, opacity: 1, dashed: false };
  if (st === 'removed') return { color: colors.removed, opacity: 0.9, dashed: true };
  if (st === 'modified' || st === 'moved') return { color: colors.modified, opacity: 1, dashed: false };
  if (st === 'connection') return { color: colors.changedConnection, opacity: 1, dashed: false };
  return { color: fallback, opacity: 0.35, dashed: false };
}

const SinglePlanSvg: React.FC<{
  model: CanonicalBuildingModel;
  overlayRemovedFrom?: CanonicalBuildingModel;
  floorId: string;
  statusMap: Map<string, 'added' | 'removed' | 'modified' | 'moved' | 'connection'>;
  colors: ComparisonColorConfig;
  disciplineFilter: string;
  componentOnly: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  title: string;
}> = ({
  model,
  overlayRemovedFrom,
  floorId,
  statusMap,
  colors,
  disciplineFilter,
  componentOnly,
  selectedId,
  onSelect,
  title,
}) => {
  const [zoom, setZoom] = useState(1);

  const bounds = useMemo(() => {
    let minX = -600;
    let minY = -600;
    let maxX = 16000;
    let maxY = 10800;
    for (const w of model.walls.filter((x) => x.floorId === floorId)) {
      minX = Math.min(minX, w.startMm.x - 1000, w.endMm.x - 1000);
      minY = Math.min(minY, w.startMm.y - 1000, w.endMm.y - 1000);
      maxX = Math.max(maxX, w.startMm.x + 1000, w.endMm.x + 1000);
      maxY = Math.max(maxY, w.startMm.y + 1000, w.endMm.y + 1000);
    }
    const w = Math.max(8000, maxX - minX);
    const h = Math.max(6000, maxY - minY);
    const cx = minX + w / 2;
    const cy = minY + h / 2;
    const zw = w / zoom;
    const zh = h / zoom;
    return `${cx - zw / 2} ${cy - zh / 2} ${zw} ${zh}`;
  }, [model.walls, floorId, zoom]);

  const shouldDraw = (id: string, disc?: string) => {
    if (disciplineFilter !== 'All' && disc && disc !== disciplineFilter) return false;
    if (componentOnly && !statusMap.has(id)) return false;
    return true;
  };

  const floorWalls = model.walls.filter((w) => w.floorId === floorId && w.visible);
  const floorOpenings = model.openings.filter((o) => o.floorId === floorId && o.visible);
  const floorRooms = model.rooms.filter((r) => r.floorId === floorId && r.visible);
  const floorObjects = model.objects.filter((o) => o.floorId === floorId && o.visible);
  const floorRoutes = (model.routes || []).filter((r) => r.floorId === floorId && r.visible);

  const removedWalls = overlayRemovedFrom
    ? overlayRemovedFrom.walls.filter(
        (w) => w.floorId === floorId && statusMap.get(w.id) === 'removed'
      )
    : [];
  const removedObjects = overlayRemovedFrom
    ? overlayRemovedFrom.objects.filter(
        (o) => o.floorId === floorId && statusMap.get(o.id) === 'removed'
      )
    : [];
  const removedRoutes = overlayRemovedFrom
    ? (overlayRemovedFrom.routes || []).filter(
        (r) => r.floorId === floorId && statusMap.get(r.id) === 'removed'
      )
    : [];

  return (
    <div className="relative w-full h-full bg-white border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
      <div className="px-2.5 py-1 bg-soft-stone border-b border-light-outline-variant flex items-center justify-between gap-2 shrink-0">
        <span className="font-mono text-[10px] uppercase tracking-wider text-deep-navy truncate">
          {title}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.2) * 10) / 10))}
            className="w-5 h-5 border border-light-outline-variant bg-white rounded-xs font-mono text-[11px] text-deep-navy hover:bg-ivory-95 cursor-pointer"
            title="Zoom Out"
          >
            -
          </button>
          <span className="font-mono text-[10px] text-charcoal tabular-nums w-9 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.6, Math.round((z + 0.2) * 10) / 10))}
            className="w-5 h-5 border border-light-outline-variant bg-white rounded-xs font-mono text-[11px] text-deep-navy hover:bg-ivory-95 cursor-pointer"
            title="Zoom In"
          >
            +
          </button>
        </div>
      </div>

      <svg
        viewBox={bounds}
        className="w-full h-full flex-1 bg-soft-stone/40 select-none"
        role="img"
        aria-label={`2D Architectural Diff Plan - ${title}`}
      >
        {/* Structural Grid Axes */}
        {(model.gridAxes || []).map((ax) =>
          ax.orientation === 'X' ? (
            <g key={ax.id}>
              <line
                x1={ax.coordMm}
                y1={-500}
                x2={ax.coordMm}
                y2={10500}
                stroke="#CBD5E1"
                strokeWidth={18}
                strokeDasharray="160 120"
              />
              <text
                x={ax.coordMm}
                y={-220}
                textAnchor="middle"
                fontSize={220}
                fill="#64748B"
                fontFamily="monospace"
              >
                {ax.label}
              </text>
            </g>
          ) : (
            <g key={ax.id}>
              <line
                x1={-500}
                y1={ax.coordMm}
                x2={15600}
                y2={ax.coordMm}
                stroke="#CBD5E1"
                strokeWidth={18}
                strokeDasharray="160 120"
              />
              <text
                x={-300}
                y={ax.coordMm + 70}
                textAnchor="middle"
                fontSize={220}
                fill="#64748B"
                fontFamily="monospace"
              >
                {ax.label}
              </text>
            </g>
          )
        )}

        {/* Rooms */}
        {floorRooms.map((rm) => {
          if (!shouldDraw(rm.id, 'Architecture')) return null;
          const st = getObjectStroke(rm.id, statusMap, colors, colors.unchanged);
          const isSel = selectedId === rm.id;
          return (
            <polygon
              key={rm.id}
              points={rm.polygonMm.map((p) => `${p.x},${p.y}`).join(' ')}
              fill={statusMap.has(rm.id) ? st.color : '#EAE4D8'}
              fillOpacity={statusMap.has(rm.id) ? 0.22 : 0.28}
              stroke={isSel ? '#172A35' : st.color}
              strokeWidth={isSel ? 55 : 22}
              className="cursor-pointer"
              onClick={() => onSelect(rm.id)}
            />
          );
        })}

        {/* Removed Ghost Walls (Overlay Mode) */}
        {removedWalls.map((w) => {
          if (!shouldDraw(w.id, w.discipline || 'Architecture')) return null;
          const pts = wallCornersMm(w).map((p) => `${p.x},${p.y}`).join(' ');
          return (
            <polygon
              key={`rem-${w.id}`}
              points={pts}
              fill={colors.removed}
              fillOpacity={0.28}
              stroke={colors.removed}
              strokeWidth={45}
              strokeDasharray="140 90"
              className="cursor-pointer"
              onClick={() => onSelect(w.id)}
            />
          );
        })}

        {/* Current / Model Walls */}
        {floorWalls.map((w) => {
          if (!shouldDraw(w.id, w.discipline || 'Architecture')) return null;
          const pts = wallCornersMm(w).map((p) => `${p.x},${p.y}`).join(' ');
          const st = getObjectStroke(w.id, statusMap, colors, colors.unchanged);
          const isSel = selectedId === w.id;
          return (
            <g key={w.id} className="cursor-pointer" onClick={() => onSelect(w.id)}>
              <polygon
                points={pts}
                fill={statusMap.has(w.id) ? st.color : '#FFFFFF'}
                fillOpacity={statusMap.has(w.id) ? 0.35 : st.opacity}
                stroke={isSel ? '#172A35' : st.color}
                strokeWidth={isSel ? 75 : statusMap.has(w.id) ? 48 : 28}
                strokeDasharray={st.dashed ? '120 80' : undefined}
              />
            </g>
          );
        })}

        {/* Openings */}
        {floorOpenings.map((op) => {
          const wall = model.walls.find((w) => w.id === op.hostWallId);
          if (!wall || !shouldDraw(op.id, op.discipline || 'Architecture')) return null;
          const pose = getOpeningWorldPose(op, wall);
          const st = getObjectStroke(op.id, statusMap, colors, '#64748B');
          const isSel = selectedId === op.id;
          return (
            <line
              key={op.id}
              x1={pose.startMm.x}
              y1={pose.startMm.y}
              x2={pose.endMm.x}
              y2={pose.endMm.y}
              stroke={isSel ? '#172A35' : st.color}
              strokeWidth={isSel ? 130 : 95}
              strokeOpacity={st.opacity}
              className="cursor-pointer"
              onClick={() => onSelect(op.id)}
            />
          );
        })}

        {/* Removed Ghost Objects (Overlay Mode) */}
        {removedObjects.map((o) => {
          if (!shouldDraw(o.id, o.discipline)) return null;
          return (
            <rect
              key={`rem-obj-${o.id}`}
              x={o.xMm - o.widthMm / 2}
              y={o.yMm - o.depthMm / 2}
              width={o.widthMm}
              height={o.depthMm}
              fill={colors.removed}
              fillOpacity={0.22}
              stroke={colors.removed}
              strokeWidth={45}
              strokeDasharray="110 80"
              transform={`rotate(${o.rotationDeg}, ${o.xMm}, ${o.yMm})`}
              className="cursor-pointer"
              onClick={() => onSelect(o.id)}
            />
          );
        })}

        {/* Objects */}
        {floorObjects.map((o) => {
          if (!shouldDraw(o.id, o.discipline)) return null;
          const st = getObjectStroke(o.id, statusMap, colors, colors.unchanged);
          const isSel = selectedId === o.id;
          return (
            <g
              key={o.id}
              transform={`rotate(${o.rotationDeg}, ${o.xMm}, ${o.yMm})`}
              className="cursor-pointer"
              onClick={() => onSelect(o.id)}
            >
              <rect
                x={o.xMm - o.widthMm / 2}
                y={o.yMm - o.depthMm / 2}
                width={o.widthMm}
                height={o.depthMm}
                fill={statusMap.has(o.id) ? st.color : '#E2E8F0'}
                fillOpacity={statusMap.has(o.id) ? 0.35 : st.opacity}
                stroke={isSel ? '#172A35' : st.color}
                strokeWidth={isSel ? 68 : statusMap.has(o.id) ? 44 : 22}
              />
              {statusMap.has(o.id) && (
                <text
                  x={o.xMm}
                  y={o.yMm + 60}
                  textAnchor="middle"
                  fontSize={190}
                  fontWeight={700}
                  fill="#172A35"
                  fontFamily="monospace"
                >
                  {o.code}
                </text>
              )}
            </g>
          );
        })}

        {/* Removed Ghost MEP Routes (Overlay Mode) */}
        {removedRoutes.map((r) => {
          if (!shouldDraw(r.id, r.discipline)) return null;
          return (
            <polyline
              key={`rem-rt-${r.id}`}
              points={r.pointsMm.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={colors.removed}
              strokeWidth={Math.max(70, r.widthMm)}
              strokeDasharray="160 110"
              strokeOpacity={0.85}
              className="cursor-pointer"
              onClick={() => onSelect(r.id)}
            />
          );
        })}

        {/* MEP Routes */}
        {floorRoutes.map((r) => {
          if (!shouldDraw(r.id, r.discipline)) return null;
          const st = getObjectStroke(r.id, statusMap, colors, colors.unchanged);
          const isSel = selectedId === r.id;
          return (
            <polyline
              key={r.id}
              points={r.pointsMm.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={isSel ? '#172A35' : st.color}
              strokeWidth={isSel ? Math.max(120, r.widthMm + 40) : Math.max(70, r.widthMm)}
              strokeOpacity={st.opacity}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="cursor-pointer"
              onClick={() => onSelect(r.id)}
            />
          );
        })}
      </svg>
    </div>
  );
};

export const PlanDiff2DViewport: React.FC<PlanDiff2DViewportProps> = ({
  baseModel,
  targetModel,
  diff,
  mode,
  floorId,
  disciplineFilter,
  componentOnly,
  colors,
  selectedComponentId,
  onSelectComponent,
}) => {
  const statusMap = useMemo(() => {
    const map = new Map<string, 'added' | 'removed' | 'modified' | 'moved' | 'connection'>();
    for (const c of diff.componentChanges) {
      map.set(c.id, c.changeKind);
    }
    for (const r of diff.relationshipChanges) {
      if (r.kind === 'system-connection' || r.kind === 'mep-route') {
        for (const id of r.affectedIds) {
          if (!map.has(id)) map.set(id, 'connection');
        }
      }
    }
    return map;
  }, [diff]);

  if (mode === 'overlay') {
    return (
      <SinglePlanSvg
        model={targetModel}
        overlayRemovedFrom={baseModel}
        floorId={floorId}
        statusMap={statusMap}
        colors={colors}
        disciplineFilter={disciplineFilter}
        componentOnly={componentOnly}
        selectedId={selectedComponentId}
        onSelect={onSelectComponent}
        title={`Overlay 2D Plan · ${diff.baseLabel} vs ${diff.targetLabel}`}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 h-full w-full">
      <SinglePlanSvg
        model={baseModel}
        floorId={floorId}
        statusMap={statusMap}
        colors={colors}
        disciplineFilter={disciplineFilter}
        componentOnly={componentOnly}
        selectedId={selectedComponentId}
        onSelect={onSelectComponent}
        title={`Baseline · ${diff.baseLabel}`}
      />
      <SinglePlanSvg
        model={targetModel}
        floorId={floorId}
        statusMap={statusMap}
        colors={colors}
        disciplineFilter={disciplineFilter}
        componentOnly={componentOnly}
        selectedId={selectedComponentId}
        onSelect={onSelectComponent}
        title={`Target · ${diff.targetLabel}`}
      />
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import type { DisciplineId } from '../../cad/types';
import type {
  ComponentChange,
  ComparisonColorConfig,
  RelationshipChange,
  RevisionDiffResult,
} from '../../engines/version-control/types';
import type { ScreenRoute } from '../../types/buildos';

interface ComponentDiffViewerProps {
  diff: RevisionDiffResult;
  colors: ComparisonColorConfig;
  disciplineFilter: 'All' | DisciplineId;
  selectedComponentId: string | null;
  onSelectComponent: (id: string) => void;
  onFocusComponent3D: (id: string) => void;
  onOpenInWorkspace: (route: ScreenRoute, componentId: string) => void;
}

type KindFilter = 'all' | 'added' | 'removed' | 'modified' | 'moved' | 'relationships';

export const ComponentDiffViewer: React.FC<ComponentDiffViewerProps> = ({
  diff,
  colors,
  disciplineFilter,
  selectedComponentId,
  onSelectComponent,
  onFocusComponent3D,
  onOpenInWorkspace,
}) => {
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [search, setSearch] = useState('');

  const filteredComponents = useMemo(() => {
    if (kindFilter === 'relationships') return [];
    const q = search.trim().toLowerCase();
    return diff.componentChanges.filter((c) => {
      if (disciplineFilter !== 'All' && c.discipline !== disciplineFilter) return false;
      if (kindFilter !== 'all' && c.changeKind !== kindFilter) return false;
      if (q) {
        return (
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.discipline.toLowerCase().includes(q) ||
          c.locationLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [diff.componentChanges, disciplineFilter, kindFilter, search]);

  const filteredRelationships = useMemo(() => {
    if (kindFilter !== 'all' && kindFilter !== 'relationships') return [];
    const q = search.trim().toLowerCase();
    return diff.relationshipChanges.filter((r) => {
      if (disciplineFilter !== 'All' && r.discipline !== disciplineFilter) return false;
      if (q) return r.summary.toLowerCase().includes(q) || r.discipline.toLowerCase().includes(q);
      return true;
    });
  }, [diff.relationshipChanges, disciplineFilter, kindFilter, search]);

  const selectedChange: ComponentChange | undefined = diff.componentChanges.find(
    (c) => c.id === selectedComponentId
  );

  function kindColor(kind: ComponentChange['changeKind']): string {
    if (kind === 'added') return colors.added;
    if (kind === 'removed') return colors.removed;
    if (kind === 'moved') return colors.changedConnection;
    return colors.modified;
  }

  return (
    <div className="bg-white border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
      {/* Header & Filter Bar */}
      <div className="px-3 py-2.5 bg-ivory-95/50 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'all', label: `All (${diff.summary.totalChanges})` },
              { id: 'added', label: `Added (${diff.summary.addedCount})` },
              { id: 'removed', label: `Removed (${diff.summary.removedCount})` },
              { id: 'modified', label: `Modified (${diff.summary.modifiedCount})` },
              { id: 'moved', label: `Moved (${diff.summary.movedCount})` },
              { id: 'relationships', label: `Relations (${diff.summary.relationshipCount})` },
            ] as Array<{ id: KindFilter; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setKindFilter(f.id)}
              className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase cursor-pointer transition-colors ${
                kindFilter === f.id
                  ? 'bg-deep-navy text-warm-ivory'
                  : 'bg-white border border-light-outline-variant text-charcoal hover:border-muted-bronze'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by tag, name, or floor..."
          className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy w-48 focus:outline-none focus:border-deep-navy"
        />
      </div>

      {/* List */}
      <div className="divide-y divide-light-outline-variant max-h-[280px] overflow-y-auto arch-scroll">
        {filteredComponents.length === 0 && filteredRelationships.length === 0 ? (
          <div className="p-4 text-center font-body text-body-sm text-charcoal/75">
            No component or relationship changes detected between {diff.baseLabel} and {diff.targetLabel} under the current filters.
          </div>
        ) : (
          <>
            {filteredComponents.map((ch) => {
              const isSel = ch.id === selectedComponentId;
              const tone = kindColor(ch.changeKind);
              return (
                <div
                  key={`${ch.entityType}-${ch.id}`}
                  onClick={() => {
                    onSelectComponent(ch.id);
                    onFocusComponent3D(ch.id);
                  }}
                  className={`px-3 py-2 cursor-pointer transition-colors flex flex-wrap items-center justify-between gap-2 ${
                    isSel ? 'bg-ivory-95' : 'bg-white hover:bg-soft-stone/70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: tone }}
                      />
                      <span className="uppercase font-semibold" style={{ color: tone }}>
                        {ch.changeKind}
                      </span>
                      <span className="text-light-outline">·</span>
                      <span className="font-semibold text-deep-navy">{ch.code}</span>
                      <span className="text-light-outline">·</span>
                      <span className="text-bronze-40">{ch.discipline}</span>
                      <span className="text-light-outline">·</span>
                      <span className="text-charcoal/75">{ch.locationLabel}</span>
                    </div>
                    <p className="font-body text-body-sm text-deep-navy mt-0.5 truncate">
                      {ch.name}
                      {ch.propertyDeltas[0]
                        ? ` — ${ch.propertyDeltas[0].label}: ${ch.propertyDeltas[0].oldValue} → ${ch.propertyDeltas[0].newValue}`
                        : ''}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectComponent(ch.id);
                        onFocusComponent3D(ch.id);
                      }}
                      className="px-2 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] uppercase text-deep-navy hover:bg-ivory-95 cursor-pointer"
                    >
                      Focus
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInWorkspace('studio-2d', ch.id)}
                      className="px-2 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] uppercase text-charcoal hover:border-deep-navy cursor-pointer"
                    >
                      2D
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInWorkspace('workspace-3d', ch.id)}
                      className="px-2 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] uppercase text-charcoal hover:border-deep-navy cursor-pointer"
                    >
                      3D
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredRelationships.map((rel: RelationshipChange) => (
              <div
                key={rel.id}
                onClick={() => {
                  if (rel.affectedIds[0]) {
                    onSelectComponent(rel.affectedIds[0]);
                    onFocusComponent3D(rel.affectedIds[0]);
                  }
                }}
                className="px-3 py-2 bg-white hover:bg-soft-stone/70 cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: colors.changedConnection }}
                    />
                    <span className="uppercase font-semibold" style={{ color: colors.changedConnection }}>
                      {rel.kind}
                    </span>
                    <span className="text-light-outline">·</span>
                    <span className="text-bronze-40">{rel.discipline}</span>
                  </div>
                  <p className="font-body text-body-sm text-deep-navy mt-0.5">{rel.summary}</p>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Selected Component Detailed Property Delta Table */}
      {selectedChange && (
        <div className="border-t border-light-outline-variant bg-soft-stone/70 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-deep-navy">
              Property Delta · {selectedChange.code} ({selectedChange.name})
            </span>
            {selectedChange.shiftMm > 0 && (
              <span className="font-mono text-[10px] text-bronze-40 tabular-nums">
                Position Shift: {selectedChange.shiftMm} mm
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {selectedChange.propertyDeltas.map((d, idx) => (
              <div
                key={`${d.property}-${idx}`}
                className="p-2 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
              >
                <span className="text-[10px] uppercase text-bronze-40 block">{d.label}</span>
                <div className="flex items-center gap-1.5 mt-0.5 tabular-nums flex-wrap">
                  <span className="text-error line-through">{d.oldValue}</span>
                  <span className="text-light-outline">→</span>
                  <span className="text-success font-semibold">{d.newValue}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import type {
  BimRevisionSnapshot,
  DesignBranch,
  Iso19650State,
  SnapshotKind,
} from '../../engines/version-control/types';
import { nextRevisionKindLabel } from '../../services/versionControlService';

interface RevisionHistoryProps {
  revisions: BimRevisionSnapshot[];
  branches: DesignBranch[];
  activeBranchId: string;
  baseRevisionId: string;
  targetRevisionId: string;
  isReadOnly: boolean;
  onSelectComparePair: (baseId: string, targetId: string) => void;
  onCreateSnapshot: (opts: {
    name: string;
    description: string;
    kind: SnapshotKind;
    isoState: Iso19650State;
  }) => void;
  onOpenRestoreModal: (revision: BimRevisionSnapshot) => void;
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const RevisionHistory: React.FC<RevisionHistoryProps> = ({
  revisions,
  branches,
  activeBranchId,
  baseRevisionId,
  targetRevisionId,
  isReadOnly,
  onSelectComparePair,
  onCreateSnapshot,
  onOpenRestoreModal,
}) => {
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [isoFilter, setIsoFilter] = useState<'ALL' | Iso19650State>('ALL');
  const [creatingSnap, setCreatingSnap] = useState(false);
  const [snapName, setSnapName] = useState('');
  const [snapDesc, setSnapDesc] = useState('');
  const [snapKind, setSnapKind] = useState<SnapshotKind>('manual');
  const [snapIso, setSnapIso] = useState<Iso19650State>('WIP');

  const filteredRevisions = useMemo(() => {
    return revisions.filter((r) => {
      if (branchFilter === 'ACTIVE' && r.branchId !== activeBranchId) return false;
      if (branchFilter !== 'ALL' && branchFilter !== 'ACTIVE' && r.branchId !== branchFilter)
        return false;
      if (isoFilter !== 'ALL' && r.isoState !== isoFilter) return false;
      return true;
    });
  }, [revisions, branchFilter, isoFilter, activeBranchId]);

  const branchNameMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches]
  );

  return (
    <div className="space-y-2.5 flex flex-col min-h-0">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-30">
          Revision Timeline ({filteredRevisions.length})
        </span>
        {!isReadOnly && (
          <button
            type="button"
            onClick={() => setCreatingSnap((v) => !v)}
            className="px-2 py-0.5 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase font-medium hover:bg-bronze-80 cursor-pointer"
          >
            + Snapshot
          </button>
        )}
      </div>

      {creatingSnap && (
        <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs space-y-2">
          <input
            type="text"
            value={snapName}
            onChange={(e) => setSnapName(e.target.value)}
            placeholder="Snapshot name (e.g., Curtain Mullion Freeze)"
            className="w-full px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
          />
          <textarea
            rows={2}
            value={snapDesc}
            onChange={(e) => setSnapDesc(e.target.value)}
            placeholder="Summary of engineering changes..."
            className="w-full px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy resize-none"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={snapKind}
              onChange={(e) => setSnapKind(e.target.value as SnapshotKind)}
              aria-label="Snapshot Kind"
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
            >
              <option value="manual">Manual Snapshot</option>
              <option value="milestone">Milestone Snapshot</option>
              <option value="baseline">Baseline Snapshot</option>
            </select>
            <select
              value={snapIso}
              onChange={(e) => setSnapIso(e.target.value as Iso19650State)}
              aria-label="ISO 19650 Initial State"
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
            >
              <option value="WIP">ISO: WIP</option>
              <option value="SHARED">ISO: SHARED</option>
            </select>
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCreatingSnap(false)}
              className="px-2 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onCreateSnapshot({
                  name: snapName || 'Studio Checkpoint',
                  description: snapDesc,
                  kind: snapKind,
                  isoState: snapIso,
                });
                setSnapName('');
                setSnapDesc('');
                setCreatingSnap(false);
              }}
              className="px-2.5 py-0.5 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase cursor-pointer"
            >
              Capture Model
            </button>
          </div>
        </div>
      )}

      {/* Timeline Filters + Compare Pair Pickers */}
      <div className="grid grid-cols-2 gap-1.5">
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          aria-label="Filter revisions by branch"
          className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
        >
          <option value="ALL">All Branches</option>
          <option value="ACTIVE">Active Branch Only</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={isoFilter}
          onChange={(e) => setIsoFilter(e.target.value as 'ALL' | Iso19650State)}
          aria-label="Filter revisions by ISO 19650 state"
          className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
        >
          <option value="ALL">All ISO States</option>
          <option value="WIP">WIP</option>
          <option value="SHARED">SHARED</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>

      {/* Revision Cards */}
      <div className="space-y-1.5 overflow-y-auto pr-0.5 max-h-[380px] arch-scroll">
        {filteredRevisions.map((rev) => {
          const isBase = rev.id === baseRevisionId;
          const isTarget = rev.id === targetRevisionId;
          return (
            <div
              key={rev.id}
              className={`p-2.5 rounded-xs border transition-colors ${
                isTarget
                  ? 'bg-ivory-95 border-light-outline-variant border-l-2 border-l-muted-bronze'
                  : isBase
                    ? 'bg-soft-stone border-light-outline-variant border-l-2 border-l-deep-navy'
                    : 'bg-white border-light-outline-variant hover:bg-soft-stone/60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] font-semibold text-deep-navy tabular-nums">
                    {rev.revisionLabel} · {rev.name}
                  </p>
                  <p className="font-mono text-[10px] text-bronze-40 truncate">
                    {branchNameMap.get(rev.branchId) || 'Branch'} · {nextRevisionKindLabel(rev.snapshotKind)} · {rev.isoState}
                  </p>
                </div>
                <span className="font-mono text-[10px] text-charcoal/70 tabular-nums shrink-0">
                  {formatShortTime(rev.createdAt)}
                </span>
              </div>

              <p className="font-body text-[12px] text-charcoal/85 mt-1 line-clamp-2">
                {rev.description}
              </p>

              <div className="mt-2 pt-1.5 border-t border-light-outline-variant/70 flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] text-charcoal/70 truncate">
                  {rev.author} · {rev.approvalStatus}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectComparePair(rev.id, targetRevisionId)}
                    className={`px-1.5 py-0.5 rounded-xs border font-mono text-[9px] uppercase cursor-pointer ${
                      isBase
                        ? 'bg-deep-navy text-white border-deep-navy'
                        : 'bg-white text-deep-navy border-light-outline-variant hover:bg-ivory-95'
                    }`}
                    title="Set as Baseline (A) for comparison"
                  >
                    {isBase ? 'Base A' : 'Set A'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectComparePair(baseRevisionId, rev.id)}
                    className={`px-1.5 py-0.5 rounded-xs border font-mono text-[9px] uppercase cursor-pointer ${
                      isTarget
                        ? 'bg-muted-bronze text-deep-navy border-muted-bronze font-semibold'
                        : 'bg-white text-deep-navy border-light-outline-variant hover:bg-ivory-95'
                    }`}
                    title="Set as Target (B) for comparison"
                  >
                    {isTarget ? 'Target B' : 'Set B'}
                  </button>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => onOpenRestoreModal(rev)}
                      className="px-1.5 py-0.5 rounded-xs border border-light-outline-variant bg-white text-charcoal font-mono text-[9px] uppercase hover:border-deep-navy cursor-pointer"
                      title="Preview rollback to this revision (preserves history)"
                    >
                      Restore
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import type {
  ConflictResolutionStrategy,
  DesignBranch,
  MergePreviewResult,
} from '../../engines/version-control/types';

interface MergeConflictResolverProps {
  branches: DesignBranch[];
  initialSourceBranchId?: string;
  initialTargetBranchId?: string;
  isReadOnly: boolean;
  computePreview: (
    sourceBranchId: string,
    targetBranchId: string,
    resolutions: Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >
  ) => MergePreviewResult | null;
  onExecuteMerge: (
    sourceBranchId: string,
    targetBranchId: string,
    resolutions: Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >
  ) => { ok: boolean; error?: string };
}

export const MergeConflictResolver: React.FC<MergeConflictResolverProps> = ({
  branches,
  initialSourceBranchId,
  initialTargetBranchId,
  isReadOnly,
  computePreview,
  onExecuteMerge,
}) => {
  const activeBranches = branches.filter((b) => !b.archived);
  const defaultTarget =
    initialTargetBranchId || activeBranches.find((b) => b.isDefault)?.id || activeBranches[0]?.id || '';
  const defaultSource =
    initialSourceBranchId ||
    activeBranches.find((b) => b.id !== defaultTarget)?.id ||
    activeBranches[0]?.id ||
    '';

  const [sourceBranchId, setSourceBranchId] = useState(defaultSource);
  const [targetBranchId, setTargetBranchId] = useState(defaultTarget);
  const [resolutions, setResolutions] = useState<
    Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >
  >({});
  const [manualNameMap, setManualNameMap] = useState<Record<string, string>>({});
  const [mergeFeedback, setMergeFeedback] = useState<string | null>(null);

  const preview = useMemo(() => {
    if (!sourceBranchId || !targetBranchId || sourceBranchId === targetBranchId) return null;
    return computePreview(sourceBranchId, targetBranchId, resolutions);
  }, [sourceBranchId, targetBranchId, resolutions, computePreview]);

  function setStrategy(
    conflictId: string,
    strategy: ConflictResolutionStrategy,
    manualPatch?: Record<string, unknown>
  ) {
    setResolutions((prev) => ({
      ...prev,
      [conflictId]: {
        strategy,
        manualOverridePatch: manualPatch ?? prev[conflictId]?.manualOverridePatch,
        resolutionNote: `Resolved via ${strategy}`,
      },
    }));
  }

  return (
    <div className="space-y-3">
      {/* Branch Selector Row */}
      <div className="p-3 bg-soft-stone border border-light-outline-variant rounded-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="font-mono text-[10px] uppercase text-bronze-30">
            Source Branch
            <select
              value={sourceBranchId}
              onChange={(e) => {
                setSourceBranchId(e.target.value);
                setResolutions({});
                setMergeFeedback(null);
              }}
              className="ml-1.5 px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
            >
              {activeBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.isoState})
                </option>
              ))}
            </select>
          </label>

          <span className="font-mono text-[12px] text-deep-navy">→</span>

          <label className="font-mono text-[10px] uppercase text-bronze-30">
            Target Branch
            <select
              value={targetBranchId}
              onChange={(e) => {
                setTargetBranchId(e.target.value);
                setResolutions({});
                setMergeFeedback(null);
              }}
              className="ml-1.5 px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
            >
              {activeBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.isoState})
                </option>
              ))}
            </select>
          </label>
        </div>

        {preview && !isReadOnly && (
          <button
            type="button"
            disabled={!preview.canMerge}
            onClick={() => {
              const res = onExecuteMerge(sourceBranchId, targetBranchId, resolutions);
              setMergeFeedback(
                res.ok
                  ? 'Merge executed cleanly. Shared BIM model updated and clashes revalidated.'
                  : res.error || 'Merge blocked.'
              );
            }}
            className="px-3 py-1.5 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase hover:bg-navy-20 disabled:opacity-40 cursor-pointer"
          >
            Execute 3-Way Merge
          </button>
        )}
      </div>

      {mergeFeedback && (
        <div className="p-2.5 bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-[11px] text-deep-navy">
          {mergeFeedback}
        </div>
      )}

      {!preview ? (
        <div className="p-4 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-charcoal/80">
          Select two different active branches above to run 3-way conflict detection and post-merge clash preview.
        </div>
      ) : (
        <>
          {/* Merge Summary & Gate Blockers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div className="p-2.5 bg-white border border-light-outline-variant rounded-xs">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Auto-Mergeable Deltas
              </span>
              <span className="font-mono text-[14px] font-semibold text-deep-navy tabular-nums">
                {preview.autoMergedComponentIds.length} Components
              </span>
            </div>
            <div className="p-2.5 bg-white border border-light-outline-variant rounded-xs">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Divergent Conflicts
              </span>
              <span
                className={`font-mono text-[14px] font-semibold tabular-nums ${
                  preview.conflicts.length > 0 ? 'text-warning' : 'text-success'
                }`}
              >
                {preview.conflicts.length} Conflict(s)
              </span>
            </div>
            <div className="p-2.5 bg-white border border-light-outline-variant rounded-xs">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Post-Merge Clash Revalidation
              </span>
              <span className="font-mono text-[14px] font-semibold text-deep-navy tabular-nums">
                {preview.postMergeClashes.length} Active Clashes
              </span>
            </div>
          </div>

          {preview.blockers.length > 0 && (
            <div className="p-2.5 bg-ivory-95 border border-warning rounded-xs space-y-1">
              <span className="font-mono text-[10px] uppercase font-semibold text-warning block">
                Merge Blockers ({preview.blockers.length})
              </span>
              {preview.blockers.map((blk, i) => (
                <p key={i} className="font-body text-[12px] text-deep-navy">
                  • {blk}
                </p>
              ))}
            </div>
          )}

          {preview.conflicts.length === 0 ? (
            <div className="p-3 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-success">
              Zero conflicting component edits between source and target branches. Non-conflicting changes merge cleanly.
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {preview.conflicts.map((cnf) => (
                <div
                  key={cnf.id}
                  className="p-3 bg-white border border-light-outline-variant rounded-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-[11px]">
                      <span className="font-semibold text-deep-navy">{cnf.code}</span>
                      <span className="text-light-outline"> · </span>
                      <span className="text-warning uppercase">{cnf.conflictType}</span>
                      <span className="text-light-outline"> · </span>
                      <span className="text-bronze-40">{cnf.discipline}</span>
                    </div>
                    <span
                      className={`font-mono text-[10px] uppercase font-semibold ${
                        cnf.resolution === 'unresolved' || cnf.resolution === 'request-review'
                          ? 'text-error'
                          : 'text-success'
                      }`}
                    >
                      {cnf.resolution}
                    </span>
                  </div>

                  <p className="font-body text-body-sm text-deep-navy">{cnf.summary}</p>

                  {/* 3-Way Comparison Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[10px]">
                    <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                      <span className="uppercase text-charcoal/70 block">Common Base</span>
                      <span className="text-deep-navy">{cnf.baseSummary}</span>
                    </div>
                    <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                      <span className="uppercase text-deep-navy block font-semibold">Target Branch</span>
                      <span className="text-deep-navy">{cnf.targetSummary}</span>
                    </div>
                    <div className="p-2 bg-ivory-95 border border-muted-bronze rounded-xs">
                      <span className="uppercase text-bronze-30 block font-semibold">Source Branch</span>
                      <span className="text-deep-navy">{cnf.sourceSummary}</span>
                    </div>
                  </div>

                  {/* Resolution Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setStrategy(cnf.id, 'keep-target')}
                      className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
                        cnf.resolution === 'keep-target'
                          ? 'bg-deep-navy text-white border-deep-navy'
                          : 'bg-white text-deep-navy border-light-outline-variant'
                      }`}
                    >
                      Keep Target
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrategy(cnf.id, 'accept-source')}
                      className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
                        cnf.resolution === 'accept-source'
                          ? 'bg-muted-bronze text-deep-navy border-muted-bronze font-semibold'
                          : 'bg-white text-deep-navy border-light-outline-variant'
                      }`}
                    >
                      Accept Source
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrategy(cnf.id, 'request-review')}
                      className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
                        cnf.resolution === 'request-review'
                          ? 'bg-warning text-white border-warning'
                          : 'bg-white text-charcoal border-light-outline-variant'
                      }`}
                    >
                      Request Review
                    </button>

                    <div className="flex items-center gap-1 ml-auto">
                      <input
                        type="text"
                        value={manualNameMap[cnf.id] ?? cnf.name}
                        onChange={(e) =>
                          setManualNameMap((p) => ({ ...p, [cnf.id]: e.target.value }))
                        }
                        placeholder="Override component name/note"
                        className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-[11px] w-44"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setStrategy(cnf.id, 'manual-override', {
                            name: manualNameMap[cnf.id] || cnf.name,
                            notes: `Manual merge override on ${cnf.code}`,
                          })
                        }
                        className={`px-2 py-1 rounded-xs border font-mono text-[10px] uppercase cursor-pointer ${
                          cnf.resolution === 'manual-override'
                            ? 'bg-success text-white border-success'
                            : 'bg-white text-deep-navy border-light-outline-variant'
                        }`}
                      >
                        Manual Override
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

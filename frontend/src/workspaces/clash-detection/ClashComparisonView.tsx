import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  GitCompare,
  MinusCircle,
  PlusCircle,
} from 'lucide-react';
import { CanonicalBuildingModel, ModelRevisionSnapshot } from '../../cad/types';
import { compareBuildingRevisions } from '../../engines/clash-detection/modelComparison';

interface ClashComparisonViewProps {
  currentModel: CanonicalBuildingModel;
  snapshots: ModelRevisionSnapshot[];
  onCaptureSnapshot: (label?: string) => void;
  onInspectClash?: (clashId: string) => void;
}

export const ClashComparisonView: React.FC<ClashComparisonViewProps> = ({
  currentModel,
  snapshots,
  onCaptureSnapshot,
  onInspectClash,
}) => {
  const [baselineId, setBaselineId] = useState<string>(snapshots[0]?.id || '');
  const [snapLabel, setSnapLabel] = useState('');

  const baselineSnap =
    snapshots.find((s) => s.id === baselineId) || snapshots[0] || null;

  const comparison = useMemo(() => {
    if (!baselineSnap) return null;
    return compareBuildingRevisions(
      baselineSnap.model,
      currentModel,
      baselineSnap.label,
      `REV ${currentModel.revision} (Live)`
    );
  }, [baselineSnap, currentModel]);

  return (
    <div className="flex-1 overflow-y-auto bg-soft-stone p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Controls */}
        <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg text-deep-navy flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-muted-bronze" />
              Model Revision & Clash Delta Comparison
            </h2>
            <p className="text-xs text-charcoal/70 mt-0.5">
              Compare saved baseline geometry snapshots against the active canonical model to audit added, removed, or moved elements and newly introduced or resolved clashes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Baseline revision snapshot"
              value={baselineSnap?.id || ''}
              onChange={(e) => setBaselineId(e.target.value)}
              className="h-8 px-2 bg-soft-stone border border-[#C6BDB0] rounded-[2px] text-xs font-mono text-deep-navy"
            >
              {snapshots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({(s.model.clashes || []).length} clashes)
                </option>
              ))}
            </select>

            <input
              value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)}
              placeholder="Snapshot tag (e.g. Issue For Review)"
              className="h-8 px-2.5 bg-white border border-[#C6BDB0] rounded-[2px] text-xs"
            />
            <button
              onClick={() => {
                onCaptureSnapshot(snapLabel.trim() || undefined);
                setSnapLabel('');
              }}
              className="px-3 h-8 bg-deep-navy text-white rounded-[2px] text-xs font-semibold flex items-center gap-1.5 hover:bg-deep-navy/90"
            >
              <Camera className="w-3.5 h-3.5 text-muted-bronze" /> Capture Snapshot
            </button>
          </div>
        </div>

        {comparison && (
          <>
            {/* Delta KPI Row */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-3">
                <div className="text-[10px] font-mono text-charcoal/60 uppercase">
                  New Clashes
                </div>
                <div className="text-2xl font-serif font-bold text-red-700 mt-1">
                  +{comparison.newClashes.length}
                </div>
              </div>
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-3">
                <div className="text-[10px] font-mono text-charcoal/60 uppercase">
                  Resolved Clashes
                </div>
                <div className="text-2xl font-serif font-bold text-emerald-700 mt-1">
                  -{comparison.resolvedClashes.length}
                </div>
              </div>
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-3">
                <div className="text-[10px] font-mono text-charcoal/60 uppercase">
                  Persistent
                </div>
                <div className="text-2xl font-serif font-bold text-deep-navy mt-1">
                  {comparison.persistentClashes.length}
                </div>
              </div>
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-3">
                <div className="text-[10px] font-mono text-charcoal/60 uppercase">
                  Modified Overlap
                </div>
                <div className="text-2xl font-serif font-bold text-amber-700 mt-1">
                  {comparison.modifiedClashes.length}
                </div>
              </div>
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-3">
                <div className="text-[10px] font-mono text-charcoal/60 uppercase">
                  Added Elements
                </div>
                <div className="text-2xl font-serif font-bold text-deep-navy mt-1">
                  {comparison.addedComponents.length}
                </div>
              </div>
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-3">
                <div className="text-[10px] font-mono text-charcoal/60 uppercase">
                  Moved / Removed
                </div>
                <div className="text-2xl font-serif font-bold text-deep-navy mt-1">
                  {comparison.movedComponents.length + comparison.removedComponents.length}
                </div>
              </div>
            </div>

            {/* Clash Delta Columns */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* New Clashes */}
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#C6BDB0]/60 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-red-700 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5" /> New Clashes ({comparison.newClashes.length})
                  </span>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {comparison.newClashes.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onInspectClash?.(c.id)}
                      className="w-full text-left p-2 bg-red-50/50 border border-red-200 rounded-[2px] hover:border-red-400"
                    >
                      <div className="text-[10px] font-mono font-bold text-red-700">
                        {c.code} · {c.severity}
                      </div>
                      <div className="text-[11px] font-medium text-deep-navy">
                        {c.elementAName} × {c.elementBName}
                      </div>
                    </button>
                  ))}
                  {comparison.newClashes.length === 0 && (
                    <p className="text-xs text-charcoal/60">No new clashes introduced since baseline.</p>
                  )}
                </div>
              </div>

              {/* Resolved Clashes */}
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#C6BDB0]/60 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Resolved ({comparison.resolvedClashes.length})
                  </span>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {comparison.resolvedClashes.map((c) => (
                    <div
                      key={c.id}
                      className="p-2 bg-emerald-50/50 border border-emerald-200 rounded-[2px]"
                    >
                      <div className="text-[10px] font-mono font-bold text-emerald-800">
                        {c.code} · Cleared
                      </div>
                      <div className="text-[11px] font-medium text-deep-navy">
                        {c.elementAName} × {c.elementBName}
                      </div>
                    </div>
                  ))}
                  {comparison.resolvedClashes.length === 0 && (
                    <p className="text-xs text-charcoal/60">No baseline clashes resolved yet.</p>
                  )}
                </div>
              </div>

              {/* Modified / Persistent */}
              <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#C6BDB0]/60 pb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-deep-navy flex items-center gap-1.5">
                    <MinusCircle className="w-3.5 h-3.5 text-muted-bronze" /> Persistent & Modified ({comparison.persistentClashes.length + comparison.modifiedClashes.length})
                  </span>
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {comparison.modifiedClashes.map(({ before, after }) => {
                    const deltaMm = Math.round(after.penetrationMm - before.penetrationMm);
                    return (
                      <button
                        key={after.id}
                        onClick={() => onInspectClash?.(after.id)}
                        className="w-full text-left p-2 bg-amber-50/50 border border-amber-200 rounded-[2px]"
                      >
                        <div className="flex justify-between text-[10px] font-mono font-bold text-amber-800">
                          <span>{after.code} · Modified</span>
                          <span>
                            {deltaMm > 0 ? '+' : ''}
                            {deltaMm}mm
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-deep-navy">
                          {after.elementAName} × {after.elementBName}
                        </div>
                      </button>
                    );
                  })}
                  {comparison.persistentClashes.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onInspectClash?.(c.id)}
                      className="w-full text-left p-2 bg-soft-stone border border-[#C6BDB0] rounded-[2px] hover:border-muted-bronze"
                    >
                      <div className="text-[10px] font-mono font-bold text-deep-navy">
                        {c.code} · Persistent
                      </div>
                      <div className="text-[11px] text-charcoal/80">
                        {c.elementAName} × {c.elementBName}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Geometry Component Diff List */}
            <div className="bg-white border border-[#C6BDB0] rounded-[2px] p-4 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-deep-navy">
                Geometry Component Changes ({comparison.baselineLabel}{' '}
                <ArrowRight className="w-3 h-3 inline mx-1" /> {comparison.currentLabel})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                <div className="p-2.5 bg-soft-stone border border-[#C6BDB0]/70 rounded-[2px]">
                  <div className="font-mono text-[10px] font-bold text-emerald-700 mb-1">
                    ADDED ({comparison.addedComponents.length})
                  </div>
                  {comparison.addedComponents.length === 0 ? (
                    <span className="text-charcoal/55">None</span>
                  ) : (
                    comparison.addedComponents.map((c) => (
                      <div key={c.id} className="font-mono text-[10px]">
                        + {c.id} {c.name} ({c.discipline})
                      </div>
                    ))
                  )}
                </div>
                <div className="p-2.5 bg-soft-stone border border-[#C6BDB0]/70 rounded-[2px]">
                  <div className="font-mono text-[10px] font-bold text-amber-700 mb-1">
                    MOVED / RESIZED ({comparison.movedComponents.length})
                  </div>
                  {comparison.movedComponents.length === 0 ? (
                    <span className="text-charcoal/55">None</span>
                  ) : (
                    comparison.movedComponents.map((c) => (
                      <div key={c.id} className="font-mono text-[10px]">
                        Δ {c.id} {c.name} ({c.shiftMm}mm shift)
                      </div>
                    ))
                  )}
                </div>
                <div className="p-2.5 bg-soft-stone border border-[#C6BDB0]/70 rounded-[2px]">
                  <div className="font-mono text-[10px] font-bold text-red-700 mb-1">
                    REMOVED ({comparison.removedComponents.length})
                  </div>
                  {comparison.removedComponents.length === 0 ? (
                    <span className="text-charcoal/55">None</span>
                  ) : (
                    comparison.removedComponents.map((c) => (
                      <div key={c.id} className="font-mono text-[10px]">
                        - {c.id} {c.name} ({c.discipline})
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

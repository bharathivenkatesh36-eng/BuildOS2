import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, Grid } from 'lucide-react';
import { ClashRunSummary, DetectedClash, FloorLevel } from '../../cad/types';

interface ClashStatisticsProps {
  clashes: DetectedClash[];
  floors: FloorLevel[];
  activeClashId: string | null;
  lastRunSummary: ClashRunSummary | null;
  onSelectClash: (clashId: string) => void;
  onFilterByDisciplinePair?: (discA: string) => void;
}

export const ClashStatistics: React.FC<ClashStatisticsProps> = ({
  clashes,
  floors,
  activeClashId,
  lastRunSummary,
  onSelectClash,
  onFilterByDisciplinePair,
}) => {
  const [expanded, setExpanded] = useState(false);

  const stats = useMemo(() => {
    const hard = clashes.filter((c) => c.severity === 'Hard Clash').length;
    const clearance = clashes.filter((c) => c.severity === 'Clearance Issue').length;
    const critical = clashes.filter((c) => c.severityTier === 'Critical').length;
    const resolved = clashes.filter(
      (c) => c.status === 'Resolved' || c.status === 'Approved'
    ).length;
    const open = clashes.length - resolved;
    const rate = clashes.length > 0 ? Math.round((resolved / clashes.length) * 100) : 100;
    return { hard, clearance, critical, resolved, open, rate };
  }, [clashes]);

  // Floor x Discipline Pair Matrix for heatmap
  const heatmap = useMemo(() => {
    const pairSet = new Set<string>();
    const counts = new Map<string, number>();
    clashes.forEach((c) => {
      const pair = [c.disciplineA, c.disciplineB].sort().join(' × ');
      pairSet.add(pair);
      const key = `${c.floorId}::${pair}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const pairs = Array.from(pairSet);
    return { pairs, counts };
  }, [clashes]);

  const circumference = 2 * Math.PI * 16;
  const resolvedArc = (stats.rate / 100) * circumference;

  return (
    <section className="bg-white border-t border-light-outline-variant shrink-0">
      {/* Compact Bottom Telemetry Strip (always visible) */}
      <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-4 bg-ivory-95/50">
        <div className="flex flex-wrap items-center gap-5 text-[11px]">
          <div className="flex items-center gap-2">
            <svg width="40" height="40" viewBox="0 0 40 40" className="-rotate-90">
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="#EAE4D8"
                strokeWidth="4"
              />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="#2D5A43"
                strokeWidth="4"
                strokeDasharray={`${resolvedArc} ${circumference}`}
              />
            </svg>
            <div>
              <div className="text-[10px] font-mono uppercase text-bronze-40">
                Resolution Rate
              </div>
              <div className="text-sm font-mono font-semibold text-deep-navy tabular-nums">
                {stats.rate}% ({stats.resolved}/{clashes.length})
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-light-outline-variant" />

          <div className="flex items-center gap-5 font-mono">
            <div>
              <span className="text-[10px] text-light-outline block">OPEN</span>
              <span className="text-xs font-semibold text-error tabular-nums">{stats.open}</span>
            </div>
            <div>
              <span className="text-[10px] text-light-outline block">HARD</span>
              <span className="text-xs font-semibold text-deep-navy tabular-nums">{stats.hard}</span>
            </div>
            <div>
              <span className="text-[10px] text-light-outline block">CLEARANCE</span>
              <span className="text-xs font-semibold text-bronze-30 tabular-nums">{stats.clearance}</span>
            </div>
            <div>
              <span className="text-[10px] text-light-outline block">CRITICAL</span>
              <span className="text-xs font-semibold text-error tabular-nums">{stats.critical}</span>
            </div>
            {lastRunSummary && (
              <div className="hidden lg:block">
                <span className="text-[10px] text-light-outline block">LAST ENGINE RUN</span>
                <span className="text-xs text-deep-navy tabular-nums">
                  {lastRunSummary.durationMs}ms · {lastRunSummary.candidateCount} elems ·{' '}
                  {lastRunSummary.narrowPhaseChecks} checks
                </span>
              </div>
            )}
          </div>
        </div>

        <button
          onClick={() => setExpanded((v) => !v)}
          className="px-3 py-1 bg-white border border-[#C6BDB0] rounded-[2px] text-[11px] font-medium text-deep-navy hover:border-muted-bronze flex items-center gap-1.5"
        >
          <BarChart3 className="w-3.5 h-3.5 text-muted-bronze" />
          {expanded ? 'Hide Matrix & Register' : 'Clash Heatmap & Summary Table'}
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Expandable Bottom Analytics + Summary Table */}
      {expanded && (
        <div className="p-4 border-t border-[#C6BDB0] bg-white grid grid-cols-1 lg:grid-cols-3 gap-4 max-h-64 overflow-y-auto">
          {/* Floor x Discipline Heatmap */}
          <div className="border border-[#C6BDB0] rounded-[2px] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy mb-2 flex items-center gap-1.5">
              <Grid className="w-3.5 h-3.5 text-muted-bronze" />
              Floor × Discipline Pair Heatmap
            </div>
            {heatmap.pairs.length === 0 ? (
              <p className="text-[11px] text-charcoal/60">No active clashes to plot.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[10px] font-mono">
                  <thead>
                    <tr className="border-b border-[#C6BDB0]/70">
                      <th className="py-1 text-left text-charcoal/65">Floor</th>
                      {heatmap.pairs.map((p) => (
                        <th key={p} className="py-1 px-1.5 text-center text-deep-navy">
                          {p
                            .split(' × ')
                            .map((s) => s.slice(0, 3))
                            .join('×')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {floors.map((fl) => (
                      <tr key={fl.id} className="border-b border-[#C6BDB0]/40">
                        <td className="py-1 font-semibold text-deep-navy">{fl.name}</td>
                        {heatmap.pairs.map((p) => {
                          const cnt = heatmap.counts.get(`${fl.id}::${p}`) || 0;
                          const cellBg =
                            cnt >= 3
                              ? 'bg-red-600 text-white'
                              : cnt === 2
                                ? 'bg-orange-200 text-orange-900'
                                : cnt === 1
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-soft-stone text-charcoal/35';
                          return (
                            <td key={p} className="py-1 px-1 text-center">
                              <button
                                disabled={cnt === 0}
                                onClick={() =>
                                  onFilterByDisciplinePair?.(p.split(' × ')[0])
                                }
                                className={`w-7 h-5 rounded-[2px] font-bold ${cellBg}`}
                              >
                                {cnt}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Sortable Summary Table */}
          <div className="lg:col-span-2 border border-[#C6BDB0] rounded-[2px] overflow-hidden">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-soft-stone border-b border-[#C6BDB0] text-[10px] font-mono uppercase text-charcoal/70">
                <tr>
                  <th className="py-1.5 px-2.5">Code</th>
                  <th className="py-1.5 px-2.5">Components</th>
                  <th className="py-1.5 px-2.5">Severity</th>
                  <th className="py-1.5 px-2.5">Overlap / Gap</th>
                  <th className="py-1.5 px-2.5">Floor / Grid</th>
                  <th className="py-1.5 px-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6BDB0]/50">
                {clashes.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => onSelectClash(c.id)}
                    className={`cursor-pointer hover:bg-soft-stone ${
                      c.id === activeClashId ? 'bg-soft-stone font-semibold' : ''
                    }`}
                  >
                    <td className="py-1.5 px-2.5 font-mono font-bold text-deep-navy">
                      {c.code}
                    </td>
                    <td className="py-1.5 px-2.5">
                      {c.elementAName} × {c.elementBName}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.severityTier || c.severity}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.severity === 'Hard Clash'
                        ? `${Math.round(c.penetrationMm)}mm (${c.overlapVolumeCm3 ?? 0}cm³)`
                        : `${Math.round(c.clearanceMm)}mm gap`}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.floorName || c.floorId} · {c.gridRef}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

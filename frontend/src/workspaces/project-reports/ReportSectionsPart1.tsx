import React, { useState } from 'react';
import type {
  ClashIssueReportRow,
  CompiledProjectReport,
  EngineeringDisciplineReportRow,
} from '../../types/reporting';

export const ProjectSummarySection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => {
  const p = report.progressSeparation;

  return (
    <section
      id="sec-summary"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            REPORT 01 · EXECUTIVE SUMMARY &amp; PROGRESS SEPARATION
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Project Summary Report
          </h1>
        </div>
        <div className="text-right font-mono text-mono-sm text-light-outline tabular-nums">
          <span className="block">APPROVED REV: {report.activeApprovedRevision}</span>
          <span>SYNCED: {report.lastDataSyncAt.slice(0, 16).replace('T', ' ')}</span>
        </div>
      </div>

      {/* Explicit 3-way Progress Separation */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-sm">
        <div className="p-gutter-sm bg-deep-navy text-white border border-deep-navy rounded-xs">
          <span className="font-label text-label-sm uppercase text-bronze-80 block">
            Weighted Overall Progress
          </span>
          <span className="font-mono text-title-lg tabular-nums block mt-0.5">
            {p.weightedOverallPct}%
          </span>
          <span className="font-body text-[11px] text-warm-ivory/80 block mt-1">
            {p.weightingFormula}
          </span>
        </div>

        <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Physical Construction (PM Verified)
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums block mt-0.5">
            {p.physicalConstructionPct !== null ? `${p.physicalConstructionPct}%` : 'Not Recorded'}
          </span>
          <span className="font-body text-[11px] text-charcoal/75 block mt-1">
            {p.physicalBasisNote}
          </span>
        </div>

        <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Engineering Design Completion
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums block mt-0.5">
            {p.designCompletionPct}%
          </span>
          <span className="font-body text-[11px] text-charcoal/75 block mt-1">
            {p.designBasisNote}
          </span>
        </div>

        <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            BIM Model Readiness
          </span>
          <span className="font-mono text-title-lg text-bronze-40 tabular-nums block mt-0.5">
            {p.bimModelCompletionPct}%
          </span>
          <span className="font-body text-[11px] text-charcoal/75 block mt-1">
            {p.bimBasisNote}
          </span>
        </div>
      </div>

      {/* Traceable KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
        {report.summaryMetrics.map((m) => (
          <div
            key={m.id}
            className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col justify-between"
          >
            <div>
              <span className="font-label text-[10px] uppercase text-light-outline block">
                {m.label}
              </span>
              <span className="font-mono text-title-md text-deep-navy tabular-nums block mt-0.5">
                {m.value}
              </span>
            </div>
            <div className="mt-2 pt-1.5 border-t border-light-outline-variant flex items-center justify-between gap-1 font-mono text-[10px] text-light-outline">
              <span className="truncate">{m.dataSource}</span>
              <span
                className={
                  m.provenance === 'Missing'
                    ? 'text-error'
                    : m.provenance === 'Demo Seed' || m.provenance === 'Provisional'
                      ? 'text-bronze-40'
                      : 'text-success'
                }
              >
                {m.provenance}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Upcoming Milestones */}
      {report.upcomingMilestones.length > 0 && (
        <div className="border border-light-outline-variant rounded-xs p-gutter-sm bg-soft-stone">
          <span className="font-label text-label-sm uppercase text-deep-navy block mb-2">
            Upcoming Project Milestones ({report.upcomingMilestones.length})
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {report.upcomingMilestones.map((ms) => (
              <div
                key={ms.code}
                className="px-gutter-sm py-1.5 bg-white border border-light-outline-variant rounded-xs flex items-center justify-between gap-2 text-[12px]"
              >
                <div>
                  <span className="font-mono text-[10px] text-bronze-40 mr-1.5">{ms.code}</span>
                  <span className="font-medium text-deep-navy">{ms.title}</span>
                  <span className="block text-[11px] text-light-outline">{ms.owner}</span>
                </div>
                <div className="text-right font-mono text-[11px] shrink-0">
                  <span className="block text-deep-navy tabular-nums">{ms.plannedDate}</span>
                  <span className="text-[10px] uppercase text-bronze-40">{ms.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export const EngineeringProgressSection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => {
  const [expandedDisc, setExpandedDisc] = useState<string | null>(null);

  return (
    <section
      id="sec-engineering"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            REPORT 02 · PLANNED VS ACTUAL DISCIPLINE DELIVERY
          </span>
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            2. Engineering Progress Report
          </h2>
        </div>
        <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
          {report.engineeringRows.length} DISCIPLINES MATCHING FILTERS
        </span>
      </div>

      {report.engineeringRows.length === 0 ? (
        <p className="font-body text-body-sm text-light-outline">
          No engineering disciplines match the active filters.
        </p>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[740px] text-left border-collapse font-body text-body-sm">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Discipline &amp; Owner
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Planned vs Actual
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Variance
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Pending / Issues
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Status / Sync
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-right">
                  Drill-Down
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {report.engineeringRows.map((d: EngineeringDisciplineReportRow) => {
                const isOpen = expandedDisc === d.discipline;
                return (
                  <React.Fragment key={d.discipline}>
                    <tr>
                      <td className="px-gutter-sm py-gutter-xs">
                        <span className="font-medium text-deep-navy block">{d.discipline}</span>
                        <span className="text-[11px] text-light-outline block">{d.owner}</span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs w-52">
                        <div className="flex justify-between font-mono text-[11px] tabular-nums mb-1">
                          <span>Actual {d.actualPct}%</span>
                          <span className="text-light-outline">Plan {d.plannedPct}%</span>
                        </div>
                        <div className="w-full h-2 bg-light-surface-container rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-deep-navy rounded-xs"
                            style={{ width: `${d.actualPct}%` }}
                          />
                        </div>
                      </td>
                      <td
                        className={`px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums ${
                          d.variancePct < 0 ? 'text-warning' : 'text-success'
                        }`}
                      >
                        {d.variancePct > 0 ? `+${d.variancePct}%` : `${d.variancePct}%`}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-[11px] tabular-nums">
                        <span className="block">{d.pendingDeliverablesCount} pending items</span>
                        <span className={d.openIssuesCount > 0 ? 'text-error' : 'text-light-outline'}>
                          {d.openIssuesCount} open clashes/CRs
                        </span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">
                        <span className="font-mono text-[11px] text-deep-navy block">
                          {d.statusLabel}
                        </span>
                        <span className="font-mono text-[10px] text-light-outline">
                          {d.lastUpdated} · {d.provenance}
                        </span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedDisc(isOpen ? null : d.discipline)}
                          className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase hover:border-muted-bronze cursor-pointer"
                        >
                          {isOpen ? 'Hide' : `Items (${d.deliverables.length})`}
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-soft-stone">
                        <td colSpan={6} className="px-gutter-md py-gutter-sm">
                          <span className="font-mono text-[10px] uppercase text-bronze-40 block mb-1">
                            Methodology: {d.weightingRule}
                          </span>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                            {d.deliverables.length === 0 ? (
                              <span className="text-[12px] text-light-outline">
                                No deliverables linked to this discipline yet.
                              </span>
                            ) : (
                              d.deliverables.map((item) => (
                                <div
                                  key={item.id}
                                  className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs flex justify-between text-[12px]"
                                >
                                  <span>
                                    <strong className="font-mono text-[11px] mr-1">{item.id}</strong>
                                    {item.title}
                                  </span>
                                  <span className="font-mono text-[10px] text-bronze-40 shrink-0 ml-2">
                                    {item.status}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export const DesignRevisionSection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => (
  <section
    id="sec-revisions"
    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
  >
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
      <div>
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          REPORT 03 · TRACEABLE REVISION LIFECYCLE
        </span>
        <h2 className="font-headline text-title-lg text-light-on-surface">
          3. Design Revision Report
        </h2>
      </div>
      <span className="font-mono text-[11px] text-deep-navy">
        Approved Baseline: <strong>{report.activeApprovedRevision}</strong>
      </span>
    </div>

    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[680px] text-left border-collapse font-body text-body-sm">
        <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
          <tr>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Revision
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Author &amp; Date
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Lifecycle &amp; Approver
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Scope &amp; Model Delta
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Summary
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-light-outline-variant">
          {report.revisionRows.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-gutter-sm py-gutter-md text-center text-light-outline">
                No revisions match the active filter criteria.
              </td>
            </tr>
          ) : (
            report.revisionRows.map((rv) => (
              <tr key={rv.id}>
                <td className="px-gutter-xs py-gutter-xs">
                  <span className="font-mono text-mono-sm font-medium text-deep-navy block">
                    {rv.revisionLabel}
                  </span>
                  <span className="font-mono text-[10px] text-light-outline">
                    From: {rv.parentLabel}
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs">
                  <span className="block">{rv.author}</span>
                  <span className="font-mono text-[10px] text-light-outline tabular-nums">
                    {rv.createdAt}
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs">
                  <span
                    className={`font-mono text-[11px] font-medium block ${
                      rv.lifecycleState === 'Approved'
                        ? 'text-success'
                        : rv.lifecycleState === 'In Review'
                          ? 'text-bronze-40'
                          : rv.lifecycleState === 'Superseded'
                            ? 'text-light-outline'
                            : 'text-charcoal'
                    }`}
                  >
                    {rv.lifecycleState} ({rv.isoState})
                  </span>
                  <span className="text-[11px] text-light-outline">{rv.approvedBy}</span>
                </td>
                <td className="px-gutter-xs py-gutter-xs font-mono text-[11px] tabular-nums">
                  <span className="block">{rv.changedComponentsCount} changed elem</span>
                  <span className="text-light-outline">{rv.quantityImpactNote}</span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-[12px] text-charcoal">
                  {rv.summary}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </section>
);

export const ClashIssueSection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => {
  const [selectedClash, setSelectedClash] = useState<ClashIssueReportRow | null>(null);
  const aging = report.clashAging;

  return (
    <section
      id="sec-clashes"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            REPORT 04 · DEDUPLICATED 3D INTERFERENCE &amp; AGING
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            4. Clash and Issue Report
          </h2>
        </div>
        <span className="font-mono text-[11px] text-light-outline">
          {aging.deduplicatedRemovedCount} duplicate(s) collapsed · {report.clashRows.length} unique
        </span>
      </div>

      {/* Aging Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-xs font-mono text-[11px] tabular-nums">
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[10px] uppercase">Open &lt; 7d</span>
          <span className="text-deep-navy text-title-sm">{aging.openUnder7d}</span>
        </div>
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[10px] uppercase">Open 7–14d</span>
          <span className="text-bronze-40 text-title-sm">{aging.open7to14d}</span>
        </div>
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[10px] uppercase">Overdue &gt; 14d</span>
          <span className="text-error text-title-sm">{aging.overdueOver14d}</span>
        </div>
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[10px] uppercase">Resolved</span>
          <span className="text-success text-title-sm">{aging.resolvedCount}</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[700px] text-left border-collapse font-body text-body-sm">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Code
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Issue &amp; Components
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Location
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Severity / Status
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Assignee / Aging
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {report.clashRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-gutter-sm py-gutter-md text-center text-light-outline">
                  No clashes match the active filters.
                </td>
              </tr>
            ) : (
              report.clashRows.map((cl) => (
                <tr
                  key={cl.id}
                  onClick={() => setSelectedClash(selectedClash?.id === cl.id ? null : cl)}
                  className="hover:bg-soft-stone/50 cursor-pointer"
                >
                  <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-deep-navy">
                    {cl.code}
                  </td>
                  <td className="px-gutter-xs py-gutter-xs">
                    <span className="font-medium text-deep-navy block">{cl.title}</span>
                    <span className="text-[11px] text-light-outline block">{cl.disciplines}</span>
                  </td>
                  <td className="px-gutter-xs py-gutter-xs text-[12px]">
                    <span className="block">{cl.floorName}</span>
                    <span className="font-mono text-[10px] text-light-outline">{cl.location}</span>
                  </td>
                  <td className="px-gutter-xs py-gutter-xs font-mono text-[11px]">
                    <span
                      className={`block ${
                        cl.severity === 'Critical'
                          ? 'text-error font-semibold'
                          : cl.severity === 'Major'
                            ? 'text-warning'
                            : 'text-charcoal'
                      }`}
                    >
                      {cl.severity}
                    </span>
                    <span className={cl.status === 'Resolved' ? 'text-success' : 'text-bronze-40'}>
                      {cl.status}
                    </span>
                  </td>
                  <td className="px-gutter-xs py-gutter-xs font-mono text-[11px] tabular-nums">
                    <span className="block text-deep-navy">{cl.assignee}</span>
                    <span className={cl.overdue ? 'text-error' : 'text-light-outline'}>
                      {cl.agingDays}d {cl.overdue ? '(Overdue)' : ''}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedClash && (
        <div className="p-gutter-sm bg-soft-stone border border-muted-bronze rounded-xs text-[12px] flex flex-wrap justify-between gap-2">
          <div>
            <strong className="font-mono text-deep-navy">{selectedClash.code}</strong> ·{' '}
            <span>{selectedClash.affectedComponents}</span>
            <span className="block text-light-outline">
              Rev {selectedClash.relatedRevision} · Created {selectedClash.createdDate} · Due{' '}
              {selectedClash.dueDate} · Source: {selectedClash.provenance}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedClash(null)}
            className="font-mono text-[10px] uppercase underline cursor-pointer"
          >
            Close Detail
          </button>
        </div>
      )}
    </section>
  );
};

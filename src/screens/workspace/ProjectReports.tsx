import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useBuildOS } from '../../context/BuildOSContext';

const REPORT_SECTIONS = [
  { id: 'sec-summary', label: '1. Project Summary Report' },
  { id: 'sec-engineering', label: '2. Engineering Progress Report' },
  { id: 'sec-revisions', label: '3. Design Revision Report' },
  { id: 'sec-clashes', label: '4. Clash and Issue Report' },
  { id: 'sec-quantities', label: '5. Quantity Estimation Report' },
  { id: 'sec-cost', label: '6. Material and Cost Report' },
  { id: 'sec-team', label: '7. Team Activity Report' },
  { id: 'sec-customer', label: '8. Customer Approval Report' },
];

const DISCIPLINE_PROGRESS = [
  { name: 'Architecture', lead: 'Architecture (Elena Vance)', pct: 92, bar: 'bg-light-primary' },
  { name: 'Structural', lead: 'Structural (David Kim)', pct: 84, bar: 'bg-light-secondary' },
  { name: 'Electrical', lead: 'Electrical (Priya Nair)', pct: 78, bar: 'bg-light-primary' },
  { name: 'Plumbing', lead: 'Plumbing', pct: 72, bar: 'bg-bronze-40' },
  { name: 'HVAC', lead: 'HVAC', pct: 70, bar: 'bg-light-outline' },
  { name: 'Interior Design', lead: 'Interior Design (Sofia Laurent)', pct: 88, bar: 'bg-light-secondary' },
];

export const ProjectReports: React.FC = () => {
  const { activeProject, unifiedClashes } = useBuildOS();

  const [dateFilter, setDateFilter] = useState<'30d' | '7d' | 'rev04'>('30d');
  const [floorFilter, setFloorFilter] = useState<'All' | 'Level 01' | 'Level 02'>('All');
  const [discFilter, setDiscFilter] = useState<string>('All');
  const [activeSection, setActiveSection] = useState<string>('sec-summary');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const visibleDisciplines =
    discFilter === 'All'
      ? DISCIPLINE_PROGRESS
      : DISCIPLINE_PROGRESS.filter((d) => d.name === discFilter);

  const openClashes = unifiedClashes.filter((c) => c.status !== 'Resolved');

  const areaDisplay =
    floorFilter === 'Level 01'
      ? '2,840 sq ft'
      : floorFilter === 'Level 02'
        ? '1,980 sq ft'
        : `${activeProject.areaSqFt.toLocaleString()} sq ft`;

  const costDisplay =
    floorFilter === 'Level 01'
      ? '$1,012,400'
      : floorFilter === 'Level 02'
        ? '$648,100'
        : '$1,842,500';

  function jumpToSection(id: string) {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleExportPdf() {
    setExportStatus('PDF report preview ready for export.');
    window.print();
  }

  function handleDownloadCsv() {
    const csvRows = [
      'Section,Metric,Value',
      `Project Summary,Project,${activeProject.name} (${activeProject.revision})`,
      `Project Summary,Overall Completion,68%`,
      `Project Summary,Gross Area (${floorFilter}),"${areaDisplay}"`,
      `Project Summary,Preliminary Estimate,${costDisplay}`,
      ...visibleDisciplines.map((d) => `Engineering Progress,${d.name},${d.pct}%`),
      ...unifiedClashes.map(
        (c) => `Clash Report,${c.id},"${c.title} (${c.loc}) - ${c.sev} / ${c.status}"`
      ),
    ].join('\n');
    const blob = new Blob([csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id.toLowerCase()}_report_${dateFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus('CSV dataset prepared from active filters.');
    setTimeout(() => setExportStatus(null), 3000);
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="no-print bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Project Reports</span>
            <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
              {activeProject.name.toUpperCase()} · {activeProject.revision}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                picture_as_pdf
              </span>
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                table_view
              </span>
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="no-print bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as '30d' | '7d' | 'rev04')}
              aria-label="Date filter"
              className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              <option value="30d">Date: Last 30 Days</option>
              <option value="7d">Date: Last 7 Days</option>
              <option value="rev04">Date: Since REV 04.0</option>
            </select>
            <select
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value as 'All' | 'Level 01' | 'Level 02')}
              aria-label="Floor filter"
              className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              <option value="All">Floor: All Floors</option>
              <option value="Level 01">Floor: Level 01</option>
              <option value="Level 02">Floor: Level 02</option>
            </select>
            <select
              value={discFilter}
              onChange={(e) => setDiscFilter(e.target.value)}
              aria-label="Discipline filter"
              className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              <option value="All">Discipline: All (6)</option>
              <option value="Architecture">Architecture</option>
              <option value="Structural">Structural</option>
              <option value="Electrical">Electrical</option>
              <option value="Plumbing">Plumbing</option>
              <option value="HVAC">HVAC</option>
              <option value="Interior Design">Interior Design</option>
            </select>
          </div>

          <div className="flex items-center gap-gutter-sm">
            {exportStatus && (
              <span className="font-mono text-mono-sm text-success">{exportStatus}</span>
            )}
            <span className="px-gutter-xs py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-mono-sm text-bronze-40">
              AUDIT REPORT · {activeProject.revision}
            </span>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
          <aside className="no-print lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-label text-label-md uppercase text-light-outline">
              Report Sections (8)
            </span>
            <nav aria-label="Report Sections" className="flex flex-col gap-gutter-xs">
              {REPORT_SECTIONS.map((sec) => {
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs font-body text-body-sm text-light-on-surface border cursor-pointer ${
                      active
                        ? 'bg-ivory-95 border-light-secondary'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="lg:col-span-9 p-gutter-md md:p-gutter-lg bg-light-surface flex flex-col gap-gutter-lg">
            <section
              id="sec-summary"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    REPORT 01 · EXECUTIVE SUMMARY
                  </span>
                  <h1 className="font-headline text-headline-md text-light-on-surface">
                    Project Summary Report
                  </h1>
                </div>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  GENERATED: DEC 13, 2026
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Overall Completion
                  </span>
                  <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                    68%
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Gross Area ({floorFilter === 'All' ? 'Total' : floorFilter})
                  </span>
                  <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                    {areaDisplay}
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Open Clashes
                  </span>
                  <span className="font-mono text-title-lg text-error tabular-nums">
                    {openClashes.length} Active
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Prelim. Estimate
                  </span>
                  <span className="font-mono text-title-lg text-bronze-40 tabular-nums">
                    {costDisplay}
                  </span>
                </div>
              </div>
            </section>

            <section
              id="sec-engineering"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  2. Engineering Progress Report
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  {visibleDisciplines.length} DISCIPLINES
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                {visibleDisciplines.map((d) => (
                  <div key={d.name}>
                    <div className="flex justify-between font-body text-body-sm mb-1">
                      <span>{d.lead}</span>
                      <span className="font-mono tabular-nums">{d.pct}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-light-surface-container rounded-xs overflow-hidden">
                      <div className={`h-full ${d.bar} rounded-xs`} style={{ width: `${d.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
              <section
                id="sec-revisions"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  3. Design Revision Report
                </h2>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[380px] text-left border-collapse font-body text-body-sm">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                          Version
                        </th>
                        <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                          Summary
                        </th>
                        <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      <tr>
                        <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">REV 04.2</td>
                        <td className="px-gutter-xs py-gutter-xs">Open kitchen &amp; 150 mm mullion</td>
                        <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-bronze-40">
                          In Review
                        </td>
                      </tr>
                      <tr>
                        <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">REV 04.1</td>
                        <td className="px-gutter-xs py-gutter-xs">W18x50 girder camber update</td>
                        <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm text-success">
                          Approved
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section
                id="sec-clashes"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  4. Clash and Issue Report
                </h2>
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[380px] text-left border-collapse font-body text-body-sm">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                          ID
                        </th>
                        <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                          Issue
                        </th>
                        <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                          Severity
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {unifiedClashes.slice(0, 4).map((cl) => (
                        <tr key={cl.id}>
                          <td className="px-gutter-xs py-gutter-xs font-mono text-mono-sm">{cl.id}</td>
                          <td className="px-gutter-xs py-gutter-xs">
                            {cl.title} ({cl.shortLoc})
                          </td>
                          <td
                            className={`px-gutter-xs py-gutter-xs font-mono text-mono-sm ${
                              cl.sev === 'Critical'
                                ? 'text-error'
                                : cl.sev === 'Major'
                                  ? 'text-warning'
                                  : 'text-success'
                            }`}
                          >
                            {cl.sev}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
              <section
                id="sec-quantities"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  5. Quantity Estimation Report
                </h2>
                <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
                  <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                    <span className="text-light-outline block">Concrete Volume</span>
                    <span className="font-mono text-mono-md tabular-nums">185 m³</span>
                  </div>
                  <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                    <span className="text-light-outline block">Structural Steel</span>
                    <span className="font-mono text-mono-md tabular-nums">42.0 Tons</span>
                  </div>
                  <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                    <span className="text-light-outline block">Wall Area</span>
                    <span className="font-mono text-mono-md tabular-nums">6,410 sq ft</span>
                  </div>
                  <div className="p-gutter-sm bg-light-surface-container-low rounded-xs border border-light-outline-variant">
                    <span className="text-light-outline block">Doors / Windows</span>
                    <span className="font-mono text-mono-md tabular-nums">18 / 24</span>
                  </div>
                </div>
              </section>

              <section
                id="sec-cost"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  6. Material and Cost Report
                </h2>
                <div className="flex items-center gap-gutter-md">
                  <svg
                    viewBox="0 0 100 100"
                    className="w-24 h-24 shrink-0"
                    role="img"
                    aria-label="Material Cost Breakdown Chart"
                  >
                    <circle cx="50" cy="50" r="36" fill="none" stroke="#EAE4D8" strokeWidth="14" />
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="none"
                      stroke="#172A35"
                      strokeWidth="14"
                      strokeDasharray="100 226"
                      transform="rotate(-90 50 50)"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="36"
                      fill="none"
                      stroke="#B18B60"
                      strokeWidth="14"
                      strokeDasharray="76 226"
                      strokeDashoffset="-100"
                      transform="rotate(-90 50 50)"
                    />
                    <text
                      x="50"
                      y="53"
                      textAnchor="middle"
                      className="fill-deep-navy font-mono text-[10px]"
                    >
                      $1.84M
                    </text>
                  </svg>
                  <div className="flex flex-col gap-gutter-xs font-body text-body-sm flex-1">
                    <div className="flex justify-between">
                      <span>Structure &amp; Envelope</span>
                      <span className="font-mono tabular-nums">$855,200</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Glazing &amp; Finishes</span>
                      <span className="font-mono tabular-nums">$497,300</span>
                    </div>
                    <div className="flex justify-between">
                      <span>MEP &amp; Systems</span>
                      <span className="font-mono tabular-nums">$490,000</span>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
              <section
                id="sec-team"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  7. Team Activity Report
                </h2>
                <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                  <li className="py-gutter-xs flex justify-between">
                    <span>Elena Vance, AIA · 14 model commits</span>
                    <span className="font-mono text-mono-sm text-light-outline">18m ago</span>
                  </li>
                  <li className="py-gutter-xs flex justify-between">
                    <span>David Kim, PE · 8 structural reviews</span>
                    <span className="font-mono text-mono-sm text-light-outline">2h ago</span>
                  </li>
                  <li className="py-gutter-xs flex justify-between">
                    <span>Priya Nair, EE · 6 lighting updates</span>
                    <span className="font-mono text-mono-sm text-light-outline">Yesterday</span>
                  </li>
                </ul>
              </section>

              <section
                id="sec-customer"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  8. Customer Approval Report
                </h2>
                <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                  <li className="py-gutter-xs flex justify-between">
                    <span>Floor Plan Baseline (REV 04.1)</span>
                    <span className="font-mono text-mono-sm text-success">Approved</span>
                  </li>
                  <li className="py-gutter-xs flex justify-between">
                    <span>Open Kitchen Alternative (REV 04.2)</span>
                    <span className="font-mono text-mono-sm text-bronze-40">Pending Client</span>
                  </li>
                  <li className="py-gutter-xs flex justify-between">
                    <span>Travertine Finish Selection</span>
                    <span className="font-mono text-mono-sm text-success">Approved</span>
                  </li>
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

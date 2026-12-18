import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useBuildOS } from '../../context/BuildOSContext';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import {
  buildProjectReportXlsxBlob,
  exportReportToPdf,
  type PdfReportSectionTable,
} from '../../services/documentExportService';
import {
  compileProjectReport,
  DEFAULT_REPORT_FILTERS,
  localProjectReportService,
} from '../../services/projectReportService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import { useProjectReportStore } from '../../state/projectReportStore';
import type {
  GeneratedReportSnapshot,
  GlobalReportFilters,
  ReportExportFormat,
  ReportPackageType,
  ReportSectionId,
  SavedReportTemplate,
} from '../../types/reporting';
import { AIReportingPanel } from '../../workspaces/project-reports/AIReportingPanel';
import { ReportFilterBar } from '../../workspaces/project-reports/ReportFilterBar';
import { ReportGeneratorWizard } from '../../workspaces/project-reports/ReportGeneratorWizard';
import {
  ClashIssueSection,
  DesignRevisionSection,
  EngineeringProgressSection,
  ProjectSummarySection,
} from '../../workspaces/project-reports/ReportSectionsPart1';
import {
  CustomerApprovalSection,
  MaterialCostSection,
  QuantityEstimationSection,
  TeamActivitySection,
} from '../../workspaces/project-reports/ReportSectionsPart2';
import { useProjectEstimationData } from '../../workspaces/quantity-cost/estimationWorkspaceHooks';

const REPORT_SECTIONS: Array<{ id: ReportSectionId; label: string }> = [
  { id: 'sec-summary', label: '1. Project Summary Report' },
  { id: 'sec-engineering', label: '2. Engineering Progress Report' },
  { id: 'sec-revisions', label: '3. Design Revision Report' },
  { id: 'sec-clashes', label: '4. Clash and Issue Report' },
  { id: 'sec-quantities', label: '5. Quantity Estimation Report' },
  { id: 'sec-cost', label: '6. Material and Cost Report' },
  { id: 'sec-team', label: '7. Team Activity Report' },
  { id: 'sec-customer', label: '8. Customer Approval Report' },
];

export const ProjectReports: React.FC = () => {
  const {
    projects,
    activeProject,
    setActiveProjectId,
    activeOrg,
    activeRole,
    user,
    unifiedClashes,
  } = useBuildOS();
  const {
    model,
    estState,
    boqItems,
    costPlan,
    quality,
  } = useProjectEstimationData();

  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);
  const customerPortal = useCustomerPortalStore((s) => s.byProject[activeProject.id]);
  const ensureCustomerPortal = useCustomerPortalStore((s) => s.ensureProjectPortal);

  const ensureReportProject = useProjectReportStore((s) => s.ensureProject);
  const reportState = useProjectReportStore((s) => s.byProject[activeProject.id]);
  const saveTemplate = useProjectReportStore((s) => s.saveTemplate);
  const generateImmutableSnapshot = useProjectReportStore(
    (s) => s.generateImmutableSnapshot
  );
  const toggleArchiveSnapshot = useProjectReportStore((s) => s.toggleArchiveSnapshot);

  useEffect(() => {
    ensureReportProject(activeProject.id);
    if (!customerPortal) {
      ensureCustomerPortal({
        projectId: activeProject.id,
        projectName: activeProject.name,
        location: activeProject.location,
        revision: activeProject.revision,
        isDemoMode: estState.setup.isDemoMode,
      });
    }
  }, [
    activeProject.id,
    activeProject.name,
    activeProject.location,
    activeProject.revision,
    estState.setup.isDemoMode,
    customerPortal,
    ensureCustomerPortal,
    ensureReportProject,
  ]);

  const [filters, setFilters] = useState<GlobalReportFilters>(DEFAULT_REPORT_FILTERS);
  const [activeSection, setActiveSection] = useState<ReportSectionId>('sec-summary');
  const [includedSections, setIncludedSections] = useState<ReportSectionId[]>(
    REPORT_SECTIONS.map((s) => s.id)
  );
  const [viewedSnapshot, setViewedSnapshot] = useState<GeneratedReportSnapshot | null>(null);
  const [exportBusyFormat, setExportBusyFormat] = useState<ReportExportFormat | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const liveCompiledReport = useMemo(
    () =>
      compileProjectReport({
        project: activeProject,
        orgName: activeOrg,
        viewerRole: activeRole,
        model,
        vcState,
        estState,
        boqItems,
        costPlan,
        quality,
        unifiedClashes,
        customerPortal,
        filters,
      }),
    [
      activeProject,
      activeOrg,
      activeRole,
      model,
      vcState,
      estState,
      boqItems,
      costPlan,
      quality,
      unifiedClashes,
      customerPortal,
      filters,
    ]
  );

  const activeReport = viewedSnapshot ? viewedSnapshot.compiledSnapshot : liveCompiledReport;

  function jumpToSection(id: ReportSectionId) {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = REPORT_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id as ReportSectionId);
        }
      },
      { rootMargin: '-96px 0px -55% 0px', threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [includedSections]);

  function triggerBlobDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleExportFormat(
    format: ReportExportFormat,
    explicitSnapshot?: GeneratedReportSnapshot
  ) {
    setExportBusyFormat(format);
    setStatusFeedback(null);
    const targetReport = explicitSnapshot
      ? explicitSnapshot.compiledSnapshot
      : activeReport;
    const sectionsToExport = explicitSnapshot
      ? explicitSnapshot.includedSections
      : includedSections;

    try {
      if (format === 'csv') {
        const res = await localProjectReportService.exportCsv(targetReport, sectionsToExport);
        if (!res.ok || !res.blob) {
          throw new Error(res.error || 'CSV export failed.');
        }
        triggerBlobDownload(res.blob, res.filename);
        setStatusFeedback({
          tone: 'success',
          text: `CSV export completed (${res.filename}) reflecting active filters.`,
        });
      } else if (format === 'excel') {
        const blob = buildProjectReportXlsxBlob(targetReport, sectionsToExport);
        const filename = `${activeProject.id.toLowerCase()}-project-report.xlsx`;
        triggerBlobDownload(blob, filename);
        setStatusFeedback({
          tone: 'success',
          text: `Multi-sheet Excel workbook exported (${filename}).`,
        });
      } else {
        const inc = new Set(sectionsToExport);
        const pdfSections: PdfReportSectionTable[] = [];
        if (inc.has('sec-engineering')) {
          pdfSections.push({
            heading: '2. Engineering Progress',
            headers: ['Discipline', 'Lead', 'Planned %', 'Actual %', 'Variance', 'Status'],
            rows: targetReport.engineeringRows.map((e) => [
              e.discipline,
              e.owner,
              `${e.plannedPct}%`,
              `${e.actualPct}%`,
              `${e.variancePct}%`,
              e.statusLabel,
            ]),
          });
        }
        if (inc.has('sec-revisions')) {
          pdfSections.push({
            heading: '3. Design Revisions',
            headers: ['Revision', 'Author', 'Date', 'Lifecycle', 'Approval', 'Summary'],
            rows: targetReport.revisionRows.map((r) => [
              r.revisionLabel,
              r.author,
              r.createdAt,
              r.lifecycleState,
              r.approvalStatus,
              r.summary,
            ]),
          });
        }
        if (inc.has('sec-clashes')) {
          pdfSections.push({
            heading: '4. Clashes & Coordination Issues',
            headers: ['Code', 'Title', 'Disciplines', 'Floor', 'Severity', 'Status'],
            rows: targetReport.clashRows.map((c) => [
              c.code,
              c.title,
              c.disciplines,
              c.floorName,
              c.severity,
              c.status,
            ]),
          });
        }
        if (inc.has('sec-quantities')) {
          pdfSections.push({
            heading: '5. Quantity Takeoff',
            headers: ['Code', 'Description', 'Discipline', 'Floor', 'Qty', 'Unit'],
            rows: targetReport.quantityRows.map((q) => [
              q.boqCode,
              q.description,
              q.discipline,
              q.floorName,
              q.estimatedQty,
              q.unit,
            ]),
          });
        }
        if (inc.has('sec-cost')) {
          pdfSections.push({
            heading: '6. Material & Cost Breakdown',
            headers: ['ID', 'BOQ Item', 'Category', 'Qty', 'Unit', `Total (${targetReport.costLayerSummary.currency})`],
            rows: targetReport.costRows.map((c) => [
              c.id,
              c.boqItem,
              c.category,
              c.quantity,
              c.unit,
              c.estimatedAmount,
            ]),
          });
        }
        if (inc.has('sec-customer')) {
          pdfSections.push({
            heading: '8. Client Approvals',
            headers: ['Request', 'Title', 'Category', 'Revision', 'Status', 'Impact'],
            rows: targetReport.customerApprovalRows.map((a) => [
              a.requestCode,
              a.title,
              a.category,
              a.relatedRevision,
              a.status,
              a.costImpact,
            ]),
          });
        }

        const pdfFilename = `${activeProject.id.toLowerCase()}-executive-report.pdf`;
        exportReportToPdf({
          title: explicitSnapshot?.title || 'Executive & Technical Project Report',
          subtitle: `Approved Rev ${targetReport.activeApprovedRevision} · Filter ${filters.dateRange}`,
          projectName: activeProject.name,
          projectCode: activeProject.id,
          filename: pdfFilename,
          summaryCards: targetReport.summaryMetrics.slice(0, 4).map((m) => ({
            label: m.label,
            value: String(m.value),
          })),
          sections: pdfSections,
        });
        setStatusFeedback({
          tone: 'success',
          text: `Formatted PDF report downloaded (${pdfFilename}).`,
        });
      }
    } catch (err) {
      setStatusFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Report export failed.',
      });
    } finally {
      setExportBusyFormat(null);
    }
  }

  function handleGenerateSnapshot(
    title: string,
    pkgType: ReportPackageType,
    periodLabel: string
  ) {
    const snap = generateImmutableSnapshot({
      projectId: activeProject.id,
      title,
      packageType: pkgType,
      reportingPeriodLabel: periodLabel,
      generatedBy: user.name,
      includedSections,
      compiledReport: liveCompiledReport,
    });
    setViewedSnapshot(snap);
    setStatusFeedback({
      tone: 'success',
      text: `Immutable snapshot ${snap.reportId} locked at ${snap.generatedAt.slice(0, 19).replace('T', ' ')}.`,
    });
  }

  function handleApplyTemplate(tpl: SavedReportTemplate) {
    setFilters(tpl.filters);
    setIncludedSections(tpl.includedSections);
    setViewedSnapshot(null);
    setStatusFeedback({
      tone: 'success',
      text: `Applied report configuration template "${tpl.name}".`,
    });
  }

  const isInc = (id: ReportSectionId) => includedSections.includes(id);

  return (
    <AppShell>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="no-print bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Project Reports</span>
            <select
              value={activeProject.id}
              onChange={(e) => {
                setViewedSnapshot(null);
                setFilters(DEFAULT_REPORT_FILTERS);
                setActiveProjectId(e.target.value);
              }}
              aria-label="Select active project for reporting"
              className="px-gutter-xs py-1 bg-navy-20 border border-muted-bronze text-warm-ivory rounded-xs font-mono text-mono-sm focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.id})
                </option>
              ))}
            </select>
            <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
              APPROVED REV: {activeReport.activeApprovedRevision} · SYNCED{' '}
              {activeReport.lastDataSyncAt.slice(0, 10)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              disabled={exportBusyFormat !== null}
              onClick={() => handleExportFormat('pdf')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                picture_as_pdf
              </span>
              <span>{exportBusyFormat === 'pdf' ? 'Preparing...' : 'Export PDF'}</span>
            </button>
            <button
              type="button"
              disabled={exportBusyFormat !== null}
              onClick={() => handleExportFormat('excel')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                grid_on
              </span>
              <span>{exportBusyFormat === 'excel' ? 'Building...' : 'Export Excel'}</span>
            </button>
            <button
              type="button"
              disabled={exportBusyFormat !== null}
              onClick={() => handleExportFormat('csv')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                table_view
              </span>
              <span>{exportBusyFormat === 'csv' ? 'Building...' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {/* Global Filters */}
        <ReportFilterBar
          filters={filters}
          available={liveCompiledReport.availableFilters}
          onChange={(next) => {
            setViewedSnapshot(null);
            setFilters(next);
          }}
          onReset={() => {
            setViewedSnapshot(null);
            setFilters(DEFAULT_REPORT_FILTERS);
          }}
        />

        {statusFeedback && (
          <div
            role={statusFeedback.tone === 'error' ? 'alert' : 'status'}
            className={`no-print px-gutter-md py-1.5 border-b flex items-center justify-between font-mono text-mono-sm ${
              statusFeedback.tone === 'error'
                ? 'bg-error/10 border-error/40 text-error'
                : 'bg-success/10 border-success/40 text-success'
            }`}
          >
            <span>{statusFeedback.text}</span>
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              className="underline uppercase text-[10px] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
          <aside className="no-print lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm lg:sticky lg:top-[56px] lg:self-start lg:max-h-[calc(100vh-56px)] lg:overflow-y-auto arch-scroll">
            <div className="flex items-center justify-between pb-1 border-b border-light-outline-variant/60">
              <span className="font-label text-label-md uppercase text-bronze-40">
                Report Sections
              </span>
              <span className="font-mono text-[10px] text-light-outline tabular-nums">
                {includedSections.length} / 8
              </span>
            </div>
            <nav aria-label="Report Sections" className="flex flex-col gap-gutter-xs">
              {REPORT_SECTIONS.map((sec) => {
                const active = activeSection === sec.id;
                const included = isInc(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className={`w-full text-left px-gutter-sm py-2 rounded-xs font-body text-body-sm text-light-on-surface border-l-2 transition-colors cursor-pointer flex items-center justify-between ${
                      active
                        ? 'bg-ivory-95 border-l-muted-bronze border-y border-r border-y-light-outline-variant/60 border-r-light-outline-variant/60 font-medium text-deep-navy'
                        : 'bg-light-surface-container-low/60 border-l-transparent border border-light-outline-variant/60 hover:border-light-secondary'
                    } ${!included ? 'opacity-50' : ''}`}
                  >
                    <span className="truncate">{sec.label}</span>
                    {!included && (
                      <span className="font-mono text-[10px] text-light-outline shrink-0">
                        Hidden
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="mt-gutter-sm p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs text-[11px] font-mono text-charcoal space-y-1">
              <span className="uppercase text-bronze-40 block">Reporting Provenance</span>
              <span className="block">Role Scope: {activeRole}</span>
              <span className="block">
                Demo Baselines: {activeReport.qualityValidation.demoSeededSections.length || 'None'}
              </span>
              <span className="block">
                Pending Rates: {activeReport.qualityValidation.pendingRatesCount}
              </span>
            </div>
          </aside>

          <div className="lg:col-span-9 p-gutter-md md:p-gutter-lg bg-light-surface flex flex-col gap-gutter-lg">
            <ReportGeneratorWizard
              compiledReport={liveCompiledReport}
              includedSections={includedSections}
              templates={reportState?.templates || []}
              snapshots={reportState?.snapshots || []}
              activeSnapshotId={viewedSnapshot?.reportId || null}
              exportBusyFormat={exportBusyFormat}
              onToggleSection={(id) =>
                setIncludedSections((prev) =>
                  prev.includes(id)
                    ? prev.length > 1
                      ? prev.filter((x) => x !== id)
                      : prev
                    : [...prev, id]
                )
              }
              onSetSections={setIncludedSections}
              onSaveTemplate={(name, pkgType) => {
                saveTemplate(activeProject.id, {
                  name,
                  packageType: pkgType,
                  includedSections,
                  filters,
                  createdBy: user.name,
                });
                setStatusFeedback({
                  tone: 'success',
                  text: `Saved reusable report template "${name}".`,
                });
              }}
              onApplyTemplate={handleApplyTemplate}
              onGenerateSnapshot={handleGenerateSnapshot}
              onExportFormat={handleExportFormat}
              onSelectHistoricalSnapshot={(snap) => setViewedSnapshot(snap)}
              onToggleArchiveSnapshot={(reportId) =>
                toggleArchiveSnapshot(activeProject.id, reportId)
              }
            />

            <AIReportingPanel report={activeReport} viewerRole={activeRole} />

            {isInc('sec-summary') && <ProjectSummarySection report={activeReport} />}
            {isInc('sec-engineering') && <EngineeringProgressSection report={activeReport} />}
            {isInc('sec-revisions') && <DesignRevisionSection report={activeReport} />}
            {isInc('sec-clashes') && <ClashIssueSection report={activeReport} />}
            {isInc('sec-quantities') && <QuantityEstimationSection report={activeReport} />}
            {isInc('sec-cost') && <MaterialCostSection report={activeReport} />}
            {isInc('sec-team') && <TeamActivitySection report={activeReport} />}
            {isInc('sec-customer') && <CustomerApprovalSection report={activeReport} />}
          </div>
        </div>
      </div>
    </AppShell>
  );
};

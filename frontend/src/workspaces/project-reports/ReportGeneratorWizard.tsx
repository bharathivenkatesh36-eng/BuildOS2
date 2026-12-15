import React, { useState } from 'react';
import type {
  CompiledProjectReport,
  GeneratedReportSnapshot,
  ReportExportFormat,
  ReportPackageType,
  ReportSectionId,
  SavedReportTemplate,
} from '../../types/reporting';

interface ReportGeneratorWizardProps {
  compiledReport: CompiledProjectReport;
  includedSections: ReportSectionId[];
  templates: SavedReportTemplate[];
  snapshots: GeneratedReportSnapshot[];
  activeSnapshotId: string | null;
  exportBusyFormat: ReportExportFormat | null;
  onToggleSection: (id: ReportSectionId) => void;
  onSetSections: (ids: ReportSectionId[]) => void;
  onSaveTemplate: (name: string, pkgType: ReportPackageType) => void;
  onApplyTemplate: (tpl: SavedReportTemplate) => void;
  onGenerateSnapshot: (title: string, pkgType: ReportPackageType, periodLabel: string) => void;
  onExportFormat: (format: ReportExportFormat, snapshot?: GeneratedReportSnapshot) => void;
  onSelectHistoricalSnapshot: (snap: GeneratedReportSnapshot | null) => void;
  onToggleArchiveSnapshot: (reportId: string) => void;
}

const ALL_SECTION_LABELS: Array<{ id: ReportSectionId; label: string }> = [
  { id: 'sec-summary', label: '01 · Summary' },
  { id: 'sec-engineering', label: '02 · Engineering' },
  { id: 'sec-revisions', label: '03 · Revisions' },
  { id: 'sec-clashes', label: '04 · Clashes' },
  { id: 'sec-quantities', label: '05 · Quantities' },
  { id: 'sec-cost', label: '06 · Cost' },
  { id: 'sec-team', label: '07 · Team Activity' },
  { id: 'sec-customer', label: '08 · Customer' },
];

export const ReportGeneratorWizard: React.FC<ReportGeneratorWizardProps> = ({
  compiledReport,
  includedSections,
  templates,
  snapshots,
  activeSnapshotId,
  exportBusyFormat,
  onToggleSection,
  onSetSections,
  onSaveTemplate,
  onApplyTemplate,
  onGenerateSnapshot,
  onExportFormat,
  onSelectHistoricalSnapshot,
  onToggleArchiveSnapshot,
}) => {
  const [title, setTitle] = useState(
    `${compiledReport.projectName} — Project Controls Report`
  );
  const [packageType, setPackageType] = useState<ReportPackageType>(
    'Full Executive & Technical Package'
  );
  const [periodLabel, setPeriodLabel] = useState('Period ending Dec 2026');
  const [templateName, setTemplateName] = useState('');
  const [compareSnapId, setCompareSnapId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'generate' | 'history' | 'templates'>('generate');

  const qv = compiledReport.qualityValidation;
  const compareSnap = snapshots.find((s) => s.reportId === compareSnapId);

  function applyPreset(pkg: ReportPackageType) {
    setPackageType(pkg);
    if (pkg === 'Full Executive & Technical Package') {
      onSetSections(ALL_SECTION_LABELS.map((s) => s.id));
    } else if (pkg === 'Engineering & Clash Coordination Package') {
      onSetSections(['sec-summary', 'sec-engineering', 'sec-revisions', 'sec-clashes']);
    } else if (pkg === 'Commercial QS & Cost Control Package') {
      onSetSections(['sec-summary', 'sec-quantities', 'sec-cost']);
    } else {
      onSetSections(['sec-summary', 'sec-revisions', 'sec-customer']);
    }
  }

  return (
    <div className="no-print bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('generate')}
            className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm uppercase cursor-pointer ${
              activeTab === 'generate'
                ? 'bg-deep-navy text-white'
                : 'bg-light-surface-container-low text-charcoal border border-light-outline-variant'
            }`}
          >
            Generate &amp; Validate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm uppercase cursor-pointer ${
              activeTab === 'history'
                ? 'bg-deep-navy text-white'
                : 'bg-light-surface-container-low text-charcoal border border-light-outline-variant'
            }`}
          >
            Snapshot History ({snapshots.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`px-gutter-sm py-1 rounded-xs font-label text-label-sm uppercase cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-deep-navy text-white'
                : 'bg-light-surface-container-low text-charcoal border border-light-outline-variant'
            }`}
          >
            Saved Templates ({templates.length})
          </button>
        </div>

        {activeSnapshotId && (
          <button
            type="button"
            onClick={() => onSelectHistoricalSnapshot(null)}
            className="px-gutter-sm py-1 bg-bronze-95 border border-muted-bronze rounded-xs font-mono text-[11px] text-deep-navy cursor-pointer"
          >
            Viewing Snapshot {activeSnapshotId} · Return to Live Data
          </button>
        )}
      </div>

      {activeTab === 'generate' && (
        <div className="flex flex-col gap-gutter-sm">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-xs">
            <div>
              <label className="font-label text-[10px] uppercase text-light-outline block mb-1">
                Report Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-gutter-sm py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </div>

            <div>
              <label className="font-label text-[10px] uppercase text-light-outline block mb-1">
                Report Package Type
              </label>
              <select
                value={packageType}
                onChange={(e) => applyPreset(e.target.value as ReportPackageType)}
                className="w-full px-gutter-xs py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                <option value="Full Executive & Technical Package">Full Executive &amp; Technical</option>
                <option value="Engineering & Clash Coordination Package">Engineering &amp; Clash Coordination</option>
                <option value="Commercial QS & Cost Control Package">Commercial QS &amp; Cost Control</option>
                <option value="Client Approval & Governance Package">Client Approval &amp; Governance</option>
              </select>
            </div>

            <div>
              <label className="font-label text-[10px] uppercase text-light-outline block mb-1">
                Reporting Period Label
              </label>
              <input
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                className="w-full px-gutter-sm py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </div>
          </div>

          {/* Section checkboxes */}
          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="font-label text-[10px] uppercase text-light-outline mr-1">
              Included Sections:
            </span>
            {ALL_SECTION_LABELS.map((sec) => {
              const checked = includedSections.includes(sec.id);
              return (
                <label
                  key={sec.id}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 border rounded-xs text-[11px] font-mono cursor-pointer ${
                    checked
                      ? 'bg-ivory-95 border-muted-bronze text-deep-navy'
                      : 'bg-light-surface-container-low border-light-outline-variant text-light-outline'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleSection(sec.id)}
                  />
                  <span>{sec.label}</span>
                </label>
              );
            })}
          </div>

          {/* Quality Validation Warnings */}
          {qv.missingFields.length > 0 && (
            <div className="p-2 bg-bronze-95 border border-muted-bronze rounded-xs text-[12px] text-deep-navy">
              <strong className="font-mono text-[10px] uppercase text-bronze-30 block mb-0.5">
                Pre-Generation Data Quality Check ({qv.missingFields.length} Notice{qv.missingFields.length > 1 ? 's' : ''})
              </strong>
              <ul className="list-disc pl-4 space-y-0.5">
                {qv.missingFields.map((msg, i) => (
                  <li key={i}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onGenerateSnapshot(title, packageType, periodLabel)}
                className="px-gutter-md py-1.5 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Generate Immutable Snapshot
              </button>
              <button
                type="button"
                disabled={exportBusyFormat !== null}
                onClick={() => onExportFormat('pdf')}
                className="px-gutter-sm py-1.5 border border-light-outline-variant hover:border-muted-bronze rounded-xs font-label text-label-sm uppercase cursor-pointer disabled:opacity-50"
              >
                {exportBusyFormat === 'pdf' ? 'Preparing PDF...' : 'Export PDF / Print'}
              </button>
              <button
                type="button"
                disabled={exportBusyFormat !== null}
                onClick={() => onExportFormat('excel')}
                className="px-gutter-sm py-1.5 border border-light-outline-variant hover:border-muted-bronze rounded-xs font-label text-label-sm uppercase cursor-pointer disabled:opacity-50"
              >
                {exportBusyFormat === 'excel' ? 'Building Excel...' : 'Export Multi-Sheet Excel'}
              </button>
              <button
                type="button"
                disabled={exportBusyFormat !== null}
                onClick={() => onExportFormat('csv')}
                className="px-gutter-sm py-1.5 border border-light-outline-variant hover:border-muted-bronze rounded-xs font-label text-label-sm uppercase cursor-pointer disabled:opacity-50"
              >
                {exportBusyFormat === 'csv' ? 'Building CSV...' : 'Export CSV'}
              </button>
            </div>

            <div className="flex items-center gap-1">
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Template name..."
                aria-label="Template name"
                className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-[12px]"
              />
              <button
                type="button"
                disabled={!templateName.trim()}
                onClick={() => {
                  onSaveTemplate(templateName.trim(), packageType);
                  setTemplateName('');
                }}
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[11px] uppercase disabled:opacity-40 cursor-pointer"
              >
                Save Config
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="flex flex-col gap-gutter-sm">
          {snapshots.length === 0 ? (
            <p className="font-body text-body-sm text-light-outline">
              No immutable report snapshots generated yet. Click "Generate Immutable Snapshot" to lock a reproducible point-in-time package.
            </p>
          ) : (
            <>
              <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs max-h-60 overflow-y-auto">
                {snapshots.map((snap) => {
                  const isStale = snap.sourceFingerprint !== compiledReport.sourceFingerprint;
                  const isViewing = activeSnapshotId === snap.reportId;
                  return (
                    <div
                      key={snap.reportId}
                      className={`p-2 flex flex-wrap items-center justify-between gap-2 ${
                        isViewing ? 'bg-ivory-95' : ''
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-medium text-deep-navy">
                            {snap.reportId}
                          </span>
                          <span className="font-body text-body-sm text-deep-navy">
                            {snap.title}
                          </span>
                          {isStale && (
                            <span className="px-1.5 py-0.5 bg-warning/10 border border-warning/40 rounded-xs font-mono text-[10px] uppercase text-warning">
                              Stale · Live Model Changed
                            </span>
                          )}
                          {snap.archived && (
                            <span className="px-1.5 py-0.5 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase text-light-outline">
                              Archived
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-light-outline block">
                          {snap.generatedAt.slice(0, 19).replace('T', ' ')} · By {snap.generatedBy} ({snap.viewerRole}) · Rev {snap.revisionRef}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectHistoricalSnapshot(isViewing ? null : snap)}
                          className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase cursor-pointer"
                        >
                          {isViewing ? 'Exit Snapshot' : 'Load Snapshot'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportFormat('pdf', snap)}
                          className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase cursor-pointer"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompareSnapId(compareSnapId === snap.reportId ? '' : snap.reportId)}
                          className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase cursor-pointer"
                        >
                          {compareSnapId === snap.reportId ? 'Hide Diff' : 'Compare vs Live'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleArchiveSnapshot(snap.reportId)}
                          className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase cursor-pointer"
                        >
                          {snap.archived ? 'Restore' : 'Archive'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {compareSnap && (
                <div className="p-gutter-sm bg-soft-stone border border-muted-bronze rounded-xs text-[12px]">
                  <strong className="font-mono text-[11px] uppercase text-bronze-40 block mb-1">
                    Historical Snapshot Comparison: {compareSnap.reportId} vs Live Project State
                  </strong>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      Weighted Progress: {compareSnap.compiledSnapshot.progressSeparation.weightedOverallPct}% →{' '}
                      <strong>{compiledReport.progressSeparation.weightedOverallPct}%</strong>
                    </div>
                    <div>
                      Open Clashes: {compareSnap.compiledSnapshot.clashRows.filter((c) => c.status !== 'Resolved').length} →{' '}
                      <strong>{compiledReport.clashRows.filter((c) => c.status !== 'Resolved').length}</strong>
                    </div>
                    <div>
                      Forecast Cost: {Math.round(compareSnap.compiledSnapshot.costLayerSummary.totalEstimatedCost).toLocaleString()} →{' '}
                      <strong>{Math.round(compiledReport.costLayerSummary.totalEstimatedCost).toLocaleString()}</strong>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'templates' && (
        <div className="flex flex-col gap-2">
          {templates.length === 0 ? (
            <p className="font-body text-body-sm text-light-outline">
              No saved report templates yet. Enter a name in the Generate tab and click "Save Config".
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-2 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-medium text-deep-navy block">{tpl.name}</span>
                    <span className="font-mono text-[10px] text-light-outline">
                      {tpl.packageType} · {tpl.includedSections.length} sections · By {tpl.createdBy}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyTemplate(tpl)}
                    className="px-gutter-sm py-1 bg-deep-navy text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Apply Template
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

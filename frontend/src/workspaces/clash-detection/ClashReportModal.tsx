import React, { useEffect, useState } from 'react';
import {
  Camera,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import { CanonicalBuildingModel, ClashRunSummary, DetectedClash } from '../../cad/types';
import { createClashRulePreset } from '../../engines/clash-detection/clashRules';
import {
  exportClashReportToXlsx,
  exportReportToPdf,
} from '../../services/documentExportService';
import {
  buildClashReportDocument,
  exportClashReportCsv,
  exportClashReportJson,
} from '../../services/reportService';

interface ClashReportModalProps {
  open: boolean;
  onClose: () => void;
  model: CanonicalBuildingModel;
  clashes: DetectedClash[];
  summary: ClashRunSummary | null;
  onCaptureViewport: () => string | null;
}

export const ClashReportModal: React.FC<ClashReportModalProps> = ({
  open,
  onClose,
  model,
  clashes,
  summary,
  onCaptureViewport,
}) => {
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setScreenshotUrl(onCaptureViewport());
    }
  }, [open, onCaptureViewport]);

  if (!open) return null;

  const activeRules =
    model.clashRules ||
    createClashRulePreset('full-6-discipline', model.clashClearanceMm ?? 50);

  const doc = buildClashReportDocument(
    model.projectId,
    model.projectName,
    model,
    clashes,
    activeRules,
    screenshotUrl
  );

  return (
    <div className="fixed inset-0 z-50 bg-deep-navy/70 flex items-center justify-center p-4">
      <div className="bg-white border border-[#C6BDB0] rounded-[2px] w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-deep-navy text-white flex items-center justify-between">
          <div>
            <h2 className="font-serif text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-muted-bronze" />
              BIM Clash Coordination Report Generator
            </h2>
            <p className="text-[11px] font-mono text-warm-ivory/75">
              {doc.projectName} · REV {doc.revision} · {clashes.length} records in scope
              {summary ? ` · Run ${summary.runId}` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close report modal"
            className="p-1 hover:bg-white/10 rounded-[2px]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Export Actions Bar */}
        <div className="px-5 py-2.5 bg-soft-stone border-b border-[#C6BDB0] flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => setScreenshotUrl(onCaptureViewport())}
            className="px-3 py-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-xs font-medium text-deep-navy hover:border-muted-bronze flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5 text-muted-bronze" /> Refresh 3D Viewport Snapshot
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => exportClashReportCsv(doc)}
              className="px-3 py-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-xs font-medium text-deep-navy hover:border-muted-bronze flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-muted-bronze" /> CSV
            </button>
            <button
              onClick={() => exportClashReportToXlsx(doc)}
              className="px-3 py-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-xs font-medium text-deep-navy hover:border-muted-bronze flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Excel (.XLSX)
            </button>
            <button
              onClick={() => exportClashReportJson(doc)}
              className="px-3 py-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-xs font-medium text-deep-navy hover:border-muted-bronze flex items-center gap-1.5 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-sky-700" /> JSON
            </button>
            <button
              onClick={() =>
                exportReportToPdf({
                  title: 'BIM Clash Coordination & Resolution Register',
                  subtitle: `Revision ${doc.revision} · Preset ${doc.presetId} (${doc.toleranceMm}mm clearance)`,
                  projectName: doc.projectName,
                  projectCode: doc.projectId,
                  filename: `${doc.projectId.toLowerCase()}-clash-report-rev${doc.revision}.pdf`,
                  snapshotDataUrl: screenshotUrl,
                  summaryCards: [
                    { label: 'Total Clashes', value: String(doc.totals.total) },
                    { label: 'Hard Clashes', value: String(doc.totals.hard) },
                    { label: 'Open Issues', value: String(doc.totals.open) },
                    { label: 'Resolved', value: String(doc.totals.resolved) },
                  ],
                  sections: [
                    {
                      heading: '1. Clash & Clearance Register',
                      headers: ['Code', 'Type', 'Component A', 'Component B', 'Floor / Grid', 'Measure', 'Status'],
                      rows: doc.clashes.map((c) => [
                        c.code,
                        c.severityTier || c.severity,
                        `${c.elementAName} (${c.disciplineA})`,
                        `${c.elementBName} (${c.disciplineB})`,
                        `${c.floorName || c.floorId} · ${c.gridRef}`,
                        c.severity === 'Hard Clash'
                          ? `${Math.round(c.penetrationMm)} mm`
                          : `${Math.round(c.clearanceMm)} mm gap`,
                        c.status,
                      ]),
                    },
                  ],
                })
              }
              className="px-3.5 py-1.5 bg-deep-navy text-white rounded-[2px] text-xs font-semibold hover:bg-deep-navy/90 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-muted-bronze" /> Download PDF
            </button>
          </div>
        </div>

        {/* Live Report Preview */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-white">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="p-3 bg-soft-stone border border-[#C6BDB0] rounded-[2px]">
              <div className="text-[10px] font-mono text-charcoal/60">TOTAL</div>
              <div className="text-xl font-serif font-bold text-deep-navy">
                {doc.totals.total}
              </div>
            </div>
            <div className="p-3 bg-soft-stone border border-[#C6BDB0] rounded-[2px]">
              <div className="text-[10px] font-mono text-charcoal/60">HARD CLASHES</div>
              <div className="text-xl font-serif font-bold text-red-700">
                {doc.totals.hard}
              </div>
            </div>
            <div className="p-3 bg-soft-stone border border-[#C6BDB0] rounded-[2px]">
              <div className="text-[10px] font-mono text-charcoal/60">CLEARANCE</div>
              <div className="text-xl font-serif font-bold text-amber-700">
                {doc.totals.clearance}
              </div>
            </div>
            <div className="p-3 bg-soft-stone border border-[#C6BDB0] rounded-[2px]">
              <div className="text-[10px] font-mono text-charcoal/60">OPEN</div>
              <div className="text-xl font-serif font-bold text-deep-navy">
                {doc.totals.open}
              </div>
            </div>
            <div className="p-3 bg-soft-stone border border-[#C6BDB0] rounded-[2px]">
              <div className="text-[10px] font-mono text-charcoal/60">RESOLVED</div>
              <div className="text-xl font-serif font-bold text-emerald-700">
                {doc.totals.resolved}
              </div>
            </div>
          </div>

          {screenshotUrl && (
            <div className="border border-[#C6BDB0] rounded-[2px] overflow-hidden">
              <div className="px-3 py-1.5 bg-soft-stone border-b border-[#C6BDB0] text-[10px] font-mono uppercase text-charcoal/70">
                Captured 3D BIM Coordination Viewport Snapshot
              </div>
              <img
                src={screenshotUrl}
                alt="3D BIM Clash Coordination Snapshot"
                className="w-full max-h-64 object-contain bg-[#F7F6F2]"
              />
            </div>
          )}

          <div className="border border-[#C6BDB0] rounded-[2px] overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-soft-stone border-b border-[#C6BDB0] text-[10px] font-mono uppercase text-charcoal/70">
                <tr>
                  <th className="py-2 px-2.5">Code</th>
                  <th className="py-2 px-2.5">Tier</th>
                  <th className="py-2 px-2.5">Component A</th>
                  <th className="py-2 px-2.5">Component B</th>
                  <th className="py-2 px-2.5">Floor / Grid</th>
                  <th className="py-2 px-2.5">Penetration / Gap</th>
                  <th className="py-2 px-2.5">Volume</th>
                  <th className="py-2 px-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6BDB0]/50">
                {doc.clashes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 px-2.5 font-mono font-bold text-deep-navy">
                      {c.code}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.severityTier || c.severity}
                    </td>
                    <td className="py-1.5 px-2.5">
                      {c.elementAName} ({c.disciplineA})
                    </td>
                    <td className="py-1.5 px-2.5">
                      {c.elementBName} ({c.disciplineB})
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.floorName || c.floorId} · {c.gridRef}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.severity === 'Hard Clash'
                        ? `${Math.round(c.penetrationMm)} mm`
                        : `${Math.round(c.clearanceMm)} mm gap`}
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">
                      {c.overlapVolumeCm3 ?? 0} cm³
                    </td>
                    <td className="py-1.5 px-2.5 font-mono text-[10px]">{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

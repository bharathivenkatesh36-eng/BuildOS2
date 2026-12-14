import type {
  CanonicalBuildingModel,
  ClashRuleConfig,
  ClashRunSummary,
  DetectedClash,
} from '../cad/types';

export interface ClashReportDocument {
  title: string;
  projectName: string;
  projectId: string;
  revision: number;
  generatedAt: string;
  isDemoModel: boolean;
  toleranceMm: number;
  presetId: string;
  runSummary?: ClashRunSummary;
  totals: {
    total: number;
    hard: number;
    clearance: number;
    critical: number;
    major: number;
    open: number;
    resolved: number;
  };
  screenshotDataUrl?: string | null;
  clashes: DetectedClash[];
}

export function buildClashReportDocument(
  projectId: string,
  projectName: string,
  model: CanonicalBuildingModel,
  clashes: DetectedClash[],
  rules: ClashRuleConfig,
  screenshotDataUrl?: string | null
): ClashReportDocument {
  return {
    title: `${projectName} — 3D BIM Coordination & Clash Report`,
    projectName,
    projectId,
    revision: model.revision,
    generatedAt: new Date().toLocaleString(),
    isDemoModel: projectId.startsWith('PRJ-') || projectId.startsWith('TEST-'),
    toleranceMm: rules.defaultClearanceMm,
    presetId: rules.presetId,
    runSummary: model.lastClashRun,
    totals: {
      total: clashes.length,
      hard: clashes.filter((c) => c.severity === 'Hard Clash').length,
      clearance: clashes.filter((c) => c.severity === 'Clearance Issue').length,
      critical: clashes.filter((c) => c.severityTier === 'Critical').length,
      major: clashes.filter((c) => c.severityTier === 'Major').length,
      open: clashes.filter(
        (c) => c.status === 'Open' || c.status === 'Assigned' || c.status === 'Review' || c.status === 'Reopened'
      ).length,
      resolved: clashes.filter((c) => c.status === 'Resolved' || c.status === 'Approved').length,
    },
    screenshotDataUrl,
    clashes,
  };
}

function csvEscape(val: string | number | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportClashReportCsv(doc: ClashReportDocument): void {
  const header = [
    'Code',
    'Clash Type',
    'Tier',
    'Status',
    'Discipline A',
    'Element A',
    'Discipline B',
    'Element B',
    'Floor',
    'Grid',
    'Zone',
    'Penetration (mm)',
    'Min Clearance (mm)',
    'Required Clearance (mm)',
    'Overlap Vol (cm3)',
    'Center X/Y/Z (mm)',
    'Assignee',
    'Resolution Note',
  ].join(',');

  const rows = doc.clashes.map((c) =>
    [
      csvEscape(c.code),
      csvEscape(c.severity),
      csvEscape(c.severityTier || 'Major'),
      csvEscape(c.status),
      csvEscape(c.disciplineA),
      csvEscape(c.elementAName),
      csvEscape(c.disciplineB),
      csvEscape(c.elementBName),
      csvEscape(c.floorName || c.floorId),
      csvEscape(c.gridRef),
      csvEscape(c.zoneName || ''),
      c.penetrationMm,
      c.clearanceMm,
      c.requiredClearanceMm ?? doc.toleranceMm,
      c.overlapVolumeCm3 ?? 0,
      csvEscape(`(${c.centerMm.x}, ${c.centerMm.y}, ${c.centerMm.z})`),
      csvEscape(c.assignee || 'Unassigned'),
      csvEscape(c.resolutionNote || ''),
    ].join(',')
  );

  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${doc.projectId.toLowerCase()}-clash-report-rev${doc.revision}.csv`);
}

export function exportClashReportExcelXls(doc: ClashReportDocument): void {
  const rowsHtml = doc.clashes
    .map(
      (c) => `<tr>
        <td>${c.code}</td>
        <td>${c.severity}</td>
        <td>${c.severityTier || 'Major'}</td>
        <td>${c.status}</td>
        <td>${c.disciplineA}</td>
        <td>${escapeHtml(c.elementAName)}</td>
        <td>${c.disciplineB}</td>
        <td>${escapeHtml(c.elementBName)}</td>
        <td>${escapeHtml(c.floorName || c.floorId)}</td>
        <td>${escapeHtml(c.gridRef)}</td>
        <td>${c.penetrationMm}</td>
        <td>${c.clearanceMm}</td>
        <td>${c.overlapVolumeCm3 ?? 0}</td>
        <td>${escapeHtml(c.assignee || 'Unassigned')}</td>
        <td>${escapeHtml(c.resolutionNote || '')}</td>
      </tr>`
    )
    .join('');

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="utf-8" /></head>
    <body>
      <h3>${escapeHtml(doc.title)} (REV ${doc.revision})</h3>
      <p>Generated: ${escapeHtml(doc.generatedAt)} | Clearance Rule: ${doc.toleranceMm} mm | Rule Preset: ${doc.presetId}</p>
      <table border="1">
        <thead>
          <tr>
            <th>Code</th><th>Type</th><th>Tier</th><th>Status</th>
            <th>Disc A</th><th>Component A</th><th>Disc B</th><th>Component B</th>
            <th>Floor</th><th>Grid</th><th>Penetration mm</th><th>Clearance mm</th>
            <th>Overlap cm3</th><th>Assignee</th><th>Notes</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </body>
  </html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
  triggerDownload(blob, `${doc.projectId.toLowerCase()}-clash-register-rev${doc.revision}.xls`);
}

export function exportClashReportJson(doc: ClashReportDocument): void {
  const cleanDoc = { ...doc, screenshotDataUrl: doc.screenshotDataUrl ? '[embedded PNG]' : null };
  const blob = new Blob([JSON.stringify(cleanDoc, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${doc.projectId.toLowerCase()}-clash-payload-rev${doc.revision}.json`);
}

export function printClashReportPdf(): void {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { computePolygonBoundsMm, wallCornersMm } from '../cad/geometry';
import type { CanonicalBuildingModel } from '../cad/types';
import type { BoqLineItem, CompleteProjectCostPlan } from '../types/estimation';
import type { CompiledProjectReport, ReportSectionId } from '../types/reporting';
import type { ClashReportDocument } from './reportService';

export interface PdfReportSectionTable {
  heading: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export interface PdfReportPayload {
  title: string;
  subtitle?: string;
  projectName: string;
  projectCode?: string;
  filename: string;
  summaryCards?: Array<{ label: string; value: string }>;
  snapshotDataUrl?: string | null;
  sections: PdfReportSectionTable[];
}

function fitWidths(rows: Array<Record<string, unknown>>): Array<{ wch: number }> {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((k) => {
    let max = k.length + 2;
    for (const r of rows.slice(0, 60)) {
      const len = String(r[k] ?? '').length + 2;
      if (len > max) max = len;
    }
    return { wch: Math.min(44, Math.max(10, max)) };
  });
}

function appendSheet(
  wb: XLSX.WorkBook,
  name: string,
  rows: Array<Record<string, unknown>>
) {
  const safeRows = rows.length > 0 ? rows : [{ Status: 'No records in active scope' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  ws['!cols'] = fitWidths(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
}

function workbookToXlsxBlob(wb: XLSX.WorkBook): Blob {
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * Multi-sheet BOQ & Cost Estimate Excel (.xlsx) export.
 */
export function exportBoqToXlsx(params: {
  projectId: string;
  projectName: string;
  currency: string;
  boqItems: BoqLineItem[];
  costPlan?: CompleteProjectCostPlan;
}): void {
  const { projectId, projectName, currency, boqItems, costPlan } = params;
  const wb = XLSX.utils.book_new();

  const pricedTotal = boqItems.reduce((acc, it) => acc + (it.amount || 0), 0);
  const summaryRows: Array<Record<string, unknown>> = [
    { Field: 'Project Name', Value: projectName },
    { Field: 'Project ID', Value: projectId },
    { Field: 'Currency', Value: currency },
    { Field: 'BOQ Line Count', Value: boqItems.length },
    { Field: 'Priced BOQ Total', Value: Math.round(pricedTotal * 100) / 100 },
    ...(costPlan
      ? [
          {
            Field: 'Direct Construction Cost',
            Value: Math.round(costPlan.directConstructionCost * 100) / 100,
          },
          {
            Field: 'Construction Contract Cost',
            Value: Math.round(costPlan.constructionContractCost * 100) / 100,
          },
          {
            Field: 'Total Development Cost',
            Value: Math.round(costPlan.totalDevelopmentCost * 100) / 100,
          },
        ]
      : []),
    { Field: 'Exported At', Value: new Date().toISOString().slice(0, 19).replace('T', ' ') },
  ];
  appendSheet(wb, 'Summary', summaryRows);

  const takeoffRows = boqItems.map((it) => ({
    'Item Code': it.itemCode,
    'Work Section': it.workSection,
    Discipline: it.discipline,
    Floor: it.floorName || 'All Floors',
    Description: it.description,
    Specification: it.specification,
    Unit: it.unit,
    Quantity: Math.round(it.quantity * 100) / 100,
    Basis: it.confidence,
  }));
  appendSheet(wb, 'Quantity Takeoff', takeoffRows);

  const costRows = boqItems.map((it) => ({
    'Item Code': it.itemCode,
    Description: it.description,
    Discipline: it.discipline,
    Unit: it.unit,
    Quantity: Math.round(it.quantity * 100) / 100,
    [`Unit Rate (${currency})`]: it.rate ?? 'Pending',
    [`Amount (${currency})`]: Math.round((it.amount || 0) * 100) / 100,
    'Rate Source': it.rateSource,
  }));
  appendSheet(wb, 'Cost Breakdown', costRows);

  XLSX.writeFile(wb, `${projectId.toLowerCase()}-boq-estimate.xlsx`);
}

/**
 * Multi-sheet Clash Detection Excel (.xlsx) export.
 */
export function exportClashReportToXlsx(doc: ClashReportDocument): void {
  const wb = XLSX.utils.book_new();
  appendSheet(wb, 'Clash Summary', [
    { Metric: 'Project', Value: `${doc.projectName} (${doc.projectId})` },
    { Metric: 'Revision', Value: `REV ${doc.revision}` },
    { Metric: 'Rule Preset', Value: doc.presetId },
    { Metric: 'Clearance Tolerance (mm)', Value: doc.toleranceMm },
    { Metric: 'Total Clashes', Value: doc.totals.total },
    { Metric: 'Hard Clashes', Value: doc.totals.hard },
    { Metric: 'Clearance Issues', Value: doc.totals.clearance },
    { Metric: 'Open Issues', Value: doc.totals.open },
    { Metric: 'Resolved / Approved', Value: doc.totals.resolved },
  ]);

  appendSheet(
    wb,
    'Clash Register',
    doc.clashes.map((c) => ({
      Code: c.code,
      Type: c.severity,
      Tier: c.severityTier || 'Major',
      Status: c.status,
      'Discipline A': c.disciplineA,
      'Element A': c.elementAName,
      'Discipline B': c.disciplineB,
      'Element B': c.elementBName,
      Floor: c.floorName || c.floorId,
      Grid: c.gridRef,
      'Penetration (mm)': Math.round(c.penetrationMm),
      'Clearance (mm)': Math.round(c.clearanceMm),
      'Overlap Vol (cm3)': c.overlapVolumeCm3 ?? 0,
      Assignee: c.assignee || 'Unassigned',
      Note: c.resolutionNote || '',
    }))
  );

  XLSX.writeFile(
    wb,
    `${doc.projectId.toLowerCase()}-clash-register-rev${doc.revision}.xlsx`
  );
}

/**
 * Builds a real multi-sheet .xlsx Blob for Project Reports.
 */
export function buildProjectReportXlsxBlob(
  report: CompiledProjectReport,
  sections: ReportSectionId[]
): Blob {
  const wb = XLSX.utils.book_new();
  const inc = new Set(sections);

  appendSheet(
    wb,
    'Executive Summary',
    report.summaryMetrics.map((m) => ({
      Metric: m.label,
      Value: m.value,
      Date: m.reportingDate,
      Source: m.dataSource,
      Provenance: m.provenance,
    }))
  );

  if (inc.has('sec-engineering')) {
    appendSheet(
      wb,
      'Engineering Progress',
      report.engineeringRows.map((e) => ({
        Discipline: e.discipline,
        Lead: e.owner,
        'Planned %': e.plannedPct,
        'Actual %': e.actualPct,
        'Variance %': e.variancePct,
        Status: e.statusLabel,
        'Pending Deliverables': e.pendingDeliverablesCount,
        'Open Issues': e.openIssuesCount,
      }))
    );
  }

  if (inc.has('sec-revisions')) {
    appendSheet(
      wb,
      'Design Revisions',
      report.revisionRows.map((r) => ({
        Revision: r.revisionLabel,
        Author: r.author,
        Date: r.createdAt,
        Lifecycle: r.lifecycleState,
        Approval: r.approvalStatus,
        'Changed Elements': r.changedComponentsCount,
        Summary: r.summary,
      }))
    );
  }

  if (inc.has('sec-clashes')) {
    appendSheet(
      wb,
      'Clashes',
      report.clashRows.map((c) => ({
        Code: c.code,
        Title: c.title,
        Disciplines: c.disciplines,
        Floor: c.floorName,
        Location: c.location,
        Severity: c.severity,
        Status: c.status,
        Assignee: c.assignee,
        'Aging (Days)': c.agingDays,
      }))
    );
  }

  if (inc.has('sec-quantities')) {
    appendSheet(
      wb,
      'Quantity Takeoff',
      report.quantityRows.map((q) => ({
        Code: q.boqCode,
        Description: q.description,
        Discipline: q.discipline,
        Floor: q.floorName,
        Quantity: q.estimatedQty,
        Unit: q.unit,
        Basis: q.basisTag,
        Rule: q.measurementRule,
      }))
    );
  }

  if (inc.has('sec-cost')) {
    appendSheet(
      wb,
      'Cost Breakdown',
      report.costRows.map((c) => ({
        ID: c.id,
        Item: c.boqItem,
        Category: c.category,
        Discipline: c.discipline,
        Qty: c.quantity,
        Unit: c.unit,
        [`Unit Rate (${report.costLayerSummary.currency})`]: c.unitRate ?? 'Pending',
        [`Estimated Amount (${report.costLayerSummary.currency})`]: c.estimatedAmount,
        'Rate Source': c.rateSource,
        Provenance: c.provenance,
      }))
    );
  }

  if (inc.has('sec-customer')) {
    appendSheet(
      wb,
      'Client Approvals',
      report.customerApprovalRows.map((a) => ({
        Request: a.requestCode,
        Title: a.title,
        Category: a.category,
        Revision: a.relatedRevision,
        Submitted: a.submissionDate,
        Actor: a.customerActor,
        Status: a.status,
        DecisionDate: a.decisionDate,
        Impact: a.costImpact,
      }))
    );
  }

  return workbookToXlsxBlob(wb);
}

/**
 * Generates an editorial Navy/Bronze formatted PDF report using jsPDF.
 */
export function exportReportToPdf(payload: PdfReportPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  // Navy editorial header banner
  doc.setFillColor(23, 42, 53); // #172A35 Deep Navy
  doc.rect(0, 0, pageW, 28, 'F');
  doc.setFillColor(177, 139, 96); // #B18B60 Muted Bronze
  doc.rect(0, 28, pageW, 1.2, 'F');

  doc.setTextColor(216, 189, 155);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BUILDOS · ARCHITECTURAL & BIM PROJECT DELIVERABLE', margin, 9);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(payload.title.slice(0, 72), margin, 17);

  doc.setTextColor(234, 228, 216);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const metaLine = `${payload.projectName}${
    payload.projectCode ? ` (${payload.projectCode})` : ''
  } · ${payload.subtitle || 'Generated'} · ${new Date().toLocaleDateString()}`;
  doc.text(metaLine.slice(0, 95), margin, 24);

  let y = 36;

  // Summary KPI Cards
  if (payload.summaryCards && payload.summaryCards.length > 0) {
    const count = Math.min(4, payload.summaryCards.length);
    const gap = 3;
    const cardW = (contentW - gap * (count - 1)) / count;
    payload.summaryCards.slice(0, 4).forEach((c, idx) => {
      const x = margin + idx * (cardW + gap);
      doc.setFillColor(247, 246, 242);
      doc.setDrawColor(210, 203, 192);
      doc.rect(x, y, cardW, 15, 'FD');
      doc.setTextColor(120, 88, 50);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(c.label.toUpperCase().slice(0, 24), x + 2.5, y + 5.5);
      doc.setTextColor(23, 42, 53);
      doc.setFontSize(10.5);
      doc.text(String(c.value).slice(0, 20), x + 2.5, y + 11.8);
    });
    y += 20;
  }

  // Optional 3D Snapshot Image
  if (payload.snapshotDataUrl && payload.snapshotDataUrl.startsWith('data:image/')) {
    const imgH = 56;
    if (y + imgH > pageH - 18) {
      doc.addPage();
      y = 16;
    }
    doc.setDrawColor(198, 189, 176);
    doc.rect(margin, y, contentW, imgH);
    try {
      doc.addImage(payload.snapshotDataUrl, 'PNG', margin + 1, y + 1, contentW - 2, imgH - 2);
      y += imgH + 6;
    } catch {
      // Ignore invalid image data URLs
    }
  }

  // Structured Sections & Paginated Tables
  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 16;
    }
  };

  for (const sec of payload.sections) {
    ensureSpace(18);
    doc.setTextColor(23, 42, 53);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(sec.heading, margin, y);
    y += 2;
    doc.setDrawColor(177, 139, 96);
    doc.line(margin, y, margin + contentW, y);
    y += 4;

    if (sec.rows.length === 0) {
      doc.setTextColor(110, 110, 108);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.text('No records in the active scope.', margin, y + 2);
      y += 8;
      continue;
    }

    const colCount = Math.max(1, sec.headers.length);
    const colW = contentW / colCount;
    const drawTableHeader = () => {
      doc.setFillColor(23, 42, 53);
      doc.rect(margin, y, contentW, 6.5, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      sec.headers.forEach((h, i) => {
        doc.text(String(h).slice(0, Math.floor(colW / 1.8)), margin + i * colW + 1.5, y + 4.5);
      });
      y += 6.5;
    };

    drawTableHeader();

    sec.rows.slice(0, 120).forEach((row, rIdx) => {
      if (y + 6.5 > pageH - 15) {
        doc.addPage();
        y = 16;
        drawTableHeader();
      }
      if (rIdx % 2 === 1) {
        doc.setFillColor(247, 246, 242);
        doc.rect(margin, y, contentW, 6, 'F');
      }
      doc.setDrawColor(230, 226, 218);
      doc.line(margin, y + 6, margin + contentW, y + 6);
      doc.setTextColor(37, 43, 46);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      row.forEach((cell, i) => {
        const maxChars = Math.max(8, Math.floor(colW / 1.75));
        doc.text(String(cell ?? '').slice(0, maxChars), margin + i * colW + 1.5, y + 4.2);
      });
      y += 6;
    });
    y += 6;
  }

  // Footer Page Numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 118);
    doc.text(
      `BuildOS BIM Deliverable · ${payload.projectName} · Page ${p} of ${totalPages}`,
      margin,
      pageH - 7
    );
  }

  doc.save(payload.filename.endsWith('.pdf') ? payload.filename : `${payload.filename}.pdf`);
}

/**
 * Exports a crisp vector architectural floor plan sheet (.PDF) using jsPDF.
 */
export function exportFloorSheetToPdf(
  model: CanonicalBuildingModel,
  floorId: string
): void {
  const floor = model.floors.find((f) => f.id === floorId) || model.floors[0];
  const walls = model.walls.filter((w) => w.floorId === floor.id && w.visible);
  const openings = model.openings.filter((o) => o.floorId === floor.id && o.visible);
  const rooms = model.rooms.filter((r) => r.floorId === floor.id && r.visible);
  const objects = model.objects.filter((o) => o.floorId === floor.id && o.visible);
  const routes = (model.routes || []).filter((r) => r.floorId === floor.id && r.visible);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 297
  const pageH = doc.internal.pageSize.getHeight(); // 210
  const sheetMargin = 10;
  const drawX = sheetMargin + 4;
  const drawY = sheetMargin + 4;
  const drawW = pageW - sheetMargin * 2 - 8;
  const drawH = pageH - sheetMargin * 2 - 26;

  // Compute model bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const w of walls) {
    minX = Math.min(minX, w.startMm.x, w.endMm.x);
    minY = Math.min(minY, w.startMm.y, w.endMm.y);
    maxX = Math.max(maxX, w.startMm.x, w.endMm.x);
    maxY = Math.max(maxY, w.startMm.y, w.endMm.y);
  }
  for (const o of objects) {
    minX = Math.min(minX, o.xMm - o.widthMm / 2);
    minY = Math.min(minY, o.yMm - o.depthMm / 2);
    maxX = Math.max(maxX, o.xMm + o.widthMm / 2);
    maxY = Math.max(maxY, o.yMm + o.depthMm / 2);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 14000;
    maxY = 9000;
  }

  const padMm = 1200;
  minX -= padMm;
  minY -= padMm;
  maxX += padMm;
  maxY += padMm;
  const spanX = Math.max(2000, maxX - minX);
  const spanY = Math.max(2000, maxY - minY);
  const scale = Math.min(drawW / spanX, drawH / spanY);
  const offX = drawX + (drawW - spanX * scale) / 2;
  const offY = drawY + (drawH - spanY * scale) / 2;
  const px = (xMm: number) => offX + (xMm - minX) * scale;
  const py = (yMm: number) => offY + (yMm - minY) * scale;

  // Outer architectural border
  doc.setDrawColor(23, 42, 53);
  doc.setLineWidth(0.5);
  doc.rect(sheetMargin, sheetMargin, pageW - sheetMargin * 2, pageH - sheetMargin * 2);

  // Room Zones
  doc.setFont('helvetica', 'bold');
  for (const r of rooms) {
    if (r.polygonMm.length < 3) continue;
    const b = computePolygonBoundsMm(r.polygonMm);
    doc.setTextColor(23, 42, 53);
    doc.setFontSize(7.5);
    doc.text(r.name.toUpperCase(), px(b.centroid.x), py(b.centroid.y) - 1.2, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 88, 50);
    doc.setFontSize(6.5);
    doc.text(`${r.areaSqM.toFixed(1)} m2`, px(b.centroid.x), py(b.centroid.y) + 2.2, {
      align: 'center',
    });
    doc.setFont('helvetica', 'bold');
  }

  // Objects (Columns, Furniture, Slabs)
  for (const obj of objects) {
    doc.setDrawColor(94, 95, 92);
    doc.setLineWidth(0.2);
    const w = obj.widthMm * scale;
    const h = obj.depthMm * scale;
    if (obj.kind === 'column') {
      doc.setFillColor(23, 42, 53);
      doc.rect(px(obj.xMm) - w / 2, py(obj.yMm) - h / 2, w, h, 'FD');
    } else {
      doc.rect(px(obj.xMm) - w / 2, py(obj.yMm) - h / 2, w, h);
    }
  }

  // MEP Routes
  for (const rt of routes) {
    if (rt.pointsMm.length < 2) continue;
    doc.setDrawColor(
      rt.discipline === 'Electrical' ? 217 : rt.discipline === 'Plumbing' ? 63 : 45,
      rt.discipline === 'Electrical' ? 155 : rt.discipline === 'Plumbing' ? 136 : 90,
      rt.discipline === 'Electrical' ? 38 : rt.discipline === 'Plumbing' ? 184 : 67
    );
    doc.setLineWidth(0.35);
    for (let i = 1; i < rt.pointsMm.length; i++) {
      doc.line(
        px(rt.pointsMm[i - 1].x),
        py(rt.pointsMm[i - 1].y),
        px(rt.pointsMm[i].x),
        py(rt.pointsMm[i].y)
      );
    }
  }

  // Structural & Architectural Walls
  for (const w of walls) {
    const corners = wallCornersMm(w);
    doc.setFillColor(220, 214, 202);
    doc.setDrawColor(23, 42, 53);
    doc.setLineWidth(0.35);
    const linesArr = corners.map((c, idx) => {
      const next = corners[(idx + 1) % corners.length];
      return [px(next.x) - px(c.x), py(next.y) - py(c.y)];
    });
    void linesArr;
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      doc.line(px(a.x), py(a.y), px(b.x), py(b.y));
    }
    doc.line(px(w.startMm.x), py(w.startMm.y), px(w.endMm.x), py(w.endMm.y));
  }

  // Openings
  for (const op of openings) {
    const host = walls.find((w) => w.id === op.hostWallId);
    if (!host) continue;
    const dx = host.endMm.x - host.startMm.x;
    const dy = host.endMm.y - host.startMm.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const x1 = host.startMm.x + ux * op.offsetAlongWallMm;
    const y1 = host.startMm.y + uy * op.offsetAlongWallMm;
    const x2 = x1 + ux * op.widthMm;
    const y2 = y1 + uy * op.widthMm;
    doc.setDrawColor(op.kind === 'door' ? 177 : 63, op.kind === 'door' ? 139 : 136, op.kind === 'door' ? 96 : 184);
    doc.setLineWidth(0.6);
    doc.line(px(x1), py(y1), px(x2), py(y2));
  }

  // Architectural Title Block
  const tbY = pageH - sheetMargin - 16;
  doc.setFillColor(23, 42, 53);
  doc.rect(sheetMargin, tbY, pageW - sheetMargin * 2, 16, 'F');
  doc.setFillColor(177, 139, 96);
  doc.rect(sheetMargin, tbY, 3, 16, 'F');
  doc.setTextColor(216, 189, 155);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BUILDOS ARCHITECTURAL FLOOR SHEET', sheetMargin + 7, tbY + 6);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text(
    `${model.projectName} — ${floor.name.toUpperCase()} (${floor.shortLabel})`,
    sheetMargin + 7,
    tbY + 12
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(234, 228, 216);
  doc.text(
    `REV ${model.revision} · ${walls.length} Walls · ${rooms.length} Rooms · ${objects.length} Objects · Sheet A-10${floor.levelNumber}`,
    pageW - sheetMargin - 6,
    tbY + 10.5,
    { align: 'right' }
  );

  doc.save(`${model.projectId.toLowerCase()}-${floor.id}-sheet.pdf`);
}

import { formatCurrencyValue } from '../engines/costing/regionalAdjustment';
import type { UnifiedQuantityTakeoffResult } from '../engines/quantity/quantityEngine';
import type {
  BoqLineItem,
  CompleteProjectCostPlan,
  EstimateQualitySummary,
  EquipmentAllocationRow,
  LabourAllocationRow,
  MaterialProcurementRow,
  ProjectEstimationSetup,
  RateAnalysisBreakdown,
  RegionalCostProfile,
} from '../types/estimation';

export interface EstimationReportDocument {
  title: string;
  generatedAt: string;
  revisionLabel: string;
  setup: ProjectEstimationSetup;
  regionalProfile: RegionalCostProfile;
  quality: EstimateQualitySummary;
  takeoff: UnifiedQuantityTakeoffResult;
  boqItems: BoqLineItem[];
  costPlan: CompleteProjectCostPlan;
  rateAnalyses: RateAnalysisBreakdown[];
  labourRows: LabourAllocationRow[];
  equipmentRows: EquipmentAllocationRow[];
  procurementRows: MaterialProcurementRow[];
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function esc(v: string | number | null | undefined): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportEstimationExcelXls(doc: EstimationReportDocument): void {
  const fmt = (n: number) => formatCurrencyValue(n, doc.setup.currency);
  const boqRowsHtml = doc.boqItems
    .map(
      (b) => `<tr>
        <td>${esc(b.itemNumber)}</td>
        <td>${esc(b.itemCode)}</td>
        <td>${esc(b.workSection)}</td>
        <td>${esc(b.discipline)}</td>
        <td>${esc(b.floorName)}</td>
        <td>${esc(b.description)}</td>
        <td>${esc(b.specification)}</td>
        <td>${esc(b.unit)}</td>
        <td>${b.quantity}</td>
        <td>${b.rate ?? 'PENDING'}</td>
        <td>${b.amount}</td>
        <td>${esc(b.rateSource)}</td>
        <td>${esc(b.confidence)}</td>
        <td>${esc(b.measurementReference)}</td>
      </tr>`
    )
    .join('');

  const procRowsHtml = doc.procurementRows
    .map(
      (p) => `<tr>
        <td>${esc(p.materialName)}</td>
        <td>${esc(p.category)}</td>
        <td>${p.netRequiredQty} ${esc(p.unit)}</td>
        <td>${p.wastagePct}%</td>
        <td>${p.grossProcurementQty} ${esc(p.unit)}</td>
        <td>${p.packsRequired} × ${esc(p.packLabel)}</td>
        <td>${p.requiredDeliveryDate}</td>
        <td>${esc(p.priority)}</td>
        <td>${p.estimatedProcurementCost}</td>
      </tr>`
    )
    .join('');

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="utf-8" /></head>
    <body>
      <h2>${esc(doc.title)}</h2>
      <p>Revision: ${esc(doc.revisionLabel)} | Location: ${esc(doc.setup.city)}, ${esc(doc.setup.state)}, ${esc(doc.setup.country)} | Standard: ${esc(doc.setup.measurementStandard)} | Schedule: ${esc(doc.regionalProfile.scheduleEdition)}</p>
      <p>Maturity: ${esc(doc.quality.maturityLevel)} | Confidence: ${esc(doc.quality.confidenceClass)} | Total Development Cost: ${esc(fmt(doc.costPlan.totalDevelopmentCost))}</p>

      <h3>Cost Plan Summary (${esc(doc.setup.currency)})</h3>
      <table border="1">
        <tr><th>Component</th><th>Amount</th></tr>
        <tr><td>Direct Construction Cost (Material + Labour + Equipment + Subcontract + Logistics)</td><td>${doc.costPlan.directConstructionCost}</td></tr>
        <tr><td>Site Preliminaries</td><td>${doc.costPlan.sitePreliminaries}</td></tr>
        <tr><td>Contractor Overheads &amp; Profit</td><td>${doc.costPlan.contractorOverheads + doc.costPlan.contractorProfit}</td></tr>
        <tr><td>Construction Contract Cost</td><td>${doc.costPlan.constructionContractCost}</td></tr>
        <tr><td>Design &amp; Statutory Costs</td><td>${doc.costPlan.designAndConsultantFees + doc.costPlan.statutoryAndAuthorityCosts}</td></tr>
        <tr><td>Risk Contingency &amp; Price Escalation</td><td>${doc.costPlan.riskAndContingency + doc.costPlan.priceEscalation}</td></tr>
        <tr><td>Net Tax Impact (after ITC)</td><td>${doc.costPlan.netProjectTax}</td></tr>
        <tr><td><strong>Total Estimated Development Cost</strong></td><td><strong>${doc.costPlan.totalDevelopmentCost}</strong></td></tr>
      </table>

      <h3>Detailed Bill of Quantities</h3>
      <table border="1">
        <thead>
          <tr>
            <th>No</th><th>Code</th><th>Work Section</th><th>Discipline</th><th>Floor</th>
            <th>Description</th><th>Specification</th><th>Unit</th><th>Qty</th>
            <th>Rate</th><th>Amount</th><th>Rate Source</th><th>Confidence</th><th>Measurement Ref</th>
          </tr>
        </thead>
        <tbody>${boqRowsHtml}</tbody>
      </table>

      <h3>Material Demand &amp; Procurement Schedule</h3>
      <table border="1">
        <thead>
          <tr><th>Material</th><th>Category</th><th>Net Qty</th><th>Wastage</th><th>Gross Qty</th><th>Packs</th><th>Delivery Date</th><th>Priority</th><th>Est. Cost</th></tr>
        </thead>
        <tbody>${procRowsHtml}</tbody>
      </table>
    </body>
  </html>`;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel' });
  triggerDownload(
    blob,
    `${doc.setup.projectId.toLowerCase()}-qs-estimation-report-${doc.revisionLabel.toLowerCase().replace(/\s+/g, '')}.xls`
  );
}

export function exportProcurementScheduleCsv(
  projectId: string,
  rows: MaterialProcurementRow[]
): void {
  const header =
    'Material,Category,Discipline,Floor,Net Qty,Unit,Wastage %,Gross Qty,Packs Required,Available Stock,Order Qty,Unit Rate,Est Procurement Cost,Delivery Date,Priority,PO Ref';
  const lines = rows.map((r) =>
    [
      `"${r.materialName.replace(/"/g, '""')}"`,
      `"${r.category}"`,
      r.discipline,
      `"${r.floorName}"`,
      r.netRequiredQty,
      r.unit,
      r.wastagePct,
      r.grossProcurementQty,
      `"${r.packsRequired} x ${r.packLabel}"`,
      r.availableStockQty,
      r.additionalOrderQty,
      r.unitRate,
      r.estimatedProcurementCost,
      r.requiredDeliveryDate,
      r.priority,
      r.poReference,
    ].join(',')
  );
  const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${projectId.toLowerCase()}-material-procurement-schedule.csv`);
}

export function exportEstimationJson(doc: EstimationReportDocument): void {
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${doc.setup.projectId.toLowerCase()}-estimation-package.json`);
}

export function printEstimationReportPdf(): void {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}

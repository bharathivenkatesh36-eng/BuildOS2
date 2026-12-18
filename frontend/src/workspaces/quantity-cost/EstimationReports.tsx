import React, { useMemo } from 'react';
import { localBoqService } from '../../services/boqService';
import { exportBoqToXlsx, exportReportToPdf } from '../../services/documentExportService';
import {
  exportEstimationJson,
  exportProcurementScheduleCsv,
  type EstimationReportDocument,
} from '../../services/estimationReportService';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const EstimationReports: React.FC = () => {
  const {
    activeProject,
    estState,
    regionalProfile,
    takeoff,
    boqItems,
    costPlan,
    labourSummary,
    equipmentSummary,
    procurementRows,
    quality,
    formatMoney,
  } = useProjectEstimationData();

  const reportDoc: EstimationReportDocument = useMemo(
    () => ({
      title: `${estState.setup.projectName} — Quantity Surveying & Cost Estimation Package`,
      generatedAt: new Date().toISOString().slice(0, 10),
      revisionLabel: activeProject.revision,
      setup: estState.setup,
      regionalProfile,
      quality,
      takeoff,
      boqItems,
      costPlan,
      rateAnalyses: estState.rateAnalyses,
      labourRows: labourSummary.rows,
      equipmentRows: equipmentSummary.rows,
      procurementRows,
    }),
    [
      estState,
      activeProject.revision,
      regionalProfile,
      quality,
      takeoff,
      boqItems,
      costPlan,
      labourSummary.rows,
      equipmentSummary.rows,
      procurementRows,
    ]
  );

  function handleExportBoqCsv() {
    const csv = localBoqService.exportBoqCsv(estState.setup.projectName, boqItems);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id.toLowerCase()}-boq-schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadPdf() {
    exportReportToPdf({
      title: 'Quantity Surveying & Cost Estimation Report',
      subtitle: `Revision ${activeProject.revision} · ${regionalProfile.scheduleEdition}`,
      projectName: estState.setup.projectName,
      projectCode: activeProject.id,
      filename: `${activeProject.id.toLowerCase()}-cost-estimation-report.pdf`,
      summaryCards: [
        { label: 'Direct Construction', value: formatMoney(costPlan.directConstructionCost, true) },
        { label: 'Contract Cost', value: formatMoney(costPlan.constructionContractCost, true) },
        { label: 'Total Development', value: formatMoney(costPlan.totalDevelopmentCost, true) },
        { label: 'Rate Coverage', value: `${quality.rateCoveragePct}% (${quality.confidenceClass})` },
      ],
      sections: [
        {
          heading: '1. Discipline Cost Allocation',
          headers: ['Discipline', 'Allocated Cost', 'Share (%)'],
          rows: costPlan.byDiscipline.map((d) => {
            const pct =
              costPlan.directConstructionCost > 0
                ? ((d.totalAllocatedCost / costPlan.directConstructionCost) * 100).toFixed(1)
                : '0.0';
            return [d.discipline, formatMoney(d.totalAllocatedCost), `${pct}%`];
          }),
        },
        {
          heading: '2. Bill of Quantities (Measured & Priced)',
          headers: ['Code', 'Description', 'Floor', 'Qty', 'Unit', `Amount (${estState.setup.currency})`],
          rows: boqItems.map((it) => [
            it.itemCode,
            it.description,
            it.floorName || 'All',
            Math.round(it.quantity * 100) / 100,
            it.unit,
            it.rate === null ? 'Pending' : Math.round((it.amount || 0) * 100) / 100,
          ]),
        },
        {
          heading: '3. Material Procurement Forecast',
          headers: ['Material / Package', 'Gross Qty', 'Unit', 'Required Delivery'],
          rows: procurementRows.map((p) => [
            p.materialName,
            Math.round(p.grossProcurementQty * 100) / 100,
            p.unit,
            p.requiredDeliveryDate,
          ]),
        },
      ],
    });
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Export Actions */}
      <div className="no-print bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Client, Tender &amp; Audit Package
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            20-Section Quantity Surveying Report &amp; Multi-Format Exports
          </h2>
        </div>

        <div className="flex flex-wrap gap-gutter-xs">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Download PDF (.PDF)
          </button>
          <button
            type="button"
            onClick={() =>
              exportBoqToXlsx({
                projectId: activeProject.id,
                projectName: estState.setup.projectName,
                currency: estState.setup.currency,
                boqItems,
                costPlan,
              })
            }
            className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Export Excel (.XLSX)
          </button>
          <button
            type="button"
            onClick={handleExportBoqCsv}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            BOQ CSV
          </button>
          <button
            type="button"
            onClick={() => exportProcurementScheduleCsv(activeProject.id, procurementRows)}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Procurement CSV
          </button>
          <button
            type="button"
            onClick={() => exportEstimationJson(reportDoc)}
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Structured JSON
          </button>
        </div>
      </div>

      {/* Estimate Quality & Maturity Summary */}
      <div className="bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-md grid grid-cols-2 md:grid-cols-5 gap-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Estimate Maturity
          </span>
          <span className="font-headline text-title-md text-deep-navy">
            {quality.maturityLevel}
          </span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Confidence Class
          </span>
          <span className="font-mono text-title-md text-deep-navy">{quality.confidenceClass}</span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Model Completeness
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {quality.modelCompletenessPct}%
          </span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Rate Coverage
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {quality.rateCoveragePct}% ({quality.pendingRateItemsCount} Pending)
          </span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Total Development Cost
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {formatMoney(costPlan.totalDevelopmentCost)}
          </span>
        </div>
      </div>

      {/* Live 20-Section Report Document Preview */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md font-body text-body-sm">
        <div className="border-b border-light-outline-variant pb-gutter-sm flex flex-wrap justify-between gap-2">
          <div>
            <h3 className="font-headline text-headline-sm text-deep-navy">{reportDoc.title}</h3>
            <p className="text-light-outline">
              {estState.setup.city}, {estState.setup.state}, {estState.setup.country} · Schedule:{' '}
              {regionalProfile.scheduleEdition} · Standard: {estState.setup.measurementStandard}
            </p>
          </div>
          <div className="font-mono text-mono-sm text-right text-light-outline">
            <div>Revision: {reportDoc.revisionLabel}</div>
            <div>Generated: {reportDoc.generatedAt}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <div>
            <h4 className="font-headline text-title-md text-deep-navy mb-1">
              1–5. Project Setup, BIM Completeness &amp; Quantity Coverage
            </h4>
            <p className="text-light-outline">{quality.limitationsNote}</p>
            <ul className="list-disc pl-5 mt-1 space-y-0.5 text-light-on-surface">
              <li>Building Category: {estState.setup.buildingCategory} ({estState.setup.constructionStage})</li>
              <li>Built-up Area: {estState.setup.builtUpAreaSqM} m² across {estState.setup.floorsCount} floors</li>
              <li>Drawing Sheets Calibrated: {estState.drawingSheets.filter((s) => s.calibrated).length} of {estState.drawingSheets.length}</li>
              <li>Measured Rebar BBS: {takeoff.structural.measuredRebarKg.toLocaleString()} kg | Allowance: {takeoff.structural.approximateRebarAllowanceKg.toLocaleString()} kg</li>
            </ul>
          </div>

          <div>
            <h4 className="font-headline text-title-md text-deep-navy mb-1">
              6–12. Cost Plan, Taxes, Labour, Equipment &amp; Materials
            </h4>
            <ul className="list-disc pl-5 space-y-0.5 text-light-on-surface">
              <li>Direct Construction Cost: {formatMoney(costPlan.directConstructionCost)}</li>
              <li>Construction Contract Cost: {formatMoney(costPlan.constructionContractCost)}</li>
              <li>Gross Tax {formatMoney(costPlan.grossTaxAmount)} · Recoverable ITC -{formatMoney(costPlan.recoverableTaxCredit)}</li>
              <li>Total Labour Effort: {labourSummary.totalPersonDays.toLocaleString()} Person-Days</li>
              <li>Procurement Schedules Generated: {procurementRows.length} active packages</li>
            </ul>
          </div>

          <div>
            <h4 className="font-headline text-title-md text-deep-navy mb-1">
              13–16. Measurement Exceptions &amp; Assumptions
            </h4>
            <ul className="list-disc pl-5 space-y-0.5 text-light-outline">
              {quality.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
              {quality.measurementExceptions.map((ex, i) => (
                <li key={`ex-${i}`}>{ex}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-headline text-title-md text-deep-navy mb-1">
              17–20. Disciplines &amp; Financial Control Summary
            </h4>
            <ul className="list-disc pl-5 space-y-0.5 text-light-on-surface">
              {costPlan.byDiscipline.map((d) => (
                <li key={d.discipline}>
                  {d.discipline}: {formatMoney(d.totalAllocatedCost)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

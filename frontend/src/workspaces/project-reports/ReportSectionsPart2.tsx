import React from 'react';
import { formatCurrencyValue } from '../../engines/costing/regionalAdjustment';
import type { CompiledProjectReport } from '../../types/reporting';

export const QuantityEstimationSection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => (
  <section
    id="sec-quantities"
    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
  >
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
      <div>
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          REPORT 05 · MEASURED TAKEOFF &amp; MEASUREMENT BASIS
        </span>
        <h2 className="font-headline text-title-lg text-light-on-surface">
          5. Quantity Estimation Report
        </h2>
      </div>
      <span className="font-mono text-[11px] text-bronze-40 tabular-nums">
        {report.quantityRows.length} BOQ QUANTITY ITEMS
      </span>
    </div>

    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[760px] text-left border-collapse font-body text-body-sm">
        <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
          <tr>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              BOQ Item
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Discipline / Floor
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
              Estimated Qty
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Measurement Basis
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Rule &amp; Source
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-light-outline-variant">
          {report.quantityRows.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-gutter-sm py-gutter-md text-center text-light-outline">
                No measured BOQ items match the active floor/discipline filters.
              </td>
            </tr>
          ) : (
            report.quantityRows.slice(0, 18).map((q) => (
              <tr key={q.id}>
                <td className="px-gutter-xs py-gutter-xs">
                  <span className="font-mono text-[11px] text-bronze-40 mr-1.5">{q.boqCode}</span>
                  <span className="text-deep-navy font-medium">{q.description}</span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-[12px]">
                  <span className="block">{q.discipline}</span>
                  <span className="font-mono text-[10px] text-light-outline">{q.floorName}</span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono text-mono-sm tabular-nums text-deep-navy">
                  {q.estimatedQty.toLocaleString()} {q.unit}
                </td>
                <td className="px-gutter-xs py-gutter-xs">
                  <span
                    className={`px-1.5 py-0.5 border rounded-xs font-mono text-[10px] uppercase ${
                      q.basisTag === 'BIM-measured' || q.basisTag === 'Drawing-measured'
                        ? 'bg-success/10 border-success/40 text-success'
                        : q.basisTag === 'Provisional' || q.basisTag === 'Missing or unverified'
                          ? 'bg-warning/10 border-warning/40 text-warning'
                          : 'bg-soft-stone border-light-outline-variant text-charcoal'
                    }`}
                  >
                    {q.basisTag}
                  </span>
                  <span className="block font-mono text-[10px] text-light-outline mt-0.5">
                    {q.verifiedByQS ? 'QS Verified' : 'Awaiting QS Sign-Off'}
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-[11px] text-charcoal">
                  <span className="block">{q.measurementRule}</span>
                  <span className="font-mono text-[10px] text-light-outline">
                    {q.sourceModelOrDrawing} · {q.revisionRef}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </section>
);

export const MaterialCostSection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => {
  const c = report.costLayerSummary;
  const fmt = (n: number | null, compact = false) =>
    n === null ? 'Restricted' : formatCurrencyValue(n, c.currency, compact);

  return (
    <section
      id="sec-cost"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            REPORT 06 · SEPARATED COST LAYERS ({c.currency})
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            6. Material and Cost Report
          </h2>
        </div>
        <span className="font-mono text-[11px] text-deep-navy tabular-nums">
          Budget Variance: {c.budgetVariance >= 0 ? '+' : ''}
          {fmt(c.budgetVariance)}
        </span>
      </div>

      {(c.contractorOverheadsRedacted || c.contractorProfitRedacted) && (
        <div
          role="status"
          className="px-gutter-sm py-1.5 bg-bronze-95 border border-muted-bronze rounded-xs font-body text-[12px] text-deep-navy"
        >
          <strong>Role Confidentiality Guard Active ({report.viewerRole}):</strong> Internal supplier quotations, contractor overheads, and profit margins are redacted for this viewer role.
        </div>
      )}

      {/* Separated Financial Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-xs font-mono text-[12px] tabular-nums">
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-[10px] uppercase text-light-outline block">Approved Budget</span>
          <span className="text-deep-navy font-medium">{fmt(c.approvedBudgetBase)}</span>
        </div>
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-[10px] uppercase text-light-outline block">Estimated Total</span>
          <span className="text-bronze-40 font-medium">{fmt(c.totalEstimatedCost)}</span>
        </div>
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-[10px] uppercase text-light-outline block">Committed Spend</span>
          <span className="text-deep-navy font-medium">{fmt(c.committedSpend)}</span>
        </div>
        <div className="p-2 bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="text-[10px] uppercase text-light-outline block">Actual Paid</span>
          <span className="text-success font-medium">{fmt(c.actualPaidSpend)}</span>
        </div>
      </div>

      {/* Separated Cost Breakdown */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-gutter-xs font-body text-[12px]">
        <div className="p-2 border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[11px]">Material</span>
          <span className="font-mono tabular-nums">{fmt(c.estimatedDirectMaterial, true)}</span>
        </div>
        <div className="p-2 border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[11px]">Labour</span>
          <span className="font-mono tabular-nums">{fmt(c.estimatedLabour, true)}</span>
        </div>
        <div className="p-2 border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[11px]">Equipment &amp; Transport</span>
          <span className="font-mono tabular-nums">
            {fmt(c.estimatedEquipment + c.estimatedTransport, true)}
          </span>
        </div>
        <div className="p-2 border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[11px]">Overheads &amp; Profit</span>
          <span className="font-mono tabular-nums text-bronze-40">
            {c.contractorOverheadsRedacted
              ? 'Restricted'
              : fmt((c.contractorOverheads || 0) + (c.contractorProfit || 0), true)}
          </span>
        </div>
        <div className="p-2 border border-light-outline-variant rounded-xs">
          <span className="text-light-outline block text-[11px]">Contingency &amp; Tax</span>
          <span className="font-mono tabular-nums">
            {fmt(c.contingency + c.escalation + c.netTax, true)}
          </span>
        </div>
      </div>

      {/* Cost line items */}
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[720px] text-left border-collapse font-body text-body-sm">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                BOQ Item
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Qty &amp; Rate
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Estimated
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Actual Paid
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Rate Source &amp; Tax
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {report.costRows.slice(0, 12).map((row) => (
              <tr key={row.id}>
                <td className="px-gutter-xs py-gutter-xs">
                  <span className="font-medium text-deep-navy block">{row.boqItem}</span>
                  <span className="text-[11px] text-light-outline">{row.category}</span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono text-[11px] tabular-nums">
                  {row.quantity} {row.unit} × {fmt(row.unitRate)}
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono text-mono-sm tabular-nums text-deep-navy">
                  {fmt(row.estimatedAmount)}
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono text-[11px] tabular-nums">
                  {row.actualAmount !== null ? fmt(row.actualAmount) : 'Not Recorded'}
                </td>
                <td className="px-gutter-xs py-gutter-xs text-[11px] text-light-outline">
                  <span className="block text-charcoal">{row.rateSource}</span>
                  <span>{row.taxTreatment}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export const TeamActivitySection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => (
  <section
    id="sec-team"
    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
  >
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
      <div>
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          REPORT 07 · OPERATIONAL AUDIT LOG (NON-RANKED)
        </span>
        <h2 className="font-headline text-title-lg text-light-on-surface">
          7. Team Activity Report
        </h2>
      </div>
      <span className="font-mono text-[10px] text-light-outline uppercase">
        Operational trace only · No productivity scoring
      </span>
    </div>

    {report.teamActivityRows.length === 0 ? (
      <p className="font-body text-body-sm text-light-outline">
        {report.viewerRole === 'Customer'
          ? 'Detailed internal team engineering logs are restricted for Customer role.'
          : 'No recorded team activity events match the active period or discipline filter.'}
      </p>
    ) : (
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[600px] text-left border-collapse font-body text-body-sm">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
                Member &amp; Discipline
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Events
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Revisions / Reviews
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Open Assigned Clashes
              </th>
              <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
                Latest Activity
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {report.teamActivityRows.map((t) => (
              <tr key={t.id}>
                <td className="px-gutter-xs py-gutter-xs">
                  <span className="font-medium text-deep-navy block">{t.memberName}</span>
                  <span className="text-[11px] text-light-outline">
                    {t.role} · {t.discipline}
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono tabular-nums">
                  {t.completedCount}
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono tabular-nums">
                  {t.modelRevisionsCount} rev · {t.reviewSubmissionsCount} rev-req
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono tabular-nums">
                  {t.openAssignedTasksCount}
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono text-[11px] text-light-outline tabular-nums">
                  {t.lastActivityAt.slice(0, 10)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </section>
);

export const CustomerApprovalSection: React.FC<{ report: CompiledProjectReport }> = ({
  report,
}) => (
  <section
    id="sec-customer"
    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
  >
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
      <div>
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          REPORT 08 · CLIENT SIGN-OFF EVIDENCE &amp; VARIATION IMPACT
        </span>
        <h2 className="font-headline text-title-lg text-light-on-surface">
          8. Customer Approval Report
        </h2>
      </div>
      <span className="font-mono text-[11px] text-bronze-40 tabular-nums">
        {report.customerApprovalRows.filter((a) => a.isFormalSignOff).length} FORMAL SIGN-OFFS /{' '}
        {report.customerApprovalRows.length} TOTAL
      </span>
    </div>

    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[660px] text-left border-collapse font-body text-body-sm">
        <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
          <tr>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Approval Item
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Revision &amp; Dates
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase">
              Decision &amp; Audit
            </th>
            <th scope="col" className="px-gutter-xs py-gutter-xs font-label text-label-sm uppercase text-right">
              Cost / Schedule Impact
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-light-outline-variant">
          {report.customerApprovalRows.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-gutter-sm py-gutter-md text-center text-light-outline">
                No customer approval items match the active filters.
              </td>
            </tr>
          ) : (
            report.customerApprovalRows.map((a) => (
              <tr key={a.id}>
                <td className="px-gutter-xs py-gutter-xs">
                  <span className="font-mono text-[10px] text-bronze-40 mr-1.5">
                    {a.requestCode}
                  </span>
                  <span className="font-medium text-deep-navy">{a.title}</span>
                  <span className="block text-[11px] text-light-outline">
                    {a.category} · Owner: {a.responsibleOwner}
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs font-mono text-[11px] tabular-nums">
                  <span className="block text-deep-navy">{a.relatedRevision}</span>
                  <span className="text-light-outline">
                    Sent {a.submissionDate} · Dec {a.decisionDate}
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs">
                  <span
                    className={`font-mono text-[11px] font-medium block ${
                      a.isFormalSignOff
                        ? 'text-success'
                        : a.status === 'Rejected'
                          ? 'text-error'
                          : 'text-bronze-40'
                    }`}
                  >
                    {a.status}
                  </span>
                  <span className="text-[11px] text-light-outline">
                    {a.customerActor} · {a.auditTrailCount} audit record(s)
                  </span>
                </td>
                <td className="px-gutter-xs py-gutter-xs text-right font-mono text-[11px] tabular-nums">
                  <span className="block">
                    {a.costImpact === 0
                      ? 'No Cost Δ'
                      : `${report.costLayerSummary.currency} ${a.costImpact.toLocaleString()}`}
                  </span>
                  <span className="text-light-outline">
                    {a.scheduleImpactDays === 0 ? '0d schedule' : `${a.scheduleImpactDays}d impact`}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </section>
);

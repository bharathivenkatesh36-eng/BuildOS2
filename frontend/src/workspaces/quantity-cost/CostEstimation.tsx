import React from 'react';
import {
  computeRegionalAdjustmentFactor,
  REGIONAL_COST_PROFILES,
} from '../../engines/costing/regionalAdjustment';
import { useEstimationStore } from '../../state/estimationStore';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const CostEstimation: React.FC = () => {
  const {
    activeProject,
    estState,
    regionalProfile,
    costPlan,
    formatMoney,
    formatDisplayQty,
  } = useProjectEstimationData();

  const updateCostConfig = useEstimationStore((s) => s.updateCostConfig);
  const applyRegionalScheduleProfile = useEstimationStore((s) => s.applyRegionalScheduleProfile);

  const regionalFactors = computeRegionalAdjustmentFactor(regionalProfile);
  const cfg = estState.costConfig;

  const summaryRows = [
    { code: 'A', label: 'Material Supply Cost (Net Direct)', val: costPlan.materialCost, indent: true },
    { code: 'B', label: 'Site Labour Allocation Cost', val: costPlan.labourCost, indent: true },
    { code: 'C', label: 'Plant & Equipment Cost', val: costPlan.equipmentCost, indent: true },
    { code: 'D', label: 'Specialist Subcontract Packages', val: costPlan.subcontractCost, indent: true },
    { code: 'E', label: 'Transport, Unloading & Site Logistics', val: costPlan.transportAndLogisticsCost, indent: true },
    { code: 'F', label: 'Direct Construction Cost (A + B + C + D + E)', val: costPlan.directConstructionCost, bold: true },
    { code: 'G', label: `Site Preliminaries (${cfg.preliminariesPct}%)`, val: costPlan.sitePreliminaries },
    { code: 'H', label: `Contractor Overheads (${cfg.overheadsPct}%)`, val: costPlan.contractorOverheads },
    { code: 'I', label: `Contractor Profit Margin (${cfg.profitPct}%)`, val: costPlan.contractorProfit },
    { code: 'J', label: 'Estimated Construction Contract Cost (F + G + H + I)', val: costPlan.constructionContractCost, bold: true },
    { code: 'K', label: `Design & Engineering Consultant Fees (${cfg.designConsultantFeesPct}%)`, val: costPlan.designAndConsultantFees },
    { code: 'L', label: `Statutory & Authority Approval Costs (${cfg.statutoryApprovalsPct}%)`, val: costPlan.statutoryAndAuthorityCosts },
    { code: 'M', label: `Risk Reserve & Contingency (${cfg.contingencyPct}%)`, val: costPlan.riskAndContingency },
    { code: 'N', label: `Price Escalation Allowance (${cfg.escalationPct}%)`, val: costPlan.priceEscalation },
    {
      code: 'O',
      label: `Net Tax Impact (${cfg.taxPct}% Gross less ${cfg.taxRecoverableInputCreditPct}% Recoverable ITC)`,
      val: costPlan.netProjectTax,
    },
  ];

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Location-Based Cost Intelligence */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Location-Based Cost Intelligence
            </span>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              {regionalProfile.city}, {regionalProfile.state} · {regionalProfile.scheduleEdition}
            </h2>
          </div>

          <select
            value={estState.regionalProfileId}
            onChange={(e) => applyRegionalScheduleProfile(activeProject.id, e.target.value, true)}
            aria-label="Regional Cost Profile"
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            {REGIONAL_COST_PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.city}, {p.country} — {p.scheduleId} ({p.currency})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-gutter-sm font-mono text-mono-sm tabular-nums">
          <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
            <span className="text-light-outline block text-[11px]">CPWD / City Index</span>
            <span className="text-deep-navy font-medium">{regionalProfile.cpwdBuildingCostIndex} (Delhi = 100)</span>
          </div>
          <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
            <span className="text-light-outline block text-[11px]">Material Index</span>
            <span className="text-deep-navy font-medium">×{regionalFactors.materialShareFactor}</span>
          </div>
          <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
            <span className="text-light-outline block text-[11px]">Labour Wage Index</span>
            <span className="text-deep-navy font-medium">×{regionalFactors.labourShareFactor}</span>
          </div>
          <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
            <span className="text-light-outline block text-[11px]">Lead &amp; Logistics</span>
            <span className="text-deep-navy font-medium">{regionalProfile.transportLeadKm} km (×{regionalFactors.logisticsFactor})</span>
          </div>
          <div className="p-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs">
            <span className="text-bronze-40 block text-[11px]">Composite Schedule Factor</span>
            <span className="text-deep-navy font-medium">×{regionalFactors.compositeFactor} · Eff. {regionalProfile.effectiveDate}</span>
          </div>
        </div>
      </div>

      {/* Main Split: Complete A-O Cost Plan Table + Parameters */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
        <div className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h3 className="font-headline text-title-lg text-light-on-surface">
              Complete Project Cost Plan Breakdown
            </h3>
            <span className="font-mono text-mono-sm text-light-outline">
              {estState.setup.currency} · {estState.setup.constructionStage}
            </span>
          </div>

          <table className="w-full text-left border-collapse font-body text-body-sm">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Ref</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Cost Plan Component</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Amount</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">% of Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {summaryRows.map((row) => {
                const pct =
                  costPlan.totalDevelopmentCost > 0
                    ? ((row.val / costPlan.totalDevelopmentCost) * 100).toFixed(1)
                    : '0.0';
                return (
                  <tr
                    key={row.code}
                    className={row.bold ? 'bg-ivory-95 font-medium text-deep-navy' : ''}
                  >
                    <td className="px-2 py-2 font-mono text-mono-sm text-bronze-40">{row.code}</td>
                    <td className={`px-2 py-2 ${row.indent ? 'pl-5 text-light-outline' : ''}`}>
                      {row.label}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      {formatMoney(row.val)}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums text-light-outline">
                      {pct}%
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-light-primary text-light-on-primary font-medium">
                <td className="px-2 py-3 font-mono text-mono-sm text-bronze-80">TOTAL</td>
                <td className="px-2 py-3 font-headline text-title-md">
                  Total Estimated Development Cost (Incl. Net Taxes &amp; Soft Costs)
                </td>
                <td className="px-2 py-3 font-mono text-title-md text-right tabular-nums text-bronze-80">
                  {formatMoney(costPlan.totalDevelopmentCost)}
                </td>
                <td className="px-2 py-3 font-mono text-mono-sm text-right tabular-nums">100.0%</td>
              </tr>
            </tbody>
          </table>

          <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-outline">
            Tax &amp; ITC Transparency: Gross Tax ({cfg.taxPct}%):{' '}
            <span className="font-mono text-deep-navy">{formatMoney(costPlan.grossTaxAmount)}</span> · Recoverable Input Tax Credit ({cfg.taxRecoverableInputCreditPct}%):{' '}
            <span className="font-mono text-success">-{formatMoney(costPlan.recoverableTaxCredit)}</span> · Net Tax Impact:{' '}
            <span className="font-mono text-deep-navy">{formatMoney(costPlan.netProjectTax)}</span>.
          </div>
        </div>

        {/* Cost Plan Percentage Configuration */}
        <div className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-xs">
            Indirect, Soft Cost &amp; Tax Controls
          </h3>
          <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
            {(
              [
                { key: 'preliminariesPct', label: 'Site Preliminaries (%)' },
                { key: 'overheadsPct', label: 'Contractor Overheads (%)' },
                { key: 'profitPct', label: 'Contractor Profit Margin (%)' },
                { key: 'designConsultantFeesPct', label: 'Design & Consultant Fees (%)' },
                { key: 'statutoryApprovalsPct', label: 'Statutory & Approvals (%)' },
                { key: 'contingencyPct', label: 'Risk Contingency (%)' },
                { key: 'escalationPct', label: 'Price Escalation (%)' },
                { key: 'taxPct', label: 'GST / VAT Tax Rate (%)' },
                { key: 'taxRecoverableInputCreditPct', label: 'Recoverable Tax Credit ITC (%)' },
              ] as const
            ).map((field) => (
              <label key={field.key} className="flex items-center justify-between gap-2 py-1 border-b border-light-outline-variant">
                <span className="text-light-on-surface">{field.label}</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={cfg[field.key]}
                  onChange={(e) =>
                    updateCostConfig(activeProject.id, {
                      [field.key]: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)),
                    })
                  }
                  className="w-20 text-right px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                />
              </label>
            ))}

            <label className="flex items-center gap-2 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.includeConsultantAndStatutoryInTotalDevCost}
                onChange={(e) =>
                  updateCostConfig(activeProject.id, {
                    includeConsultantAndStatutoryInTotalDevCost: e.target.checked,
                  })
                }
              />
              <span>Include Consultant &amp; Statutory Costs in Total Development Cost</span>
            </label>
          </div>
        </div>
      </div>

      {/* Floor-wise & Discipline-wise Drilldown */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Floor-wise Cost Allocation
          </h3>
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Floor</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Area</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Direct Cost</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Total Allocated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {costPlan.byFloor.map((fl) => {
                  const areaD = formatDisplayQty(fl.areaSqM, 'm²');
                  return (
                    <tr key={fl.floorId}>
                      <td className="px-2 py-2 font-medium">{fl.floorName}</td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {areaD.value} {areaD.unit}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {formatMoney(fl.directCost)}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium text-deep-navy">
                        {formatMoney(fl.totalAllocatedCost)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Discipline Cost Breakdown
          </h3>
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Discipline</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Material</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Labour + Eq</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Allocated Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {costPlan.byDiscipline.map((d) => (
                  <tr key={d.discipline}>
                    <td className="px-2 py-2 font-medium">{d.discipline}</td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      {formatMoney(d.materialCost)}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      {formatMoney(d.labourCost + d.equipmentCost)}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium text-deep-navy">
                      {formatMoney(d.totalAllocatedCost)}
                    </td>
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

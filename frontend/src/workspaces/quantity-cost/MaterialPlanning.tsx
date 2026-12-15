import React from 'react';
import { exportProcurementScheduleCsv } from '../../services/estimationReportService';
import { useEstimationStore } from '../../state/estimationStore';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const MaterialPlanning: React.FC = () => {
  const { activeProject, estState, procurementRows, formatMoney } = useProjectEstimationData();

  const updateWastageRule = useEstimationStore((s) => s.updateWastageRule);
  const updateStockQty = useEstimationStore((s) => s.updateStockQty);

  const totalProcurementCost = procurementRows.reduce(
    (acc, r) => acc + r.estimatedProcurementCost,
    0
  );
  const shortageCount = procurementRows.filter((r) => r.shortageAlert).length;

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Header & Summary */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Priority Feature · Material Demand Forecasting &amp; Wastage Schedule
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Net BOQ to Gross Procurement, Packaging &amp; Delivery Schedule
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="font-mono text-mono-sm tabular-nums text-right">
            <span className="text-light-outline block">Total Forecast Order Value</span>
            <span className="text-title-md text-deep-navy font-medium">
              {formatMoney(totalProcurementCost)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => exportProcurementScheduleCsv(activeProject.id, procurementRows)}
            className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            Export Procurement CSV
          </button>
        </div>
      </div>

      {shortageCount > 0 && (
        <div className="px-gutter-md py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-bronze-30">
          Procurement Priority Notice: {shortageCount} critical structural/foundation material package(s) require immediate purchase order release against project start date {estState.setup.startDate}.
        </div>
      )}

      {/* Material-Specific Wastage Rules */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
        <span className="font-label text-label-sm uppercase text-light-outline">
          Material-Specific Wastage Factors (Editable Overrides)
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter-sm">
          {estState.wastageRules.map((rule) => {
            const effective = rule.overrideWastagePct ?? rule.defaultWastagePct;
            return (
              <div
                key={rule.materialKey}
                className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col gap-1"
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="font-body text-body-sm font-medium text-light-on-surface">
                    {rule.label}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    step="0.5"
                    value={effective}
                    onChange={(e) =>
                      updateWastageRule(
                        activeProject.id,
                        rule.materialKey,
                        Math.max(0, parseFloat(e.target.value) || 0)
                      )
                    }
                    className="w-16 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums bg-white"
                  />
                </div>
                <div className="font-mono text-[11px] text-bronze-40">
                  Pack: {rule.packLabel}
                </div>
                <p className="font-body text-[11px] text-light-outline">{rule.rationale}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Procurement Schedule Table */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left border-collapse font-body text-body-sm">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Material &amp; Discipline</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Net Qty</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Wastage</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Gross Qty</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Pack / Batch</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Site Stock</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Order Qty</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Need Date</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Priority</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Est. Order Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {procurementRows.map((row) => {
                const boqId = row.id.replace(/^PROC-/, '');
                return (
                  <tr key={row.id}>
                    <td className="px-2 py-2">
                      <div className="font-medium text-light-on-surface">{row.materialName}</div>
                      <div className="text-[11px] text-light-outline">
                        {row.category} · {row.floorName}
                      </div>
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums whitespace-nowrap">
                      {row.netRequiredQty.toLocaleString()} {row.unit}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums text-bronze-40">
                      +{row.wastagePct}%
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium">
                      {row.grossProcurementQty.toLocaleString()} {row.unit}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm whitespace-nowrap">
                      {row.packsRequired.toLocaleString()} × {row.packLabel}
                    </td>
                    <td className="px-2 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={row.availableStockQty}
                        onChange={(e) =>
                          updateStockQty(
                            activeProject.id,
                            boqId,
                            Math.max(0, parseFloat(e.target.value) || 0)
                          )
                        }
                        aria-label={`Stock for ${row.materialName}`}
                        className="w-20 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium text-deep-navy">
                      {row.additionalOrderQty.toLocaleString()} {row.unit}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm tabular-nums whitespace-nowrap">
                      {row.requiredDeliveryDate}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm whitespace-nowrap">
                      <span
                        className={
                          row.priority === 'Critical'
                            ? 'text-error font-medium'
                            : row.priority === 'High'
                            ? 'text-warning'
                            : 'text-light-outline'
                        }
                      >
                        {row.priority}
                      </span>
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium">
                      {formatMoney(row.estimatedProcurementCost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

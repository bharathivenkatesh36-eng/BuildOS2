import React from 'react';
import { useEstimationStore } from '../../state/estimationStore';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const LabourEquipment: React.FC = () => {
  const {
    activeProject,
    estState,
    labourSummary,
    equipmentSummary,
    formatMoney,
  } = useProjectEstimationData();

  const updateLabourConfig = useEstimationStore((s) => s.updateLabourConfig);
  const updateEquipmentConfig = useEstimationStore((s) => s.updateEquipmentConfig);

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* KPI Header */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-sm">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Total Labour Effort
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums">
            {labourSummary.totalPersonDays.toLocaleString()} Person-Days
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Estimated Crew Duration
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums">
            {labourSummary.criticalDurationDays.toLocaleString()} Crew-Days
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Supply-Item Direct Labour
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums">
            {formatMoney(labourSummary.totalLabourCost)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Plant &amp; Equipment Total
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums">
            {formatMoney(equipmentSummary.totalEquipmentCost)} ({equipmentSummary.totalEquipmentHours} hrs)
          </span>
        </div>
      </div>

      {/* Trade Rates & Productivity */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-xs">
            Labour Trades, Daily Wages &amp; Productivity (11 Trades)
          </h3>
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Trade</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                    Daily Wage ({estState.setup.currency})
                  </th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                    Output / Day
                  </th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                    Crew Size
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {estState.labourRates.map((l) => (
                  <tr key={l.trade}>
                    <td className="px-2 py-1.5">
                      <div className="font-medium">{l.trade}</div>
                      <div className="text-[11px] text-light-outline">{l.sourceNote}</div>
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        step="10"
                        value={l.dailyWage}
                        onChange={(e) =>
                          updateLabourConfig(activeProject.id, l.trade, {
                            dailyWage: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-24 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        min={0.5}
                        step="0.5"
                        value={l.productivityPerDay}
                        onChange={(e) =>
                          updateLabourConfig(activeProject.id, l.trade, {
                            productivityPerDay: Math.max(0.1, parseFloat(e.target.value) || 1),
                          })
                        }
                        className="w-20 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                      <span className="ml-1 font-mono text-[11px] text-light-outline">
                        {l.productivityUnit}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        min={1}
                        step="1"
                        value={l.defaultCrewSize}
                        onChange={(e) =>
                          updateLabourConfig(activeProject.id, l.trade, {
                            defaultCrewSize: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        className="w-14 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Equipment Fleet */}
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <h3 className="font-headline text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-xs">
            Construction Plant &amp; Equipment Fleet (9 Categories)
          </h3>
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Equipment</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                    Hourly Rate ({estState.setup.currency})
                  </th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                    Hrs / Unit
                  </th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">
                    Utilization %
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {estState.equipmentRates.map((eq) => (
                  <tr key={eq.category}>
                    <td className="px-2 py-1.5">
                      <div className="font-medium">{eq.category}</div>
                      <div className="text-[11px] text-light-outline">{eq.sourceNote}</div>
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        min={0}
                        step="10"
                        value={eq.hourlyRate}
                        onChange={(e) =>
                          updateEquipmentConfig(activeProject.id, eq.category, {
                            hourlyRate: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-24 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono text-mono-sm tabular-nums">
                      {eq.hoursPerUnitOutput}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      <input
                        type="number"
                        min={10}
                        max={100}
                        step="5"
                        value={eq.utilizationPct}
                        onChange={(e) =>
                          updateEquipmentConfig(activeProject.id, eq.category, {
                            utilizationPct: Math.max(10, Math.min(100, parseFloat(e.target.value) || 80)),
                          })
                        }
                        className="w-16 text-right px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Allocation Breakdown */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
        <h3 className="font-headline text-title-lg text-light-on-surface">
          Work-Package Labour Allocation Schedule
        </h3>
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[780px] text-left border-collapse font-body text-body-sm">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th className="px-2 py-2 font-label text-label-sm uppercase">BOQ Work Item</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase">Trade</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Qty</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Person-Days</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Duration (Days)</th>
                <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Labour Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {labourSummary.rows.slice(0, 18).map((r) => (
                <tr key={r.boqItemId}>
                  <td className="px-2 py-1.5">
                    <span className="font-mono text-mono-sm text-bronze-40">{r.boqCode}</span> · {r.workItem}
                  </td>
                  <td className="px-2 py-1.5">{r.trade}</td>
                  <td className="px-2 py-1.5 font-mono text-mono-sm text-right tabular-nums">
                    {r.quantity.toLocaleString()} {r.unit}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-mono-sm text-right tabular-nums">
                    {r.personDays}
                  </td>
                  <td className="px-2 py-1.5 font-mono text-mono-sm text-right tabular-nums">
                    {r.estimatedDays} d ({r.crewSize} crew)
                  </td>
                  <td className="px-2 py-1.5 font-mono text-mono-sm text-right tabular-nums font-medium">
                    {formatMoney(r.labourCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

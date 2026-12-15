import React, { useState } from 'react';
import type { DisciplineId } from '../../cad/types';
import { REGIONAL_COST_PROFILES } from '../../engines/costing/regionalAdjustment';
import { useEstimationStore } from '../../state/estimationStore';
import type {
  ConstructionStage,
  CurrencyCode,
  MeasurementStandardId,
  ProjectCategory,
  RateScheduleId,
  UnitSystemId,
} from '../../types/estimation';
import { DrawingTakeoff } from './DrawingTakeoff';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

type SubView = 'disciplines' | 'bbs' | 'drawing' | 'quality' | 'rules' | 'setup';

export const QuantityTakeoff: React.FC = () => {
  const {
    activeProject,
    estState,
    takeoff,
    formatMoney,
    formatDisplayQty,
  } = useProjectEstimationData();

  const toggleVerifyQuantity = useEstimationStore((s) => s.toggleVerifyQuantity);
  const updateSetup = useEstimationStore((s) => s.updateSetup);
  const applyRegionalScheduleProfile = useEstimationStore((s) => s.applyRegionalScheduleProfile);
  const updateSiteInput = useEstimationStore((s) => s.updateSiteInput);
  const setSelectedBimElementId = useEstimationStore((s) => s.setSelectedBimElementId);

  const [subView, setSubView] = useState<SubView>('disciplines');
  const [discFilter, setDiscFilter] = useState<'All' | DisciplineId | 'Site & External'>('All');

  const filteredItems =
    discFilter === 'All'
      ? takeoff.allItems
      : takeoff.allItems.filter((i) => i.discipline === discFilter);

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Sub-navigation Bar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap gap-1">
          {(
            [
              { id: 'disciplines', label: `Measured Schedules (${takeoff.allItems.length})` },
              { id: 'bbs', label: `Rebar BBS (${takeoff.structural.rebarSchedule.length})` },
              { id: 'drawing', label: `Drawing Takeoff (${estState.drawingSheets.length})` },
              { id: 'quality', label: `Model Readiness (${takeoff.quality.readinessScore}%)` },
              { id: 'rules', label: `Measurement Rules (${estState.setup.measurementStandard})` },
              { id: 'setup', label: 'Project Setup & Site Inputs' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer border ${
                subView === tab.id
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-secondary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
          Standard: {estState.setup.measurementStandard} · Unit: {estState.setup.unitSystem}
        </span>
      </div>

      {/* 1. Measured Quantity Schedules */}
      {subView === 'disciplines' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  'All',
                  'Architecture',
                  'Structural',
                  'Electrical',
                  'Plumbing',
                  'HVAC',
                  'Interior',
                  'Site & External',
                ] as const
              ).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiscFilter(d)}
                  className={`px-2 py-1 rounded-xs font-body text-body-sm border cursor-pointer ${
                    discFilter === d
                      ? 'bg-ivory-95 border-muted-bronze text-deep-navy font-medium'
                      : 'bg-light-surface-container-low border-light-outline-variant text-light-outline'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <span className="font-mono text-mono-sm text-light-outline tabular-nums">
              {filteredItems.length} Quantity Items
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Code</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Item &amp; Spec</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Floor / Loc</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Formula &amp; Deduction</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Gross</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Deduct</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Net Qty</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Confidence</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-center">QS Verify</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {filteredItems.map((it) => {
                  const netD = formatDisplayQty(it.netQuantity, it.unit);
                  const grossD = formatDisplayQty(it.grossQuantity, it.unit);
                  const dedD = formatDisplayQty(it.deductionQuantity, it.unit);
                  return (
                    <tr
                      key={it.id}
                      onClick={() =>
                        it.sourceElementIds[0] && setSelectedBimElementId(it.sourceElementIds[0])
                      }
                      className="hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <td className="px-2 py-2 font-mono text-mono-sm text-bronze-40 whitespace-nowrap">
                        {it.code}
                      </td>
                      <td className="px-2 py-2">
                        <div className="text-light-on-surface font-medium">{it.name}</div>
                        <div className="text-light-outline text-[11px]">{it.materialSpec}</div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap text-light-outline">
                        {it.floorName}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-light-outline max-w-[260px]">
                        {it.formula}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {grossD.value.toLocaleString()} {grossD.unit}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums text-bronze-40">
                        {dedD.value > 0 ? `-${dedD.value.toLocaleString()}` : '0'}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium text-deep-navy">
                        {netD.value.toLocaleString()} {netD.unit}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap font-mono text-mono-sm">
                        <span
                          className={
                            it.confidence === 'directly-measured-bim'
                              ? 'text-success'
                              : it.confidence === 'approximate-allowance'
                              ? 'text-warning'
                              : 'text-deep-navy'
                          }
                        >
                          {it.confidence}
                        </span>
                      </td>
                      <td
                        className="px-2 py-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={it.verifiedByQS}
                          onChange={(e) =>
                            toggleVerifyQuantity(activeProject.id, it.id, e.target.checked)
                          }
                          aria-label={`Verify ${it.code}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Rebar Bar Bending Schedule (BBS) */}
      {subView === 'bbs' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h3 className="font-headline text-title-lg text-light-on-surface">
                Reinforcement Steel Bar Bending Schedule (IS 2502 / IS 1786)
              </h3>
              <p className="font-body text-body-sm text-light-outline">
                Measured BBS uses Cutting Length × (d² / 162.2 kg/m) with 90° bend deductions. Structural elements missing explicit bar specs are isolated below as Preliminary Allowances.
              </p>
            </div>
            <div className="flex gap-gutter-md font-mono text-mono-sm tabular-nums">
              <span className="text-success">
                Measured BBS: {takeoff.structural.measuredRebarKg.toLocaleString()} kg
              </span>
              <span className="text-warning">
                Approx. Allowance: {takeoff.structural.approximateRebarAllowanceKg.toLocaleString()} kg
              </span>
            </div>
          </div>

          {takeoff.structural.approximateRebarAllowanceKg > 0 && (
            <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-bronze-30">
              Honesty Notice: {takeoff.structural.approximateRebarAllowanceKg.toLocaleString()} kg comes from RCC elements without explicit Rebar Spec properties and is flagged as Preliminary Allowance until bar schedules are attached.
            </div>
          )}

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[820px] text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Element</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Bar Mark &amp; Type</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Dia (mm)</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Bars</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Cut Len (mm)</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Unit Wt (kg/m)</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Total (kg)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {takeoff.structural.rebarSchedule.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2 py-2 font-mono text-mono-sm">
                      {row.elementCode} · {row.elementName}
                    </td>
                    <td className="px-2 py-2">
                      {row.barMark} · {row.barType}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      Ø{row.barDiaMm}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      {row.numberOfBars}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      {row.cuttingLengthMm.toLocaleString()}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                      {row.unitWeightKgPerM.toFixed(3)}
                    </td>
                    <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium">
                      {row.totalWeightKg.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Drawing Takeoff */}
      {subView === 'drawing' && (
        <DrawingTakeoff projectId={activeProject.id} sheets={estState.drawingSheets} />
      )}

      {/* 4. Model Quality & Readiness */}
      {subView === 'quality' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h3 className="font-headline text-title-lg text-light-on-surface">
                BIM Model Quantity Readiness Validation
              </h3>
              <p className="font-body text-body-sm text-light-outline">
                Checked {takeoff.quality.totalElementsChecked} model components for missing dimensions, missing materials, unmodeled rebar, duplicate overlaps, and disconnected MEP networks.
              </p>
            </div>
            <span className="font-mono text-title-lg text-deep-navy tabular-nums">
              Readiness: {takeoff.quality.readinessScore}%
            </span>
          </div>

          {takeoff.quality.issues.length === 0 ? (
            <p className="font-body text-body-sm text-success">
              All checked model elements pass geometry, classification, and specification checks.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-light-outline-variant">
              {takeoff.quality.issues.map((iss) => (
                <div key={iss.id} className="py-2 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span
                      className={`font-label text-label-sm uppercase ${
                        iss.severity === 'error'
                          ? 'text-error'
                          : iss.severity === 'warning'
                          ? 'text-warning'
                          : 'text-deep-navy'
                      }`}
                    >
                      {iss.severity} · {iss.elementCode} ({iss.discipline}) · {iss.title}
                    </span>
                    <p className="font-body text-body-sm text-light-outline">{iss.detail}</p>
                    <p className="font-mono text-mono-sm text-bronze-40">
                      Estimate Impact: {iss.impactOnEstimate}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Measurement Rules Inspector */}
      {subView === 'rules' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <h3 className="font-headline text-title-lg text-light-on-surface">
              Active Measurement Rules Engine ({estState.setup.measurementStandard})
            </h3>
            <select
              value={estState.setup.measurementStandard}
              onChange={(e) =>
                updateSetup(activeProject.id, {
                  measurementStandard: e.target.value as MeasurementStandardId,
                })
              }
              className="px-gutter-sm py-1 border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="IS-1200">IS 1200 (BIS Indian Standard)</option>
              <option value="RICS-NRM2">RICS NRM2 (International)</option>
              <option value="CUSTOM">Custom Project Measurement Basis</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            {Object.values(takeoff.rules).map((rule) => (
              <div
                key={rule.id}
                className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col gap-1"
              >
                <div className="flex justify-between items-center">
                  <span className="font-body text-body-md font-medium text-light-on-surface">
                    {rule.name}
                  </span>
                  <span className="font-mono text-mono-sm text-bronze-40">
                    {rule.unit} · {rule.standardReference}
                  </span>
                </div>
                <div className="font-mono text-mono-sm text-deep-navy">
                  Formula: {rule.formulaDescription}
                </div>
                <div className="font-body text-body-sm text-light-outline">
                  Deductions: {rule.deductionRule} (Threshold {rule.openingDeductionThresholdSqM} m²)
                </div>
                <div className="font-body text-body-sm text-light-outline">
                  Inclusions: {rule.inclusionRule}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Project Estimation Setup & Site / Landscape Inputs */}
      {subView === 'setup' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <h3 className="font-headline text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-xs">
              Project Estimation &amp; Regional Profile Setup
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-sm">
              <label className="flex flex-col gap-1">
                <span className="text-light-outline">Regional Schedule Preset</span>
                <select
                  value={estState.regionalProfileId}
                  onChange={(e) => applyRegionalScheduleProfile(activeProject.id, e.target.value, true)}
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs"
                >
                  {REGIONAL_COST_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.city}, {p.country} ({p.scheduleId} · {p.currency})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-light-outline">Currency</span>
                <select
                  value={estState.setup.currency}
                  onChange={(e) =>
                    updateSetup(activeProject.id, { currency: e.target.value as CurrencyCode })
                  }
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs font-mono"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="CHF">CHF</option>
                  <option value="AED">AED</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-light-outline">Unit System</span>
                <select
                  value={estState.setup.unitSystem}
                  onChange={(e) =>
                    updateSetup(activeProject.id, { unitSystem: e.target.value as UnitSystemId })
                  }
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs"
                >
                  <option value="SI-Metric">SI Metric (m, m², m³, kg)</option>
                  <option value="Imperial">Imperial (ft, sq ft, cu yd, lb)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-light-outline">Building Category</span>
                <select
                  value={estState.setup.buildingCategory}
                  onChange={(e) =>
                    updateSetup(activeProject.id, {
                      buildingCategory: e.target.value as ProjectCategory,
                    })
                  }
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs"
                >
                  {[
                    'Residential',
                    'Commercial',
                    'Industrial',
                    'Institutional',
                    'Healthcare',
                    'Educational',
                    'Hospitality',
                    'Mixed-use',
                    'Infrastructure',
                  ].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-light-outline">Construction Stage</span>
                <select
                  value={estState.setup.constructionStage}
                  onChange={(e) =>
                    updateSetup(activeProject.id, {
                      constructionStage: e.target.value as ConstructionStage,
                    })
                  }
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs"
                >
                  {[
                    'Concept Design',
                    'Preliminary Design',
                    'Developed Design',
                    'Detailed Engineering',
                    'Tender Documentation',
                    'Under Construction',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-light-outline">Rate Schedule Reference</span>
                <select
                  value={estState.setup.rateSchedule}
                  onChange={(e) =>
                    updateSetup(activeProject.id, {
                      rateSchedule: e.target.value as RateScheduleId,
                    })
                  }
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs"
                >
                  <option value="KPWD-SR-2024">KPWD SR 2024–25</option>
                  <option value="CPWD-DSR-2023">CPWD DSR 2023</option>
                  <option value="STATE-PWD-SOR">State PWD SOR</option>
                  <option value="RSMEANS-LOCAL">Local Commercial Benchmark</option>
                  <option value="PROJECT-CUSTOM">Project Custom Schedule</option>
                  <option value="CONTRACTOR-QUOTES">Contractor Quotes</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-light-outline">
                  Approved Target Budget ({estState.setup.currency})
                </span>
                <input
                  type="number"
                  min={0}
                  value={estState.setup.approvedBudgetBase}
                  onChange={(e) =>
                    updateSetup(activeProject.id, {
                      approvedBudgetBase: Math.max(0, parseFloat(e.target.value) || 0),
                    })
                  }
                  className="px-2 py-1.5 border border-light-outline-variant rounded-xs font-mono tabular-nums"
                />
                <span className="font-mono text-mono-sm text-bronze-40">
                  {formatMoney(estState.setup.approvedBudgetBase)}
                </span>
              </label>

              <label className="flex items-center gap-2 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={estState.setup.isDemoMode}
                  onChange={(e) =>
                    updateSetup(activeProject.id, { isDemoMode: e.target.checked })
                  }
                />
                <span>Demo Project Estimate Mode (Explicit Label)</span>
              </label>
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <h3 className="font-headline text-title-lg text-light-on-surface border-b border-light-outline-variant pb-gutter-xs">
              Site, External &amp; Landscaping Quantity Inputs
            </h3>
            <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
              {(
                [
                  { key: 'pavingAreaSqM', label: 'External Paving (m²)' },
                  { key: 'drivewayAreaSqM', label: 'Driveway Apron (m²)' },
                  { key: 'boundaryWallLengthM', label: 'Boundary Wall Length (m)' },
                  { key: 'boundaryWallHeightM', label: 'Boundary Wall Height (m)' },
                  { key: 'landscapingAreaSqM', label: 'Soft Landscaping (m²)' },
                  { key: 'stormDrainLengthM', label: 'Stormwater Drain (m)' },
                  { key: 'siteExcavationM3', label: 'Site Grading Excavation (m³)' },
                  { key: 'externalLightingCount', label: 'External Bollards (Nos)' },
                ] as const
              ).map((f) => (
                <label key={f.key} className="flex flex-col gap-1">
                  <span className="text-light-outline">{f.label}</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={estState.siteInput[f.key]}
                    onChange={(e) =>
                      updateSiteInput(activeProject.id, {
                        [f.key]: Math.max(0, parseFloat(e.target.value) || 0),
                      })
                    }
                    className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono tabular-nums"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

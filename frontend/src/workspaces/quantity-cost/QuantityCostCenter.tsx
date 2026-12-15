import React, { useMemo, useState } from 'react';
import { REGIONAL_COST_PROFILES } from '../../engines/costing/regionalAdjustment';
import { useEstimationStore } from '../../state/estimationStore';
import type { CurrencyCode, EstimationWorkspaceTab, UnitSystemId } from '../../types/estimation';
import { ActualVsEstimated } from './ActualVsEstimated';
import { BOQWorkspace } from './BOQWorkspace';
import { ComponentCostInspector } from './ComponentCostInspector';
import { CostEstimation } from './CostEstimation';
import { CostOptimization } from './CostOptimization';
import { EstimationOverview } from './EstimationOverview';
import { EstimationReports } from './EstimationReports';
import { useProjectEstimationData } from './estimationWorkspaceHooks';
import { LabourEquipment } from './LabourEquipment';
import { MaterialPlanning } from './MaterialPlanning';
import { QuantityTakeoff } from './QuantityTakeoff';
import { RateAnalysis } from './RateAnalysis';
import { RevisionComparison } from './RevisionComparison';

const TABS: Array<{ id: EstimationWorkspaceTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'quantity-takeoff', label: 'Quantity Takeoff' },
  { id: 'boq', label: 'Bill of Quantities' },
  { id: 'cost-estimation', label: 'Cost Estimation' },
  { id: 'rate-analysis', label: 'Rate Analysis' },
  { id: 'material-planning', label: 'Material Planning' },
  { id: 'labour-equipment', label: 'Labour & Equipment' },
  { id: 'cost-optimization', label: 'Cost Optimization' },
  { id: 'revision-comparison', label: 'Revision Comparison' },
  { id: 'actual-vs-estimated', label: 'Actual vs Estimated' },
  { id: 'reports-exports', label: 'Reports & Exports' },
];

export const QuantityCostCenter: React.FC = () => {
  const {
    activeProject,
    estState,
    regionalProfile,
    costPlan,
    quality,
    formatMoney,
    resolveClickedElement,
  } = useProjectEstimationData();

  const activeTab = useEstimationStore((s) => s.activeTab);
  const setActiveTab = useEstimationStore((s) => s.setActiveTab);
  const selectedBimElementId = useEstimationStore((s) => s.selectedBimElementId);
  const updateSetup = useEstimationStore((s) => s.updateSetup);
  const applyRegionalScheduleProfile = useEstimationStore((s) => s.applyRegionalScheduleProfile);

  const [showSideInspector, setShowSideInspector] = useState(false);

  const clickedEstimate = useMemo(
    () => resolveClickedElement(selectedBimElementId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedBimElementId, estState.setup.measurementStandard, costPlan.totalDevelopmentCost]
  );

  return (
    <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface min-h-0">
      {/* Top Bar */}
      <div className="no-print bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h1 className="font-headline text-title-lg text-white">
            {estState.setup.projectName}
          </h1>
          <span className="font-mono text-mono-sm text-bronze-80">
            {activeProject.revision} · {quality.maturityLevel} · {estState.setup.isDemoMode ? 'DEMO ESTIMATE' : 'REAL PROJECT'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <select
            value={estState.regionalProfileId}
            onChange={(e) => applyRegionalScheduleProfile(activeProject.id, e.target.value, true)}
            aria-label="Project Location & Schedule"
            className="px-2 py-1 bg-navy-20 border border-navy-20 text-warm-ivory rounded-xs font-body text-body-sm"
          >
            {REGIONAL_COST_PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.city} · {p.scheduleId}
              </option>
            ))}
          </select>

          <select
            value={estState.setup.currency}
            onChange={(e) =>
              updateSetup(activeProject.id, { currency: e.target.value as CurrencyCode })
            }
            aria-label="Currency"
            className="px-2 py-1 bg-navy-20 border border-navy-20 text-warm-ivory rounded-xs font-mono text-mono-sm"
          >
            <option value="INR">INR ₹</option>
            <option value="USD">USD $</option>
            <option value="EUR">EUR €</option>
            <option value="GBP">GBP £</option>
            <option value="CHF">CHF</option>
            <option value="AED">AED</option>
          </select>

          <button
            type="button"
            onClick={() =>
              updateSetup(activeProject.id, {
                unitSystem: (estState.setup.unitSystem === 'SI-Metric'
                  ? 'Imperial'
                  : 'SI-Metric') as UnitSystemId,
              })
            }
            className="px-2 py-1 bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-mono text-mono-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            {estState.setup.unitSystem === 'SI-Metric' ? 'SI Metric' : 'Imperial'}
          </button>

          {activeTab !== 'overview' && (
            <button
              type="button"
              onClick={() => setShowSideInspector((v) => !v)}
              className="px-2 py-1 bg-navy-20 border border-muted-bronze text-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showSideInspector ? 'Hide 3D Cost Inspector' : '3D Cost Inspector'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('reports-exports')}
            className="px-gutter-sm py-1 bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export Report
          </button>
        </div>
      </div>

      {/* 11-Tab Navigation Strip */}
      <nav
        aria-label="Quantity & Cost Estimation Sections"
        className="no-print bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-1.5 flex items-center gap-1 overflow-x-auto"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-gutter-sm py-1.5 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer border ${
                active
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-transparent text-light-on-surface border-transparent hover:border-light-outline-variant hover:bg-light-surface-container-low'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content + Optional Right Inspector */}
      <div className="flex-1 p-gutter-md flex gap-gutter-md items-start">
        <div className="flex-1 min-w-0">
          {activeTab === 'overview' && <EstimationOverview />}
          {activeTab === 'quantity-takeoff' && <QuantityTakeoff />}
          {activeTab === 'boq' && <BOQWorkspace />}
          {activeTab === 'cost-estimation' && <CostEstimation />}
          {activeTab === 'rate-analysis' && <RateAnalysis />}
          {activeTab === 'material-planning' && <MaterialPlanning />}
          {activeTab === 'labour-equipment' && <LabourEquipment />}
          {activeTab === 'cost-optimization' && <CostOptimization />}
          {activeTab === 'revision-comparison' && <RevisionComparison />}
          {activeTab === 'actual-vs-estimated' && <ActualVsEstimated />}
          {activeTab === 'reports-exports' && <EstimationReports />}
        </div>

        {showSideInspector && activeTab !== 'overview' && (
          <aside className="no-print w-[330px] shrink-0 sticky top-4">
            <ComponentCostInspector
              estimate={clickedEstimate}
              currency={estState.setup.currency}
              unitSystem={estState.setup.unitSystem}
              onJumpToBoq={() => setActiveTab('boq')}
              onClose={() => setShowSideInspector(false)}
            />
          </aside>
        )}
      </div>

      {/* Bottom Summary Strip */}
      <footer className="no-print bg-light-surface-container-lowest border-t border-light-outline-variant px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-md font-mono text-mono-sm tabular-nums">
        <div className="flex flex-wrap items-center gap-gutter-md text-light-outline">
          <span>
            Location: <strong className="text-light-on-surface">{regionalProfile.city}</strong>
          </span>
          <span>
            Floors:{' '}
            {costPlan.byFloor
              .map((f) => `${f.floorName}: ${formatMoney(f.totalAllocatedCost, true)}`)
              .join(' · ')}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <span className="text-bronze-40">
            Confidence: {quality.confidenceClass} ({quality.modelCompletenessPct}% Model ·{' '}
            {quality.rateCoveragePct}% Rates)
          </span>
          <span className="text-deep-navy font-medium">
            Total Estimate: {formatMoney(costPlan.totalDevelopmentCost)}
          </span>
        </div>
      </footer>
    </div>
  );
};

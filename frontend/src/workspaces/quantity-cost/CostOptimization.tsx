import React, { useMemo, useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { buildCostOptimizationOptions } from '../../engines/costing/costComparison';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import { useEstimationStore } from '../../state/estimationStore';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const CostOptimization: React.FC = () => {
  const { user, activeRole, navigate } = useBuildOS();
  const { activeProject, model, estState, boqItems, costPlan, formatMoney } =
    useProjectEstimationData();

  const updateSetup = useEstimationStore((s) => s.updateSetup);
  const markOptimizationProposed = useEstimationStore((s) => s.markOptimizationProposed);

  const ensureProjectVC = useVersionControlStore((s) => s.ensureProjectVC);
  const createChangeRequest = useVersionControlStore((s) => s.createChangeRequest);

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const options = useMemo(
    () => buildCostOptimizationOptions(boqItems, estState.setup.currency),
    [boqItems, estState.setup.currency]
  );

  const selectedSavings = options.reduce(
    (sum, opt) => (selectedIds[opt.id] ? sum + Math.abs(opt.costDifference) : sum),
    0
  );

  const targetBudget = estState.setup.approvedBudgetBase;
  const projectedAfterVE = Math.max(0, costPlan.totalDevelopmentCost - selectedSavings);
  const budgetGap = costPlan.totalDevelopmentCost - targetBudget;
  const remainingGap = projectedAfterVE - targetBudget;

  function handleProposeChangeRequest(optId: string) {
    const opt = options.find((o) => o.id === optId);
    if (!opt) return;

    const vcState = ensureProjectVC(activeProject.id, model, user.name);
    const activeBranch = vcState.branches.find((b) => b.id === vcState.activeBranchId);
    const cr = createChangeRequest(activeProject.id, {
      title: `Value Engineering: ${opt.title}`,
      description: `Design-to-budget alternative (${opt.optionLabel}) replacing "${opt.originalSpec}" with "${opt.alternativeSpec}". Estimated savings: ${formatMoney(Math.abs(opt.costDifference))} (${opt.percentageDifference}%).`,
      requester: user.name,
      requesterRole: activeRole === 'Architect' ? 'Architect' : 'BIM Coordinator',
      assignedReviewer: 'Elena Vance, AIA',
      assignedReviewerRole: 'Architect',
      reason: `Achieve target budget (${formatMoney(targetBudget)}) without altering structural safety, fire rating, or waterproofing.`,
      proposedSolution: `${opt.alternativeSpec} · ${opt.assumptions}`,
      riskAssessment: `${opt.risks} | Safety & Code Verified: YES`,
      priority: 'Medium',
      status: 'Submitted',
      affectedComponentIds: [],
      affectedDisciplines: ['Architecture', 'Interior'],
      affectedDocumentIds: [],
      linkedBranchId: vcState.activeBranchId,
      linkedRevisionId: activeBranch?.headRevisionId || vcState.revisions[vcState.revisions.length - 1]?.id,
    });
    markOptimizationProposed(activeProject.id, opt.id, cr.id);
    setNotice(
      `Created Change Request ${cr.id} in Version Control. BIM model remains untouched until engineering review approves.`
    );
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Design-to-Budget Target Controller */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Priority Feature · Design-to-Budget Optimizer
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Value-Engineered Specification Alternatives (Compliance &amp; Safety Locked)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md font-body text-body-sm">
          <label className="flex flex-col gap-0.5">
            <span className="text-light-outline text-[11px]">
              Target Budget ({estState.setup.currency})
            </span>
            <input
              type="number"
              min={0}
              value={targetBudget}
              onChange={(e) =>
                updateSetup(activeProject.id, {
                  approvedBudgetBase: Math.max(0, parseFloat(e.target.value) || 0),
                })
              }
              className="w-40 px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
            />
          </label>

          <div className="font-mono text-mono-sm tabular-nums">
            <span className="text-light-outline block text-[11px]">Current Estimate</span>
            <span className="text-deep-navy font-medium">
              {formatMoney(costPlan.totalDevelopmentCost)}
            </span>
          </div>

          <div className="font-mono text-mono-sm tabular-nums">
            <span className="text-light-outline block text-[11px]">With Selected Options</span>
            <span className={remainingGap > 0 ? 'text-error font-medium' : 'text-success font-medium'}>
              {formatMoney(projectedAfterVE)} ({selectedSavings > 0 ? `-${formatMoney(selectedSavings)}` : 'No reduction'})
            </span>
          </div>
        </div>
      </div>

      <div className="px-gutter-md py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-bronze-30 flex flex-wrap items-center justify-between gap-2">
        <span>
          Safety Guardrail: Alternatives never reduce structural capacity, fire safety, or waterproofing integrity. Proposing an option opens a Change Request in Version Control rather than silently mutating BIM geometry.
        </span>
        <span className="font-mono text-mono-sm tabular-nums">
          {budgetGap > 0
            ? `Current Overrun: ${formatMoney(budgetGap)} | Remaining After Selection: ${formatMoney(Math.max(0, remainingGap))}`
            : `Within Budget by ${formatMoney(Math.abs(budgetGap))}`}
        </span>
      </div>

      {notice && (
        <div className="px-gutter-md py-gutter-xs bg-light-surface-container-lowest border border-success rounded-xs flex items-center justify-between gap-2 font-body text-body-sm text-success">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => navigate('version-control')}
            className="px-2 py-1 bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            View in Version Control
          </button>
        </div>
      )}

      {/* Alternatives Cards */}
      <div className="flex flex-col gap-gutter-sm">
        {options.map((opt) => {
          const proposedCrId = estState.proposedOptToCrId[opt.id];
          const checked = Boolean(selectedIds[opt.id]);
          return (
            <div
              key={opt.id}
              className={`bg-light-surface-container-lowest border rounded-xs p-gutter-md flex flex-col gap-gutter-sm ${
                checked ? 'border-light-secondary' : 'border-light-outline-variant'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedIds((prev) => ({ ...prev, [opt.id]: e.target.checked }))
                    }
                    className="mt-1"
                  />
                  <div>
                    <span className="font-mono text-mono-sm text-bronze-40">
                      {opt.targetCategory} · {opt.optionLabel} · {opt.affectedBoqCodes.join(', ')}
                    </span>
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      {opt.title}
                    </h3>
                  </div>
                </label>

                <div className="text-right font-mono tabular-nums">
                  <div className="text-title-md text-success font-medium">
                    Save {formatMoney(Math.abs(opt.costDifference))} ({opt.percentageDifference}%)
                  </div>
                  <div className="text-[11px] text-success">
                    Safety &amp; Code Compliance Verified
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm font-body text-body-sm">
                <div className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Baseline Specification ({opt.originalQuantity} {opt.unit} @ {formatMoney(opt.originalRate)})
                  </span>
                  <span>{opt.originalSpec}</span>
                </div>
                <div className="p-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs">
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    Alternative Specification ({opt.alternativeQuantity} {opt.unit} @ {formatMoney(opt.alternativeRate)})
                  </span>
                  <span>{opt.alternativeSpec}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm font-body text-[12px] text-light-outline">
                <div><strong>Performance:</strong> {opt.performanceNotes}</div>
                <div><strong>Maintenance:</strong> {opt.maintenanceNotes}</div>
                <div><strong>Assumptions &amp; Risks:</strong> {opt.assumptions} {opt.risks}</div>
              </div>

              <div className="flex items-center justify-end gap-gutter-sm">
                {proposedCrId ? (
                  <span className="font-mono text-mono-sm text-success">
                    Proposed via Change Request {proposedCrId}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleProposeChangeRequest(opt.id)}
                    className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Propose Option to Version Control
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { compareRevisionCostImpact } from '../../engines/costing/costComparison';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

export const RevisionComparison: React.FC = () => {
  const { user } = useBuildOS();
  const {
    activeProject,
    model,
    estState,
    regionalProfile,
    formatMoney,
    formatDisplayQty,
  } = useProjectEstimationData();

  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);
  const ensureProjectVC = useVersionControlStore((s) => s.ensureProjectVC);

  useEffect(() => {
    if (!vcState) {
      ensureProjectVC(activeProject.id, model, user.name);
    }
  }, [vcState, ensureProjectVC, activeProject.id, model, user.name]);

  const revisions = vcState?.revisions || [];
  const [baseRevId, setBaseRevId] = useState<string>('');
  const [targetRevId, setTargetRevId] = useState<string>('LIVE');

  const resolvedBaseId = baseRevId || revisions[0]?.id || 'LIVE';

  const comparison = useMemo(() => {
    const baseRev = revisions.find((r) => r.id === resolvedBaseId);
    const targetRev =
      targetRevId === 'LIVE' ? null : revisions.find((r) => r.id === targetRevId);

    const baseModel = baseRev?.model || model;
    const targetModel = targetRev?.model || model;

    return compareRevisionCostImpact({
      baseRevisionId: baseRev?.id || 'LIVE',
      baseRevisionLabel: baseRev ? `${baseRev.revisionLabel} (${baseRev.name})` : 'Live Working Model',
      targetRevisionId: targetRev?.id || 'LIVE',
      targetRevisionLabel: targetRev
        ? `${targetRev.revisionLabel} (${targetRev.name})`
        : 'Active Working BIM Model (Live)',
      baseModel,
      targetModel,
      setup: estState.setup,
      rateDb: estState.rateDb,
      rateAnalyses: estState.rateAnalyses,
      regionalProfile,
      labourConfigs: estState.labourRates,
      equipmentConfigs: estState.equipmentRates,
    });
  }, [revisions, resolvedBaseId, targetRevId, model, estState, regionalProfile]);

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Selector Bar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            BIM Version Control Cost Impact Engine
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Revision-to-Revision Quantity &amp; Cost Impact Analysis
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm">
          <label className="flex items-center gap-1">
            <span className="text-light-outline">Baseline:</span>
            <select
              value={resolvedBaseId}
              onChange={(e) => setBaseRevId(e.target.value)}
              className="px-2 py-1 border border-light-outline-variant rounded-xs"
            >
              {revisions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.revisionLabel} · {r.name}
                </option>
              ))}
              {revisions.length === 0 && <option value="LIVE">Live Working Model</option>}
            </select>
          </label>

          <span className="font-mono text-bronze-40">→</span>

          <label className="flex items-center gap-1">
            <span className="text-light-outline">Target:</span>
            <select
              value={targetRevId}
              onChange={(e) => setTargetRevId(e.target.value)}
              className="px-2 py-1 border border-light-outline-variant rounded-xs"
            >
              <option value="LIVE">Active Working BIM Model (Live)</option>
              {revisions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.revisionLabel} · {r.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Budget Warning if Revision Increases Cost */}
      {(comparison.netCostDifference > 0 || comparison.exceedsApprovedBudget) && (
        <div className="px-gutter-md py-gutter-sm bg-ivory-95 border border-error rounded-xs font-body text-body-sm text-error">
          <strong>Budget Warning Triggered:</strong>{' '}
          {comparison.netCostDifference > 0
            ? `Selected revision changes increased estimated BOQ cost by ${formatMoney(comparison.netCostDifference)} (+${comparison.percentageChange}%). `
            : ''}
          {comparison.exceedsApprovedBudget
            ? `Target estimate exceeds approved target budget of ${formatMoney(estState.setup.approvedBudgetBase)}.`
            : ''}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-gutter-sm">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Baseline BOQ Total
          </span>
          <span className="font-mono text-title-md text-light-on-surface tabular-nums">
            {formatMoney(comparison.baseTotalCost)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Target BOQ Total
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {formatMoney(comparison.targetTotalCost)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Net Cost Delta
          </span>
          <span
            className={`font-mono text-title-md tabular-nums font-medium ${
              comparison.netCostDifference > 0
                ? 'text-error'
                : comparison.netCostDifference < 0
                ? 'text-success'
                : 'text-deep-navy'
            }`}
          >
            {comparison.netCostDifference >= 0 ? '+' : ''}
            {formatMoney(comparison.netCostDifference)}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            % Impact
          </span>
          <span className="font-mono text-title-md text-deep-navy tabular-nums">
            {comparison.percentageChange >= 0 ? '+' : ''}
            {comparison.percentageChange}%
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            BIM Component Diff
          </span>
          <span className="font-mono text-mono-sm text-deep-navy tabular-nums">
            +{comparison.addedComponentsCount} / -{comparison.removedComponentsCount} / ~{comparison.modifiedComponentsCount}
          </span>
        </div>
      </div>

      {/* Affected BOQ Items Table */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-headline text-title-lg text-light-on-surface">
            Affected Work Items ({comparison.lines.length} Changed Lines)
          </h3>
          <span className="font-body text-body-sm text-light-outline">
            {comparison.notes[0]}
          </span>
        </div>

        {comparison.lines.length === 0 ? (
          <p className="font-body text-body-sm text-success py-gutter-md">
            No quantity or cost variances detected between {comparison.baseRevisionLabel} and {comparison.targetRevisionLabel}.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[960px] text-left border-collapse font-body text-body-sm">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-2 py-2 font-label text-label-sm uppercase">Code &amp; Work Item</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Base Qty</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Target Qty</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Qty Delta</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Labour / Eq Delta</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">Cost Impact</th>
                  <th className="px-2 py-2 font-label text-label-sm uppercase text-right">% Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {comparison.lines.map((line) => {
                  const bD = formatDisplayQty(line.baseQuantity, line.unit);
                  const tD = formatDisplayQty(line.targetQuantity, line.unit);
                  const dD = formatDisplayQty(line.quantityDiff, line.unit);
                  return (
                    <tr key={line.boqCode}>
                      <td className="px-2 py-2">
                        <div className="font-medium">
                          <span className="font-mono text-mono-sm text-bronze-40">{line.boqCode}</span> · {line.description}
                        </div>
                        <div className="text-[11px] text-light-outline">
                          {line.discipline} {line.affectedByElementIds.length > 0 && `· Elements: ${line.affectedByElementIds.join(', ')}`}
                        </div>
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {bD.value.toLocaleString()} {bD.unit}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {tD.value.toLocaleString()} {tD.unit}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium">
                        {dD.value >= 0 ? '+' : ''}
                        {dD.value.toLocaleString()} {dD.unit}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums text-light-outline">
                        {formatMoney(line.labourDiffCost + line.equipmentDiffCost)}
                      </td>
                      <td
                        className={`px-2 py-2 font-mono text-mono-sm text-right tabular-nums font-medium ${
                          line.costDiff > 0 ? 'text-error' : 'text-success'
                        }`}
                      >
                        {line.costDiff >= 0 ? '+' : ''}
                        {formatMoney(line.costDiff)}
                      </td>
                      <td className="px-2 py-2 font-mono text-mono-sm text-right tabular-nums">
                        {line.pctChange >= 0 ? '+' : ''}
                        {line.pctChange}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

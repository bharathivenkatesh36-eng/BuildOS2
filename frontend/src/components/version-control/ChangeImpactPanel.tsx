import React, { useState } from 'react';
import { queryBuildingAssistant } from '../../api/assistantClient';
import type { CanonicalBuildingModel } from '../../cad/types';
import type { ChangeImpactAnalysis, RevisionDiffResult } from '../../engines/version-control/types';

interface ChangeImpactPanelProps {
  impact: ChangeImpactAnalysis;
  diff: RevisionDiffResult;
  targetModel: CanonicalBuildingModel;
  onSelectComponent: (id: string) => void;
  onOpenClashDetection: () => void;
}

function severityClass(sev: 'Low' | 'Moderate' | 'High' | 'Critical'): string {
  switch (sev) {
    case 'Critical':
      return 'text-error';
    case 'High':
      return 'text-warning';
    case 'Moderate':
      return 'text-bronze-40';
    default:
      return 'text-success';
  }
}

export const ChangeImpactPanel: React.FC<ChangeImpactPanelProps> = ({
  impact,
  diff,
  targetModel,
  onSelectComponent,
  onOpenClashDetection,
}) => {
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  async function runAssistantDeepBrief() {
    setAiLoading(true);
    try {
      const digest = [
        `Comparing ${diff.baseLabel} -> ${diff.targetLabel} on ${targetModel.projectName}.`,
        `Changed components (${impact.directlyModifiedIds.length}): ${diff.componentChanges
          .slice(0, 12)
          .map((c) => `${c.code} [${c.changeKind}, ${c.discipline}]`)
          .join(', ')}.`,
        `Confirmed geometric impacts: ${impact.confirmedGeometricImpacts
          .map((i) => `${i.title}: ${i.detail}`)
          .join(' | ') || 'None'}.`,
        `Clash delta: ${impact.clashDelta.beforeTotal} -> ${impact.clashDelta.afterTotal} (+${impact.clashDelta.newClashes.length} new, -${impact.clashDelta.resolvedClashes.length} resolved).`,
        `QTO delta: GFA ${impact.qtoDelta.gfaSqMDelta}m2, Concrete ${impact.qtoDelta.concreteVolumeM3Delta}m3, Steel ${impact.qtoDelta.steelWeightTonsDelta}t, Duct ${impact.qtoDelta.hvacDuctMDelta}m, Pipe ${impact.qtoDelta.plumbingPipeMDelta}m.`,
      ].join('\n');

      const res = await queryBuildingAssistant({
        prompt:
          'Analyze the BIM revision diff and identify cross-discipline coordination checks (structural load paths, MEP clearances, room lighting/HVAC, and drawing re-issues) without inventing unverified cost/schedule numbers.',
        history: [],
        projectContext: digest,
      });
      setAiBrief(res.answer);
      setAiNote(res.uncertaintyNote || null);
    } catch (err) {
      setAiBrief(
        err instanceof Error
          ? `Assistant query unavailable (${err.message}). Deterministic geometric impact checks remain active above.`
          : 'Assistant query unavailable; deterministic geometric impact checks remain active.'
      );
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-30 block">
            Change Impact Analysis
          </span>
          <span className="font-mono text-[11px] text-deep-navy tabular-nums">
            Severity:{' '}
            <strong className={severityClass(impact.overallSeverity)}>
              {impact.overallSeverity}
            </strong>{' '}
            · {impact.affectedDisciplines.length} Discipline(s) · {impact.affectedDocumentIds.length} Doc(s)
          </span>
        </div>

        <button
          type="button"
          onClick={runAssistantDeepBrief}
          disabled={aiLoading}
          className="px-2.5 py-1 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase hover:bg-navy-20 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[13px]">auto_awesome</span>
          {aiLoading ? 'Analyzing...' : 'AI Brief'}
        </button>
      </div>

      {/* Clash & QTO Deterministic Summary */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs">
          <span className="font-mono text-[10px] uppercase text-bronze-40 block">
            3D Clash Delta
          </span>
          <p className="font-mono text-[12px] font-semibold text-deep-navy tabular-nums mt-0.5">
            {impact.clashDelta.beforeTotal} → {impact.clashDelta.afterTotal} Total
          </p>
          <p className="font-mono text-[10px] text-charcoal/80 tabular-nums mt-0.5">
            +{impact.clashDelta.newClashes.length} new · -{impact.clashDelta.resolvedClashes.length} resolved
          </p>
          {impact.clashDelta.afterTotal > 0 && (
            <button
              type="button"
              onClick={onOpenClashDetection}
              className="mt-1 font-mono text-[10px] text-bronze-40 underline cursor-pointer"
            >
              Inspect in Clash Center
            </button>
          )}
        </div>

        <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs">
          <span className="font-mono text-[10px] uppercase text-bronze-40 block">
            Takeoff & BOQ Delta
          </span>
          <p className="font-mono text-[12px] font-semibold text-deep-navy tabular-nums mt-0.5">
            {impact.qtoDelta.estimatedCostUsdDelta >= 0 ? '+' : '-'}$
            {Math.abs(impact.qtoDelta.estimatedCostUsdDelta).toLocaleString()}
          </p>
          <p className="font-mono text-[10px] text-charcoal/80 tabular-nums mt-0.5">
            Wall {impact.qtoDelta.wallSurfaceSqMDelta >= 0 ? '+' : ''}
            {impact.qtoDelta.wallSurfaceSqMDelta}m² · Concrete{' '}
            {impact.qtoDelta.concreteVolumeM3Delta >= 0 ? '+' : ''}
            {impact.qtoDelta.concreteVolumeM3Delta}m³
          </p>
        </div>
      </div>

      {/* Confirmed Geometric Impacts */}
      <div className="space-y-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-deep-navy block">
          Confirmed Geometric & Schedule Impacts ({impact.confirmedGeometricImpacts.length})
        </span>
        {impact.confirmedGeometricImpacts.length === 0 ? (
          <p className="font-body text-body-sm text-charcoal/70 p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
            No geometric collisions, hosted opening disruptions, or quantity deltas detected.
          </p>
        ) : (
          impact.confirmedGeometricImpacts.map((item) => (
            <div
              key={item.id}
              className="p-2.5 bg-white border border-light-outline-variant rounded-xs"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="uppercase text-bronze-40">
                  {item.discipline} · Confirmed
                </span>
                <span className={`uppercase font-semibold ${severityClass(item.severity)}`}>
                  {item.severity}
                </span>
              </div>
              <p className="font-body text-body-sm font-medium text-deep-navy mt-0.5">
                {item.title}
              </p>
              <p className="font-body text-[12px] text-charcoal/85 mt-0.5">{item.detail}</p>
              {item.affectedIds.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {item.affectedIds.slice(0, 5).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onSelectComponent(cid)}
                      className="font-mono text-[10px] text-deep-navy underline hover:text-bronze-40 cursor-pointer"
                    >
                      #{cid}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Inferred Coordination Risks */}
      <div className="space-y-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-40 block">
          Inferred Coordination Risks ({impact.inferredRisks.length})
        </span>
        {impact.inferredRisks.length === 0 ? (
          <p className="font-body text-[12px] text-charcoal/70">
            No secondary engineering review risks flagged.
          </p>
        ) : (
          impact.inferredRisks.map((risk) => (
            <div
              key={risk.id}
              className="p-2.5 bg-ivory-95/70 border border-muted-bronze/50 rounded-xs"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="uppercase text-bronze-30">
                  {risk.discipline} · Advisory Risk
                </span>
                <span className={`uppercase font-semibold ${severityClass(risk.severity)}`}>
                  {risk.severity}
                </span>
              </div>
              <p className="font-body text-body-sm font-medium text-deep-navy mt-0.5">
                {risk.title}
              </p>
              <p className="font-body text-[12px] text-charcoal/85 mt-0.5">{risk.detail}</p>
            </div>
          ))
        )}
      </div>

      {/* Required Reviews */}
      <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs">
        <span className="font-mono text-[10px] uppercase text-bronze-40 block mb-1">
          Required Sign-Off Roles
        </span>
        <p className="font-mono text-[11px] text-deep-navy">
          {impact.requiredReviewRoles.join(' · ') || 'Architect · BIM Coordinator'}
        </p>
      </div>

      {aiBrief && (
        <div className="p-2.5 bg-deep-navy text-warm-ivory rounded-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase text-bronze-80">
              AI Building Assistant · Coordination Brief
            </span>
            <button
              type="button"
              onClick={() => setAiBrief(null)}
              className="font-mono text-[10px] text-warm-ivory/70 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <p className="font-body text-[12px] leading-relaxed">{aiBrief}</p>
          {aiNote && (
            <p className="font-mono text-[10px] text-bronze-80/90 pt-1 border-t border-navy-20">
              {aiNote}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

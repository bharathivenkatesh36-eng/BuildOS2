import React, { useMemo, useState } from 'react';
import { queryBuildingAssistant } from '../../api/assistantClient';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { answerEstimationQuestion, type EstimationAssistantAnswer } from '../../engines/costing/costComparison';
import { useEstimationStore } from '../../state/estimationStore';
import { ComponentCostInspector } from './ComponentCostInspector';
import { useProjectEstimationData } from './estimationWorkspaceHooks';

const SAMPLE_QUESTIONS = [
  'How much concrete is needed?',
  'How much rebar steel is required?',
  'Which floor costs the highest?',
  'How much flooring area is needed?',
  'Which items have missing rates?',
  'Which items have low confidence or missing specs?',
];

export const EstimationOverview: React.FC = () => {
  const {
    model,
    estState,
    regionalProfile,
    takeoff,
    boqItems,
    costPlan,
    quality,
    warnings,
    formatMoney,
    formatDisplayQty,
    resolveClickedElement,
  } = useProjectEstimationData();

  const setActiveTab = useEstimationStore((s) => s.setActiveTab);
  const selectedBimElementId = useEstimationStore((s) => s.selectedBimElementId);
  const setSelectedBimElementId = useEstimationStore((s) => s.setSelectedBimElementId);

  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number } | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [qsAnswer, setQsAnswer] = useState<EstimationAssistantAnswer | null>(null);
  const [geminiLoading, setGeminiLoading] = useState(false);
  const [geminiReply, setGeminiReply] = useState<string | null>(null);

  const clickedEstimate = useMemo(
    () => resolveClickedElement(selectedBimElementId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedBimElementId, model, boqItems, estState.setup.measurementStandard]
  );

  const clickableElements = useMemo(() => {
    const wallList = model.walls.slice(0, 4).map((w) => ({ id: w.id, label: `${w.code} Wall` }));
    const objList = model.objects
      .filter((o) => ['footing', 'column', 'beam', 'slab', 'roof'].includes(o.kind))
      .slice(0, 6)
      .map((o) => ({ id: o.id, label: `${o.code} ${o.kind}` }));
    const routeList = (model.routes || [])
      .slice(0, 3)
      .map((r) => ({ id: r.id, label: `${r.code} ${r.discipline}` }));
    return [...wallList, ...objList, ...routeList];
  }, [model]);

  const builtUpDisplay = formatDisplayQty(estState.setup.builtUpAreaSqM, 'm²');
  const maxDiscCost = Math.max(
    1,
    ...costPlan.byDiscipline.map((d) => d.totalAllocatedCost)
  );

  const budgetUtilizationPct =
    estState.setup.approvedBudgetBase > 0
      ? Math.round((costPlan.totalDevelopmentCost / estState.setup.approvedBudgetBase) * 100)
      : 0;

  function handleAskQs(promptText?: string) {
    const q = (promptText ?? questionInput).trim();
    if (!q) return;
    setQuestionInput(q);
    setGeminiReply(null);
    const ans = answerEstimationQuestion({
      question: q,
      takeoff,
      boqItems,
      costPlan,
      quality,
      rateDb: estState.rateDb,
      setup: estState.setup,
      formatMoney: (n) => formatMoney(n, false),
    });
    setQsAnswer(ans);
  }

  async function handleAskGeminiQs() {
    const q = (questionInput || 'Provide value-engineering and procurement sequencing recommendations for this project').trim();
    setGeminiLoading(true);
    try {
      const ctx = `Project: ${estState.setup.projectName} | Location: ${estState.setup.city}, ${estState.setup.country} | Schedule: ${regionalProfile.scheduleEdition} | Currency: ${estState.setup.currency} | Maturity: ${quality.maturityLevel} | Direct Cost: ${formatMoney(costPlan.directConstructionCost)} | Total Dev Cost: ${formatMoney(costPlan.totalDevelopmentCost)} | Approved Budget: ${formatMoney(estState.setup.approvedBudgetBase)} | Pending Rates: ${quality.pendingRateItemsCount} | Concrete: ${takeoff.structural.totalConcreteM3} m3 | Rebar: ${takeoff.structural.totalRebarKg} kg`;
      const res = await queryBuildingAssistant({
        prompt: q,
        history: [],
        projectContext: ctx,
      });
      setGeminiReply(res.answer);
    } catch {
      setGeminiReply('Advisory AI request could not reach remote assistant; deterministic QS breakdown remains active above.');
    } finally {
      setGeminiLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-gutter-sm">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Built-up Area
          </span>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {builtUpDisplay.value.toLocaleString()} {builtUpDisplay.unit}
          </span>
          <span className="font-body text-body-sm text-light-outline block">
            {model.floors.length} Floors · {model.rooms.length} Rooms
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Total Development Cost
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums">
            {formatMoney(costPlan.totalDevelopmentCost, true)}
          </span>
          <span className="font-mono text-mono-sm text-light-outline tabular-nums block">
            {formatMoney(costPlan.costPerSqM)} / m² · {budgetUtilizationPct}% of budget
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Direct Construction
          </span>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {formatMoney(costPlan.directConstructionCost, true)}
          </span>
          <span className="font-body text-body-sm text-light-outline block">
            Contract: {formatMoney(costPlan.constructionContractCost, true)}
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Material Share
          </span>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {formatMoney(costPlan.materialCost, true)}
          </span>
          <span className="font-body text-body-sm text-light-outline block">
            Equipment: {formatMoney(costPlan.equipmentCost, true)}
          </span>
        </div>

        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Labour Allocation
          </span>
          <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
            {formatMoney(costPlan.labourCost, true)}
          </span>
          <span className="font-mono text-mono-sm text-light-outline tabular-nums block">
            {costPlan.pendingRateItemsCount} Pending · {costPlan.expiredRateItemsCount} Expired
          </span>
        </div>

        <div className="bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-sm">
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Model Readiness
          </span>
          <span className="font-mono text-title-lg text-deep-navy tabular-nums">
            {takeoff.quality.readinessScore}%
          </span>
          <span className="font-body text-body-sm text-bronze-30 block">
            {quality.maturityLevel}
          </span>
        </div>
      </div>

      {/* Quantity Coverage & Confidence Split Strip */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-sm uppercase text-light-on-surface">
            Quantity &amp; Rate Confidence Coverage
          </span>
          <div className="flex flex-wrap items-center gap-gutter-md font-mono text-mono-sm tabular-nums">
            <span className="text-success">Measured BIM: {takeoff.quality.measuredPct}%</span>
            <span className="text-deep-navy">Calculated / Drawing: {takeoff.quality.calculatedOrDrawingPct}%</span>
            <span className="text-warning">Approx. Allowance: {takeoff.quality.approximatePct}%</span>
            <span className="text-error">Missing / Unrated: {takeoff.quality.missingPct}% ({quality.pendingRateItemsCount} BOQ)</span>
          </div>
        </div>
        <div className="w-full h-2.5 bg-light-surface-container rounded-xs overflow-hidden flex">
          <div className="bg-success h-full" style={{ width: `${takeoff.quality.measuredPct}%` }} />
          <div className="bg-deep-navy h-full" style={{ width: `${takeoff.quality.calculatedOrDrawingPct}%` }} />
          <div className="bg-light-secondary h-full" style={{ width: `${takeoff.quality.approximatePct}%` }} />
          <div className="bg-error h-full" style={{ width: `${takeoff.quality.missingPct}%` }} />
        </div>
      </div>

      {/* Budget Warning Engine */}
      {warnings.length > 0 && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm uppercase text-error flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">warning</span>
              <span>Budget Warning &amp; Estimate Integrity Engine ({warnings.length})</span>
            </span>
            <span className="font-mono text-mono-sm text-light-outline tabular-nums">
              Approved Target: {formatMoney(estState.setup.approvedBudgetBase)}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            {warnings.map((w) => (
              <div
                key={w.id}
                className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-start justify-between gap-gutter-sm"
              >
                <div>
                  <span
                    className={`font-label text-label-sm uppercase ${
                      w.severity === 'critical'
                        ? 'text-error'
                        : w.severity === 'warning'
                        ? 'text-warning'
                        : 'text-deep-navy'
                    }`}
                  >
                    {w.severity} · {w.title}
                  </span>
                  <p className="font-body text-body-sm text-light-outline mt-0.5">{w.detail}</p>
                  {w.deltaAmount !== undefined && (
                    <span className="font-mono text-mono-sm text-deep-navy tabular-nums">
                      Delta: {formatMoney(w.deltaAmount)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(w.actionTab)}
                  className="px-gutter-sm py-1 bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: Click-to-Estimate 3D Viewport + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
        <div className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                Interactive Feature · Click-to-Estimate 3D Building
              </span>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Live BIM Geometry Cost Explorer
              </h2>
            </div>
            <div className="flex flex-wrap gap-1">
              {clickableElements.map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => {
                    setSelectedBimElementId(el.id);
                    setFocusRequest((p) => ({ id: el.id, seq: (p?.seq || 0) + 1 }));
                  }}
                  className={`px-2 py-1 rounded-xs font-mono text-mono-sm border whitespace-nowrap cursor-pointer ${
                    selectedBimElementId === el.id
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  {el.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-[400px] border border-light-outline-variant rounded-xs overflow-hidden bg-navy-10">
            <ThreeBIMViewport
              selectedId={selectedBimElementId || undefined}
              onSelect={(id) => setSelectedBimElementId(id)}
              focusElementRequest={focusRequest}
              readOnly
              compact
            />
            {clickedEstimate && (
              <div className="absolute bottom-3 left-3 bg-deep-navy/92 text-warm-ivory border border-muted-bronze rounded-xs px-gutter-sm py-gutter-xs pointer-events-none">
                <div className="font-mono text-mono-sm text-bronze-80">
                  {clickedEstimate.elementCode} · {clickedEstimate.elementName}
                </div>
                <div className="font-mono text-body-sm tabular-nums">
                  {clickedEstimate.measuredQuantity} {clickedEstimate.unit} ·{' '}
                  {clickedEstimate.unitRate !== null
                    ? formatMoney(clickedEstimate.estimatedAmount)
                    : 'Rate Pending'}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="xl:col-span-4 flex flex-col gap-gutter-md">
          <ComponentCostInspector
            estimate={clickedEstimate}
            currency={estState.setup.currency}
            unitSystem={estState.setup.unitSystem}
            onFocusIn3D={(id) =>
              setFocusRequest((p) => ({ id, seq: (p?.seq || 0) + 1 }))
            }
            onJumpToBoq={() => setActiveTab('boq')}
          />

          {/* Discipline Cost Mix */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-light-outline">
              Cost Allocation by Discipline
            </span>
            {costPlan.byDiscipline.map((d) => (
              <div key={d.discipline} className="flex flex-col gap-1">
                <div className="flex justify-between font-body text-body-sm">
                  <span>{d.discipline}</span>
                  <span className="font-mono text-mono-sm tabular-nums">
                    {formatMoney(d.totalAllocatedCost, true)}
                  </span>
                </div>
                <div className="w-full h-2 bg-light-surface-container rounded-xs overflow-hidden">
                  <div
                    className="h-full bg-light-primary"
                    style={{
                      width: `${Math.max(4, Math.round((d.totalAllocatedCost / maxDiscCost) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* QS Estimation Intelligence Assistant */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Quantity Surveying Intelligence
            </span>
            <h3 className="font-headline text-title-lg text-light-on-surface">
              Ask About Quantities, Rates, Missing Specs &amp; Cost Drivers
            </h3>
          </div>
          <span className="font-mono text-mono-sm text-light-outline">
            {regionalProfile.scheduleEdition}
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {SAMPLE_QUESTIONS.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => handleAskQs(sq)}
              className="px-gutter-sm py-1 bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-body text-body-sm cursor-pointer"
            >
              {sq}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-gutter-sm">
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAskQs()}
            placeholder="Ask e.g. Which floor costs the highest? or How much concrete is needed?"
            className="flex-1 min-w-[240px] px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          />
          <button
            type="button"
            onClick={() => handleAskQs()}
            className="px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            Calculate Answer
          </button>
          <button
            type="button"
            disabled={geminiLoading}
            onClick={handleAskGeminiQs}
            className="px-gutter-md py-gutter-xs bg-ivory-95 border border-muted-bronze text-bronze-30 hover:bg-bronze-95 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            {geminiLoading ? 'Consulting Advisor...' : 'Advisory Insights'}
          </button>
        </div>

        {qsAnswer && (
          <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-title-sm text-deep-navy font-medium tabular-nums">
                {qsAnswer.resultHeadline}
              </span>
              <span className="font-mono text-mono-sm text-bronze-40">
                Confidence: {qsAnswer.confidence} · {qsAnswer.rateSourceSummary}
              </span>
            </div>
            <div className="font-mono text-mono-sm text-light-outline">
              Formula: {qsAnswer.formula}
            </div>
            <div className="font-body text-body-sm text-light-on-surface">
              Inputs: {qsAnswer.inputsUsed.join(' · ')}
            </div>
          </div>
        )}

        {geminiReply && (
          <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface whitespace-pre-line">
            {geminiReply}
          </div>
        )}
      </div>
    </div>
  );
};

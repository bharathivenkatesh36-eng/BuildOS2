import React, { useMemo, useState } from 'react';
import { queryBuildingAssistant } from '../../api/assistantClient';
import { computeRouteLengthMm, getComponentPortMm } from '../../cad/routingEngine';
import { useBuildingStore } from '../../cad/store';
import { computeModelTakeoff } from '../../cad/takeoffEngine';
import type { ConstructionPhaseId, LayerId } from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { useBuildOS } from '../../context/BuildOSContext';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import { AssistantMessage, ProposedRoutePayload, ScreenRoute } from '../../types/buildos';
import { useProjectEstimationData } from '../../workspaces/quantity-cost/estimationWorkspaceHooks';

interface ThreadPreset {
  id: string;
  title: string;
  meta: string;
  messages: AssistantMessage[];
}

const INITIAL_AI_THREADS: ThreadPreset[] = [
  {
    id: 'room-audit',
    title: 'Room & Window Audit',
    meta: 'ACTIVE · CANONICAL MODEL',
    messages: [
      {
        id: 'u1',
        role: 'user',
        text: 'Which rooms have no windows, and are there any missing component tags?',
      },
      {
        id: 'a1',
        role: 'assistant',
        text: 'In the current canonical BIM model, Gallery Lounge and Kitchen / Dining share perimeter openings, while interior utility chases rely on mechanical HVAC supply and exhaust terminals. Review any newly drawn rooms in 2D Studio to verify perimeter daylighting coverage.',
        refs: ['A-101 · Level 01 Plan', 'RM-101 · Living', 'RM-102 · Kitchen'],
        uncertaintyNote:
          'Advisory check only — verify window schedules and egress requirements before issuing permit drawings.',
      },
    ],
  },
  {
    id: 'clashes',
    title: 'Unresolved Geometry Conflicts',
    meta: '3D CLASH ENGINE',
    messages: [
      {
        id: 'u-cl',
        role: 'user',
        text: 'Show unresolved geometry conflicts.',
      },
      {
        id: 'a-cl',
        role: 'assistant',
        text: 'The 3D AABB Clash Engine monitors intersections between MEP conduits, plumbing mains, HVAC ducts, and structural girders/columns across all active floors. Ask below to propose an obstacle-free reroute or jump to Clash Detection.',
        refs: ['CL-101 · Grid B-2', 'STR-B101 · Girder'],
        uncertaintyNote:
          'Coordinate structural clearances and beam penetrations with the Structural Engineer.',
      },
    ],
  },
  {
    id: 'mep-route',
    title: 'MEP Routing Advisory',
    meta: '3D ROUTE PROPOSAL',
    messages: [
      {
        id: 'u-rt',
        role: 'user',
        text: 'Propose an obstacle-free cold-water route from PEQ-101 to Kitchen Sink PFX-101.',
      },
      {
        id: 'a-rt',
        role: 'assistant',
        text: 'Submit this prompt to generate a structured 3D millimeter route around structural column coordinates, then apply it directly into the live 3D BIM model.',
        refs: ['PEQ-101 · Manifold', 'PFX-101 · Sink', 'RT-PLM'],
        uncertaintyNote:
          'Proposed routes enter the model as dashed review geometry until approved by the MEP Engineer.',
      },
    ],
  },
  {
    id: 'qto',
    title: 'Live Quantity Takeoff',
    meta: 'MODEL BOQ',
    messages: [
      {
        id: 'u-qt',
        role: 'user',
        text: 'Estimate component quantities.',
      },
      {
        id: 'a-qt',
        role: 'assistant',
        text: 'Live quantities are computed continuously from walls, slabs, footings, steel framing, rebar specs, and 3D MEP pipe/duct runs in the shared canonical model.',
        refs: ['QTO · Schedule A'],
        uncertaintyNote:
          'Preliminary parametric model count only — not a certified procurement bill of materials.',
      },
    ],
  },
];

const SUGGESTED_PROMPTS = [
  'How many rooms are in this building and what is the total floor area?',
  'Propose an obstacle-free cold-water route from PEQ-101 to Kitchen Sink PFX-101.',
  'Propose a supply HVAC duct route avoiding structural columns on Level 01.',
  'Summarize active 3D geometry clashes and how to resolve them.',
  'Estimate structural concrete, steel, and MEP route quantities.',
  'Review current Total Development Cost, pending rates, and value-engineering options.',
];

function isRectangularSystem(sys: ProposedRoutePayload['systemType']): boolean {
  return (
    sys === 'cable-tray' ||
    sys === 'supply-duct' ||
    sys === 'return-duct' ||
    sys === 'exhaust-duct' ||
    sys === 'fresh-air-duct'
  );
}

export const AIAssistantScreen: React.FC = () => {
  const { navigate, activeProject } = useBuildOS();

  const getActiveModel = useBuildingStore((s) => s.getActiveModel);
  const addRoute = useBuildingStore((s) => s.addRoute);
  const acceptProposedRoute = useBuildingStore((s) => s.acceptProposedRoute);
  const generateAutoRoute = useBuildingStore((s) => s.generateAutoRoute);
  const runClashCheck = useBuildingStore((s) => s.runClashCheck);
  const setSelectedIds = useBuildingStore((s) => s.setSelectedIds);
  // Subscribe directly to active project's canonical model so live edits re-render context + 3D preview
  useBuildingStore((s) => s.modelsByProject[s.activeProjectId]);

  const model = getActiveModel();
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);
  const takeoff = useMemo(() => computeModelTakeoff(model), [model]);
  const qsData = useProjectEstimationData();
  const clashes = model.clashes || [];
  const openClashes = clashes.filter((c) => c.status !== 'Resolved');

  const [threads, setThreads] = useState<ThreadPreset[]>(INITIAL_AI_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>('room-audit');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  const modelDigest = useMemo(() => {
    const roomsStr = model.rooms
      .slice(0, 12)
      .map((r) => `${r.code} (${r.name}, ${r.areaSqM}m², fl:${r.floorId})`)
      .join('; ');
    const colsStr = model.objects
      .filter((o) => o.kind === 'column' || o.kind === 'shear-wall')
      .slice(0, 14)
      .map((o) => `${o.code}@(${Math.round(o.xMm)},${Math.round(o.yMm)})`)
      .join(', ');
    const mepNodesStr = model.objects
      .filter(
        (o) =>
          o.kind === 'electrical-panel' ||
          o.kind === 'electrical-device' ||
          o.kind === 'plumbing-equipment' ||
          o.kind === 'plumbing-fixture' ||
          o.kind === 'hvac-equipment' ||
          o.kind === 'hvac-terminal'
      )
      .slice(0, 16)
      .map((o) => `${o.code}:${o.name}@(${Math.round(o.xMm)},${Math.round(o.yMm)},z${Math.round(o.zMm)})`)
      .join(', ');
    const routesStr = (model.routes || [])
      .slice(0, 12)
      .map((r) => `${r.code}(${r.discipline}/${r.systemType}, ${(computeRouteLengthMm(r) / 1000).toFixed(1)}m)`)
      .join(', ');
    const clashesStr = openClashes
      .slice(0, 10)
      .map((c) => `${c.id}[${c.severity}]: ${c.elementAName} vs ${c.elementBName} @${c.gridRef}`)
      .join('; ');

    const activeBranch = vcState?.branches.find((b) => b.id === vcState.activeBranchId);
    const pendingReviews = (vcState?.reviews || []).filter((r) => r.status === 'Pending Review');
    const openCrs = (vcState?.changeRequests || []).filter(
      (c) => c.status !== 'Approved' && c.status !== 'Implemented' && c.status !== 'Rejected'
    );
    const vcLine = vcState
      ? `Version Control: Branch="${activeBranch?.name || 'Main Design'}" (${activeBranch?.isoState || 'WIP'}), Revisions=${vcState.revisions.length}, PendingReviews=${pendingReviews.length}, OpenCRs=${openCrs.map((c) => `${c.id}:${c.status}`).join(', ') || 'none'}`
      : 'Version Control: Main Design (WIP)';

    const qsLine = `QS Estimation (${qsData.estState.setup.city}, ${qsData.estState.setup.currency}): TotalDevCost=${qsData.formatMoney(qsData.costPlan.totalDevelopmentCost)}, DirectCost=${qsData.formatMoney(qsData.costPlan.directConstructionCost)}, Maturity="${qsData.quality.maturityLevel}", RateCoverage=${qsData.quality.rateCoveragePct}% (Pending=${qsData.quality.pendingRateItemsCount}), Readiness=${qsData.takeoff.quality.readinessScore}%, ProcurementPackages=${qsData.procurementRows.length}`;

    return [
      `Project: ${activeProject.name} (${activeProject.id}) · Rev: ${activeProject.revision}`,
      vcLine,
      qsLine,
      `Floors (${model.floors.length}): ${model.floors.map((f) => `${f.name}@z=${f.elevationMm}mm`).join(', ')}`,
      `Totals: GFA=${takeoff.grossFloorAreaSqM}m², Walls=${model.walls.length} (${takeoff.wallSurfaceAreaSqM}m²), Doors=${takeoff.doorCount}, Windows=${takeoff.windowCount}, Concrete=${takeoff.concreteVolumeM3}m³, Rebar=${takeoff.rebarWeightKg}kg, Steel=${takeoff.steelWeightTons}t, Pipe=${takeoff.plumbingPipeM}m, Duct=${takeoff.hvacDuctLengthM}m, Conduit/Tray=${(takeoff.electricalConduitM + takeoff.cableTrayM).toFixed(1)}m, EstCost=$${takeoff.totalEstimatedCostUsd.toLocaleString()}`,
      `Rooms (${model.rooms.length}): ${roomsStr || 'none'}`,
      `Structural Columns/Shear Walls: ${colsStr || 'none'}`,
      `MEP Panels/Equipment/Fixtures: ${mepNodesStr || 'none'}`,
      `MEP Routes (${(model.routes || []).length}): ${routesStr || 'none'}`,
      `Open Clashes (${openClashes.length}): ${clashesStr || '0 open clashes'}`,
    ]
      .join('\n')
      .slice(0, 7500);
  }, [activeProject.id, activeProject.name, activeProject.revision, model, openClashes, qsData, takeoff, vcState]);

  function resolveRefTarget(refLabel: string): ScreenRoute {
    if (refLabel.startsWith('CL-')) return 'clash-detection';
    if (refLabel.startsWith('CR-') || refLabel.startsWith('REV')) return 'version-control';
    if (refLabel.startsWith('QTO')) return 'cost-estimation';
    if (refLabel.startsWith('RM-') || refLabel.startsWith('W-')) return 'studio-2d';
    return 'engineering';
  }

  function handleApplyProposedRoute(msgId: string, proposed: ProposedRoutePayload) {
    const isRect = isRectangularSystem(proposed.systemType);
    const layerId: LayerId =
      proposed.discipline === 'Electrical'
        ? 'electrical'
        : proposed.discipline === 'Plumbing'
        ? 'plumbing'
        : 'hvac';
    const created = addRoute({
      name: proposed.name,
      discipline: proposed.discipline,
      systemType: proposed.systemType,
      floorId: model.activeFloorId,
      layerId,
      profile: isRect ? 'rectangular' : 'circular',
      widthMm: Math.max(20, Math.round(proposed.widthMm)),
      heightMm: Math.max(20, Math.round(proposed.heightMm)),
      slopePct: proposed.slopePct || 0,
      flowDirection: 'forward',
      materialId:
        proposed.systemType === 'drainage' || proposed.systemType === 'sewage' ? 'stone' : 'metal',
      phaseId: 'phase-4-mep' as ConstructionPhaseId,
      pointsMm: proposed.pointsMm.map((p) => ({
        x: Math.round(p.x),
        y: Math.round(p.y),
        z: Math.round(p.z),
        floorId: model.activeFloorId,
      })),
      isProposed: true,
      notes: `AI Proposed: ${proposed.rationale}`,
    });

    runClashCheck();
    setSelectedIds([created.id]);

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId ? { ...m, appliedRouteId: created.id } : m
              ),
            }
          : t
      )
    );
  }

  function handleDraftLocalAutoRoute() {
    const src =
      model.objects.find((o) => o.kind === 'plumbing-equipment') ||
      model.objects.find((o) => o.kind === 'electrical-panel') ||
      model.objects[0];
    const dst =
      model.objects.find((o) => o.kind === 'plumbing-fixture') ||
      model.objects.find((o) => o.kind === 'hvac-terminal') ||
      model.objects[model.objects.length - 1];
    if (!src || !dst || src.id === dst.id) return;

    const floor = model.floors.find((f) => f.id === model.activeFloorId);
    const elev = floor?.elevationMm ?? 0;
    const isPlumbing = src.kind.startsWith('plumbing') || dst.kind.startsWith('plumbing');
    const created = generateAutoRoute({
      discipline: isPlumbing ? 'Plumbing' : 'HVAC',
      systemType: isPlumbing ? 'cold-water' : 'supply-duct',
      name: `Local Auto-Route ${src.code} → ${dst.code}`,
      startMm: getComponentPortMm(src, elev),
      endMm: getComponentPortMm(dst, elev),
      connectedSourceId: src.id,
      connectedTargetId: dst.id,
      isProposed: true,
    });
    runClashCheck();
    setSelectedIds([created.id]);

    const localMsg: AssistantMessage = {
      id: `local-${Date.now()}`,
      role: 'assistant',
      text: `Generated deterministic obstacle-free 3D route ${created.code} (${(computeRouteLengthMm(created) / 1000).toFixed(2)} m) from ${src.name} to ${dst.name}, routed around structural column clearances in the plenum.`,
      refs: [created.code, src.code, dst.code],
      appliedRouteId: created.id,
      uncertaintyNote:
        'Drafted as a proposed dashed 3D route — click Approve Route below or inspect in Engineering Workspace.',
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id ? { ...t, messages: [...t.messages, localMsg] } : t
      )
    );
  }

  async function sendPrompt(promptText: string) {
    const q = promptText.trim();
    if (!q || loading) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
    };

    const currentHistory = activeThread.messages.map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id ? { ...t, messages: [...t.messages, userMsg] } : t
      )
    );
    setLoading(true);

    try {
      const payload = await queryBuildingAssistant({
        prompt: q,
        history: currentHistory,
        projectContext: modelDigest,
      });

      const aiMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: payload.answer,
        refs: payload.refs.length > 0 ? payload.refs : [`${activeProject.revision} · Model Index`],
        uncertaintyNote: payload.uncertaintyNote,
        proposedRoute: payload.proposedRoute,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, messages: [...t.messages, aiMsg] } : t
        )
      );
    } catch (err) {
      const errMsg: AssistantMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        isError: true,
        text:
          err instanceof Error
            ? err.message
            : 'Unable to reach AI Building Assistant service.',
        refs: ['API · /api/assistant'],
        uncertaintyNote:
          'Verify GEMINI_API_KEY in Settings > Secrets to enable live Gemini model queries.',
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, messages: [...t.messages, errMsg] } : t
        )
      );
    } finally {
      setLoading(false);
    }
  }

  function handleNewConversation() {
    const newId = `chat-${Date.now()}`;
    const newThread: ThreadPreset = {
      id: newId,
      title: 'New Model Query',
      meta: `JUST NOW · ${activeProject.revision}`,
      messages: [],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newId);
  }

  const firstWall = model.walls[0];
  const firstClash = openClashes[0] || clashes[0];
  const firstRoute = (model.routes || [])[0];

  return (
    <AppShell fullBleed>
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
        {/* Left Panel: Conversation History & Capabilities */}
        <aside className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col justify-between">
          <div className="p-gutter-md flex flex-col gap-gutter-md">
            <button
              type="button"
              onClick={handleNewConversation}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-md uppercase transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>New Conversation</span>
            </button>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Conversation History
              </span>
              <div className="flex flex-col gap-gutter-xs">
                {threads.map((t) => {
                  const active = t.id === activeThread.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveThreadId(t.id)}
                      className={`w-full text-left p-gutter-sm rounded-xs border flex flex-col gap-gutter-xs cursor-pointer transition-colors ${
                        active
                          ? 'bg-ivory-95 border-muted-bronze'
                          : 'bg-soft-stone border-light-outline-variant hover:bg-warm-ivory/40'
                      }`}
                    >
                      <span className="font-body text-body-sm text-deep-navy">{t.title}</span>
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          active ? 'text-bronze-40' : 'text-light-outline'
                        }`}
                      >
                        {t.meta}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-xs bg-soft-stone">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              Assistant Capabilities
            </span>
            <ul className="flex flex-col gap-gutter-xs font-body text-body-sm text-charcoal">
              {[
                'Canonical BIM Q&A',
                '3D MEP Route Proposals',
                'Clash Avoidance Advisory',
                'Structural & Rebar Audit',
                'Live BOQ Quantity Summaries',
              ].map((cap) => (
                <li key={cap} className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-[14px] text-bronze-40">
                    check
                  </span>
                  {cap}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Center Panel: Main Chat Interface */}
        <div className="lg:col-span-6 p-gutter-md flex flex-col justify-between gap-gutter-md bg-light-surface">
          <div className="flex flex-col gap-gutter-md">
            <div className="border-b border-light-outline-variant pb-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  LIVE 6-DISCIPLINE MODEL · {activeProject.name.toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={handleDraftLocalAutoRoute}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-muted-bronze text-deep-navy hover:bg-ivory-95 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">alt_route</span>
                  <span>Draft Local Auto-Route</span>
                </button>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-navy">
                Your Building. One Intelligent Assistant.
              </h1>
              <p className="font-body text-body-sm text-light-outline">
                Connected to the live millimeter BIM graph. AI responses and proposed MEP routes remain advisory until reviewed and approved by a licensed engineer.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Suggested Questions &amp; Routing Prompts
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={loading}
                    onClick={() => sendPrompt(p)}
                    className="px-gutter-sm py-1.5 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy cursor-pointer disabled:opacity-50 text-left"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-md">
              {activeThread.messages.length === 0 && (
                <div className="p-gutter-md bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-light-outline">
                  Select a suggested prompt above or ask about rooms, quantities, clashes, or 3D MEP routing for {activeProject.name}.
                </div>
              )}

              {activeThread.messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-lg px-gutter-md py-gutter-sm bg-deep-navy text-white rounded-xs font-body text-body-sm">
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={`bg-white border rounded-xs p-gutter-md flex flex-col gap-gutter-sm ${
                      m.isError ? 'border-error' : 'border-light-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-label text-label-sm uppercase ${
                          m.isError ? 'text-error' : 'text-bronze-40'
                        }`}
                      >
                        {m.isError
                          ? 'BUILDOS ASSISTANT · CONNECTION NOTICE'
                          : 'BUILDOS ASSISTANT · MODEL QUERY'}
                      </span>
                      <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                        {activeProject.revision}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-deep-navy">{m.text}</p>

                    {m.proposedRoute && (
                      <div className="p-gutter-sm bg-soft-stone border border-muted-bronze rounded-xs flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[16px] text-bronze-40">
                              route
                            </span>
                            <span className="font-label text-label-sm uppercase text-deep-navy">
                              Proposed 3D {m.proposedRoute.discipline} Route
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-bronze-40 tabular-nums">
                            {m.proposedRoute.systemType} · {m.proposedRoute.widthMm}×{m.proposedRoute.heightMm}mm · {m.proposedRoute.pointsMm.length} pts
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-deep-navy">
                          {m.proposedRoute.name} — {m.proposedRoute.rationale}
                        </p>
                        <div className="flex flex-wrap items-center gap-gutter-xs pt-1">
                          {!m.appliedRouteId ? (
                            <button
                              type="button"
                              onClick={() => handleApplyProposedRoute(m.id, m.proposedRoute!)}
                              className="inline-flex items-center gap-1 px-gutter-sm py-1 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">add_road</span>
                              <span>Apply Proposed Route to 3D Model</span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => acceptProposedRoute(m.appliedRouteId!)}
                                className="inline-flex items-center gap-1 px-gutter-sm py-1 bg-success text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[14px]">check_circle</span>
                                <span>Approve Applied ({m.appliedRouteId})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedIds([m.appliedRouteId!]);
                                  navigate('engineering');
                                }}
                                className="px-gutter-sm py-1 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
                              >
                                Inspect in Engineering
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    {!m.proposedRoute && m.appliedRouteId && (
                      <div className="p-gutter-sm bg-soft-stone border border-muted-bronze rounded-xs flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-deep-navy">
                          Applied Draft Route: {m.appliedRouteId}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => acceptProposedRoute(m.appliedRouteId!)}
                            className="px-2.5 py-1 bg-success text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                          >
                            Approve Route
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedIds([m.appliedRouteId!]);
                              navigate('engineering');
                            }}
                            className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-deep-navy cursor-pointer"
                          >
                            Inspect
                          </button>
                        </div>
                      </div>
                    )}

                    {m.refs && m.refs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <span className="font-label text-label-sm uppercase text-light-outline">
                          Refs:
                        </span>
                        {m.refs.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => navigate(resolveRefTarget(r))}
                            className="px-gutter-xs py-0.5 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[11px] text-deep-navy hover:border-muted-bronze cursor-pointer"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    )}

                    {m.uncertaintyNote && (
                      <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs flex items-start gap-gutter-sm">
                        <span className="material-symbols-outlined text-[16px] text-bronze-40 shrink-0 mt-0.5">
                          help_outline
                        </span>
                        <p className="font-body text-body-sm text-deep-navy">
                          {m.uncertaintyNote}
                        </p>
                      </div>
                    )}
                  </div>
                )
              )}

              {loading && (
                <div className="p-gutter-sm bg-white border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-[16px] text-bronze-40 animate-spin">
                    progress_activity
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline">
                    QUERYING CANONICAL MODEL {activeProject.revision}...
                  </span>
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = input;
              setInput('');
              sendPrompt(val);
            }}
            className="bg-white border border-light-outline-variant rounded-xs p-gutter-xs flex items-center gap-gutter-xs"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about rooms, structural loads, clashes, or propose a 3D MEP route..."
              className="flex-1 border-0 bg-transparent px-gutter-sm py-1.5 font-body text-body-sm text-deep-navy focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1 px-gutter-md py-1.5 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]">arrow_upward</span>
              <span>Ask Assistant</span>
            </button>
          </form>
        </div>

        {/* Right Panel: Live 3D Building Context */}
        <aside className="lg:col-span-3 bg-white border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <span className="font-label text-label-md uppercase text-deep-navy">
              Building Context
            </span>
            <span className="font-mono text-mono-sm text-success">LIVE SYNC</span>
          </div>

          <div className="border border-light-outline-variant rounded-xs overflow-hidden bg-deep-navy">
            <div className="h-48 relative bg-deep-navy">
              <ThreeBIMViewport compact renderMode="material" showClashes />
            </div>
            <div className="px-gutter-sm py-gutter-xs bg-deep-navy flex items-center justify-between border-t border-navy-20">
              <span className="font-mono text-[11px] text-warm-ivory truncate">
                {activeProject.name.toUpperCase()}
              </span>
              <button
                type="button"
                onClick={() => navigate('workspace-3d')}
                className="font-label text-[10px] uppercase text-bronze-80 hover:text-white cursor-pointer shrink-0"
              >
                Open 3D
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-xs">
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Rooms
              </span>
              <span className="font-mono text-mono-md text-deep-navy tabular-nums">
                {model.rooms.length} Zones
              </span>
            </div>
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Floor Area
              </span>
              <span className="font-mono text-mono-md text-deep-navy tabular-nums">
                {takeoff.grossFloorAreaSqM.toFixed(1)} m²
              </span>
            </div>
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Storeys
              </span>
              <span className="font-mono text-mono-md text-deep-navy tabular-nums">
                {model.floors.length} Levels
              </span>
            </div>
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Active Clashes
              </span>
              <span className="font-mono text-mono-md text-error tabular-nums">
                {openClashes.length}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-outline">
              Live Model Elements
            </span>
            <div className="flex flex-col gap-gutter-xs font-mono text-[11px]">
              {firstWall && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([firstWall.id]);
                    navigate('studio-2d');
                  }}
                  className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer truncate"
                >
                  {firstWall.code} · {firstWall.name}
                </button>
              )}
              {firstRoute && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([firstRoute.id]);
                    navigate('engineering');
                  }}
                  className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer truncate"
                >
                  {firstRoute.code} · {firstRoute.name}
                </button>
              )}
              {firstClash && (
                <button
                  type="button"
                  onClick={() => navigate('clash-detection')}
                  className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer truncate"
                >
                  {firstClash.id} · {firstClash.elementAName} / {firstClash.elementBName}
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('cost-estimation')}
                className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer truncate"
              >
                QTO · {formatUsdShort(takeoff.totalEstimatedCostUsd)} Est. BOQ
              </button>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
};

function formatUsdShort(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

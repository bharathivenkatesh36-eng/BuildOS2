import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';
import { AssistantMessage, ScreenRoute } from '../../types/buildos';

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
    meta: 'ACTIVE · 4 REFS',
    messages: [
      {
        id: 'u1',
        role: 'user',
        text: 'Which rooms have no windows, and are there any missing component tags?',
      },
      {
        id: 'a1',
        role: 'assistant',
        text: 'Two interior zones on Level 01 currently have zero exterior window openings: Mechanical Chase 106 and Powder Room 107. Both rely on mechanical HVAC ventilation.',
        refs: ['A-101 · Level 01 Plan', 'RM-106 · Mech Chase', 'RM-107 · Powder Room'],
        uncertaintyNote:
          'Uncertainty note: Utility Room 108 shows an untagged clerestory opening in imported PDF sheet A-101. Verify window schedule metadata before issuing for permit.',
      },
    ],
  },
  {
    id: 'clashes',
    title: 'Unresolved Geometry Conflicts',
    meta: '2H AGO · CL-104, CL-105',
    messages: [
      {
        id: 'u-cl',
        role: 'user',
        text: 'Show unresolved geometry conflicts.',
      },
      {
        id: 'a-cl',
        role: 'assistant',
        text: 'There are 2 primary unresolved critical geometry intersections on Level 02: CL-104 (100 mm copper pipe PLM-204 intersects W18x50 girder STR-B12 at Grid B-2) and CL-105 (supply duct HVC-201 intersects column STR-C04 at Grid C-3).',
        refs: ['CL-104 · Grid B-2', 'CL-105 · Grid C-3'],
        uncertaintyNote:
          'Geometric coordination only — coordinate structural clearance with David Kim, PE.',
      },
    ],
  },
  {
    id: 'revs',
    title: 'REV 04.2 Change Summary',
    meta: 'YESTERDAY · 6 ELEMENTS',
    messages: [
      {
        id: 'u-rv',
        role: 'user',
        text: 'Summarize the latest design changes.',
      },
      {
        id: 'a-rv',
        role: 'assistant',
        text: 'Since REV 04.1, South Curtain Mullion depth increased to 150 mm (CR-048), kitchen partition W-112 was removed to form the open pavilion, and DALI-2 lighting driver hatch relocated to the utility soffit.',
        refs: ['CR-048', 'CR-049', 'REV 04.2'],
        uncertaintyNote:
          '2 change requests remain pending sign-off in Collaboration Center.',
      },
    ],
  },
  {
    id: 'qto',
    title: 'Curtain Wall Quantity Takeoff',
    meta: 'DEC 11 · SCHEDULE A',
    messages: [
      {
        id: 'u-qt',
        role: 'user',
        text: 'Estimate component quantities.',
      },
      {
        id: 'a-qt',
        role: 'assistant',
        text: 'Model quantity summary: 42 interior/exterior wall segments, 18 doors, 24 curtain/punched windows, 16 structural steel columns, and 112 linear meters of primary plumbing/HVAC mains.',
        refs: ['QTO-04.2 · Schedule'],
        uncertaintyNote:
          'Preliminary model count only — not a certified procurement bill of materials.',
      },
    ],
  },
];

const SUGGESTED_PROMPTS = [
  'How many rooms are in this building?',
  'What is the total floor area?',
  'Which rooms have no windows?',
  'Show unresolved geometry conflicts.',
  'Summarize the latest design changes.',
  'Estimate component quantities.',
];

export const AIAssistantScreen: React.FC = () => {
  const { navigate, activeProject, unifiedClashes } = useBuildOS();

  const [threads, setThreads] = useState<ThreadPreset[]>(INITIAL_AI_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string>('room-audit');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];
  const openClashes = unifiedClashes.filter((c) => c.status !== 'Resolved').length;

  function resolveRefTarget(refLabel: string): ScreenRoute {
    if (refLabel.startsWith('CL-')) return 'clash-detection';
    if (refLabel.startsWith('CR-') || refLabel.startsWith('REV')) return 'version-control';
    if (refLabel.startsWith('QTO')) return 'cost-estimation';
    if (refLabel.startsWith('RM-')) return 'studio-2d';
    return 'engineering';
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
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: q,
          history: currentHistory,
          projectContext: `Selected Project: ${activeProject.name} (${activeProject.id}) · ${activeProject.revision} · ${activeProject.location} · ${activeProject.areaSqFt} sq ft · ${openClashes} active clashes`,
        }),
      });

      const payload = (await res.json()) as {
        answer?: string;
        refs?: string[];
        uncertaintyNote?: string;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || `Request failed (${res.status})`);
      }

      const aiMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: payload.answer || 'No answer returned.',
        refs: payload.refs || [`${activeProject.revision} · Model Index`],
        uncertaintyNote: payload.uncertaintyNote,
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
                'Project questions & answers',
                'Design recommendations',
                'Missing information audit',
                'Drawing interpretation',
                'Change & issue explanations',
                'Component quantity summaries',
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
              <span className="font-label text-label-sm uppercase text-bronze-40">
                LIVE MODEL CONTEXT · {activeProject.name.toUpperCase()}
              </span>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-deep-navy">
                Your Building. One Intelligent Assistant.
              </h1>
              <p className="font-body text-body-sm text-light-outline">
                Advisory model analysis only — AI recommendations and quantity estimates are not certified engineering calculations or building-code approvals.
              </p>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-light-outline">
                Suggested Questions
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {SUGGESTED_PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={loading}
                    onClick={() => sendPrompt(p)}
                    className="px-gutter-sm py-1.5 bg-white border border-light-outline-variant hover:border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy cursor-pointer disabled:opacity-50"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-md">
              {activeThread.messages.length === 0 && (
                <div className="p-gutter-md bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-light-outline">
                  Select a suggested question above or ask about rooms, areas, clashes, or cost estimates for {activeProject.name}.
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
              placeholder="Ask about rooms, areas, clashes, or quantities..."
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

        {/* Right Panel: Building Context */}
        <aside className="lg:col-span-3 bg-white border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <span className="font-label text-label-md uppercase text-deep-navy">
              Building Context
            </span>
            <span className="font-mono text-mono-sm text-success">SYNCED</span>
          </div>

          <div className="border border-light-outline-variant rounded-xs overflow-hidden bg-deep-navy">
            <ImageWithFallback
              src={PART2_IMAGES.bim3dCutaway}
              alt={`Compact 3D Preview — ${activeProject.name}`}
              className="w-full h-40 object-cover block"
              fallbackLabel={activeProject.name}
            />
            <div className="px-gutter-sm py-gutter-xs bg-deep-navy flex items-center justify-between">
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
              <span className="font-mono text-mono-md text-deep-navy">14 Zones</span>
            </div>
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Floor Area
              </span>
              <span className="font-mono text-mono-md text-deep-navy">
                {activeProject.areaSqFt.toLocaleString()} sq ft
              </span>
            </div>
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Storeys
              </span>
              <span className="font-mono text-mono-md text-deep-navy">
                {activeProject.floors} Levels
              </span>
            </div>
            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
              <span className="font-label text-label-sm uppercase text-light-outline block">
                Active Clashes
              </span>
              <span className="font-mono text-mono-md text-error">{openClashes}</span>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-outline">
              Referenced Elements
            </span>
            <div className="flex flex-col gap-gutter-xs font-mono text-[11px]">
              <button
                type="button"
                onClick={() => navigate('engineering')}
                className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer"
              >
                W-104 · South Perimeter Wall
              </button>
              <button
                type="button"
                onClick={() => navigate('clash-detection')}
                className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer"
              >
                STR-B12 · W18x50 Girder (CL-104)
              </button>
              <button
                type="button"
                onClick={() => navigate('cost-estimation')}
                className="text-left p-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs text-deep-navy cursor-pointer"
              >
                QTO-04.2 · Quantity Takeoff
              </button>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
};

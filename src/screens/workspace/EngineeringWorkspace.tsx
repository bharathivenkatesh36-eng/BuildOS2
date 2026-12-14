import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useBuildOS } from '../../context/BuildOSContext';
import { INITIAL_DISCIPLINES, PART2_IMAGES } from '../../data/part2Data';
import { DisciplineData, DisciplineName } from '../../types/buildos';

const DISCIPLINE_TABS: { name: DisciplineName; icon: string }[] = [
  { name: 'Architecture', icon: 'architecture' },
  { name: 'Structural', icon: 'foundation' },
  { name: 'Electrical', icon: 'bolt' },
  { name: 'Plumbing', icon: 'plumbing' },
  { name: 'HVAC', icon: 'air' },
  { name: 'Interior Design', icon: 'chair' },
];

export const EngineeringWorkspace: React.FC = () => {
  const { navigate, activeProject, activeRole, elements } = useBuildOS();

  const [disciplines, setDisciplines] =
    useState<Record<DisciplineName, DisciplineData>>(INITIAL_DISCIPLINES);
  const [activeDisc, setActiveDisc] = useState<DisciplineName>('Architecture');
  const [activeItemIdx, setActiveItemIdx] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);

  const isReadOnly = activeRole === 'Reviewer';
  const d = disciplines[activeDisc];
  const activeItem = d.items[activeItemIdx] || d.items[0];
  const [bx, by, bw, bh] = d.box;

  function handleSelectDisc(name: DisciplineName) {
    setActiveDisc(name);
    setActiveItemIdx(0);
  }

  function handleToggleTaskStatus(idx: number) {
    if (isReadOnly) return;
    setDisciplines((prev) => {
      const curDisc = prev[activeDisc];
      const nextTasks = curDisc.tasks.map((t, i) => {
        if (i !== idx) return t;
        const nextStatus =
          t.status === 'Open'
            ? 'In Review'
            : t.status === 'In Review'
            ? 'Done'
            : 'Open';
        return { ...t, status: nextStatus };
      });
      return { ...prev, [activeDisc]: { ...curDisc, tasks: nextTasks } };
    });
  }

  function handlePostComment() {
    const val = commentText.trim();
    if (!val) return;
    setDisciplines((prev) => {
      const curDisc = prev[activeDisc];
      return {
        ...prev,
        [activeDisc]: {
          ...curDisc,
          comments: [
            ...curDisc.comments,
            { author: activeRole, role: activeDisc, text: val },
          ],
        },
      };
    });
    setCommentText('');
  }

  function handleSignOff() {
    if (isReadOnly) return;
    setDisciplines((prev) => {
      const curDisc = prev[activeDisc];
      const nextBadge = curDisc.badge === 'Approved' ? 'In Review' : 'Approved';
      return {
        ...prev,
        [activeDisc]: {
          ...curDisc,
          badge: nextBadge,
          review: `Review: ${nextBadge} · ${activeProject.revision}`,
        },
      };
    });
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Top Engineering Discipline Bar */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <nav
            aria-label="Engineering Disciplines"
            className="flex items-center gap-gutter-xs overflow-x-auto py-0.5"
          >
            {DISCIPLINE_TABS.map((disc) => {
              const active = disc.name === activeDisc;
              return (
                <button
                  key={disc.name}
                  type="button"
                  onClick={() => handleSelectDisc(disc.name)}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'text-warm-ivory hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {disc.icon}
                  </span>
                  <span>{disc.name}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setShowSchedule((s) => !s)}
              className={`px-gutter-sm py-gutter-xs rounded-xs font-mono text-mono-sm uppercase cursor-pointer border ${
                showSchedule
                  ? 'bg-muted-bronze text-deep-navy border-muted-bronze'
                  : 'bg-navy-20 text-warm-ivory border-navy-20 hover:text-white'
              }`}
            >
              {showSchedule ? '3D Overlay View' : `Element Schedule (${elements.length})`}
            </button>
            <button
              type="button"
              onClick={() => navigate('clash-detection')}
              className="px-gutter-sm py-gutter-xs bg-navy-20 text-bronze-80 hover:text-white rounded-xs font-mono text-mono-sm uppercase cursor-pointer"
            >
              Clash Center →
            </button>
          </div>
        </header>

        {/* Main 3-Pane Multidisciplinary Engineering Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
          {/* Left Panel */}
          <aside className="lg:col-span-3 bg-white border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
            <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-light-on-surface">
                {activeDisc} Components
              </span>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                {d.items.length} GROUPS
              </span>
            </div>

            <div className="p-gutter-md bg-soft-stone border-b border-light-outline-variant flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Team Ownership
                </span>
                <span className="inline-flex items-center gap-gutter-xs px-gutter-xs py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px] text-deep-navy">
                  <span className="material-symbols-outlined text-[13px]">
                    {isReadOnly ? 'visibility' : 'edit'}
                  </span>
                  {isReadOnly ? 'Read-Only Review' : d.perm}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface">{d.owner}</p>
            </div>

            <div className="p-gutter-sm flex flex-col gap-gutter-xs overflow-y-auto">
              {d.items.map((it, idx) => {
                const selected = idx === activeItemIdx;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => setActiveItemIdx(idx)}
                    className={`w-full text-left p-gutter-sm rounded-xs border flex flex-col gap-gutter-xs cursor-pointer transition-colors ${
                      selected
                        ? 'bg-ivory-95 border-muted-bronze'
                        : 'bg-soft-stone border-light-outline-variant hover:border-deep-navy'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-label text-label-sm uppercase text-bronze-40">
                        {it.cat}
                      </span>
                      <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                        {it.id}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-deep-navy">{it.name}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center Panel */}
          <div className="lg:col-span-6 p-gutter-md flex flex-col gap-gutter-md">
            {showSchedule ? (
              <section className="bg-white border border-light-outline-variant rounded-xs overflow-hidden">
                <div className="px-gutter-md py-gutter-sm bg-soft-stone border-b border-light-outline-variant flex items-center justify-between">
                  <span className="font-label text-label-md uppercase text-deep-navy">
                    Canonical Element Schedule · {activeProject.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('studio-2d')}
                    className="font-mono text-mono-sm text-bronze-40 hover:underline cursor-pointer"
                  >
                    Edit in 2D Studio →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse font-body text-body-sm">
                    <thead className="bg-soft-stone border-b border-light-outline-variant">
                      <tr>
                        <th className="px-3 py-2 font-label text-label-sm uppercase">Code</th>
                        <th className="px-3 py-2 font-label text-label-sm uppercase">Element</th>
                        <th className="px-3 py-2 font-label text-label-sm uppercase">Discipline</th>
                        <th className="px-3 py-2 font-label text-label-sm uppercase">Material</th>
                        <th className="px-3 py-2 font-label text-label-sm uppercase">Elevation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {elements.map((el) => (
                        <tr key={el.id} className="hover:bg-soft-stone">
                          <td className="px-3 py-2 font-mono text-mono-sm text-bronze-40">
                            {el.code}
                          </td>
                          <td className="px-3 py-2 font-medium text-deep-navy">{el.name}</td>
                          <td className="px-3 py-2">{el.discipline}</td>
                          <td className="px-3 py-2 text-charcoal/80">{el.material}</td>
                          <td className="px-3 py-2 font-mono text-mono-sm">{el.elevation}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : (
              <section className="bg-white border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
                <div className="px-gutter-md py-gutter-sm bg-soft-stone border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-label text-label-md uppercase text-deep-navy">
                      Shared Building Model Preview
                    </span>
                    <span className="font-mono text-mono-sm text-bronze-40">
                      LAYER: {activeDisc.toUpperCase()}
                    </span>
                  </div>
                  <span className="px-gutter-sm py-0.5 bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-mono-sm text-deep-navy">
                    {d.review}
                  </span>
                </div>

                <div className="relative bg-white">
                  <ImageWithFallback
                    src={PART2_IMAGES.bim3dCutaway}
                    alt="Shared canonical 3D building model preview"
                    className="w-full h-72 object-cover block"
                    fallbackLabel={`3D MODEL · ${activeDisc}`}
                  />
                  <svg
                    viewBox="0 0 800 320"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <rect
                      x={bx}
                      y={by}
                      width={bw}
                      height={bh}
                      fill="#B18B60"
                      fillOpacity="0.14"
                      stroke="#B18B60"
                      strokeWidth="2"
                    />
                    <rect
                      x={bx}
                      y={by - 23}
                      width={Math.max(bw, 175)}
                      height="20"
                      fill="#172A35"
                    />
                    <text
                      x={bx + Math.max(bw, 175) / 2}
                      y={by - 9}
                      textAnchor="middle"
                      fontFamily="Spline Sans Mono, monospace"
                      fontSize="10"
                      fill="#FFFFFF"
                    >
                      {d.focusLabel}
                    </text>
                  </svg>
                </div>
              </section>
            )}

            {/* Assigned Tasks & Related Comments */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                  <span className="font-label text-label-md uppercase text-deep-navy">
                    Assigned Tasks
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                    {d.tasks.length} ACTIVE
                  </span>
                </div>
                <div className="flex flex-col divide-y divide-light-outline-variant">
                  {d.tasks.map((t, idx) => (
                    <div
                      key={t.title}
                      className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
                    >
                      <div>
                        <p className="font-body text-body-sm text-deep-navy">{t.title}</p>
                        <span className="font-mono text-mono-sm text-light-outline">
                          {t.meta}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => handleToggleTaskStatus(idx)}
                        className={`px-gutter-xs py-1 border rounded-xs font-mono text-[11px] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                          t.status === 'Done'
                            ? 'bg-success text-white border-success'
                            : 'bg-soft-stone border-light-outline-variant text-deep-navy hover:border-muted-bronze'
                        }`}
                      >
                        {t.status}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                  <span className="font-label text-label-md uppercase text-deep-navy">
                    Related Comments
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline">THREAD</span>
                </div>
                <div className="flex flex-col gap-gutter-sm">
                  {d.comments.map((c, idx) => (
                    <div
                      key={`${c.author}-${idx}`}
                      className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-body text-body-sm font-medium text-deep-navy">
                          {c.author}
                        </span>
                        <span className="font-mono text-mono-sm text-bronze-40">{c.role}</span>
                      </div>
                      <p className="font-body text-body-sm text-charcoal">{c.text}</p>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handlePostComment();
                  }}
                  className="mt-auto pt-gutter-xs flex items-center gap-gutter-xs"
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add review note..."
                    className="flex-1 px-gutter-sm py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy focus:outline-none focus:border-deep-navy"
                  />
                  <button
                    type="submit"
                    aria-label="Post review comment"
                    className="px-gutter-sm py-1.5 bg-deep-navy text-white rounded-xs hover:bg-navy-20 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">send</span>
                  </button>
                </form>
              </section>
            </div>
          </div>

          {/* Right Panel: Properties Inspector & Engineering Review State */}
          <aside className="lg:col-span-3 bg-white border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col">
            <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant flex items-center justify-between">
              <span className="font-label text-label-md uppercase text-deep-navy">
                Properties Inspector
              </span>
              <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                {activeItem.id}
              </span>
            </div>

            <div className="p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  {`${activeDisc} · ${activeItem.cat}`.toUpperCase()}
                </span>
                <h2 className="font-headline text-headline-sm text-deep-navy">
                  {activeItem.name}
                </h2>
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col divide-y divide-light-outline-variant">
                {activeItem.specs.map(([k, v]) => (
                  <div
                    key={k}
                    className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
                  >
                    <span className="font-body text-body-sm text-light-outline">{k}</span>
                    <span className="font-mono text-mono-sm text-deep-navy tabular-nums">
                      {v}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Engineering Review State
                </span>
                <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span className="font-body text-body-sm text-deep-navy">Current Status</span>
                  <span
                    className={`font-mono text-mono-sm ${
                      d.badge === 'Approved' ? 'text-success' : 'text-bronze-40'
                    }`}
                  >
                    {d.badge}
                  </span>
                </div>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={handleSignOff}
                    className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-deep-navy text-white rounded-sm border border-deep-navy hover:bg-navy-20 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      verified_user
                    </span>
                    <span className="font-label text-label-sm uppercase">
                      {d.badge === 'Approved' ? 'Discipline Signed Off' : 'Sign Off Discipline'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
};

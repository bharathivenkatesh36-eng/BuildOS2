import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';
import { UnifiedClashIssue } from '../../types/buildos';

export const ClashDetectionWorkspace: React.FC = () => {
  const {
    navigate,
    activeProject,
    activeRole,
    unifiedClashes,
    updateUnifiedClash,
    addUnifiedClash,
  } = useBuildOS();

  const [selectedId, setSelectedId] = useState(unifiedClashes[0]?.id || 'CL-104');
  const [tab, setTab] = useState<'All' | 'Open' | 'In Review' | 'Resolved'>('All');
  const [search, setSearch] = useState('');
  const [pairFilter, setPairFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [viewportMode, setViewportMode] = useState<'multistorey' | 'detail'>('multistorey');
  const [activeTool, setActiveTool] = useState<'select' | 'section' | 'orbit' | 'zoom' | 'fit'>(
    'select'
  );
  const [viewAngle, setViewAngle] = useState<
    'TOP · FRONT · RIGHT' | 'ISO · LEVEL 02' | 'SECTION · GRID B-2'
  >('TOP · FRONT · RIGHT');
  const [isolated, setIsolated] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);

  // Log new issue form
  const [newTitle, setNewTitle] = useState('');
  const [newPair, setNewPair] = useState('Structure vs MEP');
  const [newType, setNewType] = useState<'Hard Clash' | 'Clearance Issue'>('Hard Clash');
  const [newLoc, setNewLoc] = useState('Grid A-3 · Level 02 (+4.10m)');
  const [newSev, setNewSev] = useState<'Critical' | 'Major' | 'Minor'>('Major');
  const [newDesc, setNewDesc] = useState('');

  const isReadOnly = activeRole === 'Reviewer';

  const q = search.trim().toLowerCase();
  const filtered = unifiedClashes.filter((c) => {
    const mt =
      tab === 'All' ||
      (tab === 'Open' && c.status === 'Open') ||
      (tab === 'In Review' && c.status === 'In Review') ||
      (tab === 'Resolved' && c.status === 'Resolved');
    const mp = pairFilter === 'All' || c.pair === pairFilter;
    const mtype = typeFilter === 'All' || c.type === typeFilter;
    const mq =
      !q ||
      c.id.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.d1.toLowerCase().includes(q) ||
      c.d2.toLowerCase().includes(q) ||
      c.loc.toLowerCase().includes(q);
    return mt && mp && mtype && mq;
  });

  const cur =
    unifiedClashes.find((c) => c.id === selectedId) || filtered[0] || unifiedClashes[0];

  const openCount = unifiedClashes.filter((c) => c.status === 'Open').length;
  const reviewCount = unifiedClashes.filter((c) => c.status === 'In Review').length;
  const resolvedCount = unifiedClashes.filter((c) => c.status === 'Resolved').length;
  const criticalCount = unifiedClashes.filter(
    (c) => c.sev === 'Critical' && c.status !== 'Resolved'
  ).length;
  const majorCount = unifiedClashes.filter(
    (c) => c.sev === 'Major' && c.status !== 'Resolved'
  ).length;

  const totalCount = unifiedClashes.length || 1;
  const critPct = Math.round((criticalCount / totalCount) * 100);
  const resPct = Math.round((resolvedCount / totalCount) * 100);

  function sevBadge(s: UnifiedClashIssue['sev']) {
    if (s === 'Critical') return 'bg-error text-on-error';
    if (s === 'Major') return 'bg-warning text-on-warning';
    return 'bg-light-surface-container text-light-on-surface border border-light-outline-variant';
  }

  function handleExportCsv() {
    const header = 'ID,Title,Category,Discipline Pair,Location,Severity,Status,Assignee\n';
    const body = unifiedClashes
      .map(
        (c) =>
          `${c.id},"${c.title}",${c.type},"${c.pair}","${c.loc}",${c.sev},${c.status},"${c.assignee}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.id.toLowerCase()}-clash-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setReportMsg('CSV Exported');
    setTimeout(() => setReportMsg(null), 2600);
  }

  function handleLogIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const [d1, d2] = newPair.split(' vs ');
    const nextId = `CL-${111 + unifiedClashes.length}`;
    const created: UnifiedClashIssue = {
      id: nextId,
      title: newTitle.trim(),
      pair: newPair,
      d1: d1 || 'Structure',
      d2: d2 || 'MEP',
      type: newType,
      loc: newLoc.trim() || 'Grid A-3 · Level 02',
      shortLoc: 'L2 · Custom',
      sev: newSev,
      status: 'Open',
      assignee: 'David Kim, PE',
      comps: ['Custom Flagged Element', 'Adjacent Structural Member'],
      desc:
        newDesc.trim() ||
        'Field-flagged geometric coordination conflict pending discipline review.',
      notes: '',
      pinTop: '45%',
      pinLeft: '48%',
    };
    addUnifiedClash(created);
    setSelectedId(nextId);
    setNewTitle('');
    setNewDesc('');
    setLogModalOpen(false);
  }

  return (
    <AppShell>
      <div className="p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md max-w-[1600px] mx-auto w-full">
        {/* Top Summary Bar & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant">
          <div>
            <span className="font-mono text-mono-sm text-bronze-40 uppercase">
              MULTI-DISCIPLINE CLASH ENGINE · {activeProject.name.toUpperCase()}
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Clash Detection Center
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-light-outline">Total</span>
              <span className="font-mono text-mono-md text-deep-navy tabular-nums">
                {unifiedClashes.length}
              </span>
            </div>
            <div className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-error">Critical</span>
              <span className="font-mono text-mono-md text-error tabular-nums">
                {criticalCount}
              </span>
            </div>
            <div className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-warning">Major</span>
              <span className="font-mono text-mono-md text-warning tabular-nums">
                {majorCount}
              </span>
            </div>
            <div className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase text-success">Resolved</span>
              <span className="font-mono text-mono-md text-success tabular-nums">
                {resolvedCount}
              </span>
            </div>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => setLogModalOpen(true)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">add</span>
                <span>Log Issue</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs bg-muted-bronze text-deep-navy hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">download</span>
              <span>{reportMsg || 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {/* Coordination Engineering Disclaimer */}
        <div className="px-gutter-md py-gutter-xs bg-ivory-95 border border-muted-bronze/60 rounded-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[16px] text-bronze-40">
              info
            </span>
            <p className="font-body text-body-sm text-deep-navy">
              Automated geometric coordination check only — does not replace licensed structural engineering or building-code sign-off.
            </p>
          </div>
          <span className="font-mono text-mono-sm text-bronze-40 uppercase">
            HARD TOLERANCE: 0 MM · CLEARANCE: 50 MM
          </span>
        </div>

        {/* Main 3-Column Coordination Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-stretch">
          {/* Left Panel: Clash Queue & Filters */}
          <section className="xl:col-span-3 bg-white border border-light-outline-variant rounded-xs flex flex-col">
            <div className="px-gutter-sm pt-gutter-sm border-b border-light-outline-variant flex items-center gap-gutter-sm overflow-x-auto">
              {(['All', 'Open', 'In Review', 'Resolved'] as const).map((t) => {
                const act = tab === t;
                const count =
                  t === 'All'
                    ? unifiedClashes.length
                    : t === 'Open'
                    ? openCount
                    : t === 'In Review'
                    ? reviewCount
                    : resolvedCount;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`pb-gutter-xs border-b-2 font-body text-body-sm whitespace-nowrap cursor-pointer ${
                      act
                        ? 'border-muted-bronze text-deep-navy font-medium'
                        : 'border-transparent text-light-outline hover:text-deep-navy'
                    }`}
                  >
                    {t} ({count})
                  </button>
                );
              })}
            </div>

            <div className="p-gutter-sm border-b border-light-outline-variant flex flex-col gap-gutter-xs">
              <div className="relative">
                <span className="material-symbols-outlined text-[15px] text-light-outline absolute left-2 top-2">
                  search
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, title, grid..."
                  className="w-full pl-7 pr-gutter-xs py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy focus:outline-none focus:border-deep-navy"
                />
              </div>
              <select
                aria-label="Filter by discipline pair"
                value={pairFilter}
                onChange={(e) => setPairFilter(e.target.value)}
                className="w-full px-gutter-xs py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
              >
                <option value="All">All Discipline Pairs</option>
                <option value="Structure vs MEP">Structure vs MEP</option>
                <option value="Plumbing vs Structure">Plumbing vs Structure</option>
                <option value="HVAC vs Electrical">HVAC vs Electrical</option>
                <option value="Architecture vs Structure">Architecture vs Structure</option>
              </select>
              <select
                aria-label="Filter by clash category"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full px-gutter-xs py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
              >
                <option value="All">All Categories (Hard + Clearance)</option>
                <option value="Hard Clash">Hard Clash</option>
                <option value="Clearance Issue">Clearance Issue</option>
              </select>
            </div>

            <div className="flex-1 max-h-[460px] overflow-y-auto divide-y divide-light-outline-variant">
              {filtered.length === 0 ? (
                <div className="p-gutter-md">
                  <EmptyStatePanel
                    icon="filter_alt_off"
                    title="No Clashes Found"
                    description="No geometric conflicts match your active filters."
                    actionLabel="Reset Filters"
                    onAction={() => {
                      setTab('All');
                      setSearch('');
                      setPairFilter('All');
                      setTypeFilter('All');
                    }}
                  />
                </div>
              ) : (
                filtered.map((c) => {
                  const active = cur?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-left p-gutter-sm flex flex-col gap-1 transition-colors cursor-pointer ${
                        active ? 'bg-ivory-95 ring-1 ring-inset ring-muted-bronze' : 'hover:bg-soft-stone'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                          {c.id} · {c.type}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase ${sevBadge(
                            c.sev
                          )}`}
                        >
                          {c.sev}
                        </span>
                      </div>
                      <span className="font-body text-body-sm font-medium text-deep-navy">
                        {c.title}
                      </span>
                      <div className="flex items-center justify-between font-mono text-[11px] text-light-outline">
                        <span>{c.shortLoc}</span>
                        <span>{c.status}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Center Panel: Interactive 3D Coordination Viewport */}
          <section className="xl:col-span-6 bg-navy-10 border border-light-outline-variant rounded-xs relative overflow-hidden min-h-[480px] flex flex-col justify-between">
            {/* Viewport Top Bar */}
            <div className="relative z-10 px-gutter-md py-gutter-sm bg-deep-navy/95 border-b border-navy-20 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-mono-sm text-bronze-80 uppercase">
                  3D BIM COORDINATION VIEWPORT
                </span>
                {cur && (
                  <span className="px-1.5 py-0.5 bg-error text-white rounded-xs font-mono text-[11px]">
                    {cur.id}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setViewportMode((m) => (m === 'multistorey' ? 'detail' : 'multistorey'))
                  }
                  className="px-2 py-1 bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-mono text-[11px] uppercase cursor-pointer"
                >
                  {viewportMode === 'multistorey' ? 'Detail Focus' : 'Multi-Storey Pins'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsolated((v) => !v)}
                  className={`px-2 py-1 border rounded-xs font-mono text-[11px] uppercase cursor-pointer ${
                    isolated
                      ? 'bg-muted-bronze text-deep-navy border-muted-bronze'
                      : 'bg-navy-20 border-muted-bronze/40 text-warm-ivory'
                  }`}
                >
                  {isolated ? 'Show All' : 'Isolate'}
                </button>
                <button
                  type="button"
                  onClick={() => setFocused((v) => !v)}
                  className="px-2 py-1 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[11px] uppercase cursor-pointer"
                >
                  {focused ? 'Reset Cam' : 'Focus'}
                </button>
              </div>
            </div>

            {/* Interactive Canvas + Pins */}
            <div className="relative flex-1 min-h-[360px] flex items-center justify-center overflow-hidden">
              <ImageWithFallback
                src={
                  viewportMode === 'multistorey'
                    ? PART2_IMAGES.clashMultistoreyBim
                    : PART2_IMAGES.clashMepBeam
                }
                alt="Multi-storey BIM coordination model with clash zones"
                className={`w-full h-full object-cover absolute inset-0 transition-transform duration-200 ${
                  focused || activeTool === 'zoom' ? 'scale-110' : 'scale-100'
                } ${isolated ? 'contrast-125 brightness-90' : ''}`}
                fallbackLabel="3D BIM COORDINATION VIEWPORT"
              />

              {/* Left CAD Toolstrip + Top-Right View Cube */}
              <div className="absolute top-3 left-3 z-10 flex flex-col gap-1 bg-deep-navy/95 border border-navy-20 p-1 rounded-xs">
                {(
                  [
                    ['select', 'near_me', 'Select'],
                    ['section', 'deployed_code', 'Section Box'],
                    ['orbit', '360', 'Orbit'],
                    ['zoom', 'zoom_in', 'Zoom'],
                    ['fit', 'fit_screen', 'Fit View'],
                  ] as const
                ).map(([id, icon, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    title={label}
                    onClick={() => setActiveTool(id)}
                    className={`p-1.5 rounded-xs cursor-pointer ${
                      activeTool === id
                        ? 'bg-muted-bronze text-deep-navy'
                        : 'text-warm-ivory hover:text-white'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">{icon}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setViewAngle((v) =>
                    v === 'TOP · FRONT · RIGHT'
                      ? 'ISO · LEVEL 02'
                      : v === 'ISO · LEVEL 02'
                      ? 'SECTION · GRID B-2'
                      : 'TOP · FRONT · RIGHT'
                  )
                }
                className="absolute top-3 right-3 z-10 px-2.5 py-1 bg-deep-navy/95 border border-navy-20 rounded-xs text-center cursor-pointer"
              >
                <span className="font-mono text-[10px] text-bronze-80 block">VIEW CUBE</span>
                <span className="font-mono text-[11px] text-white">{viewAngle}</span>
              </button>

              {viewportMode === 'multistorey' ? (
                unifiedClashes.map((c) => {
                  const isSel = cur?.id === c.id;
                  const isCrit = c.sev === 'Critical' && c.status !== 'Resolved';
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      style={{ top: c.pinTop, left: c.pinLeft }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 border rounded-xs font-mono text-[11px] cursor-pointer transition-transform ${
                        isSel ? 'scale-110 ring-2 ring-bronze-80 z-20' : 'z-10'
                      } ${
                        isCrit
                          ? 'bg-error text-white border-white'
                          : 'bg-deep-navy text-white border-muted-bronze'
                      }`}
                    >
                      {c.id}
                    </button>
                  );
                })
              ) : (
                cur && (
                  <div className="relative z-10 flex items-center gap-2 pointer-events-none">
                    <div className="w-24 h-24 border-2 border-error bg-error/25 rounded-xs" />
                    <div className="px-2.5 py-1 bg-error text-white border border-white rounded-xs inline-flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px]">warning</span>
                      <span className="font-mono text-[11px] uppercase">
                        Conflict Zone · {cur.id}
                      </span>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Bottom Viewport Strip */}
            <div className="relative z-10 px-gutter-md py-gutter-xs bg-deep-navy/95 border-t border-navy-20 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-warm-ivory">
              <span className="text-bronze-80">{cur?.loc.toUpperCase()}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setFocused(false);
                    setIsolated(false);
                    setActiveTool('fit');
                  }}
                  className="hover:text-white cursor-pointer"
                >
                  Home View
                </button>
                <button
                  type="button"
                  onClick={() => navigate('workspace-3d')}
                  className="text-bronze-80 hover:text-white cursor-pointer"
                >
                  Open Full 3D Model →
                </button>
              </div>
            </div>
          </section>

          {/* Right Panel: Issue Details Inspector */}
          {cur && (
            <aside className="xl:col-span-3 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
                  <div>
                    <span className="font-mono text-mono-sm text-bronze-40 block">
                      {cur.id} · {cur.type.toUpperCase()}
                    </span>
                    <h2 className="font-headline text-headline-sm text-deep-navy">
                      {cur.title}
                    </h2>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-xs font-label text-[10px] uppercase shrink-0 ${sevBadge(
                      cur.sev
                    )}`}
                  >
                    {cur.sev}
                  </span>
                </div>

                <p className="font-body text-body-sm text-charcoal">{cur.desc}</p>

                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block mb-1">
                    Affected Disciplines
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-mono-sm">
                    <span className="px-2 py-0.5 bg-navy-90 text-deep-navy rounded-xs">
                      {cur.d1}
                    </span>
                    <span>→</span>
                    <span className="px-2 py-0.5 bg-soft-stone border border-light-outline-variant rounded-xs">
                      {cur.d2}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block mb-1">
                    Affected Components
                  </span>
                  <div className="flex flex-col gap-1 font-mono text-[11px]">
                    {cur.comps.map((cp) => (
                      <div
                        key={cp}
                        className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs text-deep-navy"
                      >
                        {cp}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Assignee
                    </span>
                    <select
                      disabled={isReadOnly}
                      value={cur.assignee}
                      onChange={(e) =>
                        updateUnifiedClash(cur.id, { assignee: e.target.value })
                      }
                      className="w-full px-2 py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm disabled:opacity-60"
                    >
                      <option>David Kim, PE</option>
                      <option>Elena Vance, AIA</option>
                      <option>Priya Nair, EE</option>
                      <option>Carlos Mendez</option>
                      <option>Sofia Laurent</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Status
                    </span>
                    <select
                      disabled={isReadOnly}
                      value={cur.status}
                      onChange={(e) =>
                        updateUnifiedClash(cur.id, {
                          status: e.target.value as UnifiedClashIssue['status'],
                        })
                      }
                      className="w-full px-2 py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm disabled:opacity-60"
                    >
                      <option value="Open">Open</option>
                      <option value="In Review">In Review</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm uppercase text-light-outline">
                      Resolution Notes
                    </span>
                    <textarea
                      rows={2}
                      disabled={isReadOnly}
                      value={cur.notes}
                      onChange={(e) =>
                        updateUnifiedClash(cur.id, { notes: e.target.value })
                      }
                      placeholder="Add engineering coordination notes..."
                      className="w-full px-2 py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm disabled:opacity-60"
                    />
                  </label>
                </div>
              </div>

              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() =>
                    updateUnifiedClash(cur.id, {
                      status: cur.status === 'Resolved' ? 'Open' : 'Resolved',
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>
                    {cur.status === 'Resolved' ? 'Reopen Conflict' : 'Mark Resolved'}
                  </span>
                </button>
              )}
            </aside>
          )}
        </div>

        {/* Bottom Row: Statistics SVG Donut + Full Summary Table */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
          <div className="xl:col-span-3 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-md">
            <h2 className="font-headline text-title-lg text-deep-navy">
              Coordination Breakdown
            </h2>
            <div className="flex items-center gap-gutter-md">
              <svg viewBox="0 0 100 100" className="w-24 h-24 shrink-0">
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#EAE4D8"
                  strokeWidth="12"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#BA1A1A"
                  strokeWidth="12"
                  strokeDasharray={`${(critPct / 100) * 239} 239`}
                  transform="rotate(-90 50 50)"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="#2D5A43"
                  strokeWidth="12"
                  strokeDasharray={`${(resPct / 100) * 239} 239`}
                  strokeDashoffset={`-${(critPct / 100) * 239}`}
                  transform="rotate(-90 50 50)"
                />
                <text
                  x="50"
                  y="54"
                  textAnchor="middle"
                  fontFamily="Spline Sans Mono, monospace"
                  fontSize="14"
                  fill="#172A35"
                >
                  {resPct}%
                </text>
              </svg>
              <div className="flex flex-col gap-1 font-mono text-[11px]">
                <span className="text-error">Critical Active: {criticalCount}</span>
                <span className="text-warning">In Review: {reviewCount}</span>
                <span className="text-success">Resolved: {resolvedCount}</span>
                <span className="text-deep-navy">
                  Hard Clashes:{' '}
                  {unifiedClashes.filter((c) => c.type === 'Hard Clash').length}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => navigate('engineering')}
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-[11px] hover:border-deep-navy cursor-pointer"
              >
                Engineering
              </button>
              <button
                type="button"
                onClick={() => navigate('ai-assistant')}
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-[11px] hover:border-deep-navy cursor-pointer"
              >
                Ask AI
              </button>
              <button
                type="button"
                onClick={() => navigate('studio-2d')}
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-[11px] hover:border-deep-navy cursor-pointer"
              >
                2D Studio
              </button>
            </div>
          </div>

          <div className="xl:col-span-9 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-deep-navy">
                Clash Summary Register
              </h2>
              <span className="font-mono text-mono-sm text-light-outline">
                {filtered.length} ISSUES DISPLAYED
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse font-body text-body-sm">
                <thead className="bg-soft-stone border-b border-light-outline-variant">
                  <tr>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">ID</th>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">Conflict</th>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">Disciplines</th>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">Category</th>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">Location</th>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">Severity</th>
                    <th className="px-2.5 py-2 font-label text-label-sm uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer ${
                        cur?.id === c.id ? 'bg-ivory-95' : 'hover:bg-soft-stone'
                      }`}
                    >
                      <td className="px-2.5 py-2 font-mono text-mono-sm">{c.id}</td>
                      <td className="px-2.5 py-2 font-medium text-deep-navy">{c.title}</td>
                      <td className="px-2.5 py-2 text-charcoal/80">{c.pair}</td>
                      <td className="px-2.5 py-2 font-mono text-[11px]">{c.type}</td>
                      <td className="px-2.5 py-2 font-mono text-[11px]">{c.loc}</td>
                      <td className="px-2.5 py-2">
                        <span
                          className={`px-1.5 py-0.5 rounded-xs font-label text-[10px] uppercase ${sevBadge(
                            c.sev
                          )}`}
                        >
                          {c.sev}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[11px]">{c.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {/* Log Issue Modal */}
      {logModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleLogIssue}
            className="bg-white border border-light-outline-variant rounded-sm max-w-md w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h3 className="font-headline text-headline-sm text-deep-navy">
                Log Coordination Conflict
              </h3>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                className="text-light-outline hover:text-deep-navy cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Conflict Title
              </span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Hydronic Manifold vs Shear Wall"
                className="px-3 py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-deep-navy">
                  Discipline Pair
                </span>
                <select
                  value={newPair}
                  onChange={(e) => setNewPair(e.target.value)}
                  className="px-2 py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
                >
                  <option>Structure vs MEP</option>
                  <option>Plumbing vs Structure</option>
                  <option>HVAC vs Electrical</option>
                  <option>Architecture vs Structure</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-deep-navy">
                  Severity
                </span>
                <select
                  value={newSev}
                  onChange={(e) => setNewSev(e.target.value as 'Critical' | 'Major' | 'Minor')}
                  className="px-2 py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
                >
                  <option value="Critical">Critical</option>
                  <option value="Major">Major</option>
                  <option value="Minor">Minor</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-deep-navy">
                  Category
                </span>
                <select
                  value={newType}
                  onChange={(e) =>
                    setNewType(e.target.value as 'Hard Clash' | 'Clearance Issue')
                  }
                  className="px-2 py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
                >
                  <option value="Hard Clash">Hard Clash</option>
                  <option value="Clearance Issue">Clearance Issue</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-deep-navy">
                  Grid / Level
                </span>
                <input
                  type="text"
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value)}
                  className="px-2 py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Description
              </span>
              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Describe clearance violation or geometric intersection..."
                className="px-3 py-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                className="px-3 py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Log Conflict
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};

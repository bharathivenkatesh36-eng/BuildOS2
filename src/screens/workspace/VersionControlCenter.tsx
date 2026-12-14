import React, { FormEvent, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { ConfirmModal } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';

interface BranchInfo {
  name: string;
  tag: string;
  tagTone: 'success' | 'bronze' | 'muted';
}

interface SnapshotVersion {
  id: string;
  label: string;
  mode: 'Manual' | 'Auto';
  author: string;
  time: string;
  timestamp: string;
  snapshotType: string;
}

interface DiffEntry {
  id: string;
  kind: 'Added' | 'Removed' | 'Modified';
  badgeText: string;
  summary: string;
  location: string;
}

const BRANCHES: BranchInfo[] = [
  { name: 'Main Design', tag: 'DEFAULT', tagTone: 'success' },
  { name: 'Modern Layout', tag: 'REV 04.1', tagTone: 'muted' },
  { name: 'Open Kitchen Alternative', tag: 'IN REVIEW', tagTone: 'bronze' },
  { name: 'Budget Optimized Layout', tag: 'DRAFT', tagTone: 'muted' },
];

const INITIAL_VERSIONS: SnapshotVersion[] = [
  {
    id: 'REV 04.2',
    label: 'REV 04.2 · Open Kitchen',
    mode: 'Manual',
    author: 'Elena Vance, AIA',
    time: '18m ago',
    timestamp: 'Dec 13, 18:24',
    snapshotType: 'Manual Save Point',
  },
  {
    id: 'AUTO-184',
    label: 'AUTO-184 · Beam Camber',
    mode: 'Auto',
    author: 'David Kim, PE',
    time: '2h ago',
    timestamp: 'Dec 13, 16:40',
    snapshotType: 'Automatic Snapshot',
  },
  {
    id: 'REV 04.1',
    label: 'REV 04.1 · Baseline',
    mode: 'Manual',
    author: 'Elena Vance, AIA',
    time: 'Yesterday',
    timestamp: 'Dec 12, 17:15',
    snapshotType: 'Manual Save Point',
  },
  {
    id: 'AUTO-179',
    label: 'AUTO-179 · Material Sync',
    mode: 'Auto',
    author: 'Sofia Laurent',
    time: 'Dec 11',
    timestamp: 'Dec 11, 14:05',
    snapshotType: 'Automatic Snapshot',
  },
];

const DIFF_ENTRIES: DiffEntry[] = [
  {
    id: 'D1',
    kind: 'Added',
    badgeText: 'Added Component',
    summary: 'WN-204 · Clerestory Glazing Strip & ISL-102 Limestone Island',
    location: 'Level 01',
  },
  {
    id: 'D2',
    kind: 'Removed',
    badgeText: 'Removed Component',
    summary: 'W-112 · Non-load-bearing Kitchen Partition Wall',
    location: 'Grid B-3',
  },
  {
    id: 'D3',
    kind: 'Modified',
    badgeText: 'Modified Dimensions',
    summary: 'WN-101 · South Curtain Mullion Depth: 120 mm → 150 mm',
    location: 'South Elev.',
  },
  {
    id: 'D4',
    kind: 'Modified',
    badgeText: 'Changed Materials',
    summary: 'FLR-101 · European Oak Plank → Honed Desert Travertine',
    location: 'Great Room',
  },
  {
    id: 'D5',
    kind: 'Modified',
    badgeText: 'Updated Room Layout',
    summary: 'RM-102 · Kitchen & Dining merged into 680 sq ft open pavilion',
    location: 'Level 01',
  },
];

export const VersionControlCenter: React.FC = () => {
  const { navigate, activeProject, activeRole, user } = useBuildOS();

  const [selectedBranch, setSelectedBranch] = useState<string>('Open Kitchen Alternative');
  const [versions, setVersions] = useState<SnapshotVersion[]>(INITIAL_VERSIONS);
  const [selectedVersionId, setSelectedVersionId] = useState<string>('REV 04.2');
  const [diffFilter, setDiffFilter] = useState<'All' | 'Added' | 'Removed' | 'Modified'>('All');
  const [approvalState, setApprovalState] = useState<'In Review' | 'Merged · Approved' | 'Restored'>(
    'In Review'
  );
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [comments, setComments] = useState([
    {
      author: 'David Kim, PE · 12m ago',
      text: 'Removing W-112 requires W18x50 girder span check—verified clear in REV 04.2.',
    },
  ]);
  const [commentInput, setCommentInput] = useState('');

  const isReadOnly = activeRole === 'Reviewer';
  const activeVersion = versions.find((v) => v.id === selectedVersionId) || versions[0];

  const visibleDiffs =
    diffFilter === 'All' ? DIFF_ENTRIES : DIFF_ENTRIES.filter((d) => d.kind === diffFilter);

  function handleSaveManualSnapshot() {
    if (isReadOnly) return;
    const nextNum = versions.length + 1;
    const newId = `REV 04.${nextNum - 1}`;
    const snap: SnapshotVersion = {
      id: newId,
      label: `${newId} · Studio Checkpoint`,
      mode: 'Manual',
      author: user.name || 'Elena Vance, AIA',
      time: 'Just now',
      timestamp: 'Dec 13, 19:02',
      snapshotType: 'Manual Save Point',
    };
    setVersions((prev) => [snap, ...prev]);
    setSelectedVersionId(newId);
    setApprovalState('In Review');
  }

  function handleConfirmRestore() {
    setSelectedVersionId('REV 04.1');
    setApprovalState('Restored');
    setRestoreConfirmOpen(false);
  }

  function handleAddComment(e: FormEvent) {
    e.preventDefault();
    const val = commentInput.trim();
    if (!val) return;
    setComments((prev) => [
      ...prev,
      { author: `${user.name || activeRole} · Just now`, text: val },
    ]);
    setCommentInput('');
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Version Control Center</span>
            <span className="hidden sm:inline font-mono text-mono-sm text-bronze-80 tabular-nums">
              {activeProject.name.toUpperCase()} · {activeVersion.id}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleSaveManualSnapshot}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  bookmark_add
                </span>
                <span>Save Manual Snapshot</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('cost-estimation')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                calculate
              </span>
              <span>Cost Impact</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('workspace-3d')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                view_in_ar
              </span>
              <span>3D Workspace</span>
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
          <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
            <section className="p-gutter-md border-b border-light-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Design Branches
                </span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  {BRANCHES.length} BRANCHES
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                {BRANCHES.map((br) => {
                  const active = selectedBranch === br.name;
                  return (
                    <button
                      key={br.name}
                      type="button"
                      onClick={() => setSelectedBranch(br.name)}
                      className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs flex items-center justify-between border cursor-pointer ${
                        active
                          ? 'bg-ivory-95 border-light-secondary'
                          : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                      }`}
                    >
                      <span className="inline-flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface">
                        <span
                          className={`material-symbols-outlined text-[15px] ${
                            active ? 'text-bronze-40' : 'text-light-outline'
                          }`}
                          aria-hidden="true"
                        >
                          fork_right
                        </span>
                        <span>{br.name}</span>
                      </span>
                      <span
                        className={`font-mono text-mono-sm ${
                          br.tagTone === 'success'
                            ? 'text-success'
                            : br.tagTone === 'bronze'
                              ? 'text-bronze-40'
                              : 'text-light-outline'
                        }`}
                      >
                        {br.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Version Timeline
                </span>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  {versions.length} SNAPSHOTS
                </span>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                {versions.map((ver) => {
                  const active = ver.id === activeVersion.id;
                  return (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => {
                        setSelectedVersionId(ver.id);
                        setApprovalState('In Review');
                      }}
                      className={`w-full text-left p-gutter-sm rounded-xs flex flex-col gap-gutter-xs border cursor-pointer ${
                        active
                          ? 'bg-ivory-95 border-light-secondary'
                          : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {ver.label}
                        </span>
                        <span
                          className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                            ver.mode === 'Manual'
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container text-light-on-surface'
                          }`}
                        >
                          {ver.mode}
                        </span>
                      </div>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {ver.author} · {ver.time}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>

          <div className="lg:col-span-6 p-gutter-md flex flex-col gap-gutter-md bg-light-surface">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  SIDE-BY-SIDE MODEL COMPARISON
                </span>
                <h1 className="font-headline text-headline-sm text-light-on-surface text-balance">
                  REV 04.1 vs {activeVersion.id} ({selectedBranch})
                </h1>
              </div>
              <span className="px-gutter-sm py-gutter-xs bg-bronze-95 border border-muted-bronze text-bronze-30 rounded-xs font-mono text-mono-sm tabular-nums">
                12 COMPONENT DELTAS
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs overflow-hidden flex flex-col">
                <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                  <span className="font-mono text-mono-sm tabular-nums">BASE · REV 04.1</span>
                  <span className="font-label text-label-sm uppercase text-warm-ivory">
                    Main Design
                  </span>
                </div>
                <ImageWithFallback
                  src={PART2_IMAGES.bim3dCutaway}
                  alt="Base 3D Model REV 04.1"
                  className="w-full h-48 object-cover block"
                />
                <div className="p-gutter-sm bg-light-surface-container-low border-t border-light-outline-variant flex items-center justify-between font-mono text-mono-sm text-light-outline tabular-nums">
                  <span>4,780 SQ FT</span>
                  <span>43 WALLS · 22 WINDOWS</span>
                </div>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-secondary rounded-xs overflow-hidden flex flex-col">
                <div className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-bronze-80 tabular-nums">
                    COMPARE · {activeVersion.id}
                  </span>
                  <span className="font-label text-label-sm uppercase text-bronze-80 truncate max-w-[140px]">
                    {selectedBranch}
                  </span>
                </div>
                <ImageWithFallback
                  src={PART2_IMAGES.bim3dCutaway}
                  alt={`Compared 3D Model ${activeVersion.id}`}
                  className="w-full h-48 object-cover block"
                />
                <div className="p-gutter-sm bg-ivory-95 border-t border-light-outline-variant flex items-center justify-between font-mono text-mono-sm text-light-on-surface tabular-nums">
                  <span>4,820 SQ FT (+40)</span>
                  <span>42 WALLS · 24 WINDOWS</span>
                </div>
              </div>
            </div>

            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Component-Level Changes
                </h2>
                <div className="flex flex-wrap gap-gutter-xs">
                  {(['All', 'Added', 'Removed', 'Modified'] as const).map((kind) => {
                    const active = diffFilter === kind;
                    const toneColor =
                      kind === 'Added'
                        ? 'text-success'
                        : kind === 'Removed'
                          ? 'text-error'
                          : kind === 'Modified'
                            ? 'text-bronze-40'
                            : 'text-light-on-surface';
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setDiffFilter(kind)}
                        className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-light-primary text-light-on-primary'
                            : `bg-light-surface-container-low border border-light-outline-variant ${toneColor}`
                        }`}
                      >
                        {kind}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col divide-y divide-light-outline-variant">
                {visibleDiffs.map((entry) => (
                  <div
                    key={entry.id}
                    className="py-gutter-sm flex items-start justify-between gap-gutter-sm"
                  >
                    <div>
                      <span
                        className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase mr-1.5 ${
                          entry.kind === 'Added'
                            ? 'bg-success text-on-success'
                            : entry.kind === 'Removed'
                              ? 'bg-error text-on-error'
                              : 'bg-bronze-95 text-bronze-30 border border-muted-bronze'
                        }`}
                      >
                        {entry.badgeText}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface">
                        {entry.summary}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-outline shrink-0">
                      {entry.location}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <aside className="lg:col-span-3 bg-light-surface-container-lowest border-t lg:border-t-0 lg:border-l border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-label text-label-sm uppercase text-light-outline block">
                    Revision Details
                  </span>
                  <h2 className="font-headline text-title-lg text-light-on-surface">
                    {activeVersion.id}
                  </h2>
                </div>
                <span
                  className={`px-gutter-xs py-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                    approvalState === 'Merged · Approved'
                      ? 'bg-success text-on-success'
                      : approvalState === 'Restored'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-bronze-95 border border-muted-bronze text-bronze-30'
                  }`}
                >
                  {approvalState}
                </span>
              </div>

              <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
                <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant gap-2">
                  <span className="text-light-outline">Branch</span>
                  <span className="font-mono text-mono-sm text-light-on-surface text-right">
                    {selectedBranch}
                  </span>
                </div>
                <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant">
                  <span className="text-light-outline">Author</span>
                  <span className="text-light-on-surface">{activeVersion.author}</span>
                </div>
                <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant">
                  <span className="text-light-outline">Timestamp</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {activeVersion.timestamp}
                  </span>
                </div>
                <div className="flex justify-between py-gutter-xs border-b border-light-outline-variant">
                  <span className="text-light-outline">Snapshot Type</span>
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    {activeVersion.snapshotType}
                  </span>
                </div>
              </div>

              {!isReadOnly ? (
                <div className="flex flex-col gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setApprovalState('Merged · Approved')}
                    className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-md uppercase cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      merge
                    </span>
                    <span>Review &amp; Merge to Main</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestoreConfirmOpen(true)}
                    className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase text-light-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      restore
                    </span>
                    <span>Restore Previous Version</span>
                  </button>
                </div>
              ) : (
                <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[11px] text-light-outline">
                  READ-ONLY REVIEW · Branch merging and snapshot rollbacks require Editor or Administrator permissions.
                </div>
              )}

              <div className="flex flex-col gap-gutter-xs border-t border-light-outline-variant pt-gutter-sm">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Revision Comments
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  {comments.map((c, idx) => (
                    <div
                      key={idx}
                      className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs"
                    >
                      <span className="font-mono text-mono-sm text-bronze-40 block">{c.author}</span>
                      <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
                        {c.text}
                      </p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddComment} className="flex gap-gutter-xs pt-gutter-xs">
                  <input
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Add revision note..."
                    aria-label="Add revision note"
                    className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                  />
                  <button
                    type="submit"
                    className="px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <ConfirmModal
        open={restoreConfirmOpen}
        title="Restore Previous Model Snapshot?"
        description={`Rolling back "${activeProject.name}" from ${activeVersion.id} to REV 04.1 will replace the active working branch pointer. Uncommitted local edits remain recorded in the timeline.`}
        confirmLabel="Restore REV 04.1"
        tone="warning"
        onConfirm={handleConfirmRestore}
        onCancel={() => setRestoreConfirmOpen(false)}
      />
    </AppShell>
  );
};

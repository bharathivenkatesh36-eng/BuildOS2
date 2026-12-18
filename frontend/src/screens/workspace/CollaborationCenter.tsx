import React, { FormEvent, useEffect, useState } from 'react';
import { useBuildingStore } from '../../cad/store';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';
import type { ChangeRequestStatus } from '../../engines/version-control/types';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import { mapUserRoleToReviewRole } from '../../services/versionControlService';
import {
  addReplyToThreadCloud,
  createCollabThreadCloud,
  subscribeProjectChangeRequests,
  subscribeProjectThreads,
  upsertChangeRequestCloud,
  type CloudChangeRequest,
  type CloudCollabThread,
} from '../../services/cloudSyncService';

type ReviewStatus = ChangeRequestStatus;

interface ChangeRequest {
  id: string;
  title: string;
  reviewer: string;
  status: ReviewStatus;
}

interface CollabNotification {
  id: string;
  kind: string;
  text: string;
  read: boolean;
  tone: 'bronze' | 'primary' | 'muted';
}

interface ThreadItem {
  id: string;
  author: string;
  tag: string;
  time: string;
  text: string;
  attachment?: string;
  reply?: { author: string; text: string };
}

const INITIAL_COLLAB_NOTES: CollabNotification[] = [
  {
    id: 'N1',
    kind: 'MODEL UPDATE',
    text: 'David Kim updated W18x50 Girder camber to 12 mm.',
    read: false,
    tone: 'bronze',
  },
  {
    id: 'N2',
    kind: 'APPROVAL REQUEST',
    text: 'CR-048 awaits structural sign-off from David Kim.',
    read: false,
    tone: 'primary',
  },
  {
    id: 'N3',
    kind: 'NEW COMMENT',
    text: 'Priya Nair replied on ELC-L120 ceiling reveal.',
    read: false,
    tone: 'muted',
  },
  {
    id: 'N4',
    kind: 'ASSIGNED TASK',
    text: 'Verify south glazing sill detail assigned to Elena.',
    read: false,
    tone: 'muted',
  },
];

const INITIAL_COLLAB_THREADS: ThreadItem[] = [
  {
    id: 'T1',
    author: 'Elena Vance',
    tag: 'W-104',
    time: '14m ago',
    text: 'Updated south wall sill detail for 150 mm curtain mullion clearance.',
    attachment: 'Sill_Detail_W104.pdf',
    reply: {
      author: 'David Kim:',
      text: 'Confirmed anchor clearance at Grid B-2.',
    },
  },
];

const WORKFLOW_STAGES: Array<'All' | ReviewStatus> = [
  'All',
  'Draft',
  'Submitted',
  'In Review',
  'Clarification Needed',
  'Approved',
  'Implemented',
  'Rejected',
];

export const CollaborationCenter: React.FC = () => {
  const {
    navigate,
    activeProject,
    activeRole,
    user,
    authReady,
    firebaseUser,
    activeCloudProjectId,
    inviteProjectMember,
  } = useBuildOS();

  const activeBimModel = useBuildingStore(
    (s) => s.modelsByProject[activeProject.id] || s.getActiveModel()
  );
  const ensureProjectVC = useVersionControlStore((s) => s.ensureProjectVC);
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);
  const updateChangeRequestStatus = useVersionControlStore((s) => s.updateChangeRequestStatus);

  useEffect(() => {
    ensureProjectVC(activeProject.id, activeBimModel, user.name || 'Elena Vance, AIA');
  }, [activeProject.id, activeBimModel, ensureProjectVC, user.name]);

  const [workflowFilter, setWorkflowFilter] = useState<'All' | ReviewStatus>('All');
  const [notifications, setNotifications] = useState<CollabNotification[]>(INITIAL_COLLAB_NOTES);
  const [threads, setThreads] = useState<ThreadItem[]>(INITIAL_COLLAB_THREADS);
  const [cloudThreads, setCloudThreads] = useState<CloudCollabThread[]>([]);
  const [cloudChangeRequests, setCloudChangeRequests] = useState<CloudChangeRequest[]>([]);
  const [replyInput, setReplyInput] = useState('');
  const [inviteUidInput, setInviteUidInput] = useState('');
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);

  const isCloudLive = Boolean(authReady && firebaseUser && firebaseUser.emailVerified && activeCloudProjectId);

  useEffect(() => {
    if (!isCloudLive || !activeCloudProjectId) {
      setCloudThreads([]);
      setCloudChangeRequests([]);
      return;
    }
    const unsubThreads = subscribeProjectThreads(activeCloudProjectId, (items) => {
      setCloudThreads(items);
    });
    const unsubCrs = subscribeProjectChangeRequests(activeCloudProjectId, (items) => {
      setCloudChangeRequests(items);
    });
    return () => {
      unsubThreads();
      unsubCrs();
    };
  }, [isCloudLive, activeCloudProjectId]);

  const localChangeRequests: ChangeRequest[] = (vcState?.changeRequests || []).map((cr) => ({
    id: cr.id,
    title: cr.title,
    reviewer: cr.assignedReviewer,
    status: cr.status,
  }));

  const changeRequests: ChangeRequest[] =
    cloudChangeRequests.length > 0
      ? [
          ...cloudChangeRequests.map((cr) => ({
            id: cr.id,
            title: cr.title,
            reviewer: cr.assignedReviewer,
            status: cr.status,
          })),
          ...localChangeRequests.filter(
            (loc) => !cloudChangeRequests.some((c) => c.id === loc.id)
          ),
        ]
      : localChangeRequests;

  const displayedThreads: ThreadItem[] =
    cloudThreads.length > 0
      ? [
          ...cloudThreads.map((ct) => ({
            id: ct.id,
            author: ct.authorName,
            tag: ct.tag,
            time: 'Live Cloud',
            text: ct.text,
            attachment: ct.attachment,
            reply:
              ct.replies && ct.replies.length > 0
                ? {
                    author: `${ct.replies[ct.replies.length - 1].author}:`,
                    text: ct.replies[ct.replies.length - 1].text,
                  }
                : undefined,
          })),
          ...threads,
        ]
      : threads;

  const visibleRequests =
    workflowFilter === 'All'
      ? changeRequests
      : changeRequests.filter((cr) => cr.status === workflowFilter);

  const unreadCount = notifications.filter((n) => !n.read).length;

  function handleApprove(id: string) {
    const matched = changeRequests.find((c) => c.id === id);
    updateChangeRequestStatus(
      activeProject.id,
      id,
      'Approved',
      user.name || activeRole,
      mapUserRoleToReviewRole(activeRole),
      'Approved via Collaboration Center'
    );
    if (isCloudLive && activeCloudProjectId && firebaseUser && matched) {
      void upsertChangeRequestCloud(activeCloudProjectId, firebaseUser.uid, {
        id: matched.id,
        authorName: user.name || activeRole,
        title: matched.title,
        assignedReviewer: matched.reviewer,
        status: 'Approved',
        summary: 'Approved via Collaboration Center',
      }).catch(() => {});
    }
  }

  function handleSubmitDraft(id: string) {
    const matched = changeRequests.find((c) => c.id === id);
    updateChangeRequestStatus(
      activeProject.id,
      id,
      'Submitted',
      user.name || activeRole,
      mapUserRoleToReviewRole(activeRole),
      'Submitted via Collaboration Center'
    );
    if (isCloudLive && activeCloudProjectId && firebaseUser && matched) {
      void upsertChangeRequestCloud(activeCloudProjectId, firebaseUser.uid, {
        id: matched.id,
        authorName: user.name || activeRole,
        title: matched.title,
        assignedReviewer: matched.reviewer,
        status: 'Submitted',
        summary: 'Submitted via Collaboration Center',
      }).catch(() => {});
    }
  }

  function toggleNotificationRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }

  function handlePostReply(e: FormEvent) {
    e.preventDefault();
    const val = replyInput.trim();
    if (!val) return;
    const match = val.match(/@([A-Za-z0-9-]+)/);
    const tag = match ? match[1].toUpperCase() : 'PROJECT';
    if (isCloudLive && activeCloudProjectId && firebaseUser) {
      const latestCloudThread = cloudThreads[0];
      if (latestCloudThread && val.startsWith('reply:')) {
        void addReplyToThreadCloud(
          activeCloudProjectId,
          latestCloudThread.id,
          latestCloudThread.replies || [],
          { author: user.name || activeRole, text: val.slice(6).trim() || val }
        );
      } else {
        void createCollabThreadCloud(activeCloudProjectId, firebaseUser.uid, {
          authorName: user.name || activeRole,
          tag,
          text: val,
        });
      }
    } else {
      setThreads((prev) => [
        ...prev,
        {
          id: `T-${Date.now()}`,
          author: user.name || activeRole,
          tag,
          time: 'Just now',
          text: val,
        },
      ]);
    }
    setReplyInput('');
  }

  async function handleInviteTeammate(e: FormEvent) {
    e.preventDefault();
    const trimmed = inviteUidInput.trim();
    if (!trimmed) return;
    try {
      await inviteProjectMember(trimmed);
      setInviteStatus(`Added UID ${trimmed.slice(0, 8)}... to live project sync.`);
      setInviteUidInput('');
    } catch (err) {
      setInviteStatus(err instanceof Error ? err.message : 'Unable to add collaborator.');
    }
  }

  function getStatusBadgeClass(status: ReviewStatus): string {
    switch (status) {
      case 'In Review':
      case 'Clarification Needed':
        return 'px-gutter-xs py-gutter-xs bg-bronze-95 border border-warning rounded-xs font-mono text-mono-sm text-warning';
      case 'Submitted':
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container rounded-xs font-mono text-mono-sm text-light-on-surface';
      case 'Approved':
      case 'Implemented':
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-success rounded-xs font-mono text-mono-sm text-success';
      case 'Rejected':
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-error rounded-xs font-mono text-mono-sm text-error';
      default:
        return 'px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-outline';
    }
  }

  return (
    <AppShell>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header coordination bar */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Collaboration Center</span>
            <span className="hidden sm:inline font-mono text-mono-sm text-bronze-80">
              {activeProject.name.toUpperCase()} · {activeProject.revision}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('version-control')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                history
              </span>
              <span>Version History</span>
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
            <button
              type="button"
              onClick={() => navigate('engineering')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                engineering
              </span>
              <span>Engineering</span>
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 bg-light-surface">
          <aside className="lg:col-span-4 xl:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col">
            <section className="p-gutter-md border-b border-light-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Team Members
                </span>
                <span className="font-mono text-mono-sm text-success">3 ONLINE · 1 OFFLINE</span>
              </div>

              <div className="flex flex-col divide-y divide-light-outline-variant">
                <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <ImageWithFallback
                      src={PART2_IMAGES.avatarElena}
                      alt="Elena Vance"
                      className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                    />
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface">Elena Vance, AIA</p>
                      <p className="font-mono text-mono-sm text-light-outline">
                        Principal · Architecture
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-success">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" />
                    Online
                  </span>
                </div>

                <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <ImageWithFallback
                      src={PART2_IMAGES.avatarDavid}
                      alt="David Kim"
                      className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                    />
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface">David Kim, PE</p>
                      <p className="font-mono text-mono-sm text-light-outline">
                        Partner · Structural
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-success">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" />
                    Online
                  </span>
                </div>

                <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <ImageWithFallback
                      src={PART2_IMAGES.avatarPriya}
                      alt="Priya Nair"
                      className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                    />
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface">Priya Nair, EE</p>
                      <p className="font-mono text-mono-sm text-light-outline">Lead · Electrical</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-success">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" />
                    Online
                  </span>
                </div>

                <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <ImageWithFallback
                      src={PART2_IMAGES.avatarSofia}
                      alt="Sofia Laurent"
                      className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                    />
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface">Sofia Laurent</p>
                      <p className="font-mono text-mono-sm text-light-outline">
                        Director · Interior
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-light-outline">
                    <span className="w-1.5 h-1.5 rounded-full bg-light-outline" />
                    Offline
                  </span>
                </div>
              </div>
            </section>

            <section className="p-gutter-md border-b border-light-outline-variant bg-light-surface-container-low flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md uppercase text-bronze-40">
                Active Collaboration
              </span>
              <div className="p-gutter-sm bg-white border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm uppercase text-light-outline">
                    ACTIVE PROJECT
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase ${
                      isCloudLive ? 'text-success' : 'text-light-outline'
                    }`}
                  >
                    {isCloudLive ? 'LIVE CLOUD SYNC' : 'LOCAL MODE'}
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-on-surface">
                  {activeProject.name} · Sheet A-101
                </span>
                {isCloudLive && firebaseUser && (
                  <form onSubmit={handleInviteTeammate} className="pt-1 border-t border-light-outline-variant/60 flex flex-col gap-1">
                    <span className="font-mono text-[10px] text-light-outline truncate">
                      Your UID: {firebaseUser.uid}
                    </span>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={inviteUidInput}
                        onChange={(e) => setInviteUidInput(e.target.value)}
                        placeholder="Add teammate UID..."
                        className="flex-1 min-w-0 px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px]"
                      />
                      <button
                        type="submit"
                        className="px-2 py-1 bg-deep-navy text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                      >
                        Invite
                      </button>
                    </div>
                    {inviteStatus && (
                      <span className="font-mono text-[10px] text-bronze-40">{inviteStatus}</span>
                    )}
                  </form>
                )}
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Currently Editing &amp; Recent
                </span>
                <button
                  type="button"
                  onClick={() => navigate('engineering')}
                  className="p-gutter-xs bg-white border border-light-outline-variant hover:border-light-secondary rounded-xs flex items-center justify-between cursor-pointer text-left"
                >
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    W-104 · South Wall
                  </span>
                  <span className="font-mono text-mono-sm text-bronze-40">Elena · Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('engineering')}
                  className="p-gutter-xs bg-white border border-light-outline-variant hover:border-light-secondary rounded-xs flex items-center justify-between cursor-pointer text-left"
                >
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    C-202 · Steel Column
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline">David · 4m ago</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('engineering')}
                  className="p-gutter-xs bg-white border border-light-outline-variant hover:border-light-secondary rounded-xs flex items-center justify-between cursor-pointer text-left"
                >
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    ELC-L120 · Track
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline">Priya · 12m ago</span>
                </button>
              </div>
            </section>

            <section className="p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Notifications
                </span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  {unreadCount} UNREAD
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                {notifications.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => toggleNotificationRead(note.id)}
                    className={`p-gutter-sm border rounded-xs text-left transition-colors cursor-pointer ${
                      note.read
                        ? 'bg-white border-light-outline-variant opacity-75'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-label text-label-sm uppercase block ${
                          note.tone === 'bronze'
                            ? 'text-bronze-40'
                            : note.tone === 'primary'
                              ? 'text-light-primary'
                              : 'text-light-outline'
                        }`}
                      >
                        {note.kind}
                      </span>
                      {!note.read && (
                        <span className="font-mono text-mono-sm text-bronze-40">NEW</span>
                      )}
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface text-balance">
                      {note.text}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          </aside>

          <div className="lg:col-span-8 xl:col-span-9 p-gutter-md flex flex-col gap-gutter-lg">
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    REVIEW WORKFLOW
                  </span>
                  <h1 className="font-headline text-headline-sm text-light-on-surface">
                    Change Requests
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-xs">
                  {WORKFLOW_STAGES.map((stage) => {
                    const active = workflowFilter === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => setWorkflowFilter(stage)}
                        className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:border-light-secondary'
                        }`}
                      >
                        {stage === 'All' ? `All (${changeRequests.length})` : stage}
                      </button>
                    );
                  })}
                </div>
              </div>

              {visibleRequests.length === 0 ? (
                <EmptyStatePanel
                  icon="assignment_turned_in"
                  title="No Change Requests in Stage"
                  description={`There are currently no change requests matching "${workflowFilter}".`}
                  actionLabel="Show All Requests"
                  onAction={() => setWorkflowFilter('All')}
                />
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left border-collapse">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          ID
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Submitted Change
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Assigned Reviewer
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Review Status
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                      {visibleRequests.map((cr) => (
                        <tr key={cr.id} className="hover:bg-light-surface-container-low">
                          <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-bronze-40">
                            {cr.id}
                          </td>
                          <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                            {cr.title}
                          </td>
                          <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                            {cr.reviewer}
                          </td>
                          <td className="px-gutter-sm py-gutter-sm">
                            <span className={getStatusBadgeClass(cr.status)}>{cr.status}</span>
                          </td>
                          <td className="px-gutter-sm py-gutter-sm text-right">
                            {cr.status === 'In Review' || cr.status === 'Submitted' || cr.status === 'Clarification Needed' ? (
                              <button
                                type="button"
                                onClick={() => handleApprove(cr.id)}
                                className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                              >
                                Approve
                              </button>
                            ) : cr.status === 'Draft' ? (
                              <button
                                type="button"
                                onClick={() => handleSubmitDraft(cr.id)}
                                className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary text-light-on-surface rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                              >
                                Submit
                              </button>
                            ) : cr.status === 'Approved' || cr.status === 'Implemented' ? (
                              <span className="font-mono text-mono-sm text-success">
                                {cr.status === 'Implemented' ? 'Revision Linked' : 'Signed'}
                              </span>
                            ) : (
                              <span className="font-mono text-mono-sm text-error">Closed</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
              <section className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Task Management
                  </h2>
                  <span className="font-mono text-mono-sm text-light-outline">4 ACTIVE TASKS</span>
                </div>

                <div className="w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Task Title
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Assigned
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Due
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Priority
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                        >
                          Progress
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
                      <tr>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                          Verify south glazing sill thermal break
                        </td>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                          Elena Vance
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          Dec 16
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-error">
                          High
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          75%
                        </td>
                      </tr>
                      <tr>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                          Approve W18x50 anchor bolt layout
                        </td>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                          David Kim
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          Dec 17
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-bronze-40">
                          Medium
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          60%
                        </td>
                      </tr>
                      <tr>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                          Balance DALI-2 lighting Panel LP-1
                        </td>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                          Priya Nair
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          Dec 18
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-bronze-40">
                          Medium
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          40%
                        </td>
                      </tr>
                      <tr>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface">
                          Confirm travertine slab lot #04
                        </td>
                        <td className="px-gutter-sm py-gutter-sm text-light-on-surface-variant">
                          Sofia Laurent
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          Dec 20
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-outline">
                          Low
                        </td>
                        <td className="px-gutter-sm py-gutter-sm font-mono text-mono-sm tabular-nums">
                          100%
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs border-b border-light-outline-variant pb-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Comments &amp; Threads
                  </h2>
                  <span className="font-mono text-mono-sm text-bronze-40">ELEMENT + PROJECT</span>
                </div>

                <div className="flex flex-col gap-gutter-sm">
                  {displayedThreads.map((item) => (
                    <div
                      key={item.id}
                      className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-body text-body-sm text-light-on-surface">
                          {item.author} ·{' '}
                          <span className="font-mono text-mono-sm text-bronze-40">{item.tag}</span>
                        </span>
                        <span className="font-mono text-mono-sm text-light-outline">
                          {item.time}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {item.text}
                      </p>
                      {item.attachment && (
                        <div className="inline-flex items-center gap-gutter-xs px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs w-fit">
                          <span
                            className="material-symbols-outlined text-[14px] text-bronze-40"
                            aria-hidden="true"
                          >
                            attach_file
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface">
                            {item.attachment}
                          </span>
                        </div>
                      )}
                      {item.reply && (
                        <div className="mt-gutter-xs p-gutter-xs bg-white border border-light-outline-variant rounded-xs">
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            <span className="text-light-on-surface">{item.reply.author}</span>{' '}
                            {item.reply.text}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handlePostReply}
                  className="mt-auto pt-gutter-xs flex items-center gap-gutter-xs"
                >
                  <input
                    type="text"
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    placeholder="Reply or tag element (e.g. @W-104)..."
                    aria-label="Reply or tag element"
                    className="flex-1 px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                  />
                  <button
                    type="submit"
                    className="px-gutter-md py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer whitespace-nowrap"
                  >
                    Post
                  </button>
                </form>
              </section>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

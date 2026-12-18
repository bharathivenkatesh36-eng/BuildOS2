import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import { useBuildingStore } from '../../cad/store';
import type { DisciplineId } from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { ApprovalWorkflow } from '../../components/version-control/ApprovalWorkflow';
import { AuditTimeline } from '../../components/version-control/AuditTimeline';
import { BranchManager } from '../../components/version-control/BranchManager';
import { ChangeImpactPanel } from '../../components/version-control/ChangeImpactPanel';
import { ChangeRequestPanel } from '../../components/version-control/ChangeRequestPanel';
import { ComponentDiffViewer } from '../../components/version-control/ComponentDiffViewer';
import { DocumentRevisionList } from '../../components/version-control/DocumentRevisionList';
import { MergeConflictResolver } from '../../components/version-control/MergeConflictResolver';
import { ModelComparison } from '../../components/version-control/ModelComparison';
import { RevisionHistory } from '../../components/version-control/RevisionHistory';
import { useBuildOS } from '../../context/BuildOSContext';
import { diffBuildingModels } from '../../engines/version-control/diffEngine';
import { analyzeChangeImpact } from '../../engines/version-control/impactEngine';
import type { BimRevisionSnapshot } from '../../engines/version-control/types';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import { mapUserRoleToReviewRole } from '../../services/versionControlService';
import {
  subscribeProjectChangeRequests,
  upsertChangeRequestCloud,
  type CloudChangeRequest,
} from '../../services/cloudSyncService';
import type { ScreenRoute } from '../../types/buildos';

type RightPanelTab = 'impact' | 'approval' | 'comments';
type BottomPanelTab = 'crs' | 'conflicts' | 'documents' | 'audit';

export const VersionControlCenter: React.FC = () => {
  const {
    navigate,
    activeProject,
    activeRole,
    user,
    authReady,
    firebaseUser,
    activeCloudProjectId,
  } = useBuildOS();

  const activeBimModel = useBuildingStore(
    (s) => s.modelsByProject[activeProject.id] || s.getActiveModel()
  );
  const setSelectedIds = useBuildingStore((s) => s.setSelectedIds);

  const ensureProjectVC = useVersionControlStore((s) => s.ensureProjectVC);
  const syncWorkingModelFromBIM = useVersionControlStore((s) => s.syncWorkingModelFromBIM);
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);

  const setComparisonSelection = useVersionControlStore((s) => s.setComparisonSelection);
  const setComparisonColors = useVersionControlStore((s) => s.setComparisonColors);
  const createSnapshot = useVersionControlStore((s) => s.createSnapshot);
  const createBranch = useVersionControlStore((s) => s.createBranch);
  const switchBranch = useVersionControlStore((s) => s.switchBranch);
  const renameBranch = useVersionControlStore((s) => s.renameBranch);
  const duplicateBranch = useVersionControlStore((s) => s.duplicateBranch);
  const archiveBranch = useVersionControlStore((s) => s.archiveBranch);
  const transitionIsoState = useVersionControlStore((s) => s.transitionIsoState);
  const requestReview = useVersionControlStore((s) => s.requestReview);
  const submitReviewDecision = useVersionControlStore((s) => s.submitReviewDecision);
  const updateApprovalRules = useVersionControlStore((s) => s.updateApprovalRules);
  const addRevisionComment = useVersionControlStore((s) => s.addRevisionComment);
  const createChangeRequest = useVersionControlStore((s) => s.createChangeRequest);
  const updateChangeRequestStatus = useVersionControlStore((s) => s.updateChangeRequestStatus);
  const addChangeRequestComment = useVersionControlStore((s) => s.addChangeRequestComment);
  const implementChangeRequestAsSnapshot = useVersionControlStore(
    (s) => s.implementChangeRequestAsSnapshot
  );
  const computeMergePreview = useVersionControlStore((s) => s.computeMergePreview);
  const executeMerge = useVersionControlStore((s) => s.executeMerge);
  const restoreRevision = useVersionControlStore((s) => s.restoreRevision);
  const issueDocumentRevision = useVersionControlStore((s) => s.issueDocumentRevision);
  const markNotificationRead = useVersionControlStore((s) => s.markNotificationRead);

  const actorName = user.name || 'Elena Vance, AIA';
  const reviewRole = mapUserRoleToReviewRole(activeRole);
  const isReadOnly = activeRole === 'Reviewer' || activeRole === 'Customer';

  useEffect(() => {
    const st = ensureProjectVC(activeProject.id, activeBimModel, actorName);
    if (st && activeBimModel) {
      syncWorkingModelFromBIM(activeProject.id, activeBimModel, actorName, reviewRole);
    }
  }, [
    activeProject.id,
    activeBimModel,
    actorName,
    reviewRole,
    ensureProjectVC,
    syncWorkingModelFromBIM,
  ]);

  const [rightTab, setRightTab] = useState<RightPanelTab>('impact');
  const [bottomTab, setBottomTab] = useState<BottomPanelTab>('crs');
  const [disciplineFilter, setDisciplineFilter] = useState<'All' | DisciplineId>('All');
  const [componentOnly, setComponentOnly] = useState(false);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number } | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [vcNotice, setVcNotice] = useState<string | null>(null);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);

  const [mergeSourceBranchId, setMergeSourceBranchId] = useState<string | undefined>(undefined);
  const [mergeTargetBranchId, setMergeTargetBranchId] = useState<string | undefined>(undefined);

  const [restoreCandidate, setRestoreCandidate] = useState<BimRevisionSnapshot | null>(null);
  const [restoreReason, setRestoreReason] = useState('');
  const [cloudChangeRequests, setCloudChangeRequests] = useState<CloudChangeRequest[]>([]);

  const isCloudLive = Boolean(authReady && firebaseUser && firebaseUser.emailVerified && activeCloudProjectId);

  useEffect(() => {
    if (!isCloudLive || !activeCloudProjectId) {
      setCloudChangeRequests([]);
      return;
    }
    const unsub = subscribeProjectChangeRequests(activeCloudProjectId, (items) => {
      setCloudChangeRequests(items);
    });
    return () => unsub();
  }, [isCloudLive, activeCloudProjectId]);

  const activeBranch = useMemo(() => {
    if (!vcState) return null;
    return vcState.branches.find((b) => b.id === vcState.activeBranchId) || vcState.branches[0];
  }, [vcState]);

  const baseRevision = useMemo(() => {
    if (!vcState) return null;
    return (
      vcState.revisions.find((r) => r.id === vcState.selectedBaseRevisionId) ||
      vcState.revisions[vcState.revisions.length - 1] ||
      vcState.revisions[0]
    );
  }, [vcState]);

  const targetRevision = useMemo(() => {
    if (!vcState) return null;
    return (
      vcState.revisions.find((r) => r.id === vcState.selectedTargetRevisionId) ||
      vcState.revisions[0]
    );
  }, [vcState]);

  const diff = useMemo(() => {
    if (!baseRevision || !targetRevision) return null;
    return diffBuildingModels(baseRevision.model, targetRevision.model, {
      baseRevisionId: baseRevision.id,
      targetRevisionId: targetRevision.id,
      baseLabel: baseRevision.revisionLabel,
      targetLabel: targetRevision.revisionLabel,
    });
  }, [baseRevision, targetRevision]);

  const impact = useMemo(() => {
    if (!baseRevision || !targetRevision || !diff || !vcState) return null;
    return analyzeChangeImpact(
      baseRevision.model,
      targetRevision.model,
      diff,
      vcState.documents
    );
  }, [baseRevision, targetRevision, diff, vcState]);

  const restorePreview = useMemo(() => {
    if (!restoreCandidate || !activeBranch || !vcState) return null;
    const restoreDiff = diffBuildingModels(activeBranch.workingModel, restoreCandidate.model, {
      baseLabel: `Current (${activeBranch.name})`,
      targetLabel: restoreCandidate.revisionLabel,
    });
    const restoreImpact = analyzeChangeImpact(
      activeBranch.workingModel,
      restoreCandidate.model,
      restoreDiff,
      vcState.documents
    );
    return { diff: restoreDiff, impact: restoreImpact };
  }, [restoreCandidate, activeBranch, vcState]);

  if (!vcState || !activeBranch || !baseRevision || !targetRevision || !diff || !impact) {
    return (
      <AppShell>
        <div className="p-gutter-lg font-body text-charcoal">
          Initializing canonical BIM version control repository...
        </div>
      </AppShell>
    );
  }

  const unreadVcNotifs = vcState.notifications.filter((n) => !n.read);
  const outdatedDocsCount = vcState.documents.filter(
    (d) => d.superseded || Boolean(d.metadataMismatch)
  ).length;
  const openCrsCount = vcState.changeRequests.filter(
    (c) => c.status !== 'Approved' && c.status !== 'Implemented' && c.status !== 'Rejected'
  ).length;
  const pendingReviewsCount = vcState.reviews.filter((r) => r.status === 'Pending Review').length;

  function triggerFocus(id: string) {
    setSelectedComponentId(id);
    setFocusRequest((prev) => ({ id, seq: (prev?.seq || 0) + 1 }));
  }

  function handleOpenInWorkspace(route: ScreenRoute, componentId: string) {
    setSelectedIds([componentId]);
    navigate(route);
  }

  function handlePostComment(e: FormEvent) {
    e.preventDefault();
    const val = commentInput.trim();
    if (!val || !targetRevision) return;
    addRevisionComment(
      activeProject.id,
      targetRevision.id,
      actorName,
      reviewRole,
      val,
      selectedComponentId || undefined
    );
    setCommentInput('');
  }

  return (
    <AppShell>
      <div className="p-gutter-md lg:p-gutter-lg space-y-gutter-md bg-soft-stone min-h-full">
        {/* Top Command Header */}
        <section className="bg-deep-navy text-warm-ivory border border-navy-20 rounded-xs px-gutter-md py-gutter-sm lg:px-gutter-lg lg:py-gutter-md flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-bronze-80">
              <span className="w-3.5 h-px bg-muted-bronze shrink-0" />
              <span>{activeProject.name}</span>
              <span className="text-warm-ivory/40">·</span>
              <span>Branch: {activeBranch.name}</span>
              <span className="text-warm-ivory/40">·</span>
              <span className="px-1.5 py-0.5 bg-navy-20 border border-muted-bronze/50 rounded-xs text-warm-ivory">
                ISO 19650: {activeBranch.isoState}
              </span>
            </div>
            <h1 className="font-headline text-headline-md text-white mt-1">
              BIM Version Control &amp; Change Management
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* VC Notifications Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifPopoverOpen((v) => !v)}
                className="px-2.5 py-1.5 bg-navy-20 border border-navy-20 hover:border-muted-bronze rounded-xs font-mono text-[10px] uppercase text-warm-ivory cursor-pointer inline-flex items-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[14px] text-bronze-80">notifications_active</span>
                Alerts ({unreadVcNotifs.length})
              </button>
              {notifPopoverOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-80 bg-white border border-light-outline-variant rounded-xs shadow-2xl z-40 text-deep-navy">
                  <div className="px-3 py-2 border-b border-light-outline-variant bg-ivory-95/60 font-mono text-[10px] uppercase text-deep-navy flex justify-between">
                    <span>Revision &amp; Governance Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifPopoverOpen(false)}
                      className="text-charcoal/70 hover:text-deep-navy cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="divide-y divide-light-outline-variant max-h-64 overflow-y-auto arch-scroll">
                    {vcState.notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-2.5 ${n.read ? 'bg-white' : 'bg-ivory-95/70'}`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="font-semibold text-deep-navy">{n.title}</span>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => markNotificationRead(activeProject.id, n.id)}
                              className="text-bronze-40 underline cursor-pointer"
                            >
                              Mark Read
                            </button>
                          )}
                        </div>
                        <p className="font-body text-[12px] text-charcoal/85 mt-0.5">{n.detail}</p>
                        <div className="mt-1 flex items-center justify-between font-mono text-[10px]">
                          <span className="text-charcoal/70">By {n.actor}</span>
                          {n.targetTab && n.targetTab !== 'compare' && n.targetTab !== 'reviews' && (
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(activeProject.id, n.id);
                                setBottomTab(n.targetTab as BottomPanelTab);
                                setNotifPopoverOpen(false);
                              }}
                              className="text-deep-navy underline cursor-pointer"
                            >
                              {n.nextAction}
                            </button>
                          )}
                          {n.targetTab === 'reviews' && (
                            <button
                              type="button"
                              onClick={() => {
                                markNotificationRead(activeProject.id, n.id);
                                setRightTab('approval');
                                setNotifPopoverOpen(false);
                              }}
                              className="text-deep-navy underline cursor-pointer"
                            >
                              {n.nextAction}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {!isReadOnly && (
              <button
                type="button"
                onClick={() => {
                  const snap = createSnapshot(activeProject.id, {
                    name: `${activeBranch.name} Checkpoint`,
                    description: 'Manual snapshot captured from Version Control Center.',
                    kind: 'manual',
                    author: actorName,
                    authorRole: reviewRole,
                    isoState: activeBranch.isoState === 'PUBLISHED' ? 'SHARED' : activeBranch.isoState,
                  });
                  setVcNotice(`Captured ${snap.revisionLabel} on ${activeBranch.name}.`);
                }}
                className="px-3 py-1.5 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase font-semibold hover:bg-bronze-80 cursor-pointer transition-colors"
              >
                + Capture Snapshot
              </button>
            )}

            <button
              type="button"
              onClick={() => setBottomTab('conflicts')}
              className="px-3 py-1.5 bg-navy-20 border border-muted-bronze/60 text-warm-ivory rounded-xs font-mono text-[10px] uppercase hover:bg-navy-10 cursor-pointer transition-colors"
            >
              Merge / Conflicts
            </button>
          </div>
        </section>

        {vcNotice && (
          <div className="px-3 py-2 bg-ivory-95 border border-muted-bronze rounded-xs flex items-center justify-between font-mono text-[11px] text-deep-navy">
            <span>{vcNotice}</span>
            <button
              type="button"
              onClick={() => setVcNotice(null)}
              className="text-bronze-30 underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main 3-Column BIM Version Control Workspace */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
          {/* LEFT PANEL: Branches & Revision Timeline (Sticky) */}
          <aside className="lg:col-span-3 bg-white border border-light-outline-variant rounded-xs p-3.5 space-y-4 lg:sticky lg:top-[68px] lg:self-start lg:max-h-[calc(100vh-84px)] lg:overflow-y-auto arch-scroll">
            <BranchManager
              branches={vcState.branches}
              revisions={vcState.revisions}
              activeBranchId={vcState.activeBranchId}
              isReadOnly={isReadOnly}
              onSwitchBranch={(bid) => {
                const res = switchBranch(activeProject.id, bid, actorName, reviewRole);
                if (!res.ok) {
                  setVcNotice(res.error || 'Could not switch branch.');
                } else {
                  const targetB = vcState.branches.find((b) => b.id === bid);
                  setVcNotice(
                    `Switched shared 2D/3D workspace to branch "${targetB?.name || bid}".`
                  );
                }
              }}
              onCreateBranch={(name, description, fromBranchId, switchImmediately) => {
                const br = createBranch(activeProject.id, {
                  name,
                  description,
                  fromBranchId,
                  author: actorName,
                  authorRole: reviewRole,
                  switchImmediately,
                });
                if (br) {
                  setVcNotice(
                    `Created branch "${br.name}"${switchImmediately ? ' and activated working model' : ''}.`
                  );
                }
              }}
              onRenameBranch={(bid, nextName) =>
                renameBranch(activeProject.id, bid, nextName, actorName, reviewRole)
              }
              onDuplicateBranch={(bid) => {
                const orig = vcState.branches.find((b) => b.id === bid);
                const dup = duplicateBranch(
                  activeProject.id,
                  bid,
                  `${orig?.name || 'Branch'} (Copy)`,
                  actorName
                );
                if (dup) setVcNotice(`Duplicated branch as "${dup.name}".`);
              }}
              onArchiveBranch={(bid, archived) => {
                const res = archiveBranch(activeProject.id, bid, archived, actorName, reviewRole);
                if (!res.ok) setVcNotice(res.error || 'Archive action blocked.');
              }}
              onOpenMerge={(srcId, tgtId) => {
                setMergeSourceBranchId(srcId);
                setMergeTargetBranchId(tgtId);
                setBottomTab('conflicts');
              }}
            />

            <div className="border-t border-light-outline-variant pt-3">
              <RevisionHistory
                revisions={vcState.revisions}
                branches={vcState.branches}
                activeBranchId={vcState.activeBranchId}
                baseRevisionId={baseRevision.id}
                targetRevisionId={targetRevision.id}
                isReadOnly={isReadOnly}
                onSelectComparePair={(bId, tId) =>
                  setComparisonSelection(activeProject.id, bId, tId)
                }
                onCreateSnapshot={(opts) => {
                  const snap = createSnapshot(activeProject.id, {
                    ...opts,
                    author: actorName,
                    authorRole: reviewRole,
                  });
                  setVcNotice(`Created ${snap.revisionLabel} (${snap.name}).`);
                }}
                onOpenRestoreModal={(rev) => {
                  setRestoreCandidate(rev);
                  setRestoreReason(`Restore ${activeBranch.name} to ${rev.revisionLabel}`);
                }}
              />
            </div>
          </aside>

          {/* CENTER PANEL: Real 2D/3D Geometry Comparison + Component Diff */}
          <div className="lg:col-span-6 space-y-gutter-md min-w-0">
            {/* Quick Baseline / Target Compare Selector Bar */}
            <div className="bg-white border border-light-outline-variant rounded-xs px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <label className="text-charcoal/80 inline-flex items-center gap-1.5">
                  <span className="uppercase text-[10px] text-bronze-40">Base A</span>
                  <select
                    value={baseRevision.id}
                    onChange={(e) =>
                      setComparisonSelection(activeProject.id, e.target.value, targetRevision.id)
                    }
                    className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs text-deep-navy focus:outline-none focus:border-deep-navy"
                  >
                    {vcState.revisions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.revisionLabel} · {r.name}
                      </option>
                    ))}
                  </select>
                </label>

                <span className="text-bronze-40 uppercase text-[10px]">vs</span>

                <label className="text-charcoal/80 inline-flex items-center gap-1.5">
                  <span className="uppercase text-[10px] text-bronze-40">Target B</span>
                  <select
                    value={targetRevision.id}
                    onChange={(e) =>
                      setComparisonSelection(activeProject.id, baseRevision.id, e.target.value)
                    }
                    className="px-2 py-1 bg-ivory-95 border border-muted-bronze rounded-xs text-deep-navy font-semibold focus:outline-none"
                  >
                    {vcState.revisions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.revisionLabel} · {r.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <span className="font-mono text-[10px] uppercase text-bronze-40 tabular-nums">
                {diff.summary.totalChanges} Deltas · {diff.summary.disciplinesAffected.length} Disciplines
              </span>
            </div>

            <ModelComparison
              baseRevision={baseRevision}
              targetRevision={targetRevision}
              diff={diff}
              colors={vcState.comparisonColors}
              onUpdateColors={(patch) => setComparisonColors(activeProject.id, patch)}
              selectedComponentId={selectedComponentId}
              onSelectComponent={setSelectedComponentId}
              focusElementRequest={focusRequest}
              onFocusElement={triggerFocus}
              disciplineFilter={disciplineFilter}
              onDisciplineFilterChange={setDisciplineFilter}
              componentOnly={componentOnly}
              onComponentOnlyChange={setComponentOnly}
            />

            <ComponentDiffViewer
              diff={diff}
              colors={vcState.comparisonColors}
              disciplineFilter={disciplineFilter}
              selectedComponentId={selectedComponentId}
              onSelectComponent={setSelectedComponentId}
              onFocusComponent3D={triggerFocus}
              onOpenInWorkspace={handleOpenInWorkspace}
            />
          </div>

          {/* RIGHT PANEL: Impact Analysis, ISO 19650 Approval Workflow & Review Comments */}
          <aside className="lg:col-span-3 bg-white border border-light-outline-variant rounded-xs overflow-hidden flex flex-col lg:sticky lg:top-[68px] lg:self-start lg:max-h-[calc(100vh-84px)]">
            <div className="grid grid-cols-3 border-b border-light-outline-variant bg-ivory-95/50 shrink-0">
              {(
                [
                  { id: 'impact', label: 'Impact' },
                  { id: 'approval', label: 'Sign-Off' },
                  { id: 'comments', label: `Notes (${targetRevision.comments.length})` },
                ] as Array<{ id: RightPanelTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`py-2.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                    rightTab === tab.id
                      ? 'bg-white text-deep-navy font-semibold border-b-2 border-muted-bronze'
                      : 'text-charcoal/70 hover:text-deep-navy'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-3.5 overflow-y-auto flex-1 arch-scroll">
              {rightTab === 'impact' && (
                <ChangeImpactPanel
                  impact={impact}
                  diff={diff}
                  targetModel={targetRevision.model}
                  onSelectComponent={triggerFocus}
                  onOpenClashDetection={() => navigate('clash-detection')}
                />
              )}

              {rightTab === 'approval' && (
                <ApprovalWorkflow
                  targetRevision={targetRevision}
                  requiredRoles={impact.requiredReviewRoles}
                  reviews={vcState.reviews}
                  rules={vcState.approvalRules}
                  currentUserName={actorName}
                  currentReviewRole={reviewRole}
                  isReadOnly={isReadOnly}
                  onTransitionIsoState={(revId, st) =>
                    transitionIsoState(activeProject.id, revId, st, actorName, reviewRole)
                  }
                  onRequestReview={(revId, targetState, reviewers) =>
                    requestReview(
                      activeProject.id,
                      revId,
                      targetState,
                      reviewers,
                      actorName,
                      reviewRole
                    )
                  }
                  onSubmitDecision={(rwId, decId, st, cmt) =>
                    submitReviewDecision(
                      activeProject.id,
                      rwId,
                      decId,
                      st,
                      cmt,
                      actorName,
                      reviewRole
                    )
                  }
                  onUpdateRules={(patch) => updateApprovalRules(activeProject.id, patch)}
                />
              )}

              {rightTab === 'comments' && (
                <div className="space-y-3">
                  <div className="space-y-2">
                    {targetRevision.comments.length === 0 ? (
                      <p className="font-body text-body-sm text-charcoal/70">
                        No engineering review notes on {targetRevision.revisionLabel} yet.
                      </p>
                    ) : (
                      targetRevision.comments.map((cmt) => (
                        <div
                          key={cmt.id}
                          className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <span className="font-semibold text-deep-navy">
                              {cmt.author} · {cmt.role}
                            </span>
                            <span className="text-charcoal/65">
                              {new Date(cmt.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="font-body text-body-sm text-charcoal mt-1">{cmt.text}</p>
                          {cmt.linkedComponentId && (
                            <button
                              type="button"
                              onClick={() => triggerFocus(cmt.linkedComponentId!)}
                              className="mt-1 font-mono text-[10px] text-bronze-40 underline cursor-pointer"
                            >
                              Focus #{cmt.linkedComponentId}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handlePostComment} className="space-y-2 pt-2 border-t border-light-outline-variant">
                    <textarea
                      rows={3}
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder={`Add revision comment${selectedComponentId ? ` (tagged #${selectedComponentId})` : ''}...`}
                      className="w-full p-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy resize-none"
                    />
                    <button
                      type="submit"
                      className="w-full py-1.5 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                    >
                      Post Revision Note
                    </button>
                  </form>
                </div>
              )}
            </div>
          </aside>
        </section>

        {/* BOTTOM DASHBOARD: Real Telemetry Strip + Governance Workspaces */}
        <section className="bg-white border border-light-outline-variant rounded-xs overflow-hidden">
          {/* Genuine Telemetry Strip (Strictly Derived from Real Revision & Diff Data) */}
          <div className="grid grid-cols-2 md:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-light-outline-variant border-b border-light-outline-variant bg-ivory-95/40">
            <div className="p-3">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Total Revisions
              </span>
              <span className="font-mono text-[16px] font-semibold text-deep-navy tabular-nums">
                {vcState.revisions.length}
              </span>
            </div>
            <div className="p-3">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Active Branches
              </span>
              <span className="font-mono text-[16px] font-semibold text-deep-navy tabular-nums">
                {vcState.branches.filter((b) => !b.archived).length}
              </span>
            </div>
            <div className="p-3">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Active Diff Deltas
              </span>
              <span className="font-mono text-[16px] font-semibold text-deep-navy tabular-nums">
                {diff.summary.totalChanges}
              </span>
            </div>
            <div className="p-3">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Pending Reviews
              </span>
              <span className="font-mono text-[16px] font-semibold text-bronze-30 tabular-nums">
                {pendingReviewsCount}
              </span>
            </div>
            <div className="p-3">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Open Change Requests
              </span>
              <span className="font-mono text-[16px] font-semibold text-deep-navy tabular-nums">
                {openCrsCount}
              </span>
            </div>
            <div className="p-3">
              <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                Flagged Documents
              </span>
              <span
                className={`font-mono text-[16px] font-semibold tabular-nums ${
                  outdatedDocsCount > 0 ? 'text-warning' : 'text-success'
                }`}
              >
                {outdatedDocsCount} / {vcState.documents.length}
              </span>
            </div>
          </div>

          {/* Bottom Workspace Tabs */}
          <div className="px-3 pt-2 border-b border-light-outline-variant bg-ivory-95/50 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'crs', label: `Change Requests (${vcState.changeRequests.length})` },
                { id: 'conflicts', label: '3-Way Merge & Conflicts' },
                { id: 'documents', label: `Drawing & Doc Control (${vcState.documents.length})` },
                { id: 'audit', label: `Audit Trail (${vcState.auditTrail.length})` },
              ] as Array<{ id: BottomPanelTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBottomTab(tab.id)}
                className={`px-3 py-1.5 rounded-t-xs font-mono text-[11px] uppercase cursor-pointer ${
                  bottomTab === tab.id
                    ? 'bg-white border border-b-0 border-light-outline-variant text-deep-navy font-semibold'
                    : 'text-charcoal/75 hover:text-deep-navy'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-gutter-md">
            {bottomTab === 'crs' && (
              <ChangeRequestPanel
                changeRequests={vcState.changeRequests.map((cr) => {
                  const cloudMatch = cloudChangeRequests.find((c) => c.id === cr.id);
                  return cloudMatch ? { ...cr, status: cloudMatch.status } : cr;
                })}
                branches={vcState.branches}
                activeBranchId={vcState.activeBranchId}
                currentUserName={actorName}
                currentReviewRole={reviewRole}
                isReadOnly={isReadOnly}
                onCreateCR={(payload) => {
                  const created = createChangeRequest(activeProject.id, payload);
                  if (isCloudLive && activeCloudProjectId && firebaseUser && created) {
                    void upsertChangeRequestCloud(activeCloudProjectId, firebaseUser.uid, {
                      id: created.id,
                      authorName: actorName,
                      title: created.title,
                      assignedReviewer: created.assignedReviewer,
                      status: created.status,
                      discipline: created.affectedDisciplines?.[0],
                      summary: created.description,
                    }).catch(() => {});
                  }
                }}
                onUpdateStatus={(crId, st, note) => {
                  updateChangeRequestStatus(
                    activeProject.id,
                    crId,
                    st,
                    actorName,
                    reviewRole,
                    note
                  );
                  const cr = vcState.changeRequests.find((c) => c.id === crId);
                  if (isCloudLive && activeCloudProjectId && firebaseUser && cr) {
                    void upsertChangeRequestCloud(activeCloudProjectId, firebaseUser.uid, {
                      id: cr.id,
                      authorName: actorName,
                      title: cr.title,
                      assignedReviewer: cr.assignedReviewer,
                      status: st,
                      summary: note || cr.description,
                    }).catch(() => {});
                  }
                }}
                onAddComment={(crId, text) =>
                  addChangeRequestComment(activeProject.id, crId, actorName, reviewRole, text)
                }
                onImplementCR={(crId) => {
                  const snap = implementChangeRequestAsSnapshot(
                    activeProject.id,
                    crId,
                    actorName,
                    reviewRole
                  );
                  if (snap) {
                    setVcNotice(
                      `Created ${snap.revisionLabel} from approved Change Request ${crId}.`
                    );
                  }
                }}
              />
            )}

            {bottomTab === 'conflicts' && (
              <MergeConflictResolver
                branches={vcState.branches}
                initialSourceBranchId={mergeSourceBranchId}
                initialTargetBranchId={mergeTargetBranchId}
                isReadOnly={isReadOnly}
                computePreview={(srcId, tgtId, res) =>
                  computeMergePreview(activeProject.id, srcId, tgtId, res)
                }
                onExecuteMerge={(srcId, tgtId, res) =>
                  executeMerge(activeProject.id, srcId, tgtId, res, actorName, reviewRole)
                }
              />
            )}

            {bottomTab === 'documents' && (
              <DocumentRevisionList
                documents={vcState.documents}
                activeHeadRevision={targetRevision}
                isReadOnly={isReadOnly}
                onIssueDocument={(docId, revId, approved) =>
                  issueDocumentRevision(
                    activeProject.id,
                    docId,
                    revId,
                    actorName,
                    reviewRole,
                    approved
                  )
                }
              />
            )}

            {bottomTab === 'audit' && (
              <AuditTimeline events={vcState.auditTrail} branches={vcState.branches} />
            )}
          </div>
        </section>

        {/* Non-Destructive Restore & Rollback Preview Modal */}
        {restoreCandidate && restorePreview && (
          <div
            className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white border border-light-outline-variant rounded-sm max-w-xl w-full p-gutter-lg shadow-2xl space-y-3">
              <div className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-2">
                <div>
                  <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                    Non-Destructive Rollback Preview
                  </span>
                  <h3 className="font-headline text-headline-sm text-deep-navy">
                    Restore {activeBranch.name} to {restoreCandidate.revisionLabel}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRestoreCandidate(null)}
                  className="text-charcoal/70 hover:text-deep-navy cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              <p className="font-body text-body-sm text-charcoal">
                Restoring creates a <strong>new revision</strong> containing the geometry from{' '}
                <strong>{restoreCandidate.revisionLabel}</strong> ({restoreCandidate.name}). Newer
                revisions remain intact in the timeline.
              </p>

              <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-[10px] uppercase text-bronze-40 block">Impacted Items</span>
                  <span className="font-semibold text-deep-navy tabular-nums">
                    {restorePreview.diff.componentChanges.length} Components
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-[10px] uppercase text-bronze-40 block">Post-Restore Clashes</span>
                  <span className="font-semibold text-deep-navy tabular-nums">
                    {restorePreview.impact.clashDelta.afterTotal} Active
                  </span>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="text-[10px] uppercase text-bronze-40 block">Docs Affected</span>
                  <span className="font-semibold text-deep-navy tabular-nums">
                    {restorePreview.impact.affectedDocumentIds.length} Sheets
                  </span>
                </div>
              </div>

              {restorePreview.diff.componentChanges.length > 0 && (
                <div className="max-h-36 overflow-y-auto border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant bg-soft-stone/50">
                  {restorePreview.diff.componentChanges.slice(0, 8).map((c) => (
                    <div key={c.id} className="px-2.5 py-1.5 font-mono text-[10px] text-deep-navy">
                      <span className="uppercase text-bronze-40">{c.changeKind}</span> · {c.code} (
                      {c.name})
                    </div>
                  ))}
                </div>
              )}

              <label className="block font-mono text-[10px] uppercase text-bronze-30">
                Rollback Audit Reason
                <input
                  type="text"
                  value={restoreReason}
                  onChange={(e) => setRestoreReason(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setRestoreCandidate(null)}
                  className="px-3 py-1.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const snap = restoreRevision(
                      activeProject.id,
                      restoreCandidate.id,
                      actorName,
                      reviewRole,
                      restoreReason
                    );
                    if (snap) {
                      setVcNotice(
                        `Created ${snap.revisionLabel} restoring state from ${restoreCandidate.revisionLabel} without erasing history.`
                      );
                    }
                    setRestoreCandidate(null);
                  }}
                  className="px-3 py-1.5 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                >
                  Confirm &amp; Create Restore Revision
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
};

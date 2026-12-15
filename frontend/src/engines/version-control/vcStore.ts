import { create } from 'zustand';
import { runGeometricClashDetection } from '../../cad/clashEngine';
import { useBuildingStore } from '../../cad/store';
import type { CanonicalBuildingModel, DisciplineId } from '../../cad/types';
import {
  createInitialProjectVCState,
  isValidIsoTransition,
  versionControlService,
} from '../../services/versionControlService';
import { diffBuildingModels } from './diffEngine';
import { analyzeChangeImpact } from './impactEngine';
import { computeThreeWayMergePreview } from './mergeEngine';
import type {
  ApprovalRuleConfig,
  ApprovalStatus,
  ApprovalWorkflowRecord,
  AuditEvent,
  BimRevisionSnapshot,
  ChangeRequestRecord,
  ChangeRequestStatus,
  ComparisonColorConfig,
  ConflictResolutionStrategy,
  DesignBranch,
  DocumentRevisionRecord,
  Iso19650State,
  MergePreviewResult,
  ProjectVersionControlState,
  ReviewerDecision,
  ReviewRole,
  SnapshotKind,
  VersionControlNotification,
} from './types';

function cloneModel(m: CanonicalBuildingModel): CanonicalBuildingModel {
  return JSON.parse(JSON.stringify(m)) as CanonicalBuildingModel;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

function refreshDocumentStaleness(
  docs: DocumentRevisionRecord[],
  latestRevision: BimRevisionSnapshot | undefined,
  diffAgainstRev?: { revisionId: string; affectedDisciplines: DisciplineId[] }
): DocumentRevisionRecord[] {
  if (!latestRevision) return docs;
  return docs.map((doc) => {
    if (doc.linkedRevisionId === latestRevision.id) {
      return doc;
    }
    const impacted =
      !diffAgainstRev ||
      diffAgainstRev.affectedDisciplines.includes(doc.discipline) ||
      doc.category === 'Material Schedule' ||
      doc.category === 'Quantity Schedule';
    if (impacted && doc.linkedRevisionNumber < latestRevision.revisionNumber) {
      return {
        ...doc,
        superseded: true,
        supersededReason: `Linked to REV ${doc.linkedRevisionNumber}; active design moved to ${latestRevision.revisionLabel}.`,
      };
    }
    return doc;
  });
}

interface VersionControlStore {
  statesByProject: Record<string, ProjectVersionControlState>;

  ensureProjectVC: (
    projectId: string,
    activeModel: CanonicalBuildingModel,
    defaultAuthor?: string
  ) => ProjectVersionControlState;
  getProjectVC: (projectId: string) => ProjectVersionControlState | null;
  syncWorkingModelFromBIM: (
    projectId: string,
    liveModel: CanonicalBuildingModel,
    actor?: string,
    actorRole?: string
  ) => void;

  setComparisonSelection: (
    projectId: string,
    baseRevisionId: string,
    targetRevisionId: string
  ) => void;
  setComparisonColors: (projectId: string, patch: Partial<ComparisonColorConfig>) => void;

  createSnapshot: (
    projectId: string,
    opts: {
      name: string;
      description: string;
      kind: SnapshotKind;
      author: string;
      authorRole: ReviewRole;
      isoState?: Iso19650State;
      linkedChangeRequestId?: string;
      modelOverride?: CanonicalBuildingModel;
    }
  ) => BimRevisionSnapshot;

  createBranch: (
    projectId: string,
    opts: {
      name: string;
      description: string;
      fromBranchId?: string;
      fromRevisionId?: string;
      author: string;
      authorRole?: ReviewRole;
      switchImmediately?: boolean;
    }
  ) => DesignBranch | null;
  switchBranch: (
    projectId: string,
    branchId: string,
    actor?: string,
    actorRole?: string
  ) => { ok: boolean; error?: string };
  renameBranch: (
    projectId: string,
    branchId: string,
    newName: string,
    actor?: string,
    actorRole?: string
  ) => void;
  duplicateBranch: (
    projectId: string,
    branchId: string,
    newName: string,
    author: string
  ) => DesignBranch | null;
  archiveBranch: (
    projectId: string,
    branchId: string,
    archived: boolean,
    actor?: string,
    actorRole?: string
  ) => { ok: boolean; error?: string };

  transitionIsoState: (
    projectId: string,
    revisionId: string,
    targetState: Iso19650State,
    actor: string,
    actorRole: ReviewRole
  ) => { ok: boolean; reason?: string };

  requestReview: (
    projectId: string,
    revisionId: string,
    targetIsoState: Iso19650State,
    reviewers: Array<{ role: ReviewRole; reviewerName: string; deadline: string }>,
    actor: string,
    actorRole: ReviewRole
  ) => ApprovalWorkflowRecord;
  submitReviewDecision: (
    projectId: string,
    reviewId: string,
    decisionId: string,
    status: ReviewerDecision['status'],
    comment: string,
    actor: string,
    actorRole: ReviewRole
  ) => void;
  updateApprovalRules: (projectId: string, patch: Partial<ApprovalRuleConfig>) => void;
  addRevisionComment: (
    projectId: string,
    revisionId: string,
    author: string,
    role: string,
    text: string,
    linkedComponentId?: string
  ) => void;

  createChangeRequest: (
    projectId: string,
    payload: Omit<ChangeRequestRecord, 'id' | 'createdAt' | 'updatedAt' | 'comments'>
  ) => ChangeRequestRecord;
  updateChangeRequestStatus: (
    projectId: string,
    crId: string,
    status: ChangeRequestStatus,
    actor: string,
    actorRole: string,
    note?: string
  ) => void;
  addChangeRequestComment: (
    projectId: string,
    crId: string,
    author: string,
    role: string,
    text: string
  ) => void;
  implementChangeRequestAsSnapshot: (
    projectId: string,
    crId: string,
    actor: string,
    actorRole: ReviewRole
  ) => BimRevisionSnapshot | null;

  computeMergePreview: (
    projectId: string,
    sourceBranchId: string,
    targetBranchId: string,
    resolutions?: Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >
  ) => MergePreviewResult | null;
  executeMerge: (
    projectId: string,
    sourceBranchId: string,
    targetBranchId: string,
    resolutions: Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >,
    actor: string,
    actorRole: ReviewRole
  ) => { ok: boolean; error?: string; mergeRevision?: BimRevisionSnapshot };

  restoreRevision: (
    projectId: string,
    revisionId: string,
    actor: string,
    actorRole: ReviewRole,
    reason?: string
  ) => BimRevisionSnapshot | null;

  issueDocumentRevision: (
    projectId: string,
    docId: string,
    linkedRevisionId: string,
    actor: string,
    actorRole: string,
    approved?: boolean
  ) => void;

  markNotificationRead: (projectId: string, notifId: string) => void;
}

export const useVersionControlStore = create<VersionControlStore>((set, get) => {
  const commitVC = (
    projectId: string,
    updater: (prev: ProjectVersionControlState) => ProjectVersionControlState
  ): ProjectVersionControlState => {
    const curr = get().statesByProject[projectId];
    const next = updater(curr);
    set((s) => ({
      statesByProject: {
        ...s.statesByProject,
        [projectId]: next,
      },
    }));
    versionControlService.saveProjectState(next);
    return next;
  };

  return {
    statesByProject: {},

    ensureProjectVC: (projectId, activeModel, defaultAuthor = 'Elena Vance, AIA') => {
      const existing = get().statesByProject[projectId];
      if (existing) return existing;

      const loaded = versionControlService.loadProjectState(projectId);
      const initial =
        loaded && loaded.branches.length > 0 && loaded.revisions.length > 0
          ? loaded
          : createInitialProjectVCState(projectId, activeModel, defaultAuthor);

      set((s) => ({
        statesByProject: {
          ...s.statesByProject,
          [projectId]: initial,
        },
      }));
      versionControlService.saveProjectState(initial);
      return initial;
    },

    getProjectVC: (projectId) => get().statesByProject[projectId] || null,

    syncWorkingModelFromBIM: (projectId, liveModel, actor = 'Studio Editor', actorRole = 'Architect') => {
      const curr = get().statesByProject[projectId];
      if (!curr) return;
      const activeBranch = curr.branches.find((b) => b.id === curr.activeBranchId);
      if (!activeBranch) return;
      if (
        activeBranch.workingModel.revision === liveModel.revision &&
        activeBranch.workingModel.updatedAt === liveModel.updatedAt
      ) {
        return;
      }

      const headRev = curr.revisions.find((r) => r.id === activeBranch.headRevisionId);
      const diffSinceHead = headRev
        ? diffBuildingModels(headRev.model, liveModel)
        : null;

      // Capture automatic snapshot if 3+ components changed since last branch head
      let nextRevisions = curr.revisions;
      let nextHeadId = activeBranch.headRevisionId;
      let nextAudit = curr.auditTrail;
      let nextDocs = curr.documents;

      if (diffSinceHead && diffSinceHead.summary.totalChanges >= 3) {
        const autoRevId = uid('REV-AUTO');
        const autoSnap: BimRevisionSnapshot = {
          id: autoRevId,
          revisionNumber: liveModel.revision,
          revisionLabel: `AUTO-${liveModel.revision}`,
          name: `Auto Checkpoint · ${diffSinceHead.componentChanges[0]?.code || 'Model Edit'}`,
          branchId: activeBranch.id,
          parentId: activeBranch.headRevisionId,
          snapshotKind: 'auto',
          author: actor,
          authorRole: actorRole as ReviewRole,
          createdAt: new Date().toISOString(),
          description: `Automatic snapshot after ${diffSinceHead.summary.totalChanges} changes across ${diffSinceHead.summary.disciplinesAffected.join(', ') || 'Architecture'}.`,
          isoState: 'WIP',
          approvalStatus: 'Not Requested',
          changedComponentIds: diffSinceHead.componentChanges.map((c) => c.id),
          affectedDisciplines: diffSinceHead.summary.disciplinesAffected,
          associatedDocumentIds: [],
          model: cloneModel(liveModel),
          comments: [],
        };
        nextRevisions = [autoSnap, ...curr.revisions];
        nextHeadId = autoRevId;
        nextDocs = refreshDocumentStaleness(curr.documents, autoSnap, {
          revisionId: autoRevId,
          affectedDisciplines: diffSinceHead.summary.disciplinesAffected,
        });
        nextAudit = [
          {
            id: uid('AUD'),
            timestamp: autoSnap.createdAt,
            actor,
            actorRole,
            actionType: 'snapshot-created',
            branchId: activeBranch.id,
            revisionId: autoRevId,
            discipline: diffSinceHead.summary.disciplinesAffected[0] || 'Architecture',
            newValue: `${autoSnap.revisionLabel} (${diffSinceHead.summary.totalChanges} deltas)`,
            reason: 'Automatic editing threshold snapshot',
          },
          ...curr.auditTrail,
        ];
      }

      commitVC(projectId, (prev) => ({
        ...prev,
        branches: prev.branches.map((b) =>
          b.id === activeBranch.id
            ? {
                ...b,
                workingModel: cloneModel(liveModel),
                headRevisionId: nextHeadId,
                updatedAt: liveModel.updatedAt,
              }
            : b
        ),
        revisions: nextRevisions,
        documents: nextDocs,
        auditTrail: nextAudit,
      }));
    },

    setComparisonSelection: (projectId, baseRevisionId, targetRevisionId) => {
      commitVC(projectId, (prev) => ({
        ...prev,
        selectedBaseRevisionId: baseRevisionId,
        selectedTargetRevisionId: targetRevisionId,
      }));
    },

    setComparisonColors: (projectId, patch) => {
      commitVC(projectId, (prev) => ({
        ...prev,
        comparisonColors: { ...prev.comparisonColors, ...patch },
      }));
    },

    createSnapshot: (projectId, opts) => {
      const vc = get().statesByProject[projectId];
      const activeBranch =
        vc.branches.find((b) => b.id === vc.activeBranchId) || vc.branches[0];
      const liveBimModel =
        opts.modelOverride || useBuildingStore.getState().modelsByProject[projectId] || activeBranch.workingModel;

      const parentRev = vc.revisions.find((r) => r.id === activeBranch.headRevisionId);
      const nextRevNum =
        Math.max(
          liveBimModel.revision,
          vc.revisions.reduce((acc, r) => Math.max(acc, r.revisionNumber), 0)
        ) + 1;
      const snapModel = cloneModel(liveBimModel);
      snapModel.revision = nextRevNum;
      snapModel.updatedAt = new Date().toISOString();
      snapModel.clashes = runGeometricClashDetection(snapModel);

      const diff = parentRev
        ? diffBuildingModels(parentRev.model, snapModel)
        : null;
      const changedIds = diff ? diff.componentChanges.map((c) => c.id) : [];
      const affectedDisciplines =
        diff && diff.summary.disciplinesAffected.length > 0
          ? diff.summary.disciplinesAffected
          : (['Architecture'] as DisciplineId[]);

      const revId = uid('REV');
      const revLabel =
        opts.kind === 'auto'
          ? `AUTO-${nextRevNum}`
          : `REV ${String(Math.floor(nextRevNum / 10) + 1).padStart(2, '0')}.${nextRevNum % 10}`;

      const snap: BimRevisionSnapshot = {
        id: revId,
        revisionNumber: nextRevNum,
        revisionLabel: revLabel,
        name: opts.name.trim() || `${revLabel} Checkpoint`,
        branchId: activeBranch.id,
        parentId: activeBranch.headRevisionId,
        snapshotKind: opts.kind,
        author: opts.author,
        authorRole: opts.authorRole,
        createdAt: snapModel.updatedAt,
        description:
          opts.description.trim() ||
          `Captured ${opts.kind} snapshot on branch ${activeBranch.name}.`,
        isoState: opts.isoState || (opts.kind === 'approved' ? 'PUBLISHED' : 'WIP'),
        approvalStatus: opts.kind === 'approved' ? 'Approved' : 'Not Requested',
        approvedBy: opts.kind === 'approved' ? opts.author : undefined,
        approvedAt: opts.kind === 'approved' ? snapModel.updatedAt : undefined,
        changedComponentIds: changedIds,
        affectedDisciplines,
        associatedDocumentIds: vc.documents
          .filter((d) => affectedDisciplines.includes(d.discipline))
          .map((d) => d.id),
        linkedChangeRequestId: opts.linkedChangeRequestId,
        model: snapModel,
        comments: [],
      };

      const nextDocs = refreshDocumentStaleness(vc.documents, snap, {
        revisionId: revId,
        affectedDisciplines,
      });

      const auditEvent: AuditEvent = {
        id: uid('AUD'),
        timestamp: snap.createdAt,
        actor: opts.author,
        actorRole: opts.authorRole,
        actionType: 'snapshot-created',
        branchId: activeBranch.id,
        revisionId: revId,
        changeRequestId: opts.linkedChangeRequestId,
        discipline: affectedDisciplines[0],
        newValue: `${snap.revisionLabel} (${snap.isoState})`,
        reason: snap.name,
        affectedDocumentIds: snap.associatedDocumentIds,
        approvalStatus: snap.approvalStatus,
      };

      const notif: VersionControlNotification = {
        id: uid('VCN'),
        kind: 'snapshot',
        title: `New Snapshot · ${snap.revisionLabel}`,
        detail: `${opts.author} captured "${snap.name}" on ${activeBranch.name} (${changedIds.length} changed components).`,
        actor: opts.author,
        nextAction: 'Inspect Diff & Impact',
        targetTab: 'compare',
        read: false,
        createdAt: snap.createdAt,
      };

      commitVC(projectId, (prev) => ({
        ...prev,
        selectedBaseRevisionId: parentRev?.id || prev.selectedBaseRevisionId,
        selectedTargetRevisionId: revId,
        branches: prev.branches.map((b) =>
          b.id === activeBranch.id
            ? {
                ...b,
                headRevisionId: revId,
                workingModel: cloneModel(snapModel),
                isoState: snap.isoState,
                updatedAt: snap.createdAt,
              }
            : b
        ),
        revisions: [snap, ...prev.revisions],
        documents: nextDocs,
        auditTrail: [auditEvent, ...prev.auditTrail],
        notifications: [notif, ...prev.notifications],
      }));

      // Keep shared BIM store synced to updated revision number
      useBuildingStore.getState().replaceActiveModelForBranch(snapModel, activeBranch.name);
      return snap;
    },

    createBranch: (projectId, opts) => {
      const vc = get().statesByProject[projectId];
      if (!vc) return null;
      const sourceBranch =
        vc.branches.find((b) => b.id === (opts.fromBranchId || vc.activeBranchId)) || vc.branches[0];
      const baseRev =
        (opts.fromRevisionId
          ? vc.revisions.find((r) => r.id === opts.fromRevisionId)
          : vc.revisions.find((r) => r.id === sourceBranch.headRevisionId)) || vc.revisions[0];

      const workingModel = cloneModel(
        opts.fromRevisionId ? baseRev.model : sourceBranch.workingModel
      );
      const nowIso = new Date().toISOString();
      const newBranchId = uid('BR');

      const branch: DesignBranch = {
        id: newBranchId,
        name: opts.name.trim() || `Branch ${vc.branches.length + 1}`,
        description:
          opts.description.trim() ||
          `Branched from ${sourceBranch.name} (${baseRev.revisionLabel}).`,
        parentBranchId: sourceBranch.id,
        baseRevisionId: baseRev.id,
        headRevisionId: baseRev.id,
        workingModel,
        isoState: 'WIP',
        isDefault: false,
        archived: false,
        createdAt: nowIso,
        createdBy: opts.author,
        updatedAt: nowIso,
      };

      const audit: AuditEvent = {
        id: uid('AUD'),
        timestamp: nowIso,
        actor: opts.author,
        actorRole: opts.authorRole || 'Architect',
        actionType: 'branch-created',
        branchId: newBranchId,
        revisionId: baseRev.id,
        oldValue: `${sourceBranch.name} (${baseRev.revisionLabel})`,
        newValue: branch.name,
        reason: branch.description,
      };

      const notif: VersionControlNotification = {
        id: uid('VCN'),
        kind: 'branch',
        title: `Branch Created · ${branch.name}`,
        detail: `Forked from ${sourceBranch.name} at ${baseRev.revisionLabel}.`,
        actor: opts.author,
        nextAction: 'Switch or Compare Branch',
        targetTab: 'compare',
        read: false,
        createdAt: nowIso,
      };

      commitVC(projectId, (prev) => ({
        ...prev,
        activeBranchId: opts.switchImmediately ? newBranchId : prev.activeBranchId,
        branches: [...prev.branches, branch],
        auditTrail: [audit, ...prev.auditTrail],
        notifications: [notif, ...prev.notifications],
      }));

      if (opts.switchImmediately) {
        useBuildingStore.getState().replaceActiveModelForBranch(workingModel, branch.name);
      }

      return branch;
    },

    switchBranch: (projectId, branchId, actor = 'Elena Vance, AIA', actorRole = 'Architect') => {
      const vc = get().statesByProject[projectId];
      if (!vc) return { ok: false, error: 'Project version control state unavailable.' };
      const targetBranch = vc.branches.find((b) => b.id === branchId);
      if (!targetBranch) return { ok: false, error: 'Target branch not found.' };
      if (targetBranch.archived) {
        return { ok: false, error: 'Archived branches cannot be activated until unarchived.' };
      }

      // Persist live BIM store working edits onto the outgoing branch before switching
      const liveModel = useBuildingStore.getState().modelsByProject[projectId];
      const nowIso = new Date().toISOString();

      commitVC(projectId, (prev) => ({
        ...prev,
        activeBranchId: branchId,
        selectedBaseRevisionId: targetBranch.baseRevisionId,
        selectedTargetRevisionId: targetBranch.headRevisionId,
        branches: prev.branches.map((b) =>
          b.id === prev.activeBranchId && liveModel
            ? { ...b, workingModel: cloneModel(liveModel), updatedAt: nowIso }
            : b
        ),
        auditTrail: [
          {
            id: uid('AUD'),
            timestamp: nowIso,
            actor,
            actorRole,
            actionType: 'branch-switched',
            branchId,
            revisionId: targetBranch.headRevisionId,
            oldValue: vc.branches.find((b) => b.id === vc.activeBranchId)?.name,
            newValue: targetBranch.name,
            reason: `Activated branch working model (${targetBranch.isoState})`,
          },
          ...prev.auditTrail,
        ],
      }));

      useBuildingStore
        .getState()
        .replaceActiveModelForBranch(cloneModel(targetBranch.workingModel), targetBranch.name);
      return { ok: true };
    },

    renameBranch: (projectId, branchId, newName, actor = 'Elena Vance, AIA', actorRole = 'Architect') => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => {
        const oldName = prev.branches.find((b) => b.id === branchId)?.name || branchId;
        return {
          ...prev,
          branches: prev.branches.map((b) =>
            b.id === branchId ? { ...b, name: trimmed, updatedAt: nowIso } : b
          ),
          auditTrail: [
            {
              id: uid('AUD'),
              timestamp: nowIso,
              actor,
              actorRole,
              actionType: 'branch-renamed',
              branchId,
              oldValue: oldName,
              newValue: trimmed,
            },
            ...prev.auditTrail,
          ],
        };
      });
    },

    duplicateBranch: (projectId, branchId, newName, author) => {
      const vc = get().statesByProject[projectId];
      const src = vc?.branches.find((b) => b.id === branchId);
      if (!src) return null;
      return get().createBranch(projectId, {
        name: newName || `${src.name} (Copy)`,
        description: `Duplicated working model from ${src.name}.`,
        fromBranchId: branchId,
        author,
        switchImmediately: false,
      });
    },

    archiveBranch: (projectId, branchId, archived, actor = 'Elena Vance, AIA', actorRole = 'Architect') => {
      const vc = get().statesByProject[projectId];
      const branch = vc?.branches.find((b) => b.id === branchId);
      if (!branch) return { ok: false, error: 'Branch not found.' };
      if (branch.isDefault && archived) {
        return { ok: false, error: 'Default Main Design branch cannot be archived.' };
      }
      if (vc.activeBranchId === branchId && archived) {
        return { ok: false, error: 'Switch to another branch before archiving this branch.' };
      }
      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => ({
        ...prev,
        branches: prev.branches.map((b) =>
          b.id === branchId
            ? { ...b, archived, isoState: archived ? 'ARCHIVED' : 'WIP', updatedAt: nowIso }
            : b
        ),
        auditTrail: [
          {
            id: uid('AUD'),
            timestamp: nowIso,
            actor,
            actorRole,
            actionType: 'branch-archived',
            branchId,
            oldValue: archived ? branch.isoState : 'ARCHIVED',
            newValue: archived ? 'ARCHIVED' : 'WIP',
            reason: archived ? 'Branch archived' : 'Branch restored from archive',
          },
          ...prev.auditTrail,
        ],
      }));
      return { ok: true };
    },

    transitionIsoState: (projectId, revisionId, targetState, actor, actorRole) => {
      const vc = get().statesByProject[projectId];
      const rev = vc?.revisions.find((r) => r.id === revisionId);
      if (!vc || !rev) return { ok: false, reason: 'Revision not found.' };

      if (!isValidIsoTransition(rev.isoState, targetState)) {
        return {
          ok: false,
          reason: `ISO 19650 rule: cannot transition directly from ${rev.isoState} to ${targetState}.`,
        };
      }

      if (targetState === 'PUBLISHED') {
        const latestReview = vc.reviews.find((rw) => rw.revisionId === revisionId);
        if (vc.approvalRules.requireAffectedDisciplinesBeforePublish) {
          if (!latestReview || latestReview.status !== 'Approved') {
            return {
              ok: false,
              reason:
                'ISO 19650 Publish Gate: required multi-discipline design review has not been approved yet.',
            };
          }
        }
        if (vc.approvalRules.requireZeroCriticalHardClashesForPublish) {
          const hardCount = rev.model.clashes.filter(
            (c) => c.severity === 'Hard Clash' && c.status !== 'Resolved'
          ).length;
          if (hardCount > 0) {
            return {
              ok: false,
              reason: `Publish blocked: ${hardCount} unresolved Hard Clash(es) exist in ${rev.revisionLabel}.`,
            };
          }
        }
      }

      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => ({
        ...prev,
        revisions: prev.revisions.map((r) =>
          r.id === revisionId
            ? {
                ...r,
                isoState: targetState,
                ...(targetState === 'PUBLISHED'
                  ? { approvalStatus: 'Approved', approvedBy: actor, approvedAt: nowIso }
                  : {}),
              }
            : r
        ),
        branches: prev.branches.map((b) =>
          b.headRevisionId === revisionId ? { ...b, isoState: targetState } : b
        ),
        auditTrail: [
          {
            id: uid('AUD'),
            timestamp: nowIso,
            actor,
            actorRole,
            actionType: 'iso-state-changed',
            branchId: rev.branchId,
            revisionId,
            oldValue: rev.isoState,
            newValue: targetState,
            reason: `ISO 19650 information state updated for ${rev.revisionLabel}`,
            approver: targetState === 'PUBLISHED' ? actor : undefined,
          },
          ...prev.auditTrail,
        ],
      }));

      return { ok: true };
    },

    requestReview: (projectId, revisionId, targetIsoState, reviewers, actor, actorRole) => {
      const vc = get().statesByProject[projectId];
      const rev = vc.revisions.find((r) => r.id === revisionId)!;
      const nowIso = new Date().toISOString();

      const reviewRecord: ApprovalWorkflowRecord = {
        id: uid('REVW'),
        revisionId,
        revisionLabel: rev.revisionLabel,
        branchId: rev.branchId,
        requestedBy: actor,
        requestedAt: nowIso,
        targetIsoState,
        status: 'Pending Review',
        reviewers: reviewers.map((rv, idx) => ({
          id: `${uid('RD')}-${idx}`,
          role: rv.role,
          reviewerName: rv.reviewerName,
          status: 'Pending',
          comment: '',
          deadline: rv.deadline || 'In 48h',
        })),
        history: [
          {
            id: uid('RH'),
            actor,
            role: actorRole,
            action: `Requested ${targetIsoState} approval across ${reviewers.length} discipline(s)`,
            timestamp: nowIso,
          },
        ],
      };

      const notif: VersionControlNotification = {
        id: uid('VCN'),
        kind: 'review-request',
        title: `Review Assigned · ${rev.revisionLabel}`,
        detail: `${reviewers.map((r) => r.role).join(', ')} requested to review ${rev.name}.`,
        actor,
        nextAction: 'Submit Discipline Sign-Off',
        targetTab: 'reviews',
        read: false,
        createdAt: nowIso,
      };

      commitVC(projectId, (prev) => ({
        ...prev,
        reviews: [reviewRecord, ...prev.reviews],
        revisions: prev.revisions.map((r) =>
          r.id === revisionId
            ? {
                ...r,
                approvalStatus: 'Pending Review',
                isoState: r.isoState === 'WIP' ? 'SHARED' : r.isoState,
              }
            : r
        ),
        branches: prev.branches.map((b) =>
          b.headRevisionId === revisionId && b.isoState === 'WIP'
            ? { ...b, isoState: 'SHARED' }
            : b
        ),
        auditTrail: [
          {
            id: uid('AUD'),
            timestamp: nowIso,
            actor,
            actorRole,
            actionType: 'review-requested',
            branchId: rev.branchId,
            revisionId,
            newValue: `Pending (${reviewers.map((r) => r.role).join(', ')})`,
            reviewer: reviewers.map((r) => r.reviewerName).join(', '),
            approvalStatus: 'Pending Review',
          },
          ...prev.auditTrail,
        ],
        notifications: [notif, ...prev.notifications],
      }));

      return reviewRecord;
    },

    submitReviewDecision: (projectId, reviewId, decisionId, status, comment, actor, actorRole) => {
      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => {
        const targetReview = prev.reviews.find((rw) => rw.id === reviewId);
        if (!targetReview) return prev;

        const updatedReviewers = targetReview.reviewers.map((rd) =>
          rd.id === decisionId
            ? { ...rd, status, comment, decidedAt: nowIso, reviewerName: actor || rd.reviewerName }
            : rd
        );

        const anyRejected = updatedReviewers.some((r) => r.status === 'Rejected');
        const anyChangesReq = updatedReviewers.some((r) => r.status === 'Changes Requested');
        const approvedCount = updatedReviewers.filter((r) => r.status === 'Approved').length;
        const allApproved =
          updatedReviewers.length > 0 &&
          updatedReviewers.every((r) => r.status === 'Approved') &&
          approvedCount >= prev.approvalRules.minimumApprovalsCount;

        const nextApprovalStatus: ApprovalStatus = anyRejected
          ? 'Rejected'
          : anyChangesReq
            ? 'Changes Requested'
            : allApproved
              ? 'Approved'
              : 'Pending Review';

        const updatedReview: ApprovalWorkflowRecord = {
          ...targetReview,
          status: nextApprovalStatus,
          reviewers: updatedReviewers,
          history: [
            ...targetReview.history,
            {
              id: uid('RH'),
              actor,
              role: actorRole,
              action: `${status} (${updatedReviewers.find((r) => r.id === decisionId)?.role || actorRole})`,
              comment,
              timestamp: nowIso,
            },
          ],
        };

        const notif: VersionControlNotification = {
          id: uid('VCN'),
          kind: anyRejected || anyChangesReq ? 'rejection' : 'approval',
          title: `Review ${status} · ${targetReview.revisionLabel}`,
          detail: comment
            ? `${actor}: "${comment}"`
            : `${actor} marked discipline review as ${status}.`,
          actor,
          nextAction: allApproved ? 'Ready to Publish or Merge' : 'Inspect Review Notes',
          targetTab: 'reviews',
          read: false,
          createdAt: nowIso,
        };

        return {
          ...prev,
          reviews: prev.reviews.map((rw) => (rw.id === reviewId ? updatedReview : rw)),
          revisions: prev.revisions.map((r) =>
            r.id === targetReview.revisionId
              ? {
                  ...r,
                  approvalStatus: nextApprovalStatus,
                  ...(nextApprovalStatus === 'Approved'
                    ? { approvedBy: actor, approvedAt: nowIso }
                    : {}),
                }
              : r
          ),
          auditTrail: [
            {
              id: uid('AUD'),
              timestamp: nowIso,
              actor,
              actorRole,
              actionType: 'review-decision',
              branchId: targetReview.branchId,
              revisionId: targetReview.revisionId,
              newValue: status,
              reason: comment || 'Discipline sign-off recorded',
              reviewer: actor,
              approver: nextApprovalStatus === 'Approved' ? actor : undefined,
              approvalStatus: nextApprovalStatus,
            },
            ...prev.auditTrail,
          ],
          notifications: [notif, ...prev.notifications],
        };
      });
    },

    updateApprovalRules: (projectId, patch) => {
      commitVC(projectId, (prev) => ({
        ...prev,
        approvalRules: { ...prev.approvalRules, ...patch },
      }));
    },

    addRevisionComment: (projectId, revisionId, author, role, text, linkedComponentId) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => ({
        ...prev,
        revisions: prev.revisions.map((r) =>
          r.id === revisionId
            ? {
                ...r,
                comments: [
                  ...r.comments,
                  {
                    id: uid('CMT'),
                    author,
                    role,
                    text: trimmed,
                    createdAt: nowIso,
                    linkedComponentId,
                  },
                ],
              }
            : r
        ),
      }));
    },

    createChangeRequest: (projectId, payload) => {
      const nowIso = new Date().toISOString();
      const existingCount = get().statesByProject[projectId]?.changeRequests.length || 0;
      const cr: ChangeRequestRecord = {
        ...payload,
        id: `CR-${String(51 + existingCount).padStart(3, '0')}`,
        createdAt: nowIso,
        updatedAt: nowIso,
        comments: [],
      };
      commitVC(projectId, (prev) => ({
        ...prev,
        changeRequests: [cr, ...prev.changeRequests],
        auditTrail: [
          {
            id: uid('AUD'),
            timestamp: nowIso,
            actor: payload.requester,
            actorRole: payload.requesterRole,
            actionType: 'cr-created',
            branchId: payload.linkedBranchId,
            changeRequestId: cr.id,
            discipline: payload.affectedDisciplines[0],
            newValue: `${cr.id} (${cr.status})`,
            reason: cr.title,
            reviewer: cr.assignedReviewer,
            approvalStatus: cr.status,
          },
          ...prev.auditTrail,
        ],
      }));
      return cr;
    },

    updateChangeRequestStatus: (projectId, crId, status, actor, actorRole, note) => {
      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => {
        const cr = prev.changeRequests.find((c) => c.id === crId);
        if (!cr) return prev;
        return {
          ...prev,
          changeRequests: prev.changeRequests.map((c) =>
            c.id === crId ? { ...c, status, updatedAt: nowIso } : c
          ),
          auditTrail: [
            {
              id: uid('AUD'),
              timestamp: nowIso,
              actor,
              actorRole,
              actionType: 'cr-updated',
              branchId: cr.linkedBranchId,
              changeRequestId: cr.id,
              oldValue: cr.status,
              newValue: status,
              reason: note || `Change request status transitioned to ${status}`,
              approver: status === 'Approved' ? actor : undefined,
              approvalStatus: status,
            },
            ...prev.auditTrail,
          ],
        };
      });
    },

    addChangeRequestComment: (projectId, crId, author, role, text) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const nowIso = new Date().toISOString();
      commitVC(projectId, (prev) => ({
        ...prev,
        changeRequests: prev.changeRequests.map((c) =>
          c.id === crId
            ? {
                ...c,
                updatedAt: nowIso,
                comments: [
                  ...c.comments,
                  { id: uid('CRC'), author, role, text: trimmed, createdAt: nowIso },
                ],
              }
            : c
        ),
      }));
    },

    implementChangeRequestAsSnapshot: (projectId, crId, actor, actorRole) => {
      const vc = get().statesByProject[projectId];
      const cr = vc?.changeRequests.find((c) => c.id === crId);
      if (!vc || !cr) return null;
      const snap = get().createSnapshot(projectId, {
        name: `${cr.id} · ${cr.title.slice(0, 42)}`,
        description: `Generated from approved Change Request ${cr.id}: ${cr.proposedSolution}`,
        kind: 'milestone',
        author: actor,
        authorRole: actorRole,
        isoState: 'SHARED',
        linkedChangeRequestId: cr.id,
      });
      commitVC(projectId, (prev) => ({
        ...prev,
        changeRequests: prev.changeRequests.map((c) =>
          c.id === crId
            ? { ...c, status: 'Implemented', linkedRevisionId: snap.id, updatedAt: snap.createdAt }
            : c
        ),
      }));
      return snap;
    },

    computeMergePreview: (projectId, sourceBranchId, targetBranchId, resolutions = {}) => {
      const vc = get().statesByProject[projectId];
      if (!vc) return null;
      const sourceBranch = vc.branches.find((b) => b.id === sourceBranchId);
      const targetBranch = vc.branches.find((b) => b.id === targetBranchId);
      if (!sourceBranch || !targetBranch || sourceBranch.id === targetBranch.id) return null;

      const baseRev =
        vc.revisions.find((r) => r.id === sourceBranch.baseRevisionId) ||
        vc.revisions.find((r) => r.id === targetBranch.baseRevisionId) ||
        vc.revisions[vc.revisions.length - 1];
      const sourceHeadRev = vc.revisions.find((r) => r.id === sourceBranch.headRevisionId);
      const targetHeadRev = vc.revisions.find((r) => r.id === targetBranch.headRevisionId);

      const extraBlockers: string[] = [];
      if (targetBranch.isDefault && vc.approvalRules.requireCoordinatorBeforeMergeToMain) {
        const latestSourceReview = vc.reviews.find(
          (rw) => rw.revisionId === sourceBranch.headRevisionId
        );
        const srcApproved =
          latestSourceReview?.status === 'Approved' ||
          sourceHeadRev?.approvalStatus === 'Approved';
        if (!srcApproved) {
          extraBlockers.push(
            `Approval Gate: Source branch "${sourceBranch.name}" requires approved review before merging into ${targetBranch.name}.`
          );
        }
      }

      return computeThreeWayMergePreview({
        sourceBranchId,
        targetBranchId,
        sourceHeadRevisionId: sourceBranch.headRevisionId,
        targetHeadRevisionId: targetBranch.headRevisionId,
        commonAncestorRevisionId: baseRev?.id || null,
        baseModel: baseRev ? baseRev.model : targetBranch.workingModel,
        targetModel: targetBranch.workingModel,
        sourceModel: sourceBranch.workingModel,
        resolutions,
        extraBlockers,
      });
    },

    executeMerge: (projectId, sourceBranchId, targetBranchId, resolutions, actor, actorRole) => {
      const vc = get().statesByProject[projectId];
      if (!vc) return { ok: false, error: 'Version control state unavailable.' };
      const preview = get().computeMergePreview(projectId, sourceBranchId, targetBranchId, resolutions);
      if (!preview) return { ok: false, error: 'Invalid source or target branch.' };
      if (!preview.canMerge) {
        return { ok: false, error: preview.blockers[0] || 'Merge blocked by conflicts or approval rules.' };
      }

      const sourceBranch = vc.branches.find((b) => b.id === sourceBranchId)!;
      const targetBranch = vc.branches.find((b) => b.id === targetBranchId)!;
      const diff = diffBuildingModels(targetBranch.workingModel, preview.mergedPreviewModel);
      const nowIso = new Date().toISOString();

      const nextRevNum =
        Math.max(
          preview.mergedPreviewModel.revision,
          vc.revisions.reduce((acc, r) => Math.max(acc, r.revisionNumber), 0)
        ) + 1;
      const mergedModel = cloneModel(preview.mergedPreviewModel);
      mergedModel.revision = nextRevNum;
      mergedModel.updatedAt = nowIso;
      mergedModel.clashes = preview.postMergeClashes;

      const mergeRevId = uid('REV-MRG');
      const revLabel = `REV ${String(Math.floor(nextRevNum / 10) + 1).padStart(2, '0')}.${nextRevNum % 10}`;
      const affectedDisciplines = diff.summary.disciplinesAffected.length
        ? diff.summary.disciplinesAffected
        : (['Architecture'] as DisciplineId[]);

      const mergeRevision: BimRevisionSnapshot = {
        id: mergeRevId,
        revisionNumber: nextRevNum,
        revisionLabel: revLabel,
        name: `Merge ${sourceBranch.name} → ${targetBranch.name}`,
        branchId: targetBranch.id,
        parentId: targetBranch.headRevisionId,
        mergeSourceRevisionId: sourceBranch.headRevisionId,
        snapshotKind: 'merge',
        author: actor,
        authorRole: actorRole,
        createdAt: nowIso,
        description: `Merged ${diff.componentChanges.length} component change(s) from ${sourceBranch.name}; resolved ${preview.conflicts.length} conflict(s); post-merge clashes: ${preview.postMergeClashes.length}.`,
        isoState: targetBranch.isDefault ? 'SHARED' : targetBranch.isoState,
        approvalStatus: 'Approved',
        approvedBy: actor,
        approvedAt: nowIso,
        changedComponentIds: diff.componentChanges.map((c) => c.id),
        affectedDisciplines,
        associatedDocumentIds: vc.documents
          .filter((d) => affectedDisciplines.includes(d.discipline))
          .map((d) => d.id),
        model: mergedModel,
        comments: [],
      };

      const nextDocs = refreshDocumentStaleness(vc.documents, mergeRevision, {
        revisionId: mergeRevId,
        affectedDisciplines,
      });

      const audit: AuditEvent = {
        id: uid('AUD'),
        timestamp: nowIso,
        actor,
        actorRole,
        actionType: 'merge-executed',
        branchId: targetBranch.id,
        revisionId: mergeRevId,
        discipline: affectedDisciplines[0],
        oldValue: `${targetBranch.name} (${preview.targetHeadRevisionId})`,
        newValue: `${mergeRevision.revisionLabel} (${sourceBranch.name} merged)`,
        reason: `3-way merge executed (${preview.conflicts.length} conflicts resolved)`,
        approver: actor,
        approvalStatus: 'Approved',
      };

      const notif: VersionControlNotification = {
        id: uid('VCN'),
        kind: 'branch',
        title: `Branch Merged · ${sourceBranch.name} → ${targetBranch.name}`,
        detail: `Created ${mergeRevision.revisionLabel} with ${preview.postMergeClashes.length} clash check results.`,
        actor,
        nextAction: 'Verify Merged Model in 3D & Clash Center',
        targetTab: 'compare',
        read: false,
        createdAt: nowIso,
      };

      commitVC(projectId, (prev) => ({
        ...prev,
        activeBranchId: targetBranch.id,
        selectedBaseRevisionId: targetBranch.headRevisionId,
        selectedTargetRevisionId: mergeRevId,
        branches: prev.branches.map((b) =>
          b.id === targetBranch.id
            ? {
                ...b,
                headRevisionId: mergeRevId,
                workingModel: cloneModel(mergedModel),
                isoState: mergeRevision.isoState,
                updatedAt: nowIso,
              }
            : b
        ),
        revisions: [mergeRevision, ...prev.revisions],
        documents: nextDocs,
        auditTrail: [audit, ...prev.auditTrail],
        notifications: [notif, ...prev.notifications],
      }));

      useBuildingStore.getState().replaceActiveModelForBranch(mergedModel, targetBranch.name);
      return { ok: true, mergeRevision };
    },

    restoreRevision: (projectId, revisionId, actor, actorRole, reason) => {
      const vc = get().statesByProject[projectId];
      const revToRestore = vc?.revisions.find((r) => r.id === revisionId);
      if (!vc || !revToRestore) return null;

      const activeBranch =
        vc.branches.find((b) => b.id === vc.activeBranchId) || vc.branches[0];
      const restoredModel = cloneModel(revToRestore.model);
      const nextRevNum =
        vc.revisions.reduce((acc, r) => Math.max(acc, r.revisionNumber), 0) + 1;
      const nowIso = new Date().toISOString();
      restoredModel.revision = nextRevNum;
      restoredModel.updatedAt = nowIso;
      restoredModel.clashes = runGeometricClashDetection(restoredModel);

      const diffVsCurrent = diffBuildingModels(activeBranch.workingModel, restoredModel);
      const impact = analyzeChangeImpact(
        activeBranch.workingModel,
        restoredModel,
        diffVsCurrent,
        vc.documents
      );

      const restoreRevId = uid('REV-RST');
      const revLabel = `REV ${String(Math.floor(nextRevNum / 10) + 1).padStart(2, '0')}.${nextRevNum % 10}`;

      const restoreSnap: BimRevisionSnapshot = {
        id: restoreRevId,
        revisionNumber: nextRevNum,
        revisionLabel: revLabel,
        name: `Restore to ${revToRestore.revisionLabel}`,
        branchId: activeBranch.id,
        parentId: activeBranch.headRevisionId,
        snapshotKind: 'restore',
        author: actor,
        authorRole: actorRole,
        createdAt: nowIso,
        description:
          reason?.trim() ||
          `Non-destructive rollback restoring geometry from ${revToRestore.revisionLabel} (${revToRestore.name}). Affected ${impact.directlyModifiedIds.length} component(s).`,
        isoState: 'WIP',
        approvalStatus: 'Not Requested',
        changedComponentIds: impact.directlyModifiedIds,
        affectedDisciplines: impact.affectedDisciplines,
        associatedDocumentIds: impact.affectedDocumentIds,
        model: restoredModel,
        comments: [],
      };

      const nextDocs = refreshDocumentStaleness(vc.documents, restoreSnap, {
        revisionId: restoreRevId,
        affectedDisciplines: impact.affectedDisciplines,
      });

      const audit: AuditEvent = {
        id: uid('AUD'),
        timestamp: nowIso,
        actor,
        actorRole,
        actionType: 'revision-restored',
        branchId: activeBranch.id,
        revisionId: restoreRevId,
        oldValue: activeBranch.headRevisionId,
        newValue: `${restoreSnap.revisionLabel} (restored from ${revToRestore.revisionLabel})`,
        reason: restoreSnap.description,
      };

      commitVC(projectId, (prev) => ({
        ...prev,
        selectedBaseRevisionId: activeBranch.headRevisionId,
        selectedTargetRevisionId: restoreRevId,
        branches: prev.branches.map((b) =>
          b.id === activeBranch.id
            ? {
                ...b,
                headRevisionId: restoreRevId,
                workingModel: cloneModel(restoredModel),
                isoState: 'WIP',
                updatedAt: nowIso,
              }
            : b
        ),
        // Preserve all newer history cleanly at the front
        revisions: [restoreSnap, ...prev.revisions],
        documents: nextDocs,
        auditTrail: [audit, ...prev.auditTrail],
      }));

      useBuildingStore.getState().replaceActiveModelForBranch(restoredModel, activeBranch.name);
      return restoreSnap;
    },

    issueDocumentRevision: (projectId, docId, linkedRevisionId, actor, actorRole, approved = false) => {
      const vc = get().statesByProject[projectId];
      const rev = vc?.revisions.find((r) => r.id === linkedRevisionId);
      const doc = vc?.documents.find((d) => d.id === docId);
      if (!vc || !rev || !doc) return;

      const nowIso = new Date().toISOString();
      const nextDocRev = (() => {
        if (/^\d+$/.test(doc.docRevision)) {
          return String(Number(doc.docRevision) + 1).padStart(2, '0');
        }
        const code = doc.docRevision.charCodeAt(0);
        return code >= 65 && code < 90 ? String.fromCharCode(code + 1) : `${doc.docRevision}+1`;
      })();

      commitVC(projectId, (prev) => ({
        ...prev,
        documents: prev.documents.map((d) =>
          d.id === docId
            ? {
                ...d,
                docRevision: nextDocRev,
                linkedRevisionId: rev.id,
                linkedRevisionNumber: rev.revisionNumber,
                isoState: approved ? 'PUBLISHED' : 'SHARED',
                author: actor,
                updatedAt: nowIso,
                approved,
                superseded: false,
                supersededReason: undefined,
                metadataMismatch: undefined,
              }
            : d
        ),
        auditTrail: [
          {
            id: uid('AUD'),
            timestamp: nowIso,
            actor,
            actorRole,
            actionType: 'document-issued',
            branchId: prev.activeBranchId,
            revisionId: rev.id,
            discipline: doc.discipline,
            oldValue: `${doc.sheetNumber} Rev ${doc.docRevision}`,
            newValue: `${doc.sheetNumber} Rev ${nextDocRev} (linked ${rev.revisionLabel})`,
            reason: approved ? 'Re-issued & approved against current model revision' : 'Re-issued to SHARED state',
            approver: approved ? actor : undefined,
          },
          ...prev.auditTrail,
        ],
      }));
    },

    markNotificationRead: (projectId, notifId) => {
      commitVC(projectId, (prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notifId ? { ...n, read: true } : n
        ),
      }));
    },
  };
});

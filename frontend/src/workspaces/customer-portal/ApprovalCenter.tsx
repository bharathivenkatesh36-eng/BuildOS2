import React, { useMemo, useState } from 'react';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import {
  customerPortalService,
  formatPortalCurrency,
} from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type {
  CustomerApprovalCategory,
  CustomerApprovalItem,
  CustomerApprovalStatus,
} from '../../types/customerPortal';
import { useBuildOS } from '../../context/BuildOSContext';
import {
  createPortalUpdateCloud,
  subscribeProjectPortalUpdates,
  type CloudPortalUpdate,
} from '../../services/cloudSyncService';
import { useCustomerPortalData } from './customerPortalHooks';

const APPROVAL_CATEGORIES: Array<'ALL' | CustomerApprovalCategory> = [
  'ALL',
  'Floor Plan Layout',
  '3D Architectural Design',
  'Structural Revisions Affecting Layout',
  'Interior Layout',
  'Material & Finish Selection',
  'Lighting & Fixture Layout',
  'Budget Changes',
  'Schedule Revisions',
  'Change Requests',
];

export const ApprovalCenter: React.FC = () => {
  const { authReady, firebaseUser, activeCloudProjectId } = useBuildOS();
  const { activeProject, portalState, accessCtx, safeBudget } = useCustomerPortalData();
  const recordApprovalDecision = useCustomerPortalStore((s) => s.recordApprovalDecision);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CustomerApprovalCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CustomerApprovalStatus>('ALL');
  const [selectedId, setSelectedId] = useState<string>(portalState.approvals[0]?.id || '');

  // Explicit confirmation modal state (never auto-approve on single click)
  const [confirmModal, setConfirmModal] = useState<{
    approval: CustomerApprovalItem;
    decision: 'Approved' | 'Rejected' | 'Clarification Required';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cloudUpdates, setCloudUpdates] = useState<CloudPortalUpdate[]>([]);

  const isCloudLive = Boolean(authReady && firebaseUser && firebaseUser.emailVerified && activeCloudProjectId);

  React.useEffect(() => {
    if (!isCloudLive || !activeCloudProjectId) {
      setCloudUpdates([]);
      return;
    }
    const unsub = subscribeProjectPortalUpdates(activeCloudProjectId, (items) => {
      setCloudUpdates(items.filter((i) => i.kind === 'approval'));
    });
    return () => unsub();
  }, [isCloudLive, activeCloudProjectId]);

  const filteredApprovals = useMemo(() => {
    return portalState.approvals.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
      return true;
    });
  }, [portalState.approvals, categoryFilter, statusFilter]);

  const activeApproval =
    filteredApprovals.find((a) => a.id === selectedId) || filteredApprovals[0] || null;

  const openConfirmation = (
    approval: CustomerApprovalItem,
    decision: 'Approved' | 'Rejected' | 'Clarification Required'
  ) => {
    setFeedback(null);
    setDecisionNote('');
    setConfirmChecked(false);
    setConfirmModal({ approval, decision });
  };

  const handleConfirmDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmModal) return;
    if (!confirmChecked) {
      setFeedback({
        ok: false,
        text: 'Please check the formal confirmation box to record your binding decision.',
      });
      return;
    }

    setSubmitting(true);
    const res = await customerPortalService.recordApprovalDecision({
      ctx: accessCtx,
      projectId: activeProject.id,
      approval: confirmModal.approval,
      decision: confirmModal.decision,
      note: decisionNote,
    });
    setSubmitting(false);

    if (!res.ok || !res.data) {
      setFeedback({ ok: false, text: res.error || 'Decision could not be recorded.' });
      return;
    }

    recordApprovalDecision({
      projectId: activeProject.id,
      approvalId: confirmModal.approval.id,
      decision: confirmModal.decision,
      actorName: accessCtx.userName,
      actorRole: accessCtx.userRole,
      note: decisionNote.trim(),
      verificationRef: res.data.verificationRef,
    });

    if (isCloudLive && activeCloudProjectId && firebaseUser) {
      void createPortalUpdateCloud(activeCloudProjectId, firebaseUser.uid, {
        authorName: accessCtx.userName,
        kind: 'approval',
        title: `${confirmModal.approval.requestCode} · ${confirmModal.approval.title}`,
        detail: `${confirmModal.decision}${decisionNote.trim() ? `: ${decisionNote.trim()}` : ''} (Ref ${res.data.verificationRef})`,
        status: confirmModal.decision === 'Approved' ? 'approved' : 'revision_requested',
      }).catch(() => {});
    }

    setConfirmModal(null);
    setFeedback({
      ok: true,
      text: `${confirmModal.approval.requestCode} recorded as ${confirmModal.decision} by ${accessCtx.userName} · Verification Ref ${res.data.verificationRef}.`,
    });
  };

  const badgeTone = (status: CustomerApprovalStatus) => {
    switch (status) {
      case 'Approved':
        return 'bg-success/10 border-success text-success';
      case 'Rejected':
        return 'bg-error/10 border-error text-error';
      case 'Clarification Required':
        return 'bg-warning/10 border-warning text-warning';
      case 'Under Review':
      case 'Submitted':
        return 'bg-ivory-95 border-muted-bronze text-bronze-30';
      default:
        return 'bg-soft-stone border-light-outline-variant text-light-outline';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Filters */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              RECORDED CLIENT DECISIONS &amp; AUDIT LOG
            </span>
            <h1 className="font-headline text-headline-sm text-deep-navy">
              Client Approvals Center
            </h1>
            <p className="font-body text-body-sm text-light-outline mt-1">
              Every decision requires explicit confirmation and records your name, revision
              identifier, cost/schedule impact, and timestamp.
            </p>
          </div>

          <div className="flex flex-wrap gap-gutter-sm">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | CustomerApprovalCategory)}
              aria-label="Filter approvals by category"
              className="px-gutter-sm py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {APPROVAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'ALL' ? 'All 9 Approval Categories' : c}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | CustomerApprovalStatus)}
              aria-label="Filter approvals by status"
              className="px-gutter-sm py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="Submitted">Submitted</option>
              <option value="Under Review">Under Review</option>
              <option value="Clarification Required">Clarification Required</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Withdrawn">Withdrawn</option>
            </select>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-gutter-sm border rounded-xs font-body text-body-sm flex items-center justify-between gap-2 ${
              feedback.ok
                ? 'bg-success/10 border-success text-success'
                : 'bg-error/10 border-error text-error'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-mono text-[10px] uppercase underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        {cloudUpdates.length > 0 && (
          <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze/40 rounded-xs flex flex-col gap-1">
            <span className="font-mono text-[10px] uppercase text-bronze-40">
              Live Synced Client Decisions ({cloudUpdates.length})
            </span>
            {cloudUpdates.slice(0, 3).map((cu) => (
              <div key={cu.id} className="font-body text-body-sm text-deep-navy flex items-center justify-between gap-2">
                <span>{cu.title} — {cu.detail}</span>
                <span className="font-mono text-[10px] uppercase text-success shrink-0">{cu.status}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Split Master-Detail Approval Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left List (Sticky on desktop) */}
        <div className="lg:col-span-5 bg-white border border-light-outline-variant rounded-xs divide-y divide-light-outline-variant lg:sticky lg:top-[116px] lg:self-start lg:max-h-[calc(100vh-132px)] lg:overflow-y-auto arch-scroll">
          {filteredApprovals.length === 0 ? (
            <div className="p-gutter-lg text-center font-body text-body-sm text-light-outline">
              No approval requests match your filter.
            </div>
          ) : (
            filteredApprovals.map((item) => {
              const isSelected = activeApproval?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-gutter-md border-l-2 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-ivory-95/90 border-l-muted-bronze'
                      : 'border-l-transparent hover:bg-soft-stone'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] uppercase text-bronze-40">
                      {item.requestCode} · {item.revisionNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${badgeTone(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <h2 className="font-body text-title-sm text-deep-navy">{item.title}</h2>
                  <p className="font-mono text-[11px] text-light-outline mt-1 tabular-nums">
                    {item.category} · Due {item.deadlineDate}
                  </p>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-7 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
          {!activeApproval ? (
            <p className="font-body text-body-sm text-light-outline">
              Select an approval request from the list to review full comparison details.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-gutter-md border-b border-light-outline-variant pb-gutter-md">
                <div>
                  <span className="font-mono text-[11px] uppercase text-bronze-40 block">
                    {activeApproval.requestCode} · {activeApproval.category}
                  </span>
                  <h2 className="font-headline text-headline-sm text-deep-navy">
                    {activeApproval.title}
                  </h2>
                  <p className="font-mono text-[11px] text-light-outline mt-1">
                    Submitted {activeApproval.submittedDate} by {activeApproval.submittedBy} ·
                    Revision {activeApproval.revisionNumber}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-xs font-mono text-[11px] uppercase border ${badgeTone(
                    activeApproval.status
                  )}`}
                >
                  {activeApproval.status}
                </span>
              </div>

              <p className="font-body text-body-sm text-charcoal text-pretty">
                {activeApproval.description}
              </p>

              {/* Previous vs Proposed Design Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <div className="border border-light-outline-variant rounded-xs overflow-hidden bg-soft-stone">
                  {activeApproval.previousImageUrl && (
                    <ImageWithFallback
                      src={activeApproval.previousImageUrl}
                      alt="Previous Design"
                      className="w-full h-40 object-cover block"
                    />
                  )}
                  <div className="p-gutter-sm">
                    <span className="font-mono text-[10px] uppercase text-light-outline block">
                      Previous Baseline
                    </span>
                    <p className="font-body text-body-sm text-charcoal mt-0.5">
                      {activeApproval.previousSummary}
                    </p>
                  </div>
                </div>
                <div className="border border-muted-bronze rounded-xs overflow-hidden bg-ivory-95">
                  {activeApproval.proposedImageUrl && (
                    <ImageWithFallback
                      src={activeApproval.proposedImageUrl}
                      alt="Proposed Design"
                      className="w-full h-40 object-cover block"
                    />
                  )}
                  <div className="p-gutter-sm">
                    <span className="font-mono text-[10px] uppercase text-bronze-30 block">
                      Proposed Update · {activeApproval.revisionNumber}
                    </span>
                    <p className="font-body text-body-sm text-deep-navy mt-0.5">
                      {activeApproval.proposedSummary}
                    </p>
                  </div>
                </div>
              </div>

              {/* Impact Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs">
                <div>
                  <span className="font-mono text-[10px] uppercase text-light-outline block">
                    Contract Cost Impact
                  </span>
                  <span className="font-mono text-title-sm text-deep-navy tabular-nums">
                    {activeApproval.costImpactAmount === 0
                      ? 'No Cost Impact'
                      : `${activeApproval.costImpactAmount > 0 ? '+' : ''}${formatPortalCurrency(
                          activeApproval.costImpactAmount,
                          safeBudget.currency
                        )}`}
                  </span>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-light-outline block">
                    Schedule Impact
                  </span>
                  <span className="font-mono text-title-sm text-deep-navy tabular-nums">
                    {activeApproval.scheduleImpactDays === 0
                      ? '0 days'
                      : `+${activeApproval.scheduleImpactDays} days`}
                  </span>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-light-outline block">
                    Response Deadline
                  </span>
                  <span className="font-mono text-title-sm text-deep-navy tabular-nums">
                    {activeApproval.deadlineDate}
                  </span>
                </div>
              </div>

              {/* Explicit Decision Controls */}
              {activeApproval.status !== 'Approved' &&
                activeApproval.status !== 'Rejected' &&
                activeApproval.status !== 'Withdrawn' && (
                  <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                    <button
                      type="button"
                      disabled={!accessCtx.permissions.canApprove}
                      onClick={() => openConfirmation(activeApproval, 'Approved')}
                      className="inline-flex items-center gap-1.5 px-gutter-md py-2 bg-deep-navy text-white hover:bg-navy-20 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">verified</span>
                      Review &amp; Approve
                    </button>
                    <button
                      type="button"
                      disabled={!accessCtx.permissions.canApprove}
                      onClick={() => openConfirmation(activeApproval, 'Clarification Required')}
                      className="inline-flex items-center gap-1.5 px-gutter-md py-2 border border-light-outline-variant hover:border-light-secondary disabled:opacity-50 rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">help</span>
                      Request Clarification
                    </button>
                    <button
                      type="button"
                      disabled={!accessCtx.permissions.canApprove}
                      onClick={() => openConfirmation(activeApproval, 'Rejected')}
                      className="inline-flex items-center gap-1.5 px-gutter-md py-2 border border-error text-error hover:bg-error/10 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">cancel</span>
                      Decline Update
                    </button>
                    {!accessCtx.permissions.canApprove && (
                      <span className="font-mono text-[10px] text-warning">
                        Read-only for role {accessCtx.userRole}. Switch to Customer or Project Admin
                        to record client sign-off.
                      </span>
                    )}
                  </div>
                )}

              {/* Decision Audit History */}
              <div className="pt-gutter-sm border-t border-light-outline-variant">
                <h3 className="font-label text-label-sm uppercase text-bronze-40 mb-2">
                  Decision Audit Log
                </h3>
                <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs">
                  {activeApproval.auditHistory.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-gutter-sm flex flex-wrap items-start justify-between gap-2 font-body text-body-sm"
                    >
                      <div>
                        <span className="font-medium text-deep-navy">
                          {entry.action} by {entry.actorName}
                        </span>{' '}
                        <span className="font-mono text-[10px] text-light-outline">
                          ({entry.actorRole} · {entry.revisionLabel})
                        </span>
                        <p className="text-charcoal text-[12px] mt-0.5">{entry.note}</p>
                      </div>
                      <div className="text-right font-mono text-[10px] text-light-outline tabular-nums">
                        <div>{entry.timestamp}</div>
                        <div className="text-bronze-40">Ref: {entry.verificationRef}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Explicit Confirmation Modal */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/75 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmDecision}
            className="bg-white border border-light-outline-variant rounded-xs max-w-lg w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md"
          >
            <div>
              <span className="font-mono text-[10px] uppercase text-bronze-40">
                EXPLICIT CLIENT CONFIRMATION REQUIRED
              </span>
              <h2 className="font-headline text-headline-sm text-deep-navy">
                Confirm Decision: {confirmModal.decision}
              </h2>
              <p className="font-body text-body-sm text-charcoal mt-1">
                {confirmModal.approval.requestCode} — {confirmModal.approval.title}
              </p>
            </div>

            <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[11px] space-y-1 text-deep-navy">
              <div>Approver: {accessCtx.userName}</div>
              <div>Revision Locked: {confirmModal.approval.revisionNumber}</div>
              <div>
                Cost Impact:{' '}
                {confirmModal.approval.costImpactAmount === 0
                  ? 'No change'
                  : formatPortalCurrency(
                      confirmModal.approval.costImpactAmount,
                      safeBudget.currency
                    )}
              </div>
              <div>
                Schedule Impact:{' '}
                {confirmModal.approval.scheduleImpactDays === 0
                  ? '0 days'
                  : `+${confirmModal.approval.scheduleImpactDays} days`}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Decision Note {confirmModal.decision === 'Approved' ? '(Optional)' : '(Required)'}
              </span>
              <textarea
                rows={3}
                required={confirmModal.decision !== 'Approved'}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder={
                  confirmModal.decision === 'Approved'
                    ? 'Optional confirmation note...'
                    : 'Explain the clarification needed or reason for declining...'
                }
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
              />
            </label>

            <label className="flex items-start gap-2 font-body text-body-sm text-deep-navy cursor-pointer">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-1"
              />
              <span>
                I confirm that I have reviewed revision{' '}
                <strong>{confirmModal.approval.revisionNumber}</strong> and authorize recording this
                decision with my name and timestamp.
              </span>
            </label>

            {feedback && !feedback.ok && (
              <p className="font-body text-body-sm text-error">{feedback.text}</p>
            )}

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                {submitting ? 'Recording...' : `Record ${confirmModal.decision}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import type {
  ApprovalRuleConfig,
  ApprovalWorkflowRecord,
  BimRevisionSnapshot,
  Iso19650State,
  ReviewerDecision,
  ReviewRole,
} from '../../engines/version-control/types';

interface ApprovalWorkflowProps {
  targetRevision: BimRevisionSnapshot;
  requiredRoles: ReviewRole[];
  reviews: ApprovalWorkflowRecord[];
  rules: ApprovalRuleConfig;
  currentUserName: string;
  currentReviewRole: ReviewRole;
  isReadOnly: boolean;
  onTransitionIsoState: (
    revisionId: string,
    targetState: Iso19650State
  ) => { ok: boolean; reason?: string };
  onRequestReview: (
    revisionId: string,
    targetIsoState: Iso19650State,
    reviewers: Array<{ role: ReviewRole; reviewerName: string; deadline: string }>
  ) => void;
  onSubmitDecision: (
    reviewId: string,
    decisionId: string,
    status: ReviewerDecision['status'],
    comment: string
  ) => void;
  onUpdateRules: (patch: Partial<ApprovalRuleConfig>) => void;
}

const ROLE_DEFAULT_ASSIGNEES: Record<ReviewRole, string> = {
  Architect: 'Elena Vance, AIA',
  'Structural Engineer': 'David Kim, PE',
  'Electrical Engineer': 'Priya Nair, EE',
  'Plumbing Engineer': 'Liam O’Connor',
  'HVAC Engineer': 'Priya Nair, EE',
  'Interior Designer': 'Sofia Laurent',
  'BIM Coordinator': 'Marcus Sterling, PMP',
  'Project Manager': 'Marcus Sterling, PMP',
  'Client / Owner': 'Arthur Pendelton',
};

const ISO_STATES: Iso19650State[] = ['WIP', 'SHARED', 'PUBLISHED', 'ARCHIVED'];

export const ApprovalWorkflow: React.FC<ApprovalWorkflowProps> = ({
  targetRevision,
  requiredRoles,
  reviews,
  rules,
  currentUserName,
  currentReviewRole,
  isReadOnly,
  onTransitionIsoState,
  onRequestReview,
  onSubmitDecision,
  onUpdateRules,
}) => {
  const [isoFeedback, setIsoFeedback] = useState<string | null>(null);
  const [decisionComments, setDecisionComments] = useState<Record<string, string>>({});
  const [deadlineInput, setDeadlineInput] = useState('In 48h');
  const [selectedRoles, setSelectedRoles] = useState<ReviewRole[]>(requiredRoles);

  const activeReview = reviews.find((rw) => rw.revisionId === targetRevision.id) || reviews[0];

  function toggleRole(role: ReviewRole) {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  }

  return (
    <div className="space-y-4">
      {/* ISO 19650 Information State Control */}
      <div className="p-3 bg-soft-stone border border-light-outline-variant rounded-xs space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-30">
            ISO 19650 Information State · {targetRevision.revisionLabel}
          </span>
          <span className="font-mono text-[11px] font-semibold text-deep-navy">
            {targetRevision.isoState}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {ISO_STATES.map((st) => {
            const active = targetRevision.isoState === st;
            return (
              <button
                key={st}
                type="button"
                disabled={isReadOnly || active}
                onClick={() => {
                  const res = onTransitionIsoState(targetRevision.id, st);
                  setIsoFeedback(res.ok ? `Transitioned ${targetRevision.revisionLabel} → ${st}.` : res.reason || 'Transition blocked.');
                }}
                className={`py-1 rounded-xs font-mono text-[10px] uppercase border transition-colors cursor-pointer disabled:cursor-default ${
                  active
                    ? 'bg-deep-navy text-white border-deep-navy font-semibold'
                    : 'bg-white text-deep-navy border-light-outline-variant hover:border-deep-navy disabled:opacity-50'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        {isoFeedback && (
          <p className="font-mono text-[11px] text-bronze-30 pt-1">{isoFeedback}</p>
        )}
      </div>

      {/* Request Multi-Discipline Review */}
      {!isReadOnly && (
        <div className="p-3 bg-white border border-light-outline-variant rounded-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-deep-navy">
              Assign Discipline Reviewers
            </span>
            <input
              type="text"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              aria-label="Review Deadline"
              className="px-2 py-0.5 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] w-28 text-deep-navy"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ROLE_DEFAULT_ASSIGNEES) as ReviewRole[]).map((role) => {
              const checked = selectedRoles.includes(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => toggleRole(role)}
                  className={`px-2 py-0.5 rounded-xs border font-mono text-[10px] cursor-pointer ${
                    checked
                      ? 'bg-ivory-95 border-muted-bronze text-deep-navy font-medium'
                      : 'bg-white border-light-outline-variant text-charcoal/70'
                  }`}
                >
                  {checked ? '✓ ' : '+ '}
                  {role}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={selectedRoles.length === 0}
              onClick={() =>
                onRequestReview(
                  targetRevision.id,
                  'PUBLISHED',
                  selectedRoles.map((role) => ({
                    role,
                    reviewerName:
                      role === currentReviewRole ? currentUserName : ROLE_DEFAULT_ASSIGNEES[role],
                    deadline: deadlineInput,
                  }))
                )
              }
              className="px-3 py-1 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase font-medium hover:bg-bronze-80 disabled:opacity-40 cursor-pointer"
            >
              Submit {targetRevision.revisionLabel} for Review
            </button>
          </div>
        </div>
      )}

      {/* Active Review Matrix */}
      {activeReview ? (
        <div className="p-3 bg-white border border-light-outline-variant rounded-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-light-outline-variant pb-2">
            <div>
              <p className="font-mono text-[11px] font-semibold text-deep-navy">
                Review Gate · {activeReview.revisionLabel} → {activeReview.targetIsoState}
              </p>
              <p className="font-mono text-[10px] text-charcoal/75">
                Requested by {activeReview.requestedBy} · Overall: {activeReview.status}
              </p>
            </div>
            <span
              className={`font-mono text-[10px] uppercase font-semibold ${
                activeReview.status === 'Approved'
                  ? 'text-success'
                  : activeReview.status === 'Rejected'
                    ? 'text-error'
                    : 'text-bronze-40'
              }`}
            >
              {activeReview.status}
            </span>
          </div>

          <div className="space-y-2">
            {activeReview.reviewers.map((rv) => (
              <div
                key={rv.id}
                className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-mono text-[11px]">
                    <span className="font-semibold text-deep-navy">{rv.role}</span>
                    <span className="text-light-outline"> · </span>
                    <span className="text-charcoal">{rv.reviewerName}</span>
                    <span className="text-light-outline"> · Due {rv.deadline}</span>
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase font-semibold ${
                      rv.status === 'Approved'
                        ? 'text-success'
                        : rv.status === 'Rejected'
                          ? 'text-error'
                          : rv.status === 'Changes Requested'
                            ? 'text-warning'
                            : 'text-bronze-40'
                    }`}
                  >
                    {rv.status}
                  </span>
                </div>

                {rv.comment && (
                  <p className="font-body text-[12px] text-charcoal/85">{rv.comment}</p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={decisionComments[rv.id] || ''}
                    onChange={(e) =>
                      setDecisionComments((prev) => ({ ...prev, [rv.id]: e.target.value }))
                    }
                    placeholder="Add review note or condition..."
                    className="flex-1 min-w-[160px] px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px] text-deep-navy"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onSubmitDecision(
                        activeReview.id,
                        rv.id,
                        'Approved',
                        decisionComments[rv.id] || 'Approved for coordination'
                      )
                    }
                    className="px-2 py-1 bg-success text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSubmitDecision(
                        activeReview.id,
                        rv.id,
                        'Changes Requested',
                        decisionComments[rv.id] || 'Revision requested'
                      )
                    }
                    className="px-2 py-1 bg-ivory-95 border border-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Revise
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSubmitDecision(
                        activeReview.id,
                        rv.id,
                        'Rejected',
                        decisionComments[rv.id] || 'Rejected'
                      )
                    }
                    className="px-2 py-1 bg-error text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-3 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm text-charcoal/80">
          No active review record for {targetRevision.revisionLabel}. Assign discipline reviewers above to gate publishing or merging.
        </div>
      )}

      {/* Configurable Approval Gate Rules */}
      <div className="p-3 bg-soft-stone border border-light-outline-variant rounded-xs space-y-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-30 block">
          Governance & Approval Rules
        </span>
        <label className="flex items-center gap-2 font-body text-[12px] text-deep-navy cursor-pointer">
          <input
            type="checkbox"
            checked={rules.requireAffectedDisciplinesBeforePublish}
            onChange={(e) =>
              onUpdateRules({ requireAffectedDisciplinesBeforePublish: e.target.checked })
            }
          />
          Require approved discipline review before ISO 19650 PUBLISHED transition
        </label>
        <label className="flex items-center gap-2 font-body text-[12px] text-deep-navy cursor-pointer">
          <input
            type="checkbox"
            checked={rules.requireCoordinatorBeforeMergeToMain}
            onChange={(e) =>
              onUpdateRules({ requireCoordinatorBeforeMergeToMain: e.target.checked })
            }
          />
          Require approved branch review before merging into Main Design
        </label>
        <label className="flex items-center gap-2 font-body text-[12px] text-deep-navy cursor-pointer">
          <input
            type="checkbox"
            checked={rules.requireZeroCriticalHardClashesForPublish}
            onChange={(e) =>
              onUpdateRules({ requireZeroCriticalHardClashesForPublish: e.target.checked })
            }
          />
          Block PUBLISHED release when unresolved Hard Clashes exist
        </label>
      </div>
    </div>
  );
};

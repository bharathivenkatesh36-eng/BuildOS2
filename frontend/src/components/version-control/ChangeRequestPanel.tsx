import React, { useState } from 'react';
import type { DisciplineId } from '../../cad/types';
import type {
  ChangeRequestRecord,
  ChangeRequestStatus,
  DesignBranch,
  ReviewRole,
} from '../../engines/version-control/types';

interface ChangeRequestPanelProps {
  changeRequests: ChangeRequestRecord[];
  branches: DesignBranch[];
  activeBranchId: string;
  currentUserName: string;
  currentReviewRole: ReviewRole;
  isReadOnly: boolean;
  onCreateCR: (payload: Omit<ChangeRequestRecord, 'id' | 'createdAt' | 'updatedAt' | 'comments'>) => void;
  onUpdateStatus: (crId: string, status: ChangeRequestStatus, note?: string) => void;
  onAddComment: (crId: string, text: string) => void;
  onImplementCR: (crId: string) => void;
}

const ALL_DISC: DisciplineId[] = [
  'Architecture',
  'Structural',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Interior',
];

export const ChangeRequestPanel: React.FC<ChangeRequestPanelProps> = ({
  changeRequests,
  activeBranchId,
  currentUserName,
  currentReviewRole,
  isReadOnly,
  onCreateCR,
  onUpdateStatus,
  onAddComment,
  onImplementCR,
}) => {
  const [filter, setFilter] = useState<'ALL' | ChangeRequestStatus>('ALL');
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [riskAssessment, setRiskAssessment] = useState('Moderate — coordinate across disciplines');
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('High');
  const [affectedDiscs, setAffectedDiscs] = useState<DisciplineId[]>(['Architecture']);
  const [affectedIdsInput, setAffectedIdsInput] = useState('W-106, WN-101');
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});

  const visible =
    filter === 'ALL'
      ? changeRequests
      : changeRequests.filter((cr) => cr.status === filter);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            ['ALL', 'Draft', 'Submitted', 'In Review', 'Clarification Needed', 'Approved', 'Implemented', 'Rejected'] as Array<
              'ALL' | ChangeRequestStatus
            >
          ).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase cursor-pointer ${
                filter === st
                  ? 'bg-deep-navy text-white'
                  : 'bg-white border border-light-outline-variant text-charcoal hover:bg-ivory-95'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {!isReadOnly && (
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="px-2.5 py-1 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase font-medium cursor-pointer"
          >
            + New Change Request
          </button>
        )}
      </div>

      {creating && (
        <div className="p-3 bg-soft-stone border border-light-outline-variant rounded-xs space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="CR Title (e.g., Widen Corridor Door Opening)"
              className="md:col-span-2 px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as typeof priority)}
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
            >
              <option value="Low">Priority: Low</option>
              <option value="Medium">Priority: Medium</option>
              <option value="High">Priority: High</option>
              <option value="Critical">Priority: Critical</option>
            </select>
          </div>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for change..."
            className="w-full px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              type="text"
              value={proposedSolution}
              onChange={(e) => setProposedSolution(e.target.value)}
              placeholder="Proposed engineering solution..."
              className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
            />
            <input
              type="text"
              value={affectedIdsInput}
              onChange={(e) => setAffectedIdsInput(e.target.value)}
              placeholder="Affected component IDs (comma separated)"
              className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px] text-deep-navy"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_DISC.map((d) => {
              const sel = affectedDiscs.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() =>
                    setAffectedDiscs((prev) =>
                      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                    )
                  }
                  className={`px-2 py-0.5 rounded-xs border font-mono text-[10px] cursor-pointer ${
                    sel
                      ? 'bg-deep-navy text-white border-deep-navy'
                      : 'bg-white text-charcoal border-light-outline-variant'
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!title.trim()}
              onClick={() => {
                onCreateCR({
                  title: title.trim(),
                  description: proposedSolution || reason || title,
                  requester: currentUserName,
                  requesterRole: currentReviewRole,
                  assignedReviewer: 'David Kim, PE',
                  assignedReviewerRole: 'Structural Engineer',
                  reason: reason || 'Design coordination change',
                  proposedSolution: proposedSolution || 'Update model geometry and verify clashes',
                  riskAssessment,
                  priority,
                  status: 'Submitted',
                  affectedComponentIds: affectedIdsInput
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  affectedDisciplines: affectedDiscs.length ? affectedDiscs : ['Architecture'],
                  affectedDocumentIds: [],
                  linkedBranchId: activeBranchId,
                });
                setTitle('');
                setReason('');
                setProposedSolution('');
                setCreating(false);
              }}
              className="px-3 py-1 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase disabled:opacity-40 cursor-pointer"
            >
              Submit Change Request
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2 max-h-[340px] overflow-y-auto">
        {visible.map((cr) => (
          <div
            key={cr.id}
            className="p-3 bg-white border border-light-outline-variant rounded-xs space-y-2"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-deep-navy">{cr.id}</span>
                  <span className="text-light-outline">·</span>
                  <span className="text-bronze-40">{cr.priority}</span>
                  <span className="text-light-outline">·</span>
                  <span className="text-charcoal/75">{cr.affectedDisciplines.join(', ')}</span>
                </div>
                <p className="font-body text-body-sm font-semibold text-deep-navy mt-0.5">
                  {cr.title}
                </p>
              </div>
              <span
                className={`font-mono text-[10px] uppercase font-semibold ${
                  cr.status === 'Approved' || cr.status === 'Implemented'
                    ? 'text-success'
                    : cr.status === 'Rejected'
                      ? 'text-error'
                      : 'text-bronze-40'
                }`}
              >
                {cr.status}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[12px] font-body text-charcoal/85">
              <p>
                <strong className="text-deep-navy">Reason:</strong> {cr.reason}
              </p>
              <p>
                <strong className="text-deep-navy">Proposal:</strong> {cr.proposedSolution}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant/70">
              <span className="font-mono text-[10px] text-charcoal/75">
                Requester: {cr.requester} · Reviewer: {cr.assignedReviewer}
                {cr.linkedRevisionId ? ` · Linked: ${cr.linkedRevisionId}` : ''}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {cr.status !== 'Approved' && cr.status !== 'Implemented' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(cr.id, 'Approved', 'CR Approved for model implementation')}
                      className="px-2 py-0.5 bg-success text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(cr.id, 'Clarification Needed', 'Clarification requested')}
                      className="px-2 py-0.5 bg-ivory-95 border border-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                    >
                      Clarify
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(cr.id, 'Rejected', 'CR Rejected')}
                      className="px-2 py-0.5 bg-error text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                    >
                      Reject
                    </button>
                  </>
                )}
                {cr.status === 'Approved' && !isReadOnly && (
                  <button
                    type="button"
                    onClick={() => onImplementCR(cr.id)}
                    className="px-2.5 py-0.5 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Create Revision from CR
                  </button>
                )}
              </div>
            </div>

            {/* Inline comment box */}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={commentMap[cr.id] || ''}
                onChange={(e) => setCommentMap((p) => ({ ...p, [cr.id]: e.target.value }))}
                placeholder="Add CR review comment..."
                className="flex-1 px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-[12px]"
              />
              <button
                type="button"
                onClick={() => {
                  if ((commentMap[cr.id] || '').trim()) {
                    onAddComment(cr.id, commentMap[cr.id]);
                    setCommentMap((p) => ({ ...p, [cr.id]: '' }));
                  }
                }}
                className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
              >
                Post
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

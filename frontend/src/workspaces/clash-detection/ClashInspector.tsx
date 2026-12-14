import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  GitBranch,
  History,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  CanonicalBuildingModel,
  ClashStatus,
  DetectedClash,
  MepRouteNetwork,
  ProposedResolutionOption,
} from '../../cad/types';
import { analyzeClashResolution } from '../../engines/clash-detection/resolutionEngine';
import { COORDINATOR_ASSIGNEES } from './ClashIssueList';
import { IsolationScope } from './ClashViewport';

export type InspectorTab = 'inspector' | 'resolution' | 'log';

interface ClashInspectorProps {
  model: CanonicalBuildingModel;
  clash: DetectedClash | null;
  isolationScope: IsolationScope;
  onChangeIsolationScope: (scope: IsolationScope) => void;
  previewOptionId: string | null;
  onPreviewProposedRoute: (
    optionId: string | null,
    route: MepRouteNetwork | null
  ) => void;
  onApplyResolution: (option: ProposedResolutionOption) => void;
  onUpdateStatus: (status: ClashStatus, note?: string) => void;
  onAssign: (assignee: string) => void;
  onAddComment: (text: string) => void;
  onAddAttachment: (filename: string) => void;
  onAskAiResolution?: (clash: DetectedClash) => void;
  onOpenDisciplineWorkspace?: (discipline: string) => void;
}

const WORKFLOW_STATUSES: ClashStatus[] = [
  'Open',
  'Assigned',
  'Review',
  'Approved',
  'Resolved',
  'Reopened',
];

export const ClashInspector: React.FC<ClashInspectorProps> = ({
  model,
  clash,
  isolationScope,
  onChangeIsolationScope,
  previewOptionId,
  onPreviewProposedRoute,
  onApplyResolution,
  onUpdateStatus,
  onAssign,
  onAddComment,
  onAddAttachment,
  onAskAiResolution,
  onOpenDisciplineWorkspace,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('inspector');
  const [noteDraft, setNoteDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [attachmentDraft, setAttachmentDraft] = useState('');

  const resolutionOptions = useMemo(() => {
    if (!clash) return [];
    return analyzeClashResolution(model, clash);
  }, [model, clash]);

  if (!clash) {
    return (
      <aside className="w-[370px] shrink-0 bg-white border-l border-[#C6BDB0] flex flex-col items-center justify-center p-6 text-center">
        <CheckCircle2 className="w-8 h-8 text-emerald-600 mb-2" />
        <h3 className="font-serif text-base text-deep-navy">No Clash Selected</h3>
        <p className="text-[11px] text-charcoal/65 mt-1">
          Select an item in the Clash Register or click a 3D clash bounding box in the viewport to inspect component geometry and generate verified fixes.
        </p>
      </aside>
    );
  }

  return (
    <aside className="w-[370px] shrink-0 bg-white border-l border-[#C6BDB0] flex flex-col overflow-hidden">
      {/* Header & Tabs */}
      <div className="p-3 border-b border-[#C6BDB0] bg-soft-stone">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono font-bold text-deep-navy">
              {clash.code} · {clash.severity}
            </div>
            <div className="text-[10px] font-mono text-charcoal/60">
              {clash.severityTier || 'Major'} · {new Date(clash.detectedAt).toLocaleDateString()}
            </div>
          </div>
          <select
            aria-label="Clash status"
            value={clash.status}
            onChange={(e) => onUpdateStatus(e.target.value as ClashStatus)}
            className="h-7 px-2 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-semibold text-deep-navy"
          >
            {WORKFLOW_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2.5 grid grid-cols-3 border border-[#C6BDB0] rounded-[2px] overflow-hidden bg-white">
          {(
            [
              { id: 'inspector', label: 'Inspector', icon: AlertTriangle },
              { id: 'resolution', label: 'Resolution', icon: Wrench },
              { id: 'log', label: 'Issue Log', icon: MessageSquare },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`py-1.5 text-[10px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                  activeTab === t.id
                    ? 'bg-deep-navy text-white'
                    : 'text-deep-navy hover:bg-soft-stone'
                }`}
              >
                <Icon className="w-3 h-3" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === 'inspector' && (
          <>
            {/* Component A Card */}
            <div className="border border-[#C6BDB0] rounded-[2px] p-2.5 bg-soft-stone/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#DC2626] rounded-[1px]" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                    Component A · {clash.disciplineA}
                  </span>
                </div>
                <button
                  onClick={() =>
                    onChangeIsolationScope(isolationScope === 'a' ? 'all' : 'a')
                  }
                  className={`px-1.5 py-0.5 text-[9px] font-mono border rounded-[2px] flex items-center gap-1 ${
                    isolationScope === 'a'
                      ? 'bg-deep-navy text-white border-deep-navy'
                      : 'bg-white text-deep-navy border-[#C6BDB0]'
                  }`}
                >
                  <Eye className="w-2.5 h-2.5" /> Isolate A
                </button>
              </div>
              <div className="text-xs font-semibold text-deep-navy">{clash.elementAName}</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono text-charcoal/75 pt-1 border-t border-[#C6BDB0]/50">
                <span>ID: {clash.elementAId}</span>
                <span>Cat: {clash.elementACategory || 'Element'}</span>
                <span>
                  Dims:{' '}
                  {clash.elementADimsMm
                    ? `${clash.elementADimsMm.width}×${clash.elementADimsMm.depth}×${clash.elementADimsMm.height}mm`
                    : '—'}
                </span>
                <span>Mat: {clash.elementAMaterial || '—'}</span>
              </div>
              {onOpenDisciplineWorkspace && (
                <button
                  onClick={() => onOpenDisciplineWorkspace(clash.disciplineA)}
                  className="text-[10px] font-medium text-muted-bronze hover:underline"
                >
                  Open in {clash.disciplineA} Workspace →
                </button>
              )}
            </div>

            {/* Component B Card */}
            <div className="border border-[#C6BDB0] rounded-[2px] p-2.5 bg-soft-stone/40 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-[#0284C7] rounded-[1px]" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                    Component B · {clash.disciplineB}
                  </span>
                </div>
                <button
                  onClick={() =>
                    onChangeIsolationScope(isolationScope === 'b' ? 'all' : 'b')
                  }
                  className={`px-1.5 py-0.5 text-[9px] font-mono border rounded-[2px] flex items-center gap-1 ${
                    isolationScope === 'b'
                      ? 'bg-deep-navy text-white border-deep-navy'
                      : 'bg-white text-deep-navy border-[#C6BDB0]'
                  }`}
                >
                  <Eye className="w-2.5 h-2.5" /> Isolate B
                </button>
              </div>
              <div className="text-xs font-semibold text-deep-navy">{clash.elementBName}</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono text-charcoal/75 pt-1 border-t border-[#C6BDB0]/50">
                <span>ID: {clash.elementBId}</span>
                <span>Cat: {clash.elementBCategory || 'Element'}</span>
                <span>
                  Dims:{' '}
                  {clash.elementBDimsMm
                    ? `${clash.elementBDimsMm.width}×${clash.elementBDimsMm.depth}×${clash.elementBDimsMm.height}mm`
                    : '—'}
                </span>
                <span>Mat: {clash.elementBMaterial || '—'}</span>
              </div>
              {onOpenDisciplineWorkspace && (
                <button
                  onClick={() => onOpenDisciplineWorkspace(clash.disciplineB)}
                  className="text-[10px] font-medium text-muted-bronze hover:underline"
                >
                  Open in {clash.disciplineB} Workspace →
                </button>
              )}
            </div>

            {/* Geometric Clash Measurements */}
            <div className="border border-[#C6BDB0] rounded-[2px] p-2.5 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                Geometric Measurements
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                <div className="p-1.5 bg-soft-stone rounded-[2px]">
                  <div className="text-charcoal/55">Penetration Depth</div>
                  <div className="text-xs font-bold text-deep-navy">
                    {Math.round(clash.penetrationMm)} mm
                  </div>
                </div>
                <div className="p-1.5 bg-soft-stone rounded-[2px]">
                  <div className="text-charcoal/55">Overlap Volume</div>
                  <div className="text-xs font-bold text-deep-navy">
                    {(clash.overlapVolumeCm3 ?? 0).toLocaleString()} cm³
                  </div>
                </div>
                <div className="p-1.5 bg-soft-stone rounded-[2px]">
                  <div className="text-charcoal/55">Actual vs Req. Gap</div>
                  <div className="text-xs font-bold text-deep-navy">
                    {Math.round(clash.clearanceMm)} / {clash.requiredClearanceMm ?? 50} mm
                  </div>
                </div>
                <div className="p-1.5 bg-soft-stone rounded-[2px]">
                  <div className="text-charcoal/55">Clearance Deficit</div>
                  <div className="text-xs font-bold text-red-700">
                    {Math.round(clash.clearanceDeficitMm ?? 0)} mm
                  </div>
                </div>
              </div>

              <div className="text-[10px] font-mono text-charcoal/70 space-y-0.5 pt-1 border-t border-[#C6BDB0]/50">
                <div>
                  Location: {clash.floorName || clash.floorId} · {clash.zoneName || 'Zone'} · Grid{' '}
                  {clash.gridRef}
                </div>
                <div>
                  Centroid: ({Math.round(clash.centerMm.x)}, {Math.round(clash.centerMm.y)},{' '}
                  {Math.round(clash.centerMm.z)}) mm
                </div>
                <div>
                  Bounds X:[{Math.round(clash.boundsMm.minX)}..{Math.round(clash.boundsMm.maxX)}] Y:[
                  {Math.round(clash.boundsMm.minY)}..{Math.round(clash.boundsMm.maxY)}] Z:[
                  {Math.round(clash.boundsMm.minZ)}..{Math.round(clash.boundsMm.maxZ)}]
                </div>
              </div>
            </div>

            {clash.resolutionNote && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-[2px] text-[10px] text-emerald-900">
                <div className="font-bold uppercase tracking-wider mb-0.5">
                  Resolution Note
                </div>
                {clash.resolutionNote}
              </div>
            )}
          </>
        )}

        {activeTab === 'resolution' && (
          <>
            <div className="p-2.5 bg-soft-stone border border-[#C6BDB0] rounded-[2px] space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-muted-bronze" />
                Geometry-Verified Resolution Analysis
              </div>
              <p className="text-[10px] text-charcoal/70 leading-relaxed">
                Each candidate below is simulated against the live 3D canonical model before modifying any geometry. Preview in 3D before accepting.
              </p>
            </div>

            {resolutionOptions.map((opt) => {
              const isPreviewing = previewOptionId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`border rounded-[2px] p-2.5 space-y-2 ${
                    isPreviewing
                      ? 'border-emerald-600 bg-emerald-50/40'
                      : 'border-[#C6BDB0] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-deep-navy">{opt.title}</div>
                      <div className="text-[10px] text-charcoal/70 mt-0.5">
                        {opt.description}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-mono font-bold rounded-[2px] border shrink-0 ${
                        opt.resultingClashCount === 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      {opt.resultingClashCount === 0
                        ? '0 Remaining'
                        : `${opt.resultingClashCount} Remaining`}
                    </span>
                  </div>

                  {/* Original vs Proposed Delta Comparison */}
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono bg-soft-stone p-2 rounded-[2px]">
                    <div>
                      <div className="text-charcoal/55">Original Gap</div>
                      <div className="font-semibold text-red-700">
                        {Math.round(clash.clearanceMm)} mm
                      </div>
                    </div>
                    <div>
                      <div className="text-charcoal/55">Proposed Gap</div>
                      <div className="font-semibold text-emerald-700">
                        {Math.round(opt.resultingMinClearanceMm)} mm
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {opt.proposedRoute && (
                      <button
                        onClick={() =>
                          onPreviewProposedRoute(
                            isPreviewing ? null : opt.id,
                            isPreviewing ? null : opt.proposedRoute || null
                          )
                        }
                        className={`flex-1 py-1.5 text-[10px] font-medium rounded-[2px] border flex items-center justify-center gap-1 ${
                          isPreviewing
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-deep-navy border-[#C6BDB0] hover:border-emerald-600'
                        }`}
                      >
                        <GitBranch className="w-3 h-3" />
                        {isPreviewing ? 'Hide 3D Preview' : 'Preview in 3D'}
                      </button>
                    )}

                    <button
                      onClick={() => onApplyResolution(opt)}
                      className="flex-1 py-1.5 text-[10px] font-semibold bg-deep-navy text-white rounded-[2px] hover:bg-deep-navy/90 flex items-center justify-center gap-1"
                    >
                      <CheckCircle2 className="w-3 h-3 text-muted-bronze" />
                      Accept & Verify
                    </button>
                  </div>
                </div>
              );
            })}

            {resolutionOptions.length === 0 && (
              <div className="p-3 border border-[#C6BDB0] rounded-[2px] text-[11px] text-charcoal/70">
                No automatic route offset clears this structural geometry without secondary collisions. Use the 2D/3D editor or discipline workspace to adjust structural/architectural members.
              </div>
            )}

            {previewOptionId && (
              <button
                onClick={() => onPreviewProposedRoute(null, null)}
                className="w-full py-1.5 border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy hover:bg-soft-stone flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Discard Active 3D Preview
              </button>
            )}

            {/* Quick Status Actions */}
            <div className="pt-2 border-t border-[#C6BDB0]/60 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                Manual Sign-Off
              </div>
              <input
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add field coordination / waiver note..."
                className="w-full h-8 px-2 border border-[#C6BDB0] rounded-[2px] text-[11px]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => {
                    onUpdateStatus('Approved', noteDraft || 'Approved with field sleeve');
                    setNoteDraft('');
                  }}
                  className="py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-[2px] text-[10px] font-semibold hover:bg-emerald-100"
                >
                  Approve Exception
                </button>
                <button
                  onClick={() => {
                    onUpdateStatus('Review', noteDraft || 'Escalated for design review');
                    setNoteDraft('');
                  }}
                  className="py-1.5 bg-blue-50 border border-blue-200 text-blue-700 rounded-[2px] text-[10px] font-semibold hover:bg-blue-100"
                >
                  Send to Review
                </button>
              </div>
            </div>

            {onAskAiResolution && (
              <button
                onClick={() => onAskAiResolution(clash)}
                className="w-full py-2 bg-soft-stone border border-[#C6BDB0] hover:border-muted-bronze rounded-[2px] text-[10px] font-semibold text-deep-navy flex items-center justify-center gap-1.5"
              >
                <Bot className="w-3.5 h-3.5 text-muted-bronze" />
                Ask Coordination Assistant About {clash.code}
              </button>
            )}
          </>
        )}

        {activeTab === 'log' && (
          <>
            {/* Local state transparency notice */}
            <div className="p-2 bg-soft-stone border border-[#C6BDB0] rounded-[2px] text-[10px] text-charcoal/70">
              Issue workflow state (assignee, comments, attachments, audit log) is stored locally via the client coordination service interface.
            </div>

            {/* Assignee */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                Assigned Coordinator
              </label>
              <select
                value={clash.assignee || ''}
                onChange={(e) => {
                  if (e.target.value) onAssign(e.target.value);
                }}
                className="w-full h-8 px-2 bg-white border border-[#C6BDB0] rounded-[2px] text-[11px] text-deep-navy"
              >
                <option value="">Unassigned</option>
                {COORDINATOR_ASSIGNEES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            {/* Comments Thread */}
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy">
                Discussion ({clash.comments?.length || 0})
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {(clash.comments || []).map((c) => (
                  <div
                    key={c.id}
                    className="p-2 bg-soft-stone border border-[#C6BDB0]/70 rounded-[2px] text-[11px]"
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono text-charcoal/60 mb-0.5">
                      <span className="font-bold text-deep-navy">
                        {c.author} · {c.role}
                      </span>
                      <span>{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-charcoal/85">{c.text}</p>
                  </div>
                ))}
                {(clash.comments || []).length === 0 && (
                  <p className="text-[10px] text-charcoal/55">No comments recorded yet.</p>
                )}
              </div>

              <div className="flex gap-1.5">
                <input
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && commentDraft.trim()) {
                      onAddComment(commentDraft);
                      setCommentDraft('');
                    }
                  }}
                  placeholder="Add review comment..."
                  className="flex-1 h-8 px-2 border border-[#C6BDB0] rounded-[2px] text-[11px]"
                />
                <button
                  onClick={() => {
                    if (!commentDraft.trim()) return;
                    onAddComment(commentDraft);
                    setCommentDraft('');
                  }}
                  className="px-2.5 h-8 bg-deep-navy text-white rounded-[2px] text-[10px] flex items-center gap-1"
                >
                  <Send className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Attachments */}
            <div className="space-y-1.5 pt-2 border-t border-[#C6BDB0]/60">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy flex items-center gap-1">
                <Paperclip className="w-3 h-3 text-muted-bronze" />
                Reference Attachments ({clash.attachments?.length || 0})
              </div>
              <div className="flex flex-wrap gap-1">
                {(clash.attachments || []).map((att, idx) => (
                  <span
                    key={`${att}-${idx}`}
                    className="px-1.5 py-0.5 bg-soft-stone border border-[#C6BDB0] rounded-[2px] text-[10px] font-mono text-deep-navy"
                  >
                    {att}
                  </span>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  value={attachmentDraft}
                  onChange={(e) => setAttachmentDraft(e.target.value)}
                  placeholder="e.g. RFI-042_Beam_Sleeve.pdf"
                  className="flex-1 h-7 px-2 border border-[#C6BDB0] rounded-[2px] text-[10px] font-mono"
                />
                <button
                  onClick={() => {
                    if (!attachmentDraft.trim()) return;
                    onAddAttachment(attachmentDraft);
                    setAttachmentDraft('');
                  }}
                  className="px-2 h-7 border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium hover:border-muted-bronze"
                >
                  Attach
                </button>
              </div>
            </div>

            {/* Audit History */}
            <div className="space-y-1.5 pt-2 border-t border-[#C6BDB0]/60">
              <div className="text-[10px] font-bold uppercase tracking-wider text-deep-navy flex items-center gap-1">
                <History className="w-3 h-3 text-muted-bronze" />
                Audit History
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {(clash.history || []).map((h) => (
                  <div key={h.id} className="text-[10px] font-mono text-charcoal/75">
                    <span className="text-charcoal/50">
                      {new Date(h.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>{' '}
                    <span className="font-semibold text-deep-navy">{h.actor}:</span> {h.action}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};

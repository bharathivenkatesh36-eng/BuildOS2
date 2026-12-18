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
      <aside className="w-full lg:w-[308px] xl:w-[324px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col items-center justify-center p-6 text-center">
        <CheckCircle2 className="w-8 h-8 text-success mb-2" />
        <h3 className="font-headline text-title-md text-deep-navy">No Clash Selected</h3>
        <p className="font-body text-body-sm text-light-outline mt-1">
          Select an item in the Clash Register or click a 3D clash bounding box in the viewport to inspect geometry and verified fixes.
        </p>
      </aside>
    );
  }

  return (
    <aside className="w-full lg:w-[308px] xl:w-[324px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-light-outline-variant flex flex-col overflow-hidden">
      {/* Header & Tabs */}
      <div className="p-3 border-b border-light-outline-variant bg-ivory-95/50">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono font-semibold text-deep-navy">
              {clash.code} · {clash.severity}
            </div>
            <div className="text-[10px] font-mono text-bronze-40">
              {clash.severityTier || 'Major'} · {new Date(clash.detectedAt).toLocaleDateString()}
            </div>
          </div>
          <select
            aria-label="Clash status"
            value={clash.status}
            onChange={(e) => onUpdateStatus(e.target.value as ClashStatus)}
            className="h-7 px-2 bg-white border border-light-outline-variant rounded-xs text-[10px] font-mono uppercase text-deep-navy cursor-pointer"
          >
            {WORKFLOW_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-2.5 grid grid-cols-3 border border-light-outline-variant rounded-xs overflow-hidden bg-white">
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
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`py-1.5 text-[10px] font-mono uppercase flex items-center justify-center gap-1 transition-colors cursor-pointer ${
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
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 arch-scroll">
        {activeTab === 'inspector' && (
          <>
            {/* Component A Card */}
            <div className="border border-light-outline-variant rounded-xs p-2.5 bg-soft-stone/50 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-error rounded-xs" />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy">
                    Component A · {clash.disciplineA}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeIsolationScope(isolationScope === 'a' ? 'all' : 'a')
                  }
                  className={`px-2 py-0.5 text-[9px] font-mono uppercase border rounded-xs flex items-center gap-1 cursor-pointer transition-colors ${
                    isolationScope === 'a'
                      ? 'bg-deep-navy text-warm-ivory border-deep-navy'
                      : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
                  }`}
                >
                  <Eye className="w-2.5 h-2.5" /> Isolate A
                </button>
              </div>
              <div className="text-xs font-semibold text-deep-navy">{clash.elementAName}</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono text-charcoal/75 pt-1.5 border-t border-light-outline-variant/70">
                <span>ID: {clash.elementAId}</span>
                <span>Cat: {clash.elementACategory || 'Element'}</span>
                <span className="tabular-nums">
                  Dims:{' '}
                  {clash.elementADimsMm
                    ? `${clash.elementADimsMm.width}×${clash.elementADimsMm.depth}×${clash.elementADimsMm.height}mm`
                    : '—'}
                </span>
                <span>Mat: {clash.elementAMaterial || '—'}</span>
              </div>
              {onOpenDisciplineWorkspace && (
                <button
                  type="button"
                  onClick={() => onOpenDisciplineWorkspace(clash.disciplineA)}
                  className="font-mono text-[10px] uppercase text-bronze-40 hover:text-deep-navy hover:underline cursor-pointer"
                >
                  Open in {clash.disciplineA} →
                </button>
              )}
            </div>

            {/* Component B Card */}
            <div className="border border-light-outline-variant rounded-xs p-2.5 bg-soft-stone/50 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 bg-deep-navy rounded-xs" />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy">
                    Component B · {clash.disciplineB}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onChangeIsolationScope(isolationScope === 'b' ? 'all' : 'b')
                  }
                  className={`px-2 py-0.5 text-[9px] font-mono uppercase border rounded-xs flex items-center gap-1 cursor-pointer transition-colors ${
                    isolationScope === 'b'
                      ? 'bg-deep-navy text-warm-ivory border-deep-navy'
                      : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
                  }`}
                >
                  <Eye className="w-2.5 h-2.5" /> Isolate B
                </button>
              </div>
              <div className="text-xs font-semibold text-deep-navy">{clash.elementBName}</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px] font-mono text-charcoal/75 pt-1.5 border-t border-light-outline-variant/70">
                <span>ID: {clash.elementBId}</span>
                <span>Cat: {clash.elementBCategory || 'Element'}</span>
                <span className="tabular-nums">
                  Dims:{' '}
                  {clash.elementBDimsMm
                    ? `${clash.elementBDimsMm.width}×${clash.elementBDimsMm.depth}×${clash.elementBDimsMm.height}mm`
                    : '—'}
                </span>
                <span>Mat: {clash.elementBMaterial || '—'}</span>
              </div>
              {onOpenDisciplineWorkspace && (
                <button
                  type="button"
                  onClick={() => onOpenDisciplineWorkspace(clash.disciplineB)}
                  className="font-mono text-[10px] uppercase text-bronze-40 hover:text-deep-navy hover:underline cursor-pointer"
                >
                  Open in {clash.disciplineB} →
                </button>
              )}
            </div>

            {/* Geometric Clash Measurements */}
            <div className="border border-light-outline-variant rounded-xs p-2.5 space-y-2 bg-white">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy">
                Geometric Measurements
              </div>
              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                <div className="p-2 bg-soft-stone border border-light-outline-variant/60 rounded-xs">
                  <div className="text-charcoal/60 uppercase text-[9px]">Penetration Depth</div>
                  <div className="text-xs font-semibold text-deep-navy tabular-nums mt-0.5">
                    {Math.round(clash.penetrationMm)} mm
                  </div>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant/60 rounded-xs">
                  <div className="text-charcoal/60 uppercase text-[9px]">Overlap Volume</div>
                  <div className="text-xs font-semibold text-deep-navy tabular-nums mt-0.5">
                    {(clash.overlapVolumeCm3 ?? 0).toLocaleString()} cm³
                  </div>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant/60 rounded-xs">
                  <div className="text-charcoal/60 uppercase text-[9px]">Actual vs Req. Gap</div>
                  <div className="text-xs font-semibold text-deep-navy tabular-nums mt-0.5">
                    {Math.round(clash.clearanceMm)} / {clash.requiredClearanceMm ?? 50} mm
                  </div>
                </div>
                <div className="p-2 bg-soft-stone border border-light-outline-variant/60 rounded-xs">
                  <div className="text-charcoal/60 uppercase text-[9px]">Clearance Deficit</div>
                  <div className="text-xs font-semibold text-error tabular-nums mt-0.5">
                    {Math.round(clash.clearanceDeficitMm ?? 0)} mm
                  </div>
                </div>
              </div>

              <div className="text-[10px] font-mono text-charcoal/70 space-y-0.5 pt-1.5 border-t border-light-outline-variant/60 tabular-nums">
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
              <div className="p-2.5 bg-success/10 border border-success/40 rounded-xs text-[10px] text-deep-navy">
                <div className="font-mono font-semibold uppercase tracking-wider text-success mb-0.5">
                  Resolution Note
                </div>
                {clash.resolutionNote}
              </div>
            )}
          </>
        )}

        {activeTab === 'resolution' && (
          <>
            <div className="p-2.5 bg-ivory-95/60 border border-light-outline-variant rounded-xs space-y-1">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-muted-bronze" />
                Geometry-Verified Resolution
              </div>
              <p className="text-[11px] text-charcoal/75 leading-relaxed">
                Simulated against the live 3D canonical model before modifying geometry. Preview in 3D before accepting.
              </p>
            </div>

            {resolutionOptions.map((opt) => {
              const isPreviewing = previewOptionId === opt.id;
              return (
                <div
                  key={opt.id}
                  className={`border rounded-xs p-2.5 space-y-2 transition-colors ${
                    isPreviewing
                      ? 'border-success bg-success/5'
                      : 'border-light-outline-variant bg-white hover:border-muted-bronze/70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold text-deep-navy">{opt.title}</div>
                      <div className="text-[10px] text-charcoal/70 mt-0.5">
                        {opt.description}
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-mono uppercase rounded-xs border shrink-0 tabular-nums ${
                        opt.resultingClashCount === 0
                          ? 'bg-success/10 text-success border-success/40'
                          : 'bg-warning/10 text-warning border-warning/40'
                      }`}
                    >
                      {opt.resultingClashCount === 0
                        ? '0 Remaining'
                        : `${opt.resultingClashCount} Remaining`}
                    </span>
                  </div>

                  {/* Original vs Proposed Delta Comparison */}
                  <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono bg-soft-stone p-2 rounded-xs tabular-nums">
                    <div>
                      <div className="text-charcoal/55 uppercase text-[9px]">Original Gap</div>
                      <div className="font-semibold text-error">
                        {Math.round(clash.clearanceMm)} mm
                      </div>
                    </div>
                    <div>
                      <div className="text-charcoal/55 uppercase text-[9px]">Proposed Gap</div>
                      <div className="font-semibold text-success">
                        {Math.round(opt.resultingMinClearanceMm)} mm
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {opt.proposedRoute && (
                      <button
                        type="button"
                        onClick={() =>
                          onPreviewProposedRoute(
                            isPreviewing ? null : opt.id,
                            isPreviewing ? null : opt.proposedRoute || null
                          )
                        }
                        className={`flex-1 py-1.5 text-[10px] font-mono uppercase rounded-xs border flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          isPreviewing
                            ? 'bg-success text-white border-success'
                            : 'bg-white text-deep-navy border-light-outline-variant hover:border-deep-navy'
                        }`}
                      >
                        <GitBranch className="w-3 h-3" />
                        {isPreviewing ? 'Hide Preview' : 'Preview 3D'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onApplyResolution(opt)}
                      className="flex-1 py-1.5 text-[10px] font-mono uppercase bg-deep-navy text-warm-ivory rounded-xs hover:bg-navy-20 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3 h-3 text-muted-bronze" />
                      Accept &amp; Verify
                    </button>
                  </div>
                </div>
              );
            })}

            {resolutionOptions.length === 0 && (
              <div className="p-3 border border-light-outline-variant rounded-xs text-[11px] text-charcoal/70">
                No automatic route offset clears this structural geometry without secondary collisions. Use the 2D/3D editor or discipline workspace to adjust structural/architectural members.
              </div>
            )}

            {previewOptionId && (
              <button
                type="button"
                onClick={() => onPreviewProposedRoute(null, null)}
                className="w-full py-1.5 border border-light-outline-variant rounded-xs text-[10px] font-mono uppercase text-deep-navy hover:bg-soft-stone flex items-center justify-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Discard Active 3D Preview
              </button>
            )}

            {/* Quick Status Actions */}
            <div className="pt-2.5 border-t border-light-outline-variant space-y-2">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy">
                Manual Sign-Off
              </div>
              <input
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add field coordination / waiver note..."
                className="w-full h-8 px-2.5 bg-soft-stone/50 border border-light-outline-variant rounded-xs text-[11px] text-deep-navy focus:outline-none focus:border-deep-navy"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStatus('Approved', noteDraft || 'Approved with field sleeve');
                    setNoteDraft('');
                  }}
                  className="py-1.5 bg-success/10 border border-success/40 text-success rounded-xs font-mono text-[10px] uppercase hover:bg-success/15 cursor-pointer"
                >
                  Approve Waiver
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateStatus('Review', noteDraft || 'Escalated for design review');
                    setNoteDraft('');
                  }}
                  className="py-1.5 bg-ivory-95 border border-muted-bronze/60 text-deep-navy rounded-xs font-mono text-[10px] uppercase hover:border-deep-navy cursor-pointer"
                >
                  Send to Review
                </button>
              </div>
            </div>

            {onAskAiResolution && (
              <button
                type="button"
                onClick={() => onAskAiResolution(clash)}
                className="w-full py-2 bg-soft-stone border border-light-outline-variant hover:border-muted-bronze rounded-xs font-mono text-[10px] uppercase text-deep-navy flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5 text-muted-bronze" />
                Ask Assistant About {clash.code}
              </button>
            )}
          </>
        )}

        {activeTab === 'log' && (
          <>
            {/* Local state transparency notice */}
            <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs text-[10px] text-charcoal/70">
              Issue workflow state (assignee, comments, attachments, audit log) is persisted locally via the coordination service interface.
            </div>

            {/* Assignee */}
            <div className="space-y-1">
              <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy">
                Assigned Coordinator
              </label>
              <select
                value={clash.assignee || ''}
                onChange={(e) => {
                  if (e.target.value) onAssign(e.target.value);
                }}
                className="w-full h-8 px-2 bg-white border border-light-outline-variant rounded-xs text-[11px] text-deep-navy focus:outline-none focus:border-deep-navy"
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
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy">
                Discussion ({clash.comments?.length || 0})
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto arch-scroll">
                {(clash.comments || []).map((c) => (
                  <div
                    key={c.id}
                    className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs text-[11px]"
                  >
                    <div className="flex items-center justify-between text-[9px] font-mono text-charcoal/60 mb-0.5">
                      <span className="font-semibold text-deep-navy">
                        {c.author} · {c.role}
                      </span>
                      <span className="tabular-nums">
                        {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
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
                  className="flex-1 h-8 px-2 bg-soft-stone/40 border border-light-outline-variant rounded-xs text-[11px] focus:outline-none focus:border-deep-navy"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!commentDraft.trim()) return;
                    onAddComment(commentDraft);
                    setCommentDraft('');
                  }}
                  className="px-2.5 h-8 bg-deep-navy text-warm-ivory rounded-xs text-[10px] flex items-center gap-1 cursor-pointer hover:bg-navy-20"
                >
                  <Send className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Attachments */}
            <div className="space-y-1.5 pt-2 border-t border-light-outline-variant">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy flex items-center gap-1">
                <Paperclip className="w-3 h-3 text-muted-bronze" />
                Reference Attachments ({clash.attachments?.length || 0})
              </div>
              <div className="flex flex-wrap gap-1">
                {(clash.attachments || []).map((att, idx) => (
                  <span
                    key={`${att}-${idx}`}
                    className="px-1.5 py-0.5 bg-soft-stone border border-light-outline-variant rounded-xs text-[10px] font-mono text-deep-navy"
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
                  className="flex-1 h-7 px-2 bg-soft-stone/40 border border-light-outline-variant rounded-xs text-[10px] font-mono focus:outline-none focus:border-deep-navy"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!attachmentDraft.trim()) return;
                    onAddAttachment(attachmentDraft);
                    setAttachmentDraft('');
                  }}
                  className="px-2 h-7 border border-light-outline-variant rounded-xs text-[10px] font-mono uppercase hover:border-muted-bronze cursor-pointer"
                >
                  Attach
                </button>
              </div>
            </div>

            {/* Audit History */}
            <div className="space-y-1.5 pt-2 border-t border-light-outline-variant">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-deep-navy flex items-center gap-1">
                <History className="w-3 h-3 text-muted-bronze" />
                Audit History
              </div>
              <div className="space-y-1 max-h-36 overflow-y-auto arch-scroll">
                {(clash.history || []).map((h) => (
                  <div key={h.id} className="text-[10px] font-mono text-charcoal/75">
                    <span className="text-charcoal/50 tabular-nums">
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

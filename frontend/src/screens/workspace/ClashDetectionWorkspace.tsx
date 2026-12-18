import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  GitCompare,
  Layers,
  Radar,
  Sliders,
} from 'lucide-react';
import { useBuildingStore } from '../../cad/store';
import {
  ClashSeverityTier,
  ClashStatus,
  DetectedClash,
  MepRouteNetwork,
  ProposedResolutionOption,
} from '../../cad/types';
import { AppShell } from '../../components/AppShell';
import { useBuildOS } from '../../context/BuildOSContext';
import { createClashRulePreset } from '../../engines/clash-detection/clashRules';
import {
  createClashNoteCloud,
  subscribeProjectClashNotes,
  type CloudClashNote,
} from '../../services/cloudSyncService';
import { ClashComparisonView } from '../../workspaces/clash-detection/ClashComparisonView';
import { ClashInspector } from '../../workspaces/clash-detection/ClashInspector';
import {
  ClashFilterState,
  ClashIssueList,
} from '../../workspaces/clash-detection/ClashIssueList';
import { ClashReportModal } from '../../workspaces/clash-detection/ClashReportModal';
import { ClashRulesPanel } from '../../workspaces/clash-detection/ClashRulesPanel';
import { ClashStatistics } from '../../workspaces/clash-detection/ClashStatistics';
import {
  ClashViewport,
  CompareViewMode,
  IsolationScope,
} from '../../workspaces/clash-detection/ClashViewport';

type CoordinationSubView = 'coordination' | 'rules' | 'comparison';

function toCloudClashStatus(status: ClashStatus): CloudClashNote['status'] {
  switch (status) {
    case 'Approved':
    case 'Resolved':
      return 'Resolved';
    case 'Review':
      return 'In Review';
    case 'Assigned':
      return 'Assigned';
    default:
      return 'Open';
  }
}

const INITIAL_FILTERS: ClashFilterState = {
  search: '',
  discipline: 'All',
  clashType: 'All',
  severityTier: 'All',
  status: 'All',
  floorId: 'All',
  componentQuery: '',
  sortBy: 'severity',
};

const TIER_WEIGHT: Record<ClashSeverityTier, number> = {
  Critical: 4,
  Major: 3,
  Moderate: 2,
  Minor: 1,
};

export const ClashDetectionWorkspace: React.FC = () => {
  const {
    navigate,
    activeProject,
    activeRole,
    user,
    authReady,
    firebaseUser,
    activeCloudProjectId,
  } = useBuildOS();
  const {
    modelsByProject,
    activeProjectId,
    activeClashId,
    setActiveClashId,
    setSelectedIds,
    setActiveDiscipline,
    lastClashRunSummary,
    revisionSnapshotsByProject,
    updateClashRules,
    runClashCheck,
    updateClashStatus,
    assignClash,
    addClashComment,
    addClashAttachment,
    bulkUpdateClashes,
    applyProposedResolution,
    captureRevisionSnapshot,
  } = useBuildingStore();

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];
  const clashes = model.clashes || [];
  const rules =
    model.clashRules ||
    createClashRulePreset('full-6-discipline', model.clashClearanceMm ?? 50);
  const snapshots = revisionSnapshotsByProject[model.projectId] || [];

  const [subView, setSubView] = useState<CoordinationSubView>('coordination');
  const [filters, setFilters] = useState<ClashFilterState>(INITIAL_FILTERS);
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [isolationScope, setIsolationScope] = useState<IsolationScope>('all');
  const [ghostContext, setGhostContext] = useState(false);

  const [previewOptionId, setPreviewOptionId] = useState<string | null>(null);
  const [proposedRoutePreview, setProposedRoutePreview] =
    useState<MepRouteNetwork | null>(null);
  const [compareMode, setCompareMode] = useState<CompareViewMode>('split');

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [runToast, setRunToast] = useState<string | null>(null);
  const [cloudClashNotes, setCloudClashNotes] = useState<CloudClashNote[]>([]);

  const captureFnRef = useRef<(() => string | null) | null>(null);
  const isReadOnly = activeRole === 'Reviewer';
  const isCloudLive = Boolean(authReady && firebaseUser && firebaseUser.emailVerified && activeCloudProjectId);

  useEffect(() => {
    if (!isCloudLive || !activeCloudProjectId) {
      setCloudClashNotes([]);
      return;
    }
    const unsub = subscribeProjectClashNotes(activeCloudProjectId, (notes) => {
      setCloudClashNotes(notes);
    });
    return () => unsub();
  }, [isCloudLive, activeCloudProjectId]);

  const filteredClashes = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const compQ = filters.componentQuery.trim().toLowerCase();

    const list = clashes.filter((c) => {
      if (
        filters.discipline !== 'All' &&
        c.disciplineA !== filters.discipline &&
        c.disciplineB !== filters.discipline
      ) {
        return false;
      }
      if (filters.clashType !== 'All' && c.severity !== filters.clashType) {
        return false;
      }
      const tier: ClashSeverityTier =
        c.severityTier || (c.severity === 'Hard Clash' ? 'Critical' : 'Moderate');
      if (filters.severityTier !== 'All' && tier !== filters.severityTier) {
        return false;
      }
      if (filters.status !== 'All' && c.status !== filters.status) {
        return false;
      }
      if (filters.floorId !== 'All' && c.floorId !== filters.floorId) {
        return false;
      }
      if (compQ) {
        const hayComp = `${c.elementAId} ${c.elementAName} ${c.elementACategory || ''} ${c.elementBId} ${c.elementBName} ${c.elementBCategory || ''}`.toLowerCase();
        if (!hayComp.includes(compQ)) return false;
      }
      if (q) {
        const hay = `${c.code} ${c.elementAName} ${c.elementBName} ${c.gridRef} ${c.zoneName || ''} ${c.floorName || ''} ${c.disciplineA} ${c.disciplineB}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (filters.sortBy === 'overlap') {
        const scoreA =
          a.severity === 'Hard Clash'
            ? a.penetrationMm + 1000
            : a.clearanceDeficitMm ?? Math.max(0, 50 - a.clearanceMm);
        const scoreB =
          b.severity === 'Hard Clash'
            ? b.penetrationMm + 1000
            : b.clearanceDeficitMm ?? Math.max(0, 50 - b.clearanceMm);
        return scoreB - scoreA;
      }
      if (filters.sortBy === 'discipline') {
        return `${a.disciplineA}-${a.disciplineB}`.localeCompare(
          `${b.disciplineA}-${b.disciplineB}`
        );
      }
      if (filters.sortBy === 'date') {
        return b.detectedAt.localeCompare(a.detectedAt);
      }
      const wa =
        TIER_WEIGHT[
          a.severityTier || (a.severity === 'Hard Clash' ? 'Critical' : 'Moderate')
        ];
      const wb =
        TIER_WEIGHT[
          b.severityTier || (b.severity === 'Hard Clash' ? 'Critical' : 'Moderate')
        ];
      if (wb !== wa) return wb - wa;
      return b.penetrationMm - a.penetrationMm;
    });

    return sorted;
  }, [clashes, filters]);

  const activeClash: DetectedClash | null = useMemo(() => {
    return (
      filteredClashes.find((c) => c.id === activeClashId) ||
      clashes.find((c) => c.id === activeClashId) ||
      filteredClashes[0] ||
      clashes[0] ||
      null
    );
  }, [filteredClashes, clashes, activeClashId]);

  const showToast = (msg: string) => {
    setRunToast(msg);
    setTimeout(() => setRunToast(null), 3600);
  };

  const handleRunDetection = (customClearanceMm?: number) => {
    const nextRules =
      typeof customClearanceMm === 'number'
        ? { ...rules, defaultClearanceMm: customClearanceMm }
        : rules;
    const detected = runClashCheck(nextRules);
    setPreviewOptionId(null);
    setProposedRoutePreview(null);
    const summary = useBuildingStore.getState().lastClashRunSummary;
    showToast(
      `Scan complete in ${summary?.durationMs ?? 1}ms · ${detected.length} clashes across ${
        summary?.candidateCount ?? 0
      } elements`
    );
  };

  const handleSelectClash = (cid: string) => {
    setActiveClashId(cid);
    setPreviewOptionId(null);
    setProposedRoutePreview(null);
    if (subView !== 'coordination') {
      setSubView('coordination');
    }
  };

  const handleApplyResolution = (opt: ProposedResolutionOption) => {
    if (!activeClash || isReadOnly) return;
    const remaining = applyProposedResolution(activeClash.id, {
      proposedRoute: opt.proposedRoute,
      targetElementId: opt.targetElementId,
      deltaZMm: opt.deltaZMm,
      summaryNote: `${opt.title}: ${opt.description}`,
    });
    setPreviewOptionId(null);
    setProposedRoutePreview(null);
    if (isCloudLive && activeCloudProjectId && firebaseUser) {
      void createClashNoteCloud(activeCloudProjectId, firebaseUser.uid, {
        clashId: activeClash.id,
        authorName: user.name || activeRole,
        status: 'Resolved',
        note: `${opt.title}: ${opt.description}`,
      }).catch(() => {});
    }
    showToast(
      `Verified geometry fix applied · ${remaining.length} active model clash${
        remaining.length === 1 ? '' : 'es'
      } remaining`
    );
  };

  const handleBulkStatus = (status: ClashStatus) => {
    if (isReadOnly || selectedBulkIds.length === 0) return;
    bulkUpdateClashes(selectedBulkIds, { status });
    setSelectedBulkIds([]);
    showToast(`Updated ${selectedBulkIds.length} clashes to ${status}`);
  };

  const handleBulkAssign = (assignee: string) => {
    if (isReadOnly || selectedBulkIds.length === 0) return;
    bulkUpdateClashes(selectedBulkIds, { assignee });
    setSelectedBulkIds([]);
    showToast(`Assigned ${selectedBulkIds.length} clashes to ${assignee.split(' (')[0]}`);
  };

  const handleOpenDiscipline = (disc: string) => {
    if (activeClash) {
      setSelectedIds([activeClash.elementAId]);
    }
    setActiveDiscipline(disc as never);
    navigate('engineering');
  };

  const handleAskAi = (clash: DetectedClash) => {
    setActiveClashId(clash.id);
    navigate('ai-assistant');
  };

  return (
    <AppShell>
      <div className="flex flex-col min-h-[calc(100vh-86px)] bg-light-surface text-deep-navy">
        {/* Top Coordination Command Header */}
        <header className="px-gutter-md lg:px-gutter-lg py-2.5 bg-deep-navy text-warm-ivory border-b border-navy-20 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-gutter-lg flex-wrap">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-bronze-80">
                LIVE 3D BIM COORDINATION · {activeProject.name.toUpperCase()} · REV{' '}
                {model.revision}
              </div>
              <h1 className="font-headline text-headline-sm text-white leading-tight">
                Clash Detection Center
              </h1>
            </div>

            {/* Sub-View Switcher */}
            <nav className="hidden md:flex items-center border border-navy-20 rounded-xs overflow-hidden bg-navy-10/60">
              <button
                onClick={() => setSubView('coordination')}
                className={`px-3 py-1.5 text-xs font-body flex items-center gap-1.5 transition-colors cursor-pointer ${
                  subView === 'coordination'
                    ? 'bg-muted-bronze text-deep-navy font-medium'
                    : 'text-warm-ivory/85 hover:text-white hover:bg-navy-20'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Coordination
              </button>
              <button
                onClick={() => setSubView('rules')}
                className={`px-3 py-1.5 text-xs font-body border-l border-navy-20 flex items-center gap-1.5 transition-colors cursor-pointer ${
                  subView === 'rules'
                    ? 'bg-muted-bronze text-deep-navy font-medium'
                    : 'text-warm-ivory/85 hover:text-white hover:bg-navy-20'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Rules Matrix
              </button>
              <button
                onClick={() => setSubView('comparison')}
                className={`px-3 py-1.5 text-xs font-body border-l border-navy-20 flex items-center gap-1.5 transition-colors cursor-pointer ${
                  subView === 'comparison'
                    ? 'bg-muted-bronze text-deep-navy font-medium'
                    : 'text-warm-ivory/85 hover:text-white hover:bg-navy-20'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" />
                Revision Compare
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {runToast && (
              <div className="px-2.5 py-1 bg-navy-20 border border-muted-bronze text-bronze-80 rounded-xs text-[11px] font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-bronze-80" />
                <span>{runToast}</span>
              </div>
            )}

            <select
              aria-label="Default clearance threshold"
              value={rules.defaultClearanceMm}
              onChange={(e) => handleRunDetection(Number(e.target.value))}
              className="h-8 px-2.5 bg-navy-20 border border-navy-20 hover:border-muted-bronze rounded-xs font-mono text-[11px] text-warm-ivory focus:outline-none cursor-pointer"
            >
              <option value={25}>Clearance: 25 mm</option>
              <option value={50}>Clearance: 50 mm</option>
              <option value={75}>Clearance: 75 mm</option>
              <option value={100}>Clearance: 100 mm</option>
            </select>

            <button
              type="button"
              onClick={() => handleRunDetection()}
              className="h-8 px-3.5 bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Radar className="w-3.5 h-3.5" />
              Run Check
            </button>

            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="h-8 px-3 bg-navy-20 border border-muted-bronze/60 text-warm-ivory hover:text-white hover:border-muted-bronze rounded-xs font-label text-label-sm uppercase flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-bronze-80" />
              Export
            </button>

            <button
              type="button"
              onClick={() => navigate('workspace-3d')}
              className="h-8 px-2.5 bg-transparent border border-warm-ivory/25 hover:border-bronze-80 rounded-xs font-mono text-[11px] text-warm-ivory transition-colors cursor-pointer"
            >
              3D Studio →
            </button>
          </div>
        </header>

        {/* Sub-View Body */}
        {subView === 'coordination' && (
          <>
            <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-148px)] min-h-[560px] overflow-hidden">
              <ClashIssueList
                clashes={filteredClashes}
                totalClashes={clashes.length}
                floors={model.floors}
                activeClashId={activeClash?.id || null}
                filters={filters}
                onChangeFilters={(patch) =>
                  setFilters((prev) => ({ ...prev, ...patch }))
                }
                onResetFilters={() => setFilters(INITIAL_FILTERS)}
                onSelectClash={handleSelectClash}
                selectedBulkIds={selectedBulkIds}
                onToggleBulkId={(cid) =>
                  setSelectedBulkIds((prev) =>
                    prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid]
                  )
                }
                onSelectAllVisible={(ids) => setSelectedBulkIds(ids)}
                onClearBulk={() => setSelectedBulkIds([])}
                onBulkStatus={handleBulkStatus}
                onBulkAssign={handleBulkAssign}
              />

              <ClashViewport
                clashes={filteredClashes}
                activeClash={activeClash}
                isolationScope={isolationScope}
                onChangeIsolationScope={setIsolationScope}
                ghostContext={ghostContext}
                onToggleGhostContext={() => setGhostContext((v) => !v)}
                proposedRoutePreview={proposedRoutePreview}
                compareMode={compareMode}
                onChangeCompareMode={setCompareMode}
                onSelectClash={handleSelectClash}
                onRegisterCapture={(fn) => {
                  captureFnRef.current = fn;
                }}
              />

              <ClashInspector
                model={model}
                clash={activeClash}
                isolationScope={isolationScope}
                onChangeIsolationScope={setIsolationScope}
                previewOptionId={previewOptionId}
                onPreviewProposedRoute={(optId, route) => {
                  setPreviewOptionId(optId);
                  setProposedRoutePreview(route);
                  if (route) setCompareMode('split');
                }}
                onApplyResolution={handleApplyResolution}
                onUpdateStatus={(status, note) => {
                  if (activeClash && !isReadOnly) {
                    updateClashStatus(activeClash.id, status, note);
                    if (isCloudLive && activeCloudProjectId && firebaseUser) {
                      void createClashNoteCloud(activeCloudProjectId, firebaseUser.uid, {
                        clashId: activeClash.id,
                        authorName: user.name || activeRole,
                        status: toCloudClashStatus(status),
                        note: note || `Status updated to ${status}`,
                      }).catch(() => {});
                    }
                  }
                }}
                onAssign={(assignee) => {
                  if (activeClash && !isReadOnly) {
                    assignClash(activeClash.id, assignee);
                  }
                }}
                onAddComment={(text) => {
                  if (activeClash) {
                    addClashComment(activeClash.id, text, user.name || activeRole, activeRole);
                    if (isCloudLive && activeCloudProjectId && firebaseUser) {
                      void createClashNoteCloud(activeCloudProjectId, firebaseUser.uid, {
                        clashId: activeClash.id,
                        authorName: user.name || activeRole,
                        status: toCloudClashStatus(activeClash.status),
                        note: text,
                      }).catch(() => {});
                    }
                  }
                }}
                onAddAttachment={(file) => {
                  if (activeClash) {
                    addClashAttachment(activeClash.id, file);
                  }
                }}
                onAskAiResolution={handleAskAi}
                onOpenDisciplineWorkspace={handleOpenDiscipline}
              />
            </div>

            <ClashStatistics
              clashes={filteredClashes}
              floors={model.floors}
              activeClashId={activeClash?.id || null}
              lastRunSummary={lastClashRunSummary || model.lastClashRun || null}
              onSelectClash={handleSelectClash}
              onFilterByDisciplinePair={(disc) =>
                setFilters((prev) => ({
                  ...prev,
                  discipline: disc as never,
                }))
              }
            />

            {cloudClashNotes.length > 0 && (
              <section className="mx-gutter-md mb-gutter-md p-gutter-md bg-white border border-light-outline-variant rounded-xs">
                <div className="flex items-center justify-between border-b border-light-outline-variant pb-2 mb-2">
                  <span className="font-label text-label-sm uppercase text-bronze-40">
                    Live Multi-User Clash Activity ({cloudClashNotes.length})
                  </span>
                  <span className="font-mono text-[10px] uppercase text-success">
                    Firestore Live Stream
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {cloudClashNotes.slice(0, 6).map((note) => (
                    <div
                      key={note.id}
                      className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs text-xs"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] text-bronze-40">
                        <span>{note.clashId}</span>
                        <span>{note.status}</span>
                      </div>
                      <p className="font-body text-deep-navy mt-1">{note.note}</p>
                      <span className="font-mono text-[10px] text-light-outline">
                        {note.authorName}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {subView === 'rules' && (
          <ClashRulesPanel
            rules={rules}
            floors={model.floors}
            onSaveAndRun={(nextRules) => {
              updateClashRules(nextRules);
              const detected = runClashCheck(nextRules);
              setSubView('coordination');
              showToast(
                `Rules saved · ${detected.length} clashes detected under ${nextRules.presetId}`
              );
            }}
          />
        )}

        {subView === 'comparison' && (
          <ClashComparisonView
            currentModel={model}
            snapshots={snapshots}
            onCaptureSnapshot={(label) => {
              const snap = captureRevisionSnapshot(label);
              showToast(`Captured snapshot: ${snap.label}`);
            }}
            onInspectClash={(cid) => handleSelectClash(cid)}
          />
        )}

        {/* Live Report Modal */}
        <ClashReportModal
          open={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          model={model}
          clashes={filteredClashes}
          summary={lastClashRunSummary || model.lastClashRun || null}
          onCaptureViewport={() => captureFnRef.current?.() || null}
        />
      </div>
    </AppShell>
  );
};

import React, { useMemo, useRef, useState } from 'react';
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
  const { navigate, activeProject, activeRole } = useBuildOS();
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

  const captureFnRef = useRef<(() => string | null) | null>(null);
  const isReadOnly = activeRole === 'Reviewer';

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
      <div className="flex flex-col h-[calc(100vh-56px)] min-h-[720px] bg-soft-stone overflow-hidden">
        {/* Top Coordination Command Header */}
        <header className="px-4 py-2.5 bg-white border-b border-[#C6BDB0] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-4">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-muted-bronze">
                LIVE 3D BIM COORDINATION · {activeProject.name.toUpperCase()} · REV{' '}
                {model.revision}
              </div>
              <h1 className="font-serif text-lg font-bold text-deep-navy leading-tight">
                Clash Detection Center
              </h1>
            </div>

            {/* Sub-View Switcher */}
            <nav className="hidden md:flex items-center border border-[#C6BDB0] rounded-[2px] overflow-hidden bg-soft-stone">
              <button
                onClick={() => setSubView('coordination')}
                className={`px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 ${
                  subView === 'coordination'
                    ? 'bg-deep-navy text-white'
                    : 'text-deep-navy hover:bg-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-muted-bronze" />
                Coordination Workspace
              </button>
              <button
                onClick={() => setSubView('rules')}
                className={`px-3 py-1.5 text-xs font-medium border-l border-[#C6BDB0] flex items-center gap-1.5 ${
                  subView === 'rules'
                    ? 'bg-deep-navy text-white'
                    : 'text-deep-navy hover:bg-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5 text-muted-bronze" />
                Clash Rules
              </button>
              <button
                onClick={() => setSubView('comparison')}
                className={`px-3 py-1.5 text-xs font-medium border-l border-[#C6BDB0] flex items-center gap-1.5 ${
                  subView === 'comparison'
                    ? 'bg-deep-navy text-white'
                    : 'text-deep-navy hover:bg-white'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5 text-muted-bronze" />
                Revision Compare
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {runToast && (
              <div className="px-2.5 py-1 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-[2px] text-[11px] font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>{runToast}</span>
              </div>
            )}

            <select
              aria-label="Default clearance threshold"
              value={rules.defaultClearanceMm}
              onChange={(e) => handleRunDetection(Number(e.target.value))}
              className="h-8 px-2 bg-soft-stone border border-[#C6BDB0] rounded-[2px] font-mono text-[11px] text-deep-navy"
            >
              <option value={25}>Clearance: 25 mm</option>
              <option value={50}>Clearance: 50 mm</option>
              <option value={75}>Clearance: 75 mm</option>
              <option value={100}>Clearance: 100 mm</option>
            </select>

            <button
              type="button"
              onClick={() => handleRunDetection()}
              className="h-8 px-3.5 bg-deep-navy text-white hover:bg-deep-navy/90 rounded-[2px] text-xs font-semibold flex items-center gap-1.5"
            >
              <Radar className="w-3.5 h-3.5 text-muted-bronze" />
              Run Clash Check
            </button>

            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="h-8 px-3 bg-muted-bronze text-white hover:bg-muted-bronze/90 rounded-[2px] text-xs font-semibold flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              Reports & Export
            </button>

            <button
              type="button"
              onClick={() => navigate('workspace-3d')}
              className="h-8 px-2.5 bg-white border border-[#C6BDB0] hover:border-deep-navy rounded-[2px] text-[11px] font-medium text-deep-navy"
            >
              3D Studio →
            </button>
          </div>
        </header>

        {/* Sub-View Body */}
        {subView === 'coordination' && (
          <>
            <div className="flex-1 flex min-h-0 overflow-hidden">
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
                  }
                }}
                onAssign={(assignee) => {
                  if (activeClash && !isReadOnly) {
                    assignClash(activeClash.id, assignee);
                  }
                }}
                onAddComment={(text) => {
                  if (activeClash) {
                    addClashComment(activeClash.id, text);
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

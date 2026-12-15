import { create } from 'zustand';
import type {
  CompiledProjectReport,
  GeneratedReportSnapshot,
  GlobalReportFilters,
  ReportPackageType,
  ReportSectionId,
  SavedReportTemplate,
} from '../types/reporting';

const STORAGE_PREFIX = 'buildos_project_reports_v1_';

interface ProjectReportsPersistedState {
  templates: SavedReportTemplate[];
  snapshots: GeneratedReportSnapshot[];
}

function loadState(projectId: string): ProjectReportsPersistedState {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return { templates: [], snapshots: [] };
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${projectId}`);
    return raw ? (JSON.parse(raw) as ProjectReportsPersistedState) : { templates: [], snapshots: [] };
  } catch {
    return { templates: [], snapshots: [] };
  }
}

function saveState(projectId: string, state: ProjectReportsPersistedState) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

interface ProjectReportStore {
  byProject: Record<string, ProjectReportsPersistedState>;
  ensureProject: (projectId: string) => ProjectReportsPersistedState;
  saveTemplate: (
    projectId: string,
    template: Omit<SavedReportTemplate, 'id' | 'createdAt'>
  ) => SavedReportTemplate;
  deleteTemplate: (projectId: string, templateId: string) => void;
  generateImmutableSnapshot: (params: {
    projectId: string;
    title: string;
    packageType: ReportPackageType;
    reportingPeriodLabel: string;
    generatedBy: string;
    includedSections: ReportSectionId[];
    compiledReport: CompiledProjectReport;
  }) => GeneratedReportSnapshot;
  toggleArchiveSnapshot: (projectId: string, reportId: string) => void;
}

export const useProjectReportStore = create<ProjectReportStore>((set, get) => ({
  byProject: {},

  ensureProject(projectId) {
    const existing = get().byProject[projectId];
    if (existing) return existing;
    const loaded = loadState(projectId);
    set((s) => ({ byProject: { ...s.byProject, [projectId]: loaded } }));
    return loaded;
  },

  saveTemplate(projectId, template) {
    const curr = get().ensureProject(projectId);
    const created: SavedReportTemplate = {
      ...template,
      id: `TPL-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    const next: ProjectReportsPersistedState = {
      ...curr,
      templates: [created, ...curr.templates],
    };
    saveState(projectId, next);
    set((s) => ({ byProject: { ...s.byProject, [projectId]: next } }));
    return created;
  },

  deleteTemplate(projectId, templateId) {
    const curr = get().ensureProject(projectId);
    const next: ProjectReportsPersistedState = {
      ...curr,
      templates: curr.templates.filter((t) => t.id !== templateId),
    };
    saveState(projectId, next);
    set((s) => ({ byProject: { ...s.byProject, [projectId]: next } }));
  },

  generateImmutableSnapshot(params) {
    const curr = get().ensureProject(params.projectId);
    const r = params.compiledReport;
    const warnings = [...r.qualityValidation.missingFields];
    if (r.qualityValidation.provisionalItemsCount > 0) {
      warnings.push(`${r.qualityValidation.provisionalItemsCount} provisional quantity allowance(s) included.`);
    }
    if (r.qualityValidation.demoSeededSections.length > 0) {
      warnings.push(`Demo-seeded baselines referenced in: ${r.qualityValidation.demoSeededSections.join(', ')}.`);
    }

    const snapshot: GeneratedReportSnapshot = {
      reportId: `RPT-${params.projectId}-${Date.now().toString(36).toUpperCase()}`,
      title: params.title,
      packageType: params.packageType,
      projectId: params.projectId,
      projectName: r.projectName,
      revisionRef: r.activeApprovedRevision,
      reportingPeriodLabel: params.reportingPeriodLabel,
      generatedAt: new Date().toISOString(),
      generatedBy: params.generatedBy,
      viewerRole: r.viewerRole,
      filters: { ...r.filters } as GlobalReportFilters,
      includedSections: [...params.includedSections],
      sourceFingerprint: r.sourceFingerprint,
      dataSources: [
        'Canonical Building Model',
        'Version Control Snapshots',
        'Quantity & BOQ Engine',
        '3D Clash Coordination',
        'Customer Portal Ledger',
      ],
      assumptions: [
        `Progress formula: ${r.progressSeparation.weightingFormula}`,
        `Cost currency: ${r.costLayerSummary.currency}; missing unit rates excluded from totals`,
        `Clashes deduplicated by code + component pair + floor (${r.clashAging.deduplicatedRemovedCount} duplicates collapsed)`,
      ],
      missingOrProvisionalWarnings: warnings,
      archived: false,
      compiledSnapshot: r,
    };

    const next: ProjectReportsPersistedState = {
      ...curr,
      snapshots: [snapshot, ...curr.snapshots],
    };
    saveState(params.projectId, next);
    set((s) => ({ byProject: { ...s.byProject, [params.projectId]: next } }));
    return snapshot;
  },

  toggleArchiveSnapshot(projectId, reportId) {
    const curr = get().ensureProject(projectId);
    const next: ProjectReportsPersistedState = {
      ...curr,
      snapshots: curr.snapshots.map((snap) =>
        snap.reportId === reportId ? { ...snap, archived: !snap.archived } : snap
      ),
    };
    saveState(projectId, next);
    set((s) => ({ byProject: { ...s.byProject, [projectId]: next } }));
  },
}));

import { runGeometricClashDetectionWithSummary } from '../cad/clashEngine';
import { compareBuildingRevisions } from '../engines/clash-detection/modelComparison';
import { analyzeClashResolution } from '../engines/clash-detection/resolutionEngine';
import type {
  CanonicalBuildingModel,
  ClashComment,
  ClashRuleConfig,
  ClashRunSummary,
  ClashStatus,
  DetectedClash,
  ModelComparisonResult,
  ModelRevisionSnapshot,
  ProposedResolutionOption,
} from '../cad/types';

/**
 * Typed Backend Integration Contract for BUILDOS Clash Detection & Coordination.
 * Another engineer can implement `HttpClashCoordinationService` conforming to this
 * interface without modifying any UI workspace components.
 */
export interface RunDetectionRequest {
  projectId: string;
  revision: number;
  rules: ClashRuleConfig;
}

export interface RunDetectionResponse {
  clashes: DetectedClash[];
  summary: ClashRunSummary;
}

export interface UpdateClashIssueRequest {
  projectId: string;
  clashId: string;
  status?: ClashStatus;
  assignee?: string;
  resolutionNote?: string;
}

export interface IClashCoordinationService {
  readonly mode: 'local-engine' | 'remote-api';
  runDetection(
    model: CanonicalBuildingModel,
    rules: ClashRuleConfig
  ): Promise<RunDetectionResponse>;
  getResolutionOptions(
    model: CanonicalBuildingModel,
    clash: DetectedClash
  ): Promise<ProposedResolutionOption[]>;
  compareRevisions(
    baseline: CanonicalBuildingModel,
    current: CanonicalBuildingModel,
    baselineLabel?: string,
    currentLabel?: string
  ): Promise<ModelComparisonResult>;
  updateIssue(req: UpdateClashIssueRequest): Promise<{ persistedLocally: boolean }>;
  addComment(projectId: string, clashId: string, comment: ClashComment): Promise<void>;
  saveRules(projectId: string, rules: ClashRuleConfig): Promise<void>;
  loadRules(projectId: string): Promise<ClashRuleConfig | null>;
}

const RULES_STORAGE_PREFIX = 'buildos_clash_rules_v1_';
const SNAPSHOT_STORAGE_PREFIX = 'buildos_rev_snapshots_v1_';

export class LocalClashCoordinationService implements IClashCoordinationService {
  readonly mode = 'local-engine' as const;

  async runDetection(
    model: CanonicalBuildingModel,
    rules: ClashRuleConfig
  ): Promise<RunDetectionResponse> {
    return runGeometricClashDetectionWithSummary(model, rules);
  }

  async getResolutionOptions(
    model: CanonicalBuildingModel,
    clash: DetectedClash
  ): Promise<ProposedResolutionOption[]> {
    return analyzeClashResolution(model, clash);
  }

  async compareRevisions(
    baseline: CanonicalBuildingModel,
    current: CanonicalBuildingModel,
    baselineLabel?: string,
    currentLabel?: string
  ): Promise<ModelComparisonResult> {
    return compareBuildingRevisions(baseline, current, baselineLabel, currentLabel);
  }

  async updateIssue(): Promise<{ persistedLocally: boolean }> {
    return { persistedLocally: true };
  }

  async addComment(): Promise<void> {
    // Handled inside local Zustand store until backend sync is wired
  }

  async saveRules(projectId: string, rules: ClashRuleConfig): Promise<void> {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
    try {
      window.localStorage.setItem(`${RULES_STORAGE_PREFIX}${projectId}`, JSON.stringify(rules));
    } catch {
      // Ignore storage quota errors
    }
  }

  async loadRules(projectId: string): Promise<ClashRuleConfig | null> {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(`${RULES_STORAGE_PREFIX}${projectId}`);
      return raw ? (JSON.parse(raw) as ClashRuleConfig) : null;
    } catch {
      return null;
    }
  }

  saveSnapshots(projectId: string, snapshots: ModelRevisionSnapshot[]): void {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
    try {
      window.localStorage.setItem(
        `${SNAPSHOT_STORAGE_PREFIX}${projectId}`,
        JSON.stringify(snapshots.slice(0, 6))
      );
    } catch {
      // Ignore quota errors
    }
  }

  loadSnapshots(projectId: string): ModelRevisionSnapshot[] {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(`${SNAPSHOT_STORAGE_PREFIX}${projectId}`);
      return raw ? (JSON.parse(raw) as ModelRevisionSnapshot[]) : [];
    } catch {
      return [];
    }
  }
}

export const clashService = new LocalClashCoordinationService();

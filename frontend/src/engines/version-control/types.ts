import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  DetectedClash,
  DisciplineId,
  MepRouteNetwork,
  OpeningComponent,
  RoomPolygon,
  WallComponent,
} from '../../cad/types';

export type Iso19650State = 'WIP' | 'SHARED' | 'PUBLISHED' | 'ARCHIVED';

export type SnapshotKind =
  | 'baseline'
  | 'manual'
  | 'auto'
  | 'milestone'
  | 'approved'
  | 'restore'
  | 'merge';

export type ReviewRole =
  | 'Architect'
  | 'Structural Engineer'
  | 'Electrical Engineer'
  | 'Plumbing Engineer'
  | 'HVAC Engineer'
  | 'Interior Designer'
  | 'BIM Coordinator'
  | 'Project Manager'
  | 'Client / Owner';

export type ApprovalStatus =
  | 'Not Requested'
  | 'Pending Review'
  | 'Changes Requested'
  | 'Approved'
  | 'Rejected';

export interface RevisionComment {
  id: string;
  author: string;
  role: string;
  text: string;
  createdAt: string;
  linkedComponentId?: string;
}

export interface BimRevisionSnapshot {
  id: string;
  revisionNumber: number;
  revisionLabel: string;
  name: string;
  branchId: string;
  parentId: string | null;
  mergeSourceRevisionId?: string | null;
  snapshotKind: SnapshotKind;
  author: string;
  authorRole: ReviewRole;
  createdAt: string;
  description: string;
  isoState: Iso19650State;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  changedComponentIds: string[];
  affectedDisciplines: DisciplineId[];
  associatedDocumentIds: string[];
  linkedChangeRequestId?: string;
  model: CanonicalBuildingModel;
  comments: RevisionComment[];
}

export interface DesignBranch {
  id: string;
  name: string;
  description: string;
  parentBranchId: string | null;
  baseRevisionId: string;
  headRevisionId: string;
  workingModel: CanonicalBuildingModel;
  isoState: Iso19650State;
  isDefault: boolean;
  archived: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export type ChangeEntityType =
  | 'wall'
  | 'opening'
  | 'room'
  | 'object'
  | 'route'
  | 'floor'
  | 'grid'
  | 'connection';

export type ComponentChangeKind = 'added' | 'removed' | 'modified' | 'moved';

export interface PropertyDelta {
  property: string;
  label: string;
  oldValue: string;
  newValue: string;
  unit?: string;
}

export interface ComponentChange {
  id: string;
  code: string;
  name: string;
  entityType: ChangeEntityType;
  discipline: DisciplineId;
  floorId: string;
  floorLabel: string;
  changeKind: ComponentChangeKind;
  propertyDeltas: PropertyDelta[];
  shiftMm: number;
  dimensionChanged: boolean;
  materialChanged: boolean;
  locationLabel: string;
  centerMm?: { x: number; y: number; z: number };
}

export type RelationshipChangeKind =
  | 'room-boundary'
  | 'system-connection'
  | 'mep-route'
  | 'opening-host'
  | 'structural-dependency';

export interface RelationshipChange {
  id: string;
  kind: RelationshipChangeKind;
  changeKind: 'added' | 'removed' | 'modified';
  discipline: DisciplineId;
  summary: string;
  affectedIds: string[];
  oldValue?: string;
  newValue?: string;
}

export interface RevisionDiffSummary {
  totalChanges: number;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  movedCount: number;
  relationshipCount: number;
  disciplinesAffected: DisciplineId[];
  floorsAffected: string[];
}

export interface RevisionDiffResult {
  baseRevisionId: string;
  targetRevisionId: string;
  baseLabel: string;
  targetLabel: string;
  componentChanges: ComponentChange[];
  relationshipChanges: RelationshipChange[];
  summary: RevisionDiffSummary;
}

export interface ImpactItem {
  id: string;
  basis: 'confirmed-geometry' | 'inferred-risk';
  discipline: DisciplineId;
  title: string;
  detail: string;
  affectedIds: string[];
  severity: 'Low' | 'Moderate' | 'High' | 'Critical';
}

export interface QtoDeltaSummary {
  gfaSqMDelta: number;
  wallSurfaceSqMDelta: number;
  concreteVolumeM3Delta: number;
  rebarWeightKgDelta: number;
  steelWeightTonsDelta: number;
  plumbingPipeMDelta: number;
  hvacDuctMDelta: number;
  electricalConduitMDelta: number;
  estimatedCostUsdDelta: number;
  hasUnitRateBasis: boolean;
}

export interface ChangeImpactAnalysis {
  confirmedGeometricImpacts: ImpactItem[];
  inferredRisks: ImpactItem[];
  directlyModifiedIds: string[];
  potentiallyAffectedIds: string[];
  affectedDisciplines: DisciplineId[];
  affectedDocumentIds: string[];
  clashDelta: {
    beforeTotal: number;
    afterTotal: number;
    beforeHard: number;
    afterHard: number;
    newClashes: DetectedClash[];
    resolvedClashes: DetectedClash[];
  };
  qtoDelta: QtoDeltaSummary;
  requiredReviewRoles: ReviewRole[];
  overallSeverity: 'Low' | 'Moderate' | 'High' | 'Critical';
}

export interface ReviewerDecision {
  id: string;
  role: ReviewRole;
  reviewerName: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Changes Requested';
  comment: string;
  decidedAt?: string;
  deadline: string;
}

export interface ApprovalRuleConfig {
  requireAffectedDisciplinesBeforePublish: boolean;
  requireCoordinatorBeforeMergeToMain: boolean;
  requireZeroCriticalHardClashesForPublish: boolean;
  minimumApprovalsCount: number;
}

export interface ApprovalWorkflowRecord {
  id: string;
  revisionId: string;
  revisionLabel: string;
  branchId: string;
  requestedBy: string;
  requestedAt: string;
  targetIsoState: Iso19650State;
  status: ApprovalStatus;
  reviewers: ReviewerDecision[];
  history: Array<{
    id: string;
    actor: string;
    role: string;
    action: string;
    comment?: string;
    timestamp: string;
  }>;
}

export type ChangeRequestStatus =
  | 'Draft'
  | 'Submitted'
  | 'In Review'
  | 'Clarification Needed'
  | 'Approved'
  | 'Rejected'
  | 'Implemented';

export interface ChangeRequestRecord {
  id: string;
  title: string;
  description: string;
  requester: string;
  requesterRole: ReviewRole;
  assignedReviewer: string;
  assignedReviewerRole: ReviewRole;
  reason: string;
  proposedSolution: string;
  riskAssessment: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: ChangeRequestStatus;
  affectedComponentIds: string[];
  affectedDisciplines: DisciplineId[];
  affectedDocumentIds: string[];
  linkedBranchId: string;
  linkedRevisionId?: string;
  createdAt: string;
  updatedAt: string;
  comments: RevisionComment[];
}

export type ConflictType =
  | 'both-modified'
  | 'deleted-vs-modified'
  | 'dimension-conflict'
  | 'material-conflict'
  | 'connection-conflict'
  | 'room-boundary-conflict';

export type ConflictResolutionStrategy =
  | 'unresolved'
  | 'keep-target'
  | 'accept-source'
  | 'manual-override'
  | 'request-review';

export interface MergeConflict {
  id: string;
  componentId: string;
  code: string;
  name: string;
  entityType: ChangeEntityType;
  discipline: DisciplineId;
  conflictType: ConflictType;
  summary: string;
  baseSummary: string;
  targetSummary: string;
  sourceSummary: string;
  baseItem: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null;
  targetItem: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null;
  sourceItem: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent | MepRouteNetwork | null;
  resolution: ConflictResolutionStrategy;
  manualOverridePatch?: Record<string, unknown>;
  resolutionNote?: string;
}

export interface MergePreviewResult {
  sourceBranchId: string;
  targetBranchId: string;
  sourceHeadRevisionId: string;
  targetHeadRevisionId: string;
  commonAncestorRevisionId: string | null;
  conflicts: MergeConflict[];
  autoMergedComponentIds: string[];
  mergedPreviewModel: CanonicalBuildingModel;
  postMergeClashes: DetectedClash[];
  canMerge: boolean;
  blockers: string[];
}

export type DocumentCategory =
  | 'Architectural Drawing'
  | 'Structural Drawing'
  | 'Electrical Drawing'
  | 'Plumbing Drawing'
  | 'HVAC Drawing'
  | 'Interior Drawing'
  | 'Specification'
  | 'Material Schedule'
  | 'Quantity Schedule'
  | 'Engineering Report'
  | 'Submittal';

export interface DocumentRevisionRecord {
  id: string;
  sheetNumber: string;
  title: string;
  category: DocumentCategory;
  discipline: DisciplineId;
  docRevision: string;
  linkedRevisionId: string;
  linkedRevisionNumber: number;
  isoState: Iso19650State;
  author: string;
  updatedAt: string;
  approved: boolean;
  superseded: boolean;
  supersededReason?: string;
  metadataMismatch?: string;
  fileFormat: 'PDF' | 'DWG' | 'DXF' | 'CSV' | 'IFC';
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  actionType:
    | 'snapshot-created'
    | 'branch-created'
    | 'branch-switched'
    | 'branch-renamed'
    | 'branch-archived'
    | 'component-modified'
    | 'iso-state-changed'
    | 'review-requested'
    | 'review-decision'
    | 'cr-created'
    | 'cr-updated'
    | 'merge-executed'
    | 'revision-restored'
    | 'document-issued';
  branchId: string;
  revisionId?: string;
  changeRequestId?: string;
  componentId?: string;
  discipline?: DisciplineId;
  property?: string;
  oldValue?: string;
  newValue?: string;
  reason?: string;
  reviewer?: string;
  approver?: string;
  affectedDocumentIds?: string[];
  approvalStatus?: ApprovalStatus | ChangeRequestStatus;
}

export interface VersionControlNotification {
  id: string;
  kind:
    | 'snapshot'
    | 'branch'
    | 'review-request'
    | 'approval'
    | 'rejection'
    | 'conflict'
    | 'superseded-doc';
  title: string;
  detail: string;
  actor: string;
  nextAction: string;
  targetTab?: 'compare' | 'reviews' | 'crs' | 'conflicts' | 'documents' | 'audit';
  read: boolean;
  createdAt: string;
}

export interface ComparisonColorConfig {
  added: string;
  removed: string;
  modified: string;
  unchanged: string;
  changedConnection: string;
}

export interface ProjectVersionControlState {
  projectId: string;
  activeBranchId: string;
  selectedBaseRevisionId: string;
  selectedTargetRevisionId: string;
  branches: DesignBranch[];
  revisions: BimRevisionSnapshot[];
  approvalRules: ApprovalRuleConfig;
  reviews: ApprovalWorkflowRecord[];
  changeRequests: ChangeRequestRecord[];
  documents: DocumentRevisionRecord[];
  auditTrail: AuditEvent[];
  notifications: VersionControlNotification[];
  comparisonColors: ComparisonColorConfig;
}

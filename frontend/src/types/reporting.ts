import type { UserRole } from './buildos';
import type { CurrencyCode } from './estimation';

export type ReportSectionId =
  | 'sec-summary'
  | 'sec-engineering'
  | 'sec-revisions'
  | 'sec-clashes'
  | 'sec-quantities'
  | 'sec-cost'
  | 'sec-team'
  | 'sec-customer';

export type ReportPackageType =
  | 'Full Executive & Technical Package'
  | 'Engineering & Clash Coordination Package'
  | 'Commercial QS & Cost Control Package'
  | 'Client Approval & Governance Package';

export type ReportDataProvenance =
  | 'Real BIM / Store'
  | 'Calculated'
  | 'Demo Seed'
  | 'Provisional'
  | 'Missing';

export type QuantityBasisTag =
  | 'BIM-measured'
  | 'Drawing-measured'
  | 'Manually entered'
  | 'Calculated'
  | 'Provisional'
  | 'Missing or unverified';

export interface GlobalReportFilters {
  dateRange: '7d' | '30d' | '90d' | 'all' | 'custom';
  customStartDate?: string;
  customEndDate?: string;
  buildingBlock: string; // 'All' or block name
  floor: string; // 'All' or floor name
  discipline: string; // 'All' or discipline name
  revisionId: string; // 'All' or revision id
  status: string; // 'All' | 'Approved' | 'In Review' | 'Open' | 'Draft'
  teamOwner: string; // 'All' or person name
}

export interface ReportMetricItem {
  id: string;
  label: string;
  value: string;
  numericValue?: number | null;
  unit?: string;
  reportingDate: string;
  dataSource: string;
  provenance: ReportDataProvenance;
  formulaNote?: string;
}

export interface EngineeringDisciplineReportRow {
  discipline: string;
  owner: string;
  plannedPct: number;
  actualPct: number;
  variancePct: number;
  statusLabel: string;
  pendingDeliverablesCount: number;
  openIssuesCount: number;
  lastUpdated: string;
  weightingRule: string;
  provenance: ReportDataProvenance;
  deliverables: Array<{
    id: string;
    title: string;
    status: string;
    meta: string;
  }>;
}

export interface DesignRevisionReportRow {
  id: string;
  revisionLabel: string;
  parentLabel: string;
  author: string;
  createdAt: string;
  lifecycleState: 'Draft' | 'In Review' | 'Approved' | 'Superseded';
  isoState: string;
  approvalStatus: string;
  approvedBy: string;
  changedComponentsCount: number;
  affectedDisciplines: string[];
  affectedDocumentsCount: number;
  summary: string;
  quantityImpactNote: string;
  provenance: ReportDataProvenance;
}

export interface ClashIssueReportRow {
  id: string;
  code: string;
  title: string;
  category: string;
  affectedComponents: string;
  disciplines: string;
  location: string;
  floorName: string;
  severity: 'Critical' | 'Major' | 'Moderate' | 'Minor';
  status: 'Open' | 'In Review' | 'Resolved';
  assignee: string;
  createdDate: string;
  dueDate: string;
  resolutionDate?: string;
  relatedRevision: string;
  agingDays: number;
  overdue: boolean;
  dedupKey: string;
  provenance: ReportDataProvenance;
}

export interface QuantityEstimationReportRow {
  id: string;
  boqCode: string;
  description: string;
  discipline: string;
  floorName: string;
  unit: string;
  estimatedQty: number;
  approvedQty: number | null;
  previousRevisionQty: number | null;
  varianceQty: number | null;
  sourceModelOrDrawing: string;
  measurementRule: string;
  revisionRef: string;
  measurementDate: string;
  basisTag: QuantityBasisTag;
  verifiedByQS: boolean;
  provenance: ReportDataProvenance;
}

export interface MaterialCostReportRow {
  id: string;
  category: string;
  boqItem: string;
  discipline: string;
  quantity: number;
  unit: string;
  unitRate: number | null;
  estimatedAmount: number;
  approvedAmount: number | null;
  actualAmount: number | null;
  varianceAmount: number | null;
  rateSource: string;
  rateDate: string;
  taxTreatment: string;
  wastageAssumption: string;
  provenance: ReportDataProvenance;
}

export interface CostBreakdownLayerSummary {
  currency: CurrencyCode;
  estimatedDirectMaterial: number;
  estimatedLabour: number;
  estimatedEquipment: number;
  estimatedTransport: number;
  estimatedSubcontract: number;
  sitePreliminaries: number;
  contractorOverheadsRedacted: boolean;
  contractorOverheads: number | null;
  contractorProfitRedacted: boolean;
  contractorProfit: number | null;
  contingency: number;
  escalation: number;
  netTax: number;
  totalEstimatedCost: number;
  approvedBudgetBase: number;
  committedSpend: number;
  actualPaidSpend: number;
  budgetVariance: number;
  pendingRateItemsCount: number;
  expiredRateItemsCount: number;
}

export interface TeamActivityReportRow {
  id: string;
  memberName: string;
  role: string;
  discipline: string;
  projectName: string;
  activityType: string;
  completedCount: number;
  reviewSubmissionsCount: number;
  modelRevisionsCount: number;
  approvalsCount: number;
  openAssignedTasksCount: number;
  lastActivityAt: string;
  provenance: ReportDataProvenance;
}

export interface CustomerApprovalReportRow {
  id: string;
  requestCode: string;
  title: string;
  category: string;
  relatedRevision: string;
  submissionDate: string;
  customerActor: string;
  status: string;
  decisionDate: string;
  costImpact: number;
  scheduleImpactDays: number;
  responsibleOwner: string;
  commentsSummary: string;
  auditTrailCount: number;
  isFormalSignOff: boolean;
  provenance: ReportDataProvenance;
}

export interface ReportQualityValidation {
  missingFields: string[];
  provisionalItemsCount: number;
  unverifiedQuantitiesCount: number;
  pendingRatesCount: number;
  demoSeededSections: string[];
  hasBlockers: boolean;
}

export interface CompiledProjectReport {
  projectId: string;
  projectName: string;
  projectCode: string;
  orgName: string;
  viewerRole: UserRole;
  activeApprovedRevision: string;
  latestWorkingRevision: string;
  lastDataSyncAt: string;
  compiledAt: string;
  sourceFingerprint: string;
  filters: GlobalReportFilters;
  availableFilters: {
    buildingBlocks: string[];
    floors: string[];
    disciplines: string[];
    revisions: Array<{ id: string; label: string }>;
    teamOwners: string[];
  };
  progressSeparation: {
    physicalConstructionPct: number | null;
    physicalBasisNote: string;
    designCompletionPct: number;
    designBasisNote: string;
    bimModelCompletionPct: number;
    bimBasisNote: string;
    weightedOverallPct: number;
    weightingFormula: string;
  };
  summaryMetrics: ReportMetricItem[];
  upcomingMilestones: Array<{
    code: string;
    title: string;
    plannedDate: string;
    status: string;
    owner: string;
  }>;
  engineeringRows: EngineeringDisciplineReportRow[];
  revisionRows: DesignRevisionReportRow[];
  clashRows: ClashIssueReportRow[];
  clashAging: {
    openUnder7d: number;
    open7to14d: number;
    overdueOver14d: number;
    resolvedCount: number;
    deduplicatedRemovedCount: number;
  };
  quantityRows: QuantityEstimationReportRow[];
  costLayerSummary: CostBreakdownLayerSummary;
  costRows: MaterialCostReportRow[];
  teamActivityRows: TeamActivityReportRow[];
  customerApprovalRows: CustomerApprovalReportRow[];
  qualityValidation: ReportQualityValidation;
}

export type ReportExportFormat = 'pdf' | 'excel' | 'csv';

export interface GeneratedReportSnapshot {
  reportId: string;
  title: string;
  packageType: ReportPackageType;
  projectId: string;
  projectName: string;
  revisionRef: string;
  reportingPeriodLabel: string;
  generatedAt: string;
  generatedBy: string;
  viewerRole: UserRole;
  filters: GlobalReportFilters;
  includedSections: ReportSectionId[];
  sourceFingerprint: string;
  dataSources: string[];
  assumptions: string[];
  missingOrProvisionalWarnings: string[];
  archived: boolean;
  compiledSnapshot: CompiledProjectReport;
}

export interface SavedReportTemplate {
  id: string;
  name: string;
  packageType: ReportPackageType;
  includedSections: ReportSectionId[];
  filters: GlobalReportFilters;
  createdAt: string;
  createdBy: string;
}

export interface AIReportQueryResponse {
  answer: string;
  citations: Array<{ section: string; recordId: string; summary: string }>;
  restrictedNotice?: string;
  uncertaintyNote?: string;
}

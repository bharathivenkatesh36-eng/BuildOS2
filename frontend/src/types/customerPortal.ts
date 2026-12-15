export type CustomerNavSection =
  | 'dashboard'
  | 'my-building'
  | 'progress'
  | 'design-selections'
  | 'approvals'
  | 'change-requests'
  | 'budget-payments'
  | 'timeline'
  | 'documents'
  | 'messages'
  | 'site-updates'
  | 'defects'
  | 'handover'
  | 'settings';

export type DataProvenanceFlag = 'PM Verified' | 'Contractor Submitted' | 'Design Estimate' | 'Demo Record';

export interface CustomerAccessContext {
  userId: string;
  userName: string;
  userRole: 'Customer' | 'Project Administrator' | 'Architect' | 'Reviewer';
  authorizedProjectIds: string[];
  permissions: {
    canApprove: boolean;
    canRequestChanges: boolean;
    canComment: boolean;
    canReportDefects: boolean;
    canAcknowledgeHandover: boolean;
  };
}

export interface ServiceResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  recordedAt: string;
  verificationRef?: string;
}

export interface CustomerStaffContact {
  id: string;
  name: string;
  title: string;
  discipline: string;
  email: string;
  phone: string;
  avatarUrl: string;
  isPrimary?: boolean;
}

export interface CoOwnerMember {
  id: string;
  name: string;
  relationship: string;
  email: string;
  accessLevel: 'Full Co-Owner' | 'Review & Comment Only' | 'Financial Viewer';
  canApprove: boolean;
  canViewBudget: boolean;
  invitedAt: string;
  status: 'Active' | 'Pending Invite';
}

export interface ConstructionPhaseProgress {
  id: string;
  phaseName:
    | 'Site Preparation'
    | 'Foundation'
    | 'Structure'
    | 'Walls & Roof'
    | 'Electrical & Plumbing'
    | 'HVAC'
    | 'Interior Finishes'
    | 'Final Inspection';
  order: number;
  plannedStart: string;
  plannedEnd: string;
  actualStart?: string;
  actualEnd?: string;
  contractorSubmittedPct: number;
  pmVerifiedPct: number;
  status: 'Completed' | 'Ongoing' | 'Upcoming' | 'Delayed';
  delayReason?: string;
  notes: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface FloorConstructionProgress {
  floorId: string;
  floorName: string;
  contractorSubmittedPct: number;
  pmVerifiedPct: number;
  activeWork: string;
  verifiedBy: string;
  verifiedAt: string;
}

export interface SiteProgressPhoto {
  id: string;
  title: string;
  floorId: string;
  floorName: string;
  stage: string;
  capturedDate: string;
  capturedBy: string;
  verifiedByPm: boolean;
  imageUrl: string;
  caption: string;
  beforePairId?: string;
}

export type MaterialSelectionCategory =
  | 'Flooring'
  | 'Wall Finishes'
  | 'Paint Colors'
  | 'Kitchen Finishes'
  | 'Cabinets'
  | 'Doors'
  | 'Windows'
  | 'Lighting'
  | 'Bathroom Fixtures'
  | 'Furniture';

export interface MaterialSelectionOption {
  id: string;
  code: string;
  category: MaterialSelectionCategory;
  name: string;
  brand: string;
  finish: string;
  dimensionsOrUnit: string;
  roomNames: string[];
  linkedComponentId?: string;
  isCurrentBaseline: boolean;
  approvalStatus: 'Approved' | 'Pending Review' | 'Alternative Option' | 'Preference Submitted';
  availability: 'In Stock' | '4-6 Weeks Lead' | 'Made to Order';
  priceDifferenceAmount: number;
  currency: 'USD' | 'INR' | 'CHF';
  maintenanceNotes: string;
  performanceNotes: string;
  scheduleImpactDays: number;
  swatchHex: string;
  imageUrl?: string;
  submittedPreferenceNote?: string;
  submittedAt?: string;
}

export type CustomerApprovalCategory =
  | 'Floor Plan Layout'
  | '3D Architectural Design'
  | 'Structural Revisions Affecting Layout'
  | 'Interior Layout'
  | 'Material & Finish Selection'
  | 'Lighting & Fixture Layout'
  | 'Budget Changes'
  | 'Schedule Revisions'
  | 'Change Requests';

export type CustomerApprovalStatus =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Clarification Required'
  | 'Approved'
  | 'Rejected'
  | 'Withdrawn';

export interface ApprovalAuditEntry {
  id: string;
  action: 'Submitted' | 'Approved' | 'Rejected' | 'Clarification Requested' | 'Withdrawn' | 'Updated';
  actorName: string;
  actorRole: string;
  revisionLabel: string;
  timestamp: string;
  note: string;
  verificationRef: string;
}

export interface CustomerApprovalItem {
  id: string;
  requestCode: string;
  title: string;
  category: CustomerApprovalCategory;
  submittedDate: string;
  revisionNumber: string;
  submittedBy: string;
  description: string;
  supportingDocumentIds: string[];
  previousSummary: string;
  proposedSummary: string;
  previousImageUrl?: string;
  proposedImageUrl?: string;
  costImpactAmount: number;
  scheduleImpactDays: number;
  deadlineDate: string;
  status: CustomerApprovalStatus;
  linkedRoomName?: string;
  linkedComponentId?: string;
  auditHistory: ApprovalAuditEntry[];
}

export type CustomerChangeCategory =
  | 'Room Layout Adjustment'
  | 'Door / Window Change'
  | 'Material Change'
  | 'Kitchen / Bath Layout'
  | 'Electrical Point Addition'
  | 'Plumbing Fixture Location'
  | 'Interior Finish Change'
  | 'Budget Optimization';

export interface CustomerChangeRequest {
  id: string;
  requestCode: string;
  floorId: string;
  floorName: string;
  roomOrComponentId: string;
  roomOrComponentName: string;
  category: CustomerChangeCategory;
  description: string;
  attachments: Array<{ id: string; name: string; dataUrl: string; sizeBytes: number }>;
  submittedAt: string;
  submittedBy: string;
  status: 'Submitted' | 'Under Technical Review' | 'Feasibility Assessed' | 'Approved' | 'Rejected';
  reviewDisclaimerAccepted: boolean;
  technicalAssessmentNote?: string;
  estimatedCostDelta?: number;
  estimatedScheduleDays?: number;
  linkedVcChangeRequestId?: string;
}

export interface PaymentMilestoneRecord {
  id: string;
  code: string;
  title: string;
  triggerStage: string;
  dueDate: string;
  amount: number;
  status: 'Paid' | 'Due' | 'Upcoming' | 'Pending Verification';
  invoiceId?: string;
}

export interface CustomerInvoiceRecord {
  id: string;
  invoiceNumber: string;
  title: string;
  milestoneCode: string;
  issuedDate: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'Pending' | 'Due' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Disputed';
  paymentReference?: string;
  paidAt?: string;
  lineSummary: string[];
}

export interface CustomerBudgetSummary {
  currency: 'USD' | 'INR' | 'CHF';
  originalContractValue: number;
  approvedVariationsTotal: number;
  revisedContractValue: number;
  invoicedToDate: number;
  paidToDate: number;
  remainingBalance: number;
  contractReference: string;
  lastVerifiedAt: string;
}

export interface ProjectMilestoneRecord {
  id: string;
  code: string;
  title: string;
  phase: string;
  plannedStart: string;
  plannedDate: string;
  actualDate?: string;
  status: 'Completed' | 'In Progress' | 'Upcoming' | 'Delayed';
  responsibleParty: string;
  description: string;
  delayReason?: string;
  linkedDocumentIds: string[];
}

export type CustomerDocumentCategory =
  | 'Approved Architectural Drawings'
  | 'Approved Structural Drawings'
  | 'Approved MEP Drawings'
  | 'Interior Design Drawings'
  | 'Contract Documents'
  | 'Specifications'
  | 'Material Approvals'
  | 'Invoices & Receipts'
  | 'Inspection Reports'
  | 'Progress Reports'
  | 'Handover Package';

export type CustomerDocumentStatus = 'Draft' | 'Shared' | 'Approved' | 'Published' | 'Superseded';

export interface CustomerDocumentRecord {
  id: string;
  docCode: string;
  title: string;
  category: CustomerDocumentCategory;
  revision: string;
  status: CustomerDocumentStatus;
  authorizedForCustomer: boolean;
  issuedDate: string;
  issuedBy: string;
  fileSizeLabel: string;
  summary: string;
  linkedRoomOrFloor?: string;
  revisionHistory: Array<{
    revision: string;
    date: string;
    note: string;
    status: CustomerDocumentStatus;
  }>;
}

export interface CustomerMessageItem {
  id: string;
  senderName: string;
  senderRole: string;
  isCustomer: boolean;
  timestamp: string;
  body: string;
  attachments: Array<{ id: string; name: string; sizeLabel: string }>;
  read: boolean;
}

export interface CustomerMessageThread {
  id: string;
  subject: string;
  participantName: string;
  participantRole: string;
  linkedContextLabel?: string;
  unreadCount: number;
  updatedAt: string;
  messages: CustomerMessageItem[];
}

export interface SiteUpdateComment {
  id: string;
  authorName: string;
  timestamp: string;
  body: string;
}

export interface SiteUpdateEntry {
  id: string;
  date: string;
  title: string;
  floorId: string;
  floorName: string;
  stage: string;
  verifiedByPm: boolean;
  authorName: string;
  authorTitle: string;
  observations: string;
  completedWork: string[];
  upcomingWork: string[];
  inspectionSummary?: string;
  announcement?: string;
  photoIds: string[];
  customerComments: SiteUpdateComment[];
}

export type DefectCategory =
  | 'Paint / Wall Finish'
  | 'Flooring / Tile Alignment'
  | 'Door / Window Hardware'
  | 'Plumbing Leak / Drainage'
  | 'Electrical / Lighting'
  | 'HVAC Airflow / Noise'
  | 'Millwork / Cabinetry';

export type DefectStatus =
  | 'Submitted'
  | 'Acknowledged'
  | 'Scheduled for Inspection'
  | 'Work in Progress'
  | 'Resolved'
  | 'Customer Confirmed'
  | 'Closed';

export interface DefectTicketRecord {
  id: string;
  ticketCode: string;
  floorId: string;
  roomIdOrName: string;
  componentName: string;
  category: DefectCategory;
  priority: 'Standard' | 'Urgent';
  description: string;
  attachments: Array<{ id: string; name: string; dataUrl: string }>;
  submittedAt: string;
  submittedBy: string;
  status: DefectStatus;
  assignedTeam: string;
  expectedResponseDate: string;
  resolutionNotes?: string;
  disputeNote?: string;
  timeline: Array<{ status: string; date: string; note: string }>;
}

export interface HandoverChecklistItem {
  id: string;
  label: string;
  category: 'Drawings' | 'Manuals & Warranties' | 'Certificates' | 'Snagging' | 'Financial';
  mandatory: boolean;
  confirmed: boolean;
  verifiedBy?: string;
  verifiedDate?: string;
  linkedDocId?: string;
}

export interface HandoverAcknowledgementRecord {
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  verificationRef?: string;
  keysReceivedCount?: number;
  notes?: string;
}

export interface CustomerNotificationItem {
  id: string;
  title: string;
  detail: string;
  category: 'Approval' | 'Site Update' | 'Invoice' | 'Message' | 'Defect' | 'Handover';
  timestamp: string;
  targetSection: CustomerNavSection;
  read: boolean;
}

export interface CustomerPreferenceSettings {
  phone: string;
  preferredContactMethod: 'Portal & Email' | 'Email Only' | 'Phone Call';
  notifyApprovals: boolean;
  notifySiteUpdates: boolean;
  notifyInvoices: boolean;
  notifyMessages: boolean;
  language: 'English (US)' | 'English (UK)' | 'Deutsch' | 'Français';
  largeText: boolean;
  highContrast: boolean;
  lastPasswordUpdated: string;
}

export interface ProjectCustomerPortalState {
  projectId: string;
  isDemoMode: boolean;
  projectAddress: string;
  projectContractStart: string;
  targetCompletionDate: string;
  currentConstructionStage: string;
  staffContacts: CustomerStaffContact[];
  coOwners: CoOwnerMember[];
  constructionPhases: ConstructionPhaseProgress[];
  floorProgress: FloorConstructionProgress[];
  progressPhotos: SiteProgressPhoto[];
  materialSelections: MaterialSelectionOption[];
  approvals: CustomerApprovalItem[];
  changeRequests: CustomerChangeRequest[];
  budget: CustomerBudgetSummary;
  paymentMilestones: PaymentMilestoneRecord[];
  invoices: CustomerInvoiceRecord[];
  milestones: ProjectMilestoneRecord[];
  documents: CustomerDocumentRecord[];
  threads: CustomerMessageThread[];
  siteUpdates: SiteUpdateEntry[];
  defects: DefectTicketRecord[];
  handoverChecklist: HandoverChecklistItem[];
  handoverAcknowledgement: HandoverAcknowledgementRecord;
  notifications: CustomerNotificationItem[];
  preferences: CustomerPreferenceSettings;
}

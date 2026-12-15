import type { CurrencyCode } from './estimation';

export type OrgAdminSectionId =
  | 'sec-profile'
  | 'sec-members'
  | 'sec-roles'
  | 'sec-project-access'
  | 'sec-invites'
  | 'sec-prefs'
  | 'sec-security'
  | 'sec-logs';

export type BuiltInOrgRoleName =
  | 'Organization Owner'
  | 'Organization Administrator'
  | 'Project Administrator'
  | 'BIM Coordinator'
  | 'Architect'
  | 'Structural Engineer'
  | 'MEP Engineer'
  | 'Quantity Surveyor'
  | 'Project Manager'
  | 'Reviewer'
  | 'Contractor'
  | 'Customer'
  | 'Viewer';

export type MemberAccessStatus = 'Active' | 'Invited' | 'Suspended' | 'Deactivated';

export type PermissionActionKind = 'view' | 'create' | 'edit' | 'approve' | 'delete' | 'administer';

export type PermissionGroupId =
  | 'A_ORG_ADMIN'
  | 'B_PROJECT_ACCESS'
  | 'C_BIM_ENGINEERING'
  | 'D_COORDINATION'
  | 'E_COMMERCIAL'
  | 'F_DOCUMENTS_APPROVALS'
  | 'G_CUSTOMER_PORTAL';

export type OrgPermissionKey =
  // A. Organization Administration
  | 'org_profile_edit'
  | 'org_members_admin'
  | 'org_roles_admin'
  | 'org_prefs_admin'
  | 'org_audit_export'
  // B. Project Access
  | 'project_create_archive'
  | 'project_members_assign'
  | 'project_overrides_admin'
  // C. BIM & Engineering
  | 'bim_model_view'
  | 'bim_geometry_edit'
  | 'bim_branch_create'
  | 'bim_systems_modify'
  // D. Coordination
  | 'coord_clash_run'
  | 'coord_clash_resolve'
  | 'coord_cr_issue'
  // E. Commercial Management
  | 'comm_boq_view'
  | 'comm_rates_edit'
  | 'comm_cost_approve'
  | 'comm_margins_actuals_view'
  // F. Documents & Approvals
  | 'docs_drawings_upload'
  | 'docs_revisions_approve'
  | 'docs_reports_generate'
  // G. Customer Portal
  | 'portal_client_view'
  | 'portal_links_manage'
  | 'portal_milestones_publish';

export interface PermissionDescriptor {
  key: OrgPermissionKey;
  groupId: PermissionGroupId;
  groupLabel: string;
  label: string;
  actionKind: PermissionActionKind;
  description: string;
}

export interface OrgRoleDefinition {
  id: string;
  name: string;
  isBuiltIn: boolean;
  isActive: boolean;
  description: string;
  permissions: Record<OrgPermissionKey, boolean>;
  createdAt: string;
  updatedAt: string;
}

export interface OrgProfile {
  id: string;
  name: string;
  logoDataUrl?: string;
  logoVariant: 'navy' | 'bronze';
  industry: string;
  description: string;
  registeredAddress: string;
  contactEmail: string;
  contactPhone: string;
  website: string;
  orgType: 'Architecture Practice' | 'Multidisciplinary Engineering' | 'Design-Build Firm' | 'Owner / Developer';
  registrationId?: string;
  defaultTimezone: string;
  defaultCurrency: CurrencyCode;
  defaultMeasurementSystem: 'Metric' | 'Imperial' | 'Dual';
  createdAt: string;
  ownerMemberId: string;
  ownerName: string;
  isDemoData: boolean;
}

export interface OrgTeamMember {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  orgRoleId: string;
  orgRoleName: string;
  discipline: string;
  assignedProjectIds: string[];
  status: MemberAccessStatus;
  lastActiveAt: string;
  joinedAt: string;
  title?: string;
  notes?: string;
  removedAt?: string;
}

export type ProjectPermissionScope = 'Full Discipline' | 'Contribute & Comment' | 'Read-Only' | 'Client Review';

export interface ProjectMembershipOverride {
  id: string;
  projectId: string;
  memberId: string;
  projectRoleId: string;
  projectRoleName: string;
  discipline: string;
  scope: ProjectPermissionScope;
  startDate: string;
  status: 'Active' | 'Suspended';
  permissionOverrides: Partial<Record<OrgPermissionKey, boolean>>;
  updatedAt: string;
}

export type InvitationStatus = 'Draft' | 'Pending' | 'Accepted' | 'Expired' | 'Revoked' | 'Failed';

export interface OrgInvitation {
  id: string;
  email: string;
  orgRoleId: string;
  orgRoleName: string;
  projectIds: string[];
  discipline: string;
  permissionScope: ProjectPermissionScope;
  status: InvitationStatus;
  deliveryNote: string;
  personalMessage?: string;
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string;
  inviteToken: string;
}

export interface ProjectPreferenceOverride {
  projectId: string;
  units?: 'Metric' | 'Imperial' | 'Dual';
  currency?: CurrencyCode;
  autoSnapshotFrequency?: 'Every 15 Minutes' | 'Every 30 Minutes' | 'On Major Commit' | 'Manual Only';
}

export interface OrgWorkspacePreferences {
  defaultUnits: 'Metric' | 'Imperial' | 'Dual';
  defaultCurrency: CurrencyCode;
  timezone: string;
  dateFormat: 'YYYY-MM-DD' | 'DD MMM YYYY' | 'MM/DD/YYYY';
  numberFormat: '1,234.56' | '1 234,56' | '12,34,567.89';
  defaultDiscipline: 'Architecture' | 'Structural' | 'Electrical' | 'Plumbing' | 'HVAC' | 'Interior Design';
  notifications: {
    emailEnabled: boolean;
    inAppEnabled: boolean;
    approvalAlerts: boolean;
    clashAlerts: boolean;
    digestFrequency: 'Instant' | 'Daily' | 'Weekly';
  };
  autoSnapshotFrequency: 'Every 15 Minutes' | 'Every 30 Minutes' | 'On Major Commit' | 'Manual Only';
  versionRetentionDays: 90 | 180 | 365 | 730;
  versionStoragePreference: 'Incremental Deltas + Milestone Snapshots' | 'Full Immutable Snapshots';
  language: 'English (US)' | 'English (UK)' | 'Deutsch' | 'Français';
  projectOverrides: Record<string, ProjectPreferenceOverride>;
  updatedAt: string;
}

export interface ActiveSessionRecord {
  id: string;
  deviceLabel: string;
  browserSummary: string;
  approximateRegion: string;
  isCurrent: boolean;
  startedAt: string;
  lastActiveAt: string;
  expiresAt: string;
  status: 'Active' | 'Revoked';
}

export interface SecurityPolicySummary {
  twoFactorConfigured: boolean;
  twoFactorMethodLabel: string;
  ssoConfigured: boolean;
  ssoProviderLabel: string;
  loginPolicySummary: string;
  sessionTimeoutHours: number;
}

export interface SharedAccessLinkRecord {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  recipientLabel: string;
  scope: 'Read & Approve' | 'Read-Only Drawings' | 'Milestone Progress';
  createdAt: string;
  expiresAt: string;
  lastUsedAt?: string;
  status: 'Active' | 'Revoked' | 'Expired';
  tokenPreview: string;
}

export type AuditEventCategory =
  | 'member'
  | 'invitation'
  | 'role'
  | 'project-access'
  | 'profile'
  | 'preferences'
  | 'security'
  | 'session'
  | 'shared-link'
  | 'export'
  | 'ownership';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: string;
  category: AuditEventCategory;
  action: string;
  targetLabel: string;
  projectId?: string;
  details: string;
  isDemoData?: boolean;
}

export interface EffectivePermissionResult {
  key: OrgPermissionKey;
  granted: boolean;
  orgRoleGranted: boolean;
  projectOverrideValue?: boolean;
  blockedByOrgDeny: boolean;
  restrictedByProjectScope: boolean;
}

export interface OrgSettingsState {
  orgSlug: string;
  profile: OrgProfile;
  members: OrgTeamMember[];
  roles: OrgRoleDefinition[];
  projectAccess: ProjectMembershipOverride[];
  invitations: OrgInvitation[];
  preferences: OrgWorkspacePreferences;
  sessions: ActiveSessionRecord[];
  securityPolicy: SecurityPolicySummary;
  sharedLinks: SharedAccessLinkRecord[];
  auditLogs: AuditLogEntry[];
}

export interface ServiceResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  recordedAt: string;
}

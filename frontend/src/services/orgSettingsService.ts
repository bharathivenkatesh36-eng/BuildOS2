import type {
  ActiveSessionRecord,
  AuditLogEntry,
  EffectivePermissionResult,
  OrgInvitation,
  OrgPermissionKey,
  OrgProfile,
  OrgRoleDefinition,
  OrgSettingsState,
  OrgTeamMember,
  PermissionDescriptor,
  ProjectMembershipOverride,
  ServiceResult,
} from '../types/orgSettings';

export const PERMISSION_DESCRIPTORS: PermissionDescriptor[] = [
  // A. Organization Administration
  {
    key: 'org_profile_edit',
    groupId: 'A_ORG_ADMIN',
    groupLabel: 'A · Organization Administration',
    label: 'Edit Organization Profile',
    actionKind: 'edit',
    description: 'Update organization identity, contact channels, logo, and registration details.',
  },
  {
    key: 'org_members_admin',
    groupId: 'A_ORG_ADMIN',
    groupLabel: 'A · Organization Administration',
    label: 'Administer Members & Invites',
    actionKind: 'administer',
    description: 'Invite, edit roles, suspend, reactivate, remove members, and revoke invites.',
  },
  {
    key: 'org_roles_admin',
    groupId: 'A_ORG_ADMIN',
    groupLabel: 'A · Organization Administration',
    label: 'Manage Roles & Permissions',
    actionKind: 'administer',
    description: 'Create, duplicate, modify, and deactivate custom roles and matrices.',
  },
  {
    key: 'org_prefs_admin',
    groupId: 'A_ORG_ADMIN',
    groupLabel: 'A · Organization Administration',
    label: 'Configure Workspace Preferences',
    actionKind: 'administer',
    description: 'Change default units, currencies, retention, and notification policies.',
  },
  {
    key: 'org_audit_export',
    groupId: 'A_ORG_ADMIN',
    groupLabel: 'A · Organization Administration',
    label: 'Export Audit Trail',
    actionKind: 'view',
    description: 'Inspect and export immutable organization security & governance logs.',
  },

  // B. Project Access
  {
    key: 'project_create_archive',
    groupId: 'B_PROJECT_ACCESS',
    groupLabel: 'B · Project Access',
    label: 'Create / Archive Projects',
    actionKind: 'create',
    description: 'Provision new building projects or archive completed records.',
  },
  {
    key: 'project_members_assign',
    groupId: 'B_PROJECT_ACCESS',
    groupLabel: 'B · Project Access',
    label: 'Assign Project Members',
    actionKind: 'edit',
    description: 'Assign staff to specific projects and discipline packages.',
  },
  {
    key: 'project_overrides_admin',
    groupId: 'B_PROJECT_ACCESS',
    groupLabel: 'B · Project Access',
    label: 'Manage Project Permission Scopes',
    actionKind: 'administer',
    description: 'Apply narrowing project-level overrides (cannot bypass organization denials).',
  },

  // C. BIM & Engineering
  {
    key: 'bim_model_view',
    groupId: 'C_BIM_ENGINEERING',
    groupLabel: 'C · BIM & Engineering',
    label: 'View 2D/3D Building Models',
    actionKind: 'view',
    description: 'Inspect floor plans, 3D assemblies, and canonical component properties.',
  },
  {
    key: 'bim_geometry_edit',
    groupId: 'C_BIM_ENGINEERING',
    groupLabel: 'C · BIM & Engineering',
    label: 'Edit Building Geometry & Specs',
    actionKind: 'edit',
    description: 'Create, move, resize, and delete architectural or structural geometry.',
  },
  {
    key: 'bim_branch_create',
    groupId: 'C_BIM_ENGINEERING',
    groupLabel: 'C · BIM & Engineering',
    label: 'Create & Merge Design Branches',
    actionKind: 'create',
    description: 'Author design alternatives, snapshots, and version control merges.',
  },
  {
    key: 'bim_systems_modify',
    groupId: 'C_BIM_ENGINEERING',
    groupLabel: 'C · BIM & Engineering',
    label: 'Modify MEP & Engineering Systems',
    actionKind: 'edit',
    description: 'Route conduits, ducts, plumbing lines, and structural framing.',
  },

  // D. Coordination
  {
    key: 'coord_clash_run',
    groupId: 'D_COORDINATION',
    groupLabel: 'D · Coordination',
    label: 'Run 3D Clash Analysis',
    actionKind: 'create',
    description: 'Execute geometric intersection and clearance sweeps across disciplines.',
  },
  {
    key: 'coord_clash_resolve',
    groupId: 'D_COORDINATION',
    groupLabel: 'D · Coordination',
    label: 'Assign & Resolve Clashes',
    actionKind: 'approve',
    description: 'Triage clashes, assign responsible engineers, and mark issues resolved.',
  },
  {
    key: 'coord_cr_issue',
    groupId: 'D_COORDINATION',
    groupLabel: 'D · Coordination',
    label: 'Issue & Route Change Requests',
    actionKind: 'create',
    description: 'Submit formal engineering Change Requests with impact tracking.',
  },

  // E. Commercial Management
  {
    key: 'comm_boq_view',
    groupId: 'E_COMMERCIAL',
    groupLabel: 'E · Commercial Management',
    label: 'View Quantity Takeoff & BOQ',
    actionKind: 'view',
    description: 'Inspect measured building quantities and Bill of Quantities schedules.',
  },
  {
    key: 'comm_rates_edit',
    groupId: 'E_COMMERCIAL',
    groupLabel: 'E · Commercial Management',
    label: 'Edit Unit Rates & Quotations',
    actionKind: 'edit',
    description: 'Maintain rate libraries, regional factors, and material quotations.',
  },
  {
    key: 'comm_cost_approve',
    groupId: 'E_COMMERCIAL',
    groupLabel: 'E · Commercial Management',
    label: 'Approve Cost Plan & Budget',
    actionKind: 'approve',
    description: 'Lock project budget baselines and authorize commercial estimates.',
  },
  {
    key: 'comm_margins_actuals_view',
    groupId: 'E_COMMERCIAL',
    groupLabel: 'E · Commercial Management',
    label: 'View Internal Margins & Supplier Quotes',
    actionKind: 'view',
    description: 'Confidential commercial breakdown: contractor profit, overheads, and vendor quotes.',
  },

  // F. Documents & Approvals
  {
    key: 'docs_drawings_upload',
    groupId: 'F_DOCUMENTS_APPROVALS',
    groupLabel: 'F · Documents & Approvals',
    label: 'Upload & Issue Drawing Sheets',
    actionKind: 'create',
    description: 'Upload CAD/BIM sheets and register drawing revisions.',
  },
  {
    key: 'docs_revisions_approve',
    groupId: 'F_DOCUMENTS_APPROVALS',
    groupLabel: 'F · Documents & Approvals',
    label: 'Approve Design Revisions & Deliverables',
    actionKind: 'approve',
    description: 'Sign off revisions for Shared / Published state.',
  },
  {
    key: 'docs_reports_generate',
    groupId: 'F_DOCUMENTS_APPROVALS',
    groupLabel: 'F · Documents & Approvals',
    label: 'Generate & Export Project Reports',
    actionKind: 'create',
    description: 'Compile formal report snapshots and export PDF, Excel, and CSV packages.',
  },

  // G. Customer Portal
  {
    key: 'portal_client_view',
    groupId: 'G_CUSTOMER_PORTAL',
    groupLabel: 'G · Customer Portal',
    label: 'Access Customer Review Portal',
    actionKind: 'view',
    description: 'View client-facing milestones, approved drawings, and progress updates.',
  },
  {
    key: 'portal_links_manage',
    groupId: 'G_CUSTOMER_PORTAL',
    groupLabel: 'G · Customer Portal',
    label: 'Manage Shared Client Access Links',
    actionKind: 'delete',
    description: 'Issue, monitor, and revoke external shared portal access tokens.',
  },
  {
    key: 'portal_milestones_publish',
    groupId: 'G_CUSTOMER_PORTAL',
    groupLabel: 'G · Customer Portal',
    label: 'Publish Approvals & Milestones to Client',
    actionKind: 'approve',
    description: 'Submit design packages for owner sign-off and publish verified progress.',
  },
];

export const ALL_PERMISSION_KEYS: OrgPermissionKey[] = PERMISSION_DESCRIPTORS.map((p) => p.key);

export function createPermissionMap(grantedKeys: OrgPermissionKey[]): Record<OrgPermissionKey, boolean> {
  const set = new Set(grantedKeys);
  return ALL_PERMISSION_KEYS.reduce((acc, k) => {
    acc[k] = set.has(k);
    return acc;
  }, {} as Record<OrgPermissionKey, boolean>);
}

/**
 * Evaluates effective member permissions for a project.
 * STRICT PRECEDENCE RULE:
 *   Organization-level denials (`orgRole.permissions[key] === false`) CANNOT be bypassed
 *   by project-level assignments or overrides. Project overrides can only narrow/restrict
 *   permissions already permitted by the member's organization role.
 */
export function evaluateEffectiveMemberPermissions(
  orgRole: OrgRoleDefinition | undefined,
  projectOverride?: ProjectMembershipOverride,
  projectRoleFallback?: OrgRoleDefinition
): Record<OrgPermissionKey, EffectivePermissionResult> {
  const result = {} as Record<OrgPermissionKey, EffectivePermissionResult>;
  const isReadOnlyScope = projectOverride?.scope === 'Read-Only' || projectOverride?.scope === 'Client Review';
  const isSuspendedProject = projectOverride?.status === 'Suspended';

  for (const desc of PERMISSION_DESCRIPTORS) {
    const key = desc.key;
    const orgGranted = Boolean(orgRole?.permissions[key]);
    const projRoleGranted = projectRoleFallback ? Boolean(projectRoleFallback.permissions[key]) : true;
    const overrideVal = projectOverride?.permissionOverrides?.[key];

    if (!orgGranted) {
      result[key] = {
        key,
        granted: false,
        orgRoleGranted: false,
        projectOverrideValue: overrideVal,
        blockedByOrgDeny: true,
        restrictedByProjectScope: false,
      };
      continue;
    }

    if (isSuspendedProject) {
      result[key] = {
        key,
        granted: false,
        orgRoleGranted: true,
        projectOverrideValue: overrideVal,
        blockedByOrgDeny: false,
        restrictedByProjectScope: true,
      };
      continue;
    }

    if (!projRoleGranted || overrideVal === false) {
      result[key] = {
        key,
        granted: false,
        orgRoleGranted: true,
        projectOverrideValue: overrideVal,
        blockedByOrgDeny: false,
        restrictedByProjectScope: true,
      };
      continue;
    }

    if (
      isReadOnlyScope &&
      desc.actionKind !== 'view' &&
      !(projectOverride?.scope === 'Client Review' && key === 'portal_client_view')
    ) {
      result[key] = {
        key,
        granted: false,
        orgRoleGranted: true,
        projectOverrideValue: overrideVal,
        blockedByOrgDeny: false,
        restrictedByProjectScope: true,
      };
      continue;
    }

    // Note: even if overrideVal === true, orgGranted was already verified true above!
    result[key] = {
      key,
      granted: true,
      orgRoleGranted: true,
      projectOverrideValue: overrideVal,
      blockedByOrgDeny: false,
      restrictedByProjectScope: false,
    };
  }

  return result;
}

export function isHighPrivilegeAdminRole(roleName: string): boolean {
  return roleName === 'Organization Owner' || roleName === 'Organization Administrator';
}

export function guardLastActiveAdmin(
  members: OrgTeamMember[],
  targetMemberId: string,
  action: 'remove' | 'suspend' | 'deactivate' | 'change-role',
  nextRoleName?: string
): { allowed: boolean; reason?: string } {
  const target = members.find((m) => m.id === targetMemberId);
  if (!target) return { allowed: false, reason: 'Selected team member record could not be found.' };

  const activeAdmins = members.filter(
    (m) => m.status === 'Active' && isHighPrivilegeAdminRole(m.orgRoleName)
  );
  const targetIsActiveAdmin = target.status === 'Active' && isHighPrivilegeAdminRole(target.orgRoleName);

  if (!targetIsActiveAdmin) return { allowed: true };

  if (action === 'change-role' && nextRoleName && isHighPrivilegeAdminRole(nextRoleName)) {
    return { allowed: true };
  }

  if (activeAdmins.length <= 1) {
    return {
      allowed: false,
      reason: `Cannot ${action === 'change-role' ? 'demote' : action} "${target.name}" because they are the last active Organization Owner / Administrator. Transfer ownership or promote another active administrator first.`,
    };
  }

  return { allowed: true };
}

export interface OrgProfileValidationErrors {
  name?: string;
  contactEmail?: string;
  website?: string;
  contactPhone?: string;
}

export function validateOrgProfile(profile: OrgProfile): OrgProfileValidationErrors {
  const errors: OrgProfileValidationErrors = {};
  if (!profile.name.trim() || profile.name.trim().length < 2) {
    errors.name = 'Organization name must be at least 2 characters.';
  }
  const email = profile.contactEmail.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.contactEmail = 'Enter a valid organization contact email address.';
  }
  const website = profile.website.trim();
  if (website && !/^https?:\/\/[^\s]+$/i.test(website)) {
    errors.website = 'Website URL must start with http:// or https://.';
  }
  if (!profile.contactPhone.trim()) {
    errors.contactPhone = 'Provide a primary office phone number.';
  }
  return errors;
}

export function validateLogoFile(file: File): { valid: boolean; error?: string } {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  if (!allowed.includes(file.type)) {
    return { valid: false, error: 'Upload a PNG, JPG, WebP, or SVG image file.' };
  }
  if (file.size > 1024 * 1024) {
    return { valid: false, error: 'Logo file must be 1 MB or smaller.' };
  }
  return { valid: true };
}

export function validateInvitationCandidate(params: {
  email: string;
  expiresAt: string;
  members: OrgTeamMember[];
  invitations: OrgInvitation[];
}): { valid: boolean; error?: string } {
  const normalized = params.email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { valid: false, error: 'Enter a valid email address.' };
  }
  if (
    params.members.some(
      (m) => m.email.toLowerCase() === normalized && m.status !== 'Deactivated'
    )
  ) {
    return {
      valid: false,
      error: `${normalized} is already an active or suspended member in this organization.`,
    };
  }
  if (
    params.invitations.some(
      (i) => i.email.toLowerCase() === normalized && i.status === 'Pending'
    )
  ) {
    return {
      valid: false,
      error: `A pending invitation already exists for ${normalized}. Resend or revoke the existing invite instead.`,
    };
  }
  const expMs = new Date(params.expiresAt).getTime();
  if (Number.isNaN(expMs) || expMs <= Date.now()) {
    return { valid: false, error: 'Invitation expiration date must be in the future.' };
  }
  return { valid: true };
}

export function detectHonestBrowserSession(): ActiveSessionRecord {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Browser Session';
  let browser = 'Modern Web Browser';
  if (/Edg\//.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//.test(ua)) browser = 'Google Chrome';
  else if (/Firefox\//.test(ua)) browser = 'Mozilla Firefox';
  else if (/Safari\//.test(ua)) browser = 'Apple Safari';

  let os = 'Workstation';
  if (/Mac OS X/.test(ua)) os = 'macOS';
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Linux/.test(ua)) os = 'Linux';

  const now = new Date();
  const expires = new Date(now.getTime() + 12 * 3600 * 1000);
  return {
    id: 'SESS-CURRENT',
    deviceLabel: `${os} · Current Browser Session`,
    browserSummary: `${browser} (Client Context)`,
    approximateRegion: 'Local Browser Context (IP/Geo verified server-side)',
    isCurrent: true,
    startedAt: now.toISOString(),
    lastActiveAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    status: 'Active',
  };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAuditLogsCsv(logs: AuditLogEntry[]): string {
  const header = ['Log ID', 'Timestamp', 'Actor', 'Actor Role', 'Category', 'Action', 'Target', 'Project ID', 'Details', 'Provenance'];
  const rows = logs.map((l) =>
    [
      l.id,
      l.timestamp,
      l.actorName,
      l.actorRole,
      l.category,
      l.action,
      l.targetLabel,
      l.projectId || 'Organization-Wide',
      l.details,
      l.isDemoData ? 'Demo Record' : 'User Action',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function buildAuditLogsJson(logs: AuditLogEntry[], orgName: string): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      organization: orgName,
      totalEntries: logs.length,
      entries: logs,
    },
    null,
    2
  );
}

/**
 * Clean async service interface prepared for future MongoDB / REST backend integration.
 */
export interface IOrgSettingsService {
  saveOrganizationState(state: OrgSettingsState): Promise<ServiceResult<OrgSettingsState>>;
  dispatchInvitation(invitation: OrgInvitation): Promise<ServiceResult<OrgInvitation>>;
}

export const localOrgSettingsService: IOrgSettingsService = {
  async saveOrganizationState(state) {
    return {
      ok: true,
      data: state,
      recordedAt: new Date().toISOString(),
    };
  },
  async dispatchInvitation(invitation) {
    return {
      ok: true,
      data: {
        ...invitation,
        deliveryNote: 'Recorded in local governance queue (live SMTP email dispatch requires backend service)',
      },
      recordedAt: new Date().toISOString(),
    };
  },
};

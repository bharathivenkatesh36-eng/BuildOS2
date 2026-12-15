import { create } from 'zustand';
import { PART2_IMAGES } from '../data/part2Data';
import {
  ALL_PERMISSION_KEYS,
  createPermissionMap,
  detectHonestBrowserSession,
  guardLastActiveAdmin,
  validateInvitationCandidate,
} from '../services/orgSettingsService';
import type {
  ActiveSessionRecord,
  AuditEventCategory,
  AuditLogEntry,
  OrgInvitation,
  OrgPermissionKey,
  OrgProfile,
  OrgRoleDefinition,
  OrgSettingsState,
  OrgTeamMember,
  OrgWorkspacePreferences,
  ProjectMembershipOverride,
  ProjectPermissionScope,
  SharedAccessLinkRecord,
} from '../types/orgSettings';

const STORAGE_PREFIX = 'buildos_org_settings_v2_';

function slugifyOrg(orgName: string): string {
  return orgName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'vance-architectural-partners';
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
}

function createBuiltInRoles(): OrgRoleDefinition[] {
  const now = '2026-12-01T09:00:00Z';
  const all = ALL_PERMISSION_KEYS;
  const spec: Array<{ name: string; desc: string; keys: OrgPermissionKey[] }> = [
    {
      name: 'Organization Owner',
      desc: 'Unrestricted governance, ownership transfer, commercial approval, and security control.',
      keys: all,
    },
    {
      name: 'Organization Administrator',
      desc: 'Full organization administration, team directory, role governance, and project oversight.',
      keys: all,
    },
    {
      name: 'Project Administrator',
      desc: 'Full project workspace governance, coordination, commercial budgets, and reporting.',
      keys: all.filter((k) => k !== 'org_roles_admin'),
    },
    {
      name: 'BIM Coordinator',
      desc: 'Multi-discipline model coordination, clash sweeps, branching, and issue tracking.',
      keys: [
        'bim_model_view',
        'bim_geometry_edit',
        'bim_branch_create',
        'bim_systems_modify',
        'coord_clash_run',
        'coord_clash_resolve',
        'coord_cr_issue',
        'comm_boq_view',
        'docs_drawings_upload',
        'docs_revisions_approve',
        'docs_reports_generate',
        'portal_client_view',
      ],
    },
    {
      name: 'Architect',
      desc: 'Architectural modeling, drawing issuance, coordination review, and quantity visibility.',
      keys: [
        'bim_model_view',
        'bim_geometry_edit',
        'bim_branch_create',
        'coord_clash_run',
        'coord_clash_resolve',
        'coord_cr_issue',
        'comm_boq_view',
        'docs_drawings_upload',
        'docs_revisions_approve',
        'docs_reports_generate',
        'portal_client_view',
        'portal_milestones_publish',
      ],
    },
    {
      name: 'Structural Engineer',
      desc: 'Structural framing modeling, structural clash resolution, and engineering deliverables.',
      keys: [
        'bim_model_view',
        'bim_geometry_edit',
        'bim_branch_create',
        'bim_systems_modify',
        'coord_clash_run',
        'coord_clash_resolve',
        'coord_cr_issue',
        'comm_boq_view',
        'docs_drawings_upload',
        'docs_revisions_approve',
        'docs_reports_generate',
      ],
    },
    {
      name: 'MEP Engineer',
      desc: 'Electrical, plumbing, and HVAC systems routing, clash resolution, and BOQ coordination.',
      keys: [
        'bim_model_view',
        'bim_systems_modify',
        'bim_branch_create',
        'coord_clash_run',
        'coord_clash_resolve',
        'coord_cr_issue',
        'comm_boq_view',
        'docs_drawings_upload',
        'docs_reports_generate',
      ],
    },
    {
      name: 'Quantity Surveyor',
      desc: 'Quantity takeoff verification, BOQ editing, rate analysis, supplier quotes, and cost reporting.',
      keys: [
        'bim_model_view',
        'comm_boq_view',
        'comm_rates_edit',
        'comm_cost_approve',
        'comm_margins_actuals_view',
        'docs_reports_generate',
      ],
    },
    {
      name: 'Project Manager',
      desc: 'Delivery scheduling, milestone verification, approvals, commercial tracking, and client reporting.',
      keys: [
        'project_members_assign',
        'bim_model_view',
        'coord_clash_run',
        'coord_clash_resolve',
        'coord_cr_issue',
        'comm_boq_view',
        'comm_cost_approve',
        'comm_margins_actuals_view',
        'docs_drawings_upload',
        'docs_revisions_approve',
        'docs_reports_generate',
        'portal_client_view',
        'portal_links_manage',
        'portal_milestones_publish',
      ],
    },
    {
      name: 'Reviewer',
      desc: 'Read-only technical audit of models, clashes, revision history, and project reports.',
      keys: ['bim_model_view', 'comm_boq_view', 'docs_revisions_approve', 'docs_reports_generate'],
    },
    {
      name: 'Contractor',
      desc: 'Issued construction drawings, site progress reporting, and approved model inspection.',
      keys: ['bim_model_view', 'coord_cr_issue', 'docs_drawings_upload'],
    },
    {
      name: 'Customer',
      desc: 'Isolated Client Portal access only; confidential internal costs and supplier quotes restricted.',
      keys: ['portal_client_view'],
    },
    {
      name: 'Viewer',
      desc: 'Read-only viewer for published models and authorized summary packages.',
      keys: ['bim_model_view'],
    },
  ];

  return spec.map((r, idx) => ({
    id: `ROLE-BUILTIN-${idx + 1}`,
    name: r.name,
    isBuiltIn: true,
    isActive: true,
    description: r.desc,
    permissions: createPermissionMap(r.keys),
    createdAt: now,
    updatedAt: now,
  }));
}

export function createInitialOrgSettingsState(orgName: string): OrgSettingsState {
  const slug = slugifyOrg(orgName);
  const roles = createBuiltInRoles();
  const roleByName = (name: string) => roles.find((r) => r.name === name) || roles[0];

  const isZurich = /zurich/i.test(orgName);
  const isNordic = /nordic/i.test(orgName);

  const profile: OrgProfile = {
    id: `ORG-${slug.slice(0, 8).toUpperCase()}`,
    name: orgName,
    logoVariant: isZurich || isNordic ? 'bronze' : 'navy',
    industry: isNordic
      ? 'Mass Timber & Structural Engineering'
      : 'Architecture, Engineering & Construction',
    description: isZurich
      ? 'Swiss residential & cultural architecture atelier coordinating cross-discipline BIM delivery.'
      : isNordic
        ? 'Structural timber engineering and prefabricated building systems practice.'
        : 'Multidisciplinary residential and boutique commercial architecture practice operating on unified BIM.',
    registeredAddress: isZurich
      ? 'Talstrasse 82, 8001 Zürich, Switzerland'
      : isNordic
        ? 'Bryggegata 14, 0250 Oslo, Norway'
        : '7120 E Kierland Blvd, Suite 410, Scottsdale, AZ 85254',
    contactEmail: isZurich
      ? 'atelier@zurich-collective.example'
      : isNordic
        ? 'engineering@nordic-timber.example'
        : 'studio@vance-arch.example',
    contactPhone: isZurich ? '+41 44 555 01 20' : isNordic ? '+47 21 55 01 88' : '+1 (480) 555-0194',
    website: isZurich ? 'https://zurich-atelier.example' : 'https://vance-arch.example',
    orgType: isNordic ? 'Multidisciplinary Engineering' : 'Architecture Practice',
    registrationId: isZurich ? 'CHE-392.814.210' : 'AZ-LLC-2019-4810',
    defaultTimezone: isZurich ? 'Europe/Zurich (UTC+01:00)' : 'America/Phoenix (UTC-07:00)',
    defaultCurrency: isZurich ? 'CHF' : 'USD',
    defaultMeasurementSystem: isZurich || isNordic ? 'Metric' : 'Dual',
    createdAt: '2024-03-14',
    ownerMemberId: 'MEM-ELENA',
    ownerName: 'Elena Vance, AIA',
    isDemoData: true,
  };

  const members: OrgTeamMember[] = [
    {
      id: 'MEM-ELENA',
      name: 'Elena Vance, AIA',
      email: 'elena.vance@vance-arch.example',
      avatarUrl: PART2_IMAGES.avatarElena,
      orgRoleId: roleByName('Organization Owner').id,
      orgRoleName: 'Organization Owner',
      discipline: 'Architecture',
      assignedProjectIds: ['PRJ-01', 'PRJ-02', 'PRJ-03'],
      status: 'Active',
      lastActiveAt: '2026-12-15T06:50:00Z',
      joinedAt: '2024-03-14',
      title: 'Studio Principal & Org Owner',
    },
    {
      id: 'MEM-DAVID',
      name: 'David Kim, PE',
      email: 'david.kim@vance-arch.example',
      avatarUrl: PART2_IMAGES.avatarDavid,
      orgRoleId: roleByName('Organization Administrator').id,
      orgRoleName: 'Organization Administrator',
      discipline: 'Structural',
      assignedProjectIds: ['PRJ-01', 'PRJ-02'],
      status: 'Active',
      lastActiveAt: '2026-12-15T05:20:00Z',
      joinedAt: '2024-04-02',
      title: 'Structural Partner & Delivery Lead',
    },
    {
      id: 'MEM-PRIYA',
      name: 'Priya Nair, EE',
      email: 'priya.nair@vance-arch.example',
      avatarUrl: PART2_IMAGES.avatarPriya,
      orgRoleId: roleByName('MEP Engineer').id,
      orgRoleName: 'MEP Engineer',
      discipline: 'Electrical',
      assignedProjectIds: ['PRJ-01', 'PRJ-03'],
      status: 'Active',
      lastActiveAt: '2026-12-14T18:10:00Z',
      joinedAt: '2024-06-18',
      title: 'MEP Lead Engineer',
    },
    {
      id: 'MEM-SOFIA',
      name: 'Sofia Laurent',
      email: 'sofia.laurent@vance-arch.example',
      avatarUrl: PART2_IMAGES.avatarSofia,
      orgRoleId: roleByName('Architect').id,
      orgRoleName: 'Architect',
      discipline: 'Interior Design',
      assignedProjectIds: ['PRJ-01', 'PRJ-02'],
      status: 'Active',
      lastActiveAt: '2026-12-14T15:35:00Z',
      joinedAt: '2024-09-09',
      title: 'Senior Interior Director',
    },
    {
      id: 'MEM-ARJUN',
      name: 'Arjun Menon, MRICS',
      email: 'arjun.menon@vance-arch.example',
      avatarUrl: PART2_IMAGES.avatarDavid,
      orgRoleId: roleByName('Quantity Surveyor').id,
      orgRoleName: 'Quantity Surveyor',
      discipline: 'Quantity Surveying',
      assignedProjectIds: ['PRJ-01'],
      status: 'Active',
      lastActiveAt: '2026-12-15T04:12:00Z',
      joinedAt: '2025-02-11',
      title: 'Lead Cost Consultant',
    },
    {
      id: 'MEM-BENNETT',
      name: 'Marcus Bennett',
      email: 'm.bennett@client-parcel.example',
      avatarUrl: PART2_IMAGES.avatarElena,
      orgRoleId: roleByName('Customer').id,
      orgRoleName: 'Customer',
      discipline: 'Client / Owner',
      assignedProjectIds: ['PRJ-01'],
      status: 'Active',
      lastActiveAt: '2026-12-14T20:05:00Z',
      joinedAt: '2026-08-10',
      title: 'Property Owner',
    },
  ];

  const projectAccess: ProjectMembershipOverride[] = [
    {
      id: 'PA-1',
      projectId: 'PRJ-01',
      memberId: 'MEM-ELENA',
      projectRoleId: roleByName('Project Administrator').id,
      projectRoleName: 'Project Administrator',
      discipline: 'Architecture',
      scope: 'Full Discipline',
      startDate: '2026-01-15',
      status: 'Active',
      permissionOverrides: {},
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'PA-2',
      projectId: 'PRJ-01',
      memberId: 'MEM-DAVID',
      projectRoleId: roleByName('Structural Engineer').id,
      projectRoleName: 'Structural Engineer',
      discipline: 'Structural',
      scope: 'Full Discipline',
      startDate: '2026-01-15',
      status: 'Active',
      permissionOverrides: {},
      updatedAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'PA-3',
      projectId: 'PRJ-01',
      memberId: 'MEM-PRIYA',
      projectRoleId: roleByName('MEP Engineer').id,
      projectRoleName: 'MEP Engineer',
      discipline: 'Electrical',
      scope: 'Full Discipline',
      startDate: '2026-02-01',
      status: 'Active',
      permissionOverrides: {},
      updatedAt: '2026-12-03T14:20:00Z',
    },
    {
      id: 'PA-4',
      projectId: 'PRJ-01',
      memberId: 'MEM-BENNETT',
      projectRoleId: roleByName('Customer').id,
      projectRoleName: 'Customer',
      discipline: 'Client / Owner',
      scope: 'Client Review',
      startDate: '2026-08-10',
      status: 'Active',
      permissionOverrides: {},
      updatedAt: '2026-12-05T11:30:00Z',
    },
  ];

  const invitations: OrgInvitation[] = [
    {
      id: 'INV-101',
      email: 'marcus.chen@mep-partner.example',
      orgRoleId: roleByName('MEP Engineer').id,
      orgRoleName: 'MEP Engineer',
      projectIds: ['PRJ-01'],
      discipline: 'HVAC',
      permissionScope: 'Full Discipline',
      status: 'Pending',
      deliveryNote: 'Recorded locally in governance queue (live email requires backend SMTP)',
      personalMessage: 'Join Zone 2 HVAC trunk coordination on Villa Horizon.',
      invitedBy: 'Elena Vance, AIA',
      createdAt: '2026-12-12T10:15:00Z',
      expiresAt: '2026-12-26T23:59:59Z',
      inviteToken: 'INV-TOKEN-MCHEN-94A2',
    },
    {
      id: 'INV-102',
      email: 'claire.bennett@client-parcel.example',
      orgRoleId: roleByName('Customer').id,
      orgRoleName: 'Customer',
      projectIds: ['PRJ-01'],
      discipline: 'Client / Owner',
      permissionScope: 'Client Review',
      status: 'Pending',
      deliveryNote: 'Recorded locally in governance queue (live email requires backend SMTP)',
      personalMessage: 'Co-owner portal review invitation for REV 04.2 finish selections.',
      invitedBy: 'Elena Vance, AIA',
      createdAt: '2026-12-13T16:40:00Z',
      expiresAt: '2026-12-27T23:59:59Z',
      inviteToken: 'INV-TOKEN-CBENN-31F8',
    },
  ];

  const preferences: OrgWorkspacePreferences = {
    defaultUnits: profile.defaultMeasurementSystem,
    defaultCurrency: profile.defaultCurrency,
    timezone: profile.defaultTimezone,
    dateFormat: 'YYYY-MM-DD',
    numberFormat: '1,234.56',
    defaultDiscipline: 'Architecture',
    notifications: {
      emailEnabled: true,
      inAppEnabled: true,
      approvalAlerts: true,
      clashAlerts: true,
      digestFrequency: 'Daily',
    },
    autoSnapshotFrequency: 'Every 15 Minutes',
    versionRetentionDays: 365,
    versionStoragePreference: 'Incremental Deltas + Milestone Snapshots',
    language: 'English (US)',
    projectOverrides: {},
    updatedAt: '2026-12-12T08:00:00Z',
  };

  const currentSession = detectHonestBrowserSession();
  const sessions: ActiveSessionRecord[] = [
    currentSession,
    {
      id: 'SESS-WORKSTATION-02',
      deviceLabel: 'Studio Workstation · Secondary Session',
      browserSummary: 'Desktop Client (Token recorded Dec 13)',
      approximateRegion: 'Same Organization Workspace',
      isCurrent: false,
      startedAt: '2026-12-13T09:10:00Z',
      lastActiveAt: '2026-12-14T19:42:00Z',
      expiresAt: '2026-12-20T09:10:00Z',
      status: 'Active',
    },
  ];

  const sharedLinks: SharedAccessLinkRecord[] = [
    {
      id: 'LINK-CP-01',
      name: 'Customer Review Link · Villa Horizon',
      projectId: 'PRJ-01',
      projectName: 'Villa Horizon — Desert Residence',
      recipientLabel: 'Marcus & Claire Bennett',
      scope: 'Read & Approve',
      createdAt: '2026-12-01T12:00:00Z',
      expiresAt: '2026-12-28T23:59:59Z',
      lastUsedAt: '2026-12-14T20:05:00Z',
      status: 'Active',
      tokenPreview: 'portal/PRJ-01?tok=8f2a...9c1d',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-1003',
      timestamp: '2026-12-15T06:40:00Z',
      actorName: 'Elena Vance, AIA',
      actorRole: 'Organization Owner',
      category: 'role',
      action: 'Verified Role Permissions',
      targetLabel: 'Customer',
      projectId: 'PRJ-01',
      details: 'Confirmed Customer role restricts internal supplier quotes and contractor margin fields.',
      isDemoData: true,
    },
    {
      id: 'AUD-1002',
      timestamp: '2026-12-14T16:15:00Z',
      actorName: 'David Kim, PE',
      actorRole: 'Organization Administrator',
      category: 'security',
      action: 'Reviewed Login Policy',
      targetLabel: 'Session Security',
      details: 'Verified session timeout and external link expiry thresholds.',
      isDemoData: true,
    },
    {
      id: 'AUD-1001',
      timestamp: '2026-12-13T11:05:00Z',
      actorName: 'Sofia Laurent',
      actorRole: 'Architect',
      category: 'export',
      action: 'Exported Report Package',
      targetLabel: 'REV 04.2 Summary',
      projectId: 'PRJ-01',
      details: 'Generated filtered report package for design coordination.',
      isDemoData: true,
    },
  ];

  return {
    orgSlug: slug,
    profile,
    members,
    roles,
    projectAccess,
    invitations,
    preferences,
    sessions,
    securityPolicy: {
      twoFactorConfigured: false,
      twoFactorMethodLabel: 'Not yet enforced (awaiting backend identity provider)',
      ssoConfigured: false,
      ssoProviderLabel: 'Email / Local Workspace Session',
      loginPolicySummary: '12-hour active session expiry · Invite-only member onboarding',
      sessionTimeoutHours: 12,
    },
    sharedLinks,
    auditLogs,
  };
}

function loadState(orgSlug: string): OrgSettingsState | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${orgSlug}`);
    return raw ? (JSON.parse(raw) as OrgSettingsState) : null;
  } catch {
    return null;
  }
}

function persistState(orgSlug: string, state: OrgSettingsState) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${orgSlug}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function appendAudit(
  state: OrgSettingsState,
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): AuditLogEntry[] {
  return [
    {
      ...entry,
      id: uid('AUD'),
      timestamp: new Date().toISOString(),
      isDemoData: false,
    },
    ...state.auditLogs,
  ];
}

interface OrgSettingsStore {
  byOrg: Record<string, OrgSettingsState>;
  ensureOrg: (orgName: string) => OrgSettingsState;
  saveDraftState: (orgName: string, nextState: OrgSettingsState, actorName: string, actorRole: string, summary: string) => void;
  updateProfile: (orgName: string, patch: Partial<OrgProfile>, actorName: string, actorRole: string) => void;
  updateMember: (
    orgName: string,
    memberId: string,
    patch: Partial<OrgTeamMember>,
    actorName: string,
    actorRole: string
  ) => { ok: boolean; error?: string };
  removeMember: (
    orgName: string,
    memberId: string,
    actorName: string,
    actorRole: string,
    reason?: string
  ) => { ok: boolean; error?: string };
  transferOwnership: (
    orgName: string,
    newOwnerMemberId: string,
    actorName: string,
    actorRole: string
  ) => { ok: boolean; error?: string };
  bulkUpdateMemberStatus: (
    orgName: string,
    memberIds: string[],
    status: OrgTeamMember['status'],
    actorName: string,
    actorRole: string
  ) => { ok: boolean; error?: string; updatedCount: number };
  upsertRole: (
    orgName: string,
    role: OrgRoleDefinition,
    actorName: string,
    actorRole: string
  ) => void;
  toggleRoleActive: (
    orgName: string,
    roleId: string,
    actorName: string,
    actorRole: string
  ) => void;
  upsertProjectAccess: (
    orgName: string,
    record: ProjectMembershipOverride,
    actorName: string,
    actorRole: string
  ) => void;
  createInvitation: (
    orgName: string,
    payload: {
      email: string;
      orgRoleId: string;
      projectIds: string[];
      discipline: string;
      permissionScope: ProjectPermissionScope;
      expiresAt: string;
      personalMessage?: string;
    },
    actorName: string,
    actorRole: string
  ) => { ok: boolean; error?: string; invitation?: OrgInvitation };
  updateInvitation: (
    orgName: string,
    inviteId: string,
    patch: Partial<OrgInvitation>,
    actorName: string,
    actorRole: string,
    auditAction: string
  ) => void;
  revokeSession: (
    orgName: string,
    sessionId: string,
    actorName: string,
    actorRole: string
  ) => void;
  revokeAllOtherSessions: (
    orgName: string,
    actorName: string,
    actorRole: string
  ) => number;
  createSharedLink: (
    orgName: string,
    link: Omit<SharedAccessLinkRecord, 'id' | 'createdAt' | 'status' | 'tokenPreview'>,
    actorName: string,
    actorRole: string
  ) => void;
  revokeSharedLink: (
    orgName: string,
    linkId: string,
    actorName: string,
    actorRole: string
  ) => void;
  recordAuditEvent: (
    orgName: string,
    entry: {
      actorName: string;
      actorRole: string;
      category: AuditEventCategory;
      action: string;
      targetLabel: string;
      projectId?: string;
      details: string;
    }
  ) => void;
}

export const useOrgSettingsStore = create<OrgSettingsStore>((set, get) => ({
  byOrg: {},

  ensureOrg(orgName) {
    const slug = slugifyOrg(orgName);
    const existing = get().byOrg[slug];
    if (existing) return existing;
    const persisted = loadState(slug) || createInitialOrgSettingsState(orgName);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: persisted } }));
    return persisted;
  },

  saveDraftState(orgName, nextState, actorName, actorRole, summary) {
    const slug = slugifyOrg(orgName);
    const updated: OrgSettingsState = {
      ...nextState,
      auditLogs: appendAudit(nextState, {
        actorName,
        actorRole,
        category: 'profile',
        action: 'Saved Organization Settings',
        targetLabel: nextState.profile.name,
        details: summary,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  updateProfile(orgName, patch, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const updated: OrgSettingsState = {
      ...curr,
      profile: { ...curr.profile, ...patch, isDemoData: false },
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'profile',
        action: 'Updated Organization Profile',
        targetLabel: patch.name || curr.profile.name,
        details: `Updated fields: ${Object.keys(patch).join(', ')}`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  updateMember(orgName, memberId, patch, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const target = curr.members.find((m) => m.id === memberId);
    if (!target) return { ok: false, error: 'Member not found.' };

    if (patch.status === 'Suspended' || patch.status === 'Deactivated') {
      const check = guardLastActiveAdmin(
        curr.members,
        memberId,
        patch.status === 'Suspended' ? 'suspend' : 'deactivate'
      );
      if (!check.allowed) return { ok: false, error: check.reason };
    }
    if (patch.orgRoleName && patch.orgRoleName !== target.orgRoleName) {
      const check = guardLastActiveAdmin(curr.members, memberId, 'change-role', patch.orgRoleName);
      if (!check.allowed) return { ok: false, error: check.reason };
    }

    const updated: OrgSettingsState = {
      ...curr,
      members: curr.members.map((m) => (m.id === memberId ? { ...m, ...patch } : m)),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'member',
        action: 'Updated Team Member',
        targetLabel: target.name,
        details: `Updated ${Object.keys(patch).join(', ')} for ${target.email}`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
    return { ok: true };
  },

  removeMember(orgName, memberId, actorName, actorRole, reason) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const check = guardLastActiveAdmin(curr.members, memberId, 'remove');
    if (!check.allowed) return { ok: false, error: check.reason };
    const target = curr.members.find((m) => m.id === memberId)!;

    // Preserve authored revision/comment attribution by deactivating & recording removal metadata
    // rather than wiping historical authored records, while removing active project access.
    const updated: OrgSettingsState = {
      ...curr,
      members: curr.members.map((m) =>
        m.id === memberId
          ? {
              ...m,
              status: 'Deactivated',
              assignedProjectIds: [],
              removedAt: new Date().toISOString(),
            }
          : m
      ),
      projectAccess: curr.projectAccess.filter((p) => p.memberId !== memberId),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'member',
        action: 'Removed Active Member Access',
        targetLabel: target.name,
        details: `${target.email} deactivated and removed from active projects. Authored BIM history preserved.${reason ? ` Note: ${reason}` : ''}`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
    return { ok: true };
  },

  transferOwnership(orgName, newOwnerMemberId, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const nextOwner = curr.members.find((m) => m.id === newOwnerMemberId && m.status === 'Active');
    if (!nextOwner) {
      return { ok: false, error: 'Selected member must be Active to receive Organization Ownership.' };
    }
    const ownerRole = curr.roles.find((r) => r.name === 'Organization Owner');
    const adminRole = curr.roles.find((r) => r.name === 'Organization Administrator');
    if (!ownerRole || !adminRole) {
      return { ok: false, error: 'Built-in Owner or Administrator role definition missing.' };
    }
    const prevOwnerId = curr.profile.ownerMemberId;
    const updated: OrgSettingsState = {
      ...curr,
      profile: {
        ...curr.profile,
        ownerMemberId: nextOwner.id,
        ownerName: nextOwner.name,
      },
      members: curr.members.map((m) => {
        if (m.id === nextOwner.id) {
          return { ...m, orgRoleId: ownerRole.id, orgRoleName: ownerRole.name };
        }
        if (m.id === prevOwnerId && m.id !== nextOwner.id) {
          return { ...m, orgRoleId: adminRole.id, orgRoleName: adminRole.name };
        }
        return m;
      }),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'ownership',
        action: 'Transferred Organization Ownership',
        targetLabel: nextOwner.name,
        details: `Ownership transferred from ${curr.profile.ownerName} to ${nextOwner.name}. Previous owner retained as Organization Administrator.`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
    return { ok: true };
  },

  bulkUpdateMemberStatus(orgName, memberIds, status, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    let curr = get().ensureOrg(orgName);
    let updatedCount = 0;
    const blockedNames: string[] = [];

    for (const id of memberIds) {
      const m = curr.members.find((item) => item.id === id);
      if (!m) continue;
      if (status === 'Suspended' || status === 'Deactivated') {
        const check = guardLastActiveAdmin(
          curr.members,
          id,
          status === 'Suspended' ? 'suspend' : 'deactivate'
        );
        if (!check.allowed) {
          blockedNames.push(m.name);
          continue;
        }
      }
      curr = {
        ...curr,
        members: curr.members.map((item) =>
          item.id === id
            ? {
                ...item,
                status,
                ...(status === 'Deactivated' ? { assignedProjectIds: [], removedAt: new Date().toISOString() } : {}),
              }
            : item
        ),
      };
      updatedCount += 1;
    }

    if (updatedCount > 0) {
      curr = {
        ...curr,
        auditLogs: appendAudit(curr, {
          actorName,
          actorRole,
          category: 'member',
          action: `Bulk Status Change (${status})`,
          targetLabel: `${updatedCount} member(s)`,
          details: `Updated ${updatedCount} member(s) to ${status}.${blockedNames.length ? ` Safeguard blocked: ${blockedNames.join(', ')}.` : ''}`,
        }),
      };
      persistState(slug, curr);
      set((s) => ({ byOrg: { ...s.byOrg, [slug]: curr } }));
    }

    if (blockedNames.length && updatedCount === 0) {
      return {
        ok: false,
        updatedCount: 0,
        error: `Protected last active Organization Admin (${blockedNames.join(', ')}).`,
      };
    }

    return { ok: true, updatedCount };
  },

  upsertRole(orgName, role, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const exists = curr.roles.some((r) => r.id === role.id);
    const nextRole = { ...role, updatedAt: new Date().toISOString() };
    const updated: OrgSettingsState = {
      ...curr,
      roles: exists
        ? curr.roles.map((r) => (r.id === role.id ? nextRole : r))
        : [...curr.roles, nextRole],
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'role',
        action: exists ? 'Updated Role Definition' : 'Created Custom Role',
        targetLabel: role.name,
        details: `${role.isBuiltIn ? 'Built-in' : 'Custom'} role "${role.name}" permissions saved.`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  toggleRoleActive(orgName, roleId, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const target = curr.roles.find((r) => r.id === roleId);
    if (!target || target.isBuiltIn) return;
    const nextActive = !target.isActive;
    const updated: OrgSettingsState = {
      ...curr,
      roles: curr.roles.map((r) =>
        r.id === roleId ? { ...r, isActive: nextActive, updatedAt: new Date().toISOString() } : r
      ),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'role',
        action: nextActive ? 'Activated Custom Role' : 'Deactivated Custom Role',
        targetLabel: target.name,
        details: `Custom role "${target.name}" marked ${nextActive ? 'Active' : 'Inactive'}.`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  upsertProjectAccess(orgName, record, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const exists = curr.projectAccess.some((p) => p.id === record.id);
    const member = curr.members.find((m) => m.id === record.memberId);
    const nextMembers = curr.members.map((m) =>
      m.id === record.memberId && !m.assignedProjectIds.includes(record.projectId)
        ? { ...m, assignedProjectIds: [...m.assignedProjectIds, record.projectId] }
        : m
    );
    const updated: OrgSettingsState = {
      ...curr,
      members: nextMembers,
      projectAccess: exists
        ? curr.projectAccess.map((p) => (p.id === record.id ? record : p))
        : [record, ...curr.projectAccess],
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'project-access',
        action: exists ? 'Updated Project Access Scope' : 'Assigned Member to Project',
        targetLabel: member?.name || record.memberId,
        projectId: record.projectId,
        details: `Role: ${record.projectRoleName} · Discipline: ${record.discipline} · Scope: ${record.scope}`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  createInvitation(orgName, payload, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const check = validateInvitationCandidate({
      email: payload.email,
      expiresAt: payload.expiresAt,
      members: curr.members,
      invitations: curr.invitations,
    });
    if (!check.valid) return { ok: false, error: check.error };

    const role = curr.roles.find((r) => r.id === payload.orgRoleId) || curr.roles[4];
    const invite: OrgInvitation = {
      id: uid('INV'),
      email: payload.email.trim().toLowerCase(),
      orgRoleId: role.id,
      orgRoleName: role.name,
      projectIds: payload.projectIds,
      discipline: payload.discipline,
      permissionScope: payload.permissionScope,
      status: 'Pending',
      deliveryNote: 'Recorded in local governance queue (external SMTP delivery requires backend service)',
      personalMessage: payload.personalMessage?.trim() || undefined,
      invitedBy: actorName,
      createdAt: new Date().toISOString(),
      expiresAt: payload.expiresAt,
      inviteToken: `INV-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
    };

    const updated: OrgSettingsState = {
      ...curr,
      invitations: [invite, ...curr.invitations],
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'invitation',
        action: 'Issued Workspace Invitation',
        targetLabel: invite.email,
        projectId: invite.projectIds[0],
        details: `Role: ${invite.orgRoleName} · Scope: ${invite.permissionScope} · Expires ${invite.expiresAt.slice(0, 10)}`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
    return { ok: true, invitation: invite };
  },

  updateInvitation(orgName, inviteId, patch, actorName, actorRole, auditAction) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const target = curr.invitations.find((i) => i.id === inviteId);
    if (!target) return;
    const updated: OrgSettingsState = {
      ...curr,
      invitations: curr.invitations.map((i) => (i.id === inviteId ? { ...i, ...patch } : i)),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'invitation',
        action: auditAction,
        targetLabel: target.email,
        projectId: target.projectIds[0],
        details: `Invitation ${target.id} updated (${patch.status || target.status}).`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  revokeSession(orgName, sessionId, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const target = curr.sessions.find((s) => s.id === sessionId);
    if (!target || target.isCurrent) return;
    const updated: OrgSettingsState = {
      ...curr,
      sessions: curr.sessions.map((s) => (s.id === sessionId ? { ...s, status: 'Revoked' } : s)),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'session',
        action: 'Revoked Active Session',
        targetLabel: target.deviceLabel,
        details: `Revoked session ${target.id} (${target.browserSummary}).`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  revokeAllOtherSessions(orgName, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const count = curr.sessions.filter((s) => !s.isCurrent && s.status === 'Active').length;
    if (count === 0) return 0;
    const updated: OrgSettingsState = {
      ...curr,
      sessions: curr.sessions.map((s) => (!s.isCurrent ? { ...s, status: 'Revoked' } : s)),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'session',
        action: 'Revoked All Other Sessions',
        targetLabel: `${count} session(s)`,
        details: `Terminated ${count} non-current active session(s).`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
    return count;
  },

  createSharedLink(orgName, link, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const created: SharedAccessLinkRecord = {
      ...link,
      id: uid('LINK'),
      createdAt: new Date().toISOString(),
      status: 'Active',
      tokenPreview: `portal/${link.projectId}?tok=${Math.random().toString(36).slice(2, 6)}...${Math.random().toString(36).slice(2, 6)}`,
    };
    const updated: OrgSettingsState = {
      ...curr,
      sharedLinks: [created, ...curr.sharedLinks],
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'shared-link',
        action: 'Issued Shared Access Link',
        targetLabel: created.name,
        projectId: created.projectId,
        details: `Recipient: ${created.recipientLabel} · Scope: ${created.scope} · Expires ${created.expiresAt.slice(0, 10)}`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  revokeSharedLink(orgName, linkId, actorName, actorRole) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const target = curr.sharedLinks.find((l) => l.id === linkId);
    if (!target || target.status === 'Revoked') return;
    const updated: OrgSettingsState = {
      ...curr,
      sharedLinks: curr.sharedLinks.map((l) =>
        l.id === linkId ? { ...l, status: 'Revoked' } : l
      ),
      auditLogs: appendAudit(curr, {
        actorName,
        actorRole,
        category: 'shared-link',
        action: 'Revoked Shared Access Link',
        targetLabel: target.name,
        projectId: target.projectId,
        details: `Disabled external link ${target.tokenPreview} for ${target.recipientLabel}.`,
      }),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },

  recordAuditEvent(orgName, entry) {
    const slug = slugifyOrg(orgName);
    const curr = get().ensureOrg(orgName);
    const updated: OrgSettingsState = {
      ...curr,
      auditLogs: appendAudit(curr, entry),
    };
    persistState(slug, updated);
    set((s) => ({ byOrg: { ...s.byOrg, [slug]: updated } }));
  },
}));

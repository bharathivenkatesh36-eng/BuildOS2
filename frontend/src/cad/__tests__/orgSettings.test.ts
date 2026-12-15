import { describe, expect, it } from 'vitest';
import {
  buildAuditLogsCsv,
  evaluateEffectiveMemberPermissions,
  guardLastActiveAdmin,
  validateInvitationCandidate,
  validateOrgProfile,
} from '../../services/orgSettingsService';
import {
  createInitialOrgSettingsState,
  useOrgSettingsStore,
} from '../../state/orgSettingsStore';

describe('Organization Settings Governance & Security', () => {
  it('enforces organization-level denials even when project overrides try to allow', () => {
    const state = createInitialOrgSettingsState('Vance Architectural Partners');
    const customerRole = state.roles.find((r) => r.name === 'Customer')!;
    const effective = evaluateEffectiveMemberPermissions(customerRole, {
      id: 'PA-TEST',
      projectId: 'PRJ-01',
      memberId: 'MEM-BENNETT',
      projectRoleId: state.roles.find((r) => r.name === 'Project Administrator')!.id,
      projectRoleName: 'Project Administrator',
      discipline: 'Client / Owner',
      scope: 'Full Discipline',
      startDate: '2026-12-01',
      status: 'Active',
      permissionOverrides: {
        comm_margins_actuals_view: true,
        org_roles_admin: true,
      },
      updatedAt: '2026-12-15T00:00:00Z',
    });

    expect(effective.comm_margins_actuals_view.granted).toBe(false);
    expect(effective.comm_margins_actuals_view.blockedByOrgDeny).toBe(true);
    expect(effective.org_roles_admin.granted).toBe(false);
    expect(effective.portal_client_view.granted).toBe(true);
  });

  it('blocks removing or demoting the last active Organization Owner/Administrator', () => {
    const state = createInitialOrgSettingsState('Zurich Atelier Collective');
    // Suspend David Kim first so Elena Vance is the sole active admin
    const onlyElena = state.members.map((m) =>
      m.id === 'MEM-DAVID' ? { ...m, status: 'Suspended' as const } : m
    );

    const removeCheck = guardLastActiveAdmin(onlyElena, 'MEM-ELENA', 'remove');
    expect(removeCheck.allowed).toBe(false);
    expect(removeCheck.reason).toContain('last active');

    const demoteCheck = guardLastActiveAdmin(
      onlyElena,
      'MEM-ELENA',
      'change-role',
      'Architect'
    );
    expect(demoteCheck.allowed).toBe(false);
  });

  it('prevents duplicate active member or pending invitations and rejects past expiry dates', () => {
    const state = createInitialOrgSettingsState('Vance Architectural Partners');
    const existingMemberRes = validateInvitationCandidate({
      email: 'elena.vance@vance-arch.example',
      expiresAt: '2027-01-15T00:00:00Z',
      members: state.members,
      invitations: state.invitations,
    });
    expect(existingMemberRes.valid).toBe(false);

    const duplicatePendingRes = validateInvitationCandidate({
      email: 'marcus.chen@mep-partner.example',
      expiresAt: '2027-01-15T00:00:00Z',
      members: state.members,
      invitations: state.invitations,
    });
    expect(duplicatePendingRes.valid).toBe(false);

    const pastExpiryRes = validateInvitationCandidate({
      email: 'new.person@firm.example',
      expiresAt: '2020-01-01T00:00:00Z',
      members: state.members,
      invitations: state.invitations,
    });
    expect(pastExpiryRes.valid).toBe(false);
  });

  it('validates profile fields and produces escaped audit trail CSV', () => {
    const state = createInitialOrgSettingsState('Vance Architectural Partners');
    const errs = validateOrgProfile({
      ...state.profile,
      name: ' ',
      contactEmail: 'invalid-email',
      website: 'ftp://bad',
    });
    expect(errs.name).toBeTruthy();
    expect(errs.contactEmail).toBeTruthy();
    expect(errs.website).toBeTruthy();

    const csv = buildAuditLogsCsv(state.auditLogs);
    expect(csv).toContain('Log ID');
    expect(csv).toContain('Elena Vance, AIA');
  });

  it('transfers organization ownership atomically and records audit log', () => {
    const store = useOrgSettingsStore.getState();
    store.ensureOrg('Test Practice Co');
    const res = store.transferOwnership(
      'Test Practice Co',
      'MEM-DAVID',
      'Elena Vance, AIA',
      'Project Administrator'
    );
    expect(res.ok).toBe(true);
    const updated = store.ensureOrg('Test Practice Co');
    expect(updated.profile.ownerMemberId).toBe('MEM-DAVID');
    expect(updated.members.find((m) => m.id === 'MEM-DAVID')?.orgRoleName).toBe(
      'Organization Owner'
    );
    expect(updated.members.find((m) => m.id === 'MEM-ELENA')?.orgRoleName).toBe(
      'Organization Administrator'
    );
    expect(updated.auditLogs[0].category).toBe('ownership');
  });
});

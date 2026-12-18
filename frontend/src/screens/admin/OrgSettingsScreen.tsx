import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ConfirmModal } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import {
  type CloudClientShareLink,
  type CloudProjectInvite,
  loadClientShareLinksCloud,
  loadProjectInvitesCloud,
} from '../../services/cloudSyncService';
import {
  localOrgSettingsService,
  validateOrgProfile,
} from '../../services/orgSettingsService';
import { useOrgSettingsStore } from '../../state/orgSettingsStore';
import type { ScreenRoute, UserRole } from '../../types/buildos';
import type {
  MemberAccessStatus,
  OrgAdminSectionId,
  OrgInvitation,
  OrgProfile,
  OrgRoleDefinition,
  OrgTeamMember,
  OrgWorkspacePreferences,
  SharedAccessLinkRecord,
} from '../../types/orgSettings';
import { AuditLogsSection } from '../../workspaces/org-settings/AuditLogsSection';
import { InvitationsSection } from '../../workspaces/org-settings/InvitationsSection';
import { MemberDetailDrawer } from '../../workspaces/org-settings/MemberDetailDrawer';
import { OrgProfileSection } from '../../workspaces/org-settings/OrgProfileSection';
import { ProjectAccessSection } from '../../workspaces/org-settings/ProjectAccessSection';
import { RolesPermissionsSection } from '../../workspaces/org-settings/RolesPermissionsSection';
import { SecuritySessionsSection } from '../../workspaces/org-settings/SecuritySessionsSection';
import { TeamMembersSection } from '../../workspaces/org-settings/TeamMembersSection';
import { WorkspacePreferencesSection } from '../../workspaces/org-settings/WorkspacePreferencesSection';

const ADMIN_SECTIONS: Array<{ id: OrgAdminSectionId; label: string; icon: string }> = [
  { id: 'sec-profile', label: 'Organization Profile', icon: 'apartment' },
  { id: 'sec-members', label: 'Team Members', icon: 'group' },
  { id: 'sec-roles', label: 'Roles and Permissions', icon: 'admin_panel_settings' },
  { id: 'sec-project-access', label: 'Project Access', icon: 'folder_shared' },
  { id: 'sec-invites', label: 'Invitations', icon: 'mail' },
  { id: 'sec-prefs', label: 'Workspace Preferences', icon: 'tune' },
  { id: 'sec-security', label: 'Security', icon: 'shield' },
  { id: 'sec-logs', label: 'Activity Logs', icon: 'receipt_long' },
];

export const OrgSettingsScreen: React.FC = () => {
  const {
    navigate,
    activeOrg,
    projects,
    user,
    activeRole,
    firebaseUser,
    activeProject,
    activeCloudProjectId,
    inviteProjectMember,
    inviteProjectMemberByEmail,
    createProjectShareLink,
    revokeProjectShareLink,
  } = useBuildOS();
  const [collabUid, setCollabUid] = useState('');
  const [collabFeedback, setCollabFeedback] = useState<string | null>(null);
  const [cloudInvites, setCloudInvites] = useState<CloudProjectInvite[]>([]);
  const [cloudShareLinks, setCloudShareLinks] = useState<CloudClientShareLink[]>([]);

  useEffect(() => {
    if (!activeCloudProjectId || !firebaseUser?.emailVerified) {
      setCloudInvites([]);
      setCloudShareLinks([]);
      return;
    }
    loadProjectInvitesCloud(activeCloudProjectId)
      .then(setCloudInvites)
      .catch(() => {});
    loadClientShareLinksCloud(activeCloudProjectId)
      .then(setCloudShareLinks)
      .catch(() => {});
  }, [activeCloudProjectId, firebaseUser]);

  const ensureOrg = useOrgSettingsStore((s) => s.ensureOrg);
  const orgSlugKey = useMemo(
    () =>
      (activeOrg || 'Vance Architectural Partners')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'vance-architectural-partners',
    [activeOrg]
  );
  const storeOrgState = useOrgSettingsStore((s) => s.byOrg[orgSlugKey]);

  const updateProfile = useOrgSettingsStore((s) => s.updateProfile);
  const updateMember = useOrgSettingsStore((s) => s.updateMember);
  const removeMember = useOrgSettingsStore((s) => s.removeMember);
  const transferOwnership = useOrgSettingsStore((s) => s.transferOwnership);
  const bulkUpdateMemberStatus = useOrgSettingsStore((s) => s.bulkUpdateMemberStatus);
  const upsertRole = useOrgSettingsStore((s) => s.upsertRole);
  const toggleRoleActive = useOrgSettingsStore((s) => s.toggleRoleActive);
  const upsertProjectAccess = useOrgSettingsStore((s) => s.upsertProjectAccess);
  const createInvitation = useOrgSettingsStore((s) => s.createInvitation);
  const updateInvitation = useOrgSettingsStore((s) => s.updateInvitation);
  const revokeSession = useOrgSettingsStore((s) => s.revokeSession);
  const revokeAllOtherSessions = useOrgSettingsStore((s) => s.revokeAllOtherSessions);
  const createSharedLink = useOrgSettingsStore((s) => s.createSharedLink);
  const revokeSharedLink = useOrgSettingsStore((s) => s.revokeSharedLink);
  const saveDraftState = useOrgSettingsStore((s) => s.saveDraftState);
  const recordAuditEvent = useOrgSettingsStore((s) => s.recordAuditEvent);

  useEffect(() => {
    ensureOrg(activeOrg);
  }, [activeOrg, ensureOrg]);

  const orgState = storeOrgState || ensureOrg(activeOrg);

  const [activeNav, setActiveNav] = useState<OrgAdminSectionId>('sec-profile');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Draft editing states for Profile & Preferences (supports Save, Cancel, dirty warnings)
  const [draftProfile, setDraftProfile] = useState<OrgProfile>(orgState.profile);
  const [draftPrefs, setDraftPrefs] = useState<OrgWorkspacePreferences>(orgState.preferences);

  useEffect(() => {
    setDraftProfile(orgState.profile);
    setDraftPrefs(orgState.preferences);
  }, [orgState.orgSlug, orgState.profile, orgState.preferences]);

  const profileDirty = useMemo(
    () => JSON.stringify(draftProfile) !== JSON.stringify(orgState.profile),
    [draftProfile, orgState.profile]
  );
  const prefsDirty = useMemo(
    () => JSON.stringify(draftPrefs) !== JSON.stringify(orgState.preferences),
    [draftPrefs, orgState.preferences]
  );
  const unsavedChanges = profileDirty || prefsDirty;

  const profileErrors = useMemo(() => validateOrgProfile(draftProfile), [draftProfile]);

  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<OrgTeamMember | null>(null);
  const [memberToMakeOwner, setMemberToMakeOwner] = useState<OrgTeamMember | null>(null);
  const [linkToRevoke, setLinkToRevoke] = useState<SharedAccessLinkRecord | null>(null);
  const [pendingNavRoute, setPendingNavRoute] = useState<ScreenRoute | null>(null);

  const canAdminOrg = activeRole === 'Project Administrator';

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (unsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsavedChanges]);

  function jumpTo(id: OrgAdminSectionId) {
    setActiveNav(id);
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = ADMIN_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveNav(visible[0].target.id as OrgAdminSectionId);
        }
      },
      { rootMargin: '-96px 0px -55% 0px', threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function guardedNavigate(route: ScreenRoute) {
    if (unsavedChanges) {
      setPendingNavRoute(route);
      return;
    }
    navigate(route);
  }

  function showNotice(tone: 'success' | 'error' | 'warning', text: string) {
    setFeedbackBanner({ tone, text });
    if (tone === 'success') {
      setTimeout(() => {
        setFeedbackBanner((curr) => (curr?.text === text ? null : curr));
      }, 4000);
    }
  }

  async function handleSaveAll(scope: 'all' | 'profile' | 'prefs' = 'all') {
    if (!canAdminOrg) {
      showNotice('error', 'Only Organization / Project Administrators can commit organization-wide changes.');
      return;
    }

    if ((scope === 'all' || scope === 'profile') && Object.keys(profileErrors).length > 0) {
      setSaveState('error');
      showNotice('error', 'Resolve highlighted Organization Profile validation errors before saving.');
      jumpTo('sec-profile');
      return;
    }

    setSaveState('saving');
    const nextState = {
      ...orgState,
      profile:
        scope === 'prefs'
          ? orgState.profile
          : { ...draftProfile, isDemoData: false },
      preferences:
        scope === 'profile'
          ? orgState.preferences
          : { ...draftPrefs, updatedAt: new Date().toISOString() },
    };

    const result = await localOrgSettingsService.saveOrganizationState(nextState);
    if (!result.ok || !result.data) {
      setSaveState('error');
      showNotice('error', result.error || 'Failed to persist organization settings.');
      return;
    }

    const summary =
      scope === 'profile'
        ? 'Saved Organization Profile fields.'
        : scope === 'prefs'
          ? `Saved Workspace Preferences (Units: ${nextState.preferences.defaultUnits}, Currency: ${nextState.preferences.defaultCurrency}).`
          : 'Saved Organization Profile and Workspace Preferences.';

    saveDraftState(activeOrg, result.data, user.name, activeRole, summary);
    setSaveState('saved');
    showNotice('success', summary);
    setTimeout(() => setSaveState('idle'), 2200);
  }

  function handleDiscardChanges() {
    setDraftProfile(orgState.profile);
    setDraftPrefs(orgState.preferences);
    setSaveState('idle');
    showNotice('warning', 'Reverted unsaved Profile and Workspace Preference edits.');
  }

  function handleUpdateMember(memberId: string, patch: Partial<OrgTeamMember>) {
    const res = updateMember(activeOrg, memberId, patch, user.name, activeRole);
    if (!res.ok) {
      showNotice('error', res.error || 'Cannot update team member.');
    } else {
      showNotice('success', 'Team member access updated and logged.');
    }
  }

  function handleConfirmRemoveMember() {
    if (!memberToRemove) return;
    const res = removeMember(activeOrg, memberToRemove.id, user.name, activeRole);
    if (!res.ok) {
      showNotice('error', res.error || 'Safeguard blocked member removal.');
    } else {
      showNotice(
        'success',
        `Removed active access for ${memberToRemove.name}. Authored BIM revision history remains attributed.`
      );
      if (selectedMemberId === memberToRemove.id) setSelectedMemberId(null);
    }
    setMemberToRemove(null);
  }

  function handleConfirmTransferOwnership() {
    if (!memberToMakeOwner) return;
    const res = transferOwnership(activeOrg, memberToMakeOwner.id, user.name, activeRole);
    if (!res.ok) {
      showNotice('error', res.error || 'Ownership transfer failed.');
    } else {
      showNotice('success', `Organization Ownership transferred to ${memberToMakeOwner.name}.`);
    }
    setMemberToMakeOwner(null);
  }

  function handleTransferProjectWork(fromId: string, toId: string) {
    const fromMember = orgState.members.find((m) => m.id === fromId);
    const toMember = orgState.members.find((m) => m.id === toId);
    if (!fromMember || !toMember) return;
    const combinedProjects = Array.from(
      new Set([...toMember.assignedProjectIds, ...fromMember.assignedProjectIds])
    );
    updateMember(
      activeOrg,
      toId,
      { assignedProjectIds: combinedProjects },
      user.name,
      activeRole
    );
    recordAuditEvent(activeOrg, {
      actorName: user.name,
      actorRole: activeRole,
      category: 'member',
      action: 'Transferred Project Responsibilities',
      targetLabel: `${fromMember.name} → ${toMember.name}`,
      details: `Reassigned ${fromMember.assignedProjectIds.length} project assignment(s) prior to departure/reallocation.`,
    });
    showNotice('success', `Project assignments copied from ${fromMember.name} to ${toMember.name}.`);
  }

  const selectedMember =
    orgState.members.find((m) => m.id === selectedMemberId) || null;

  return (
    <AppShell>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden px-2 py-1 border border-navy-20 bg-navy-20 rounded-xs text-warm-ivory cursor-pointer"
              aria-label="Toggle administration navigation"
            >
              <span className="material-symbols-outlined text-[18px]">menu</span>
            </button>
            <span className="font-body text-title-sm text-white">
              Team &amp; Organization Settings
            </span>
            <span className="font-mono text-mono-sm text-bronze-80">
              {draftProfile.name.toUpperCase()} · GOVERNANCE
            </span>
            {unsavedChanges && (
              <span className="px-2 py-0.5 rounded-xs bg-bronze-95 text-bronze-30 font-mono text-[10px] uppercase">
                Unsaved changes
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => guardedNavigate('dashboard')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Dashboard</span>
            </button>

            {unsavedChanges && (
              <button
                type="button"
                onClick={handleDiscardChanges}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-muted-bronze text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
              >
                Discard Edits
              </button>
            )}

            <button
              type="button"
              disabled={!canAdminOrg || saveState === 'saving'}
              onClick={() => handleSaveAll('all')}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                saveState === 'saved'
                  ? 'bg-success text-on-success'
                  : 'bg-light-secondary text-light-on-secondary hover:bg-bronze-80'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {saveState === 'saved'
                  ? 'check'
                  : saveState === 'saving'
                    ? 'sync'
                    : 'save'}
              </span>
              <span>
                {saveState === 'saving'
                  ? 'Saving...'
                  : saveState === 'saved'
                    ? 'Saved'
                    : 'Save Settings'}
              </span>
            </button>
          </div>
        </div>

        {/* Status / error banner */}
        {feedbackBanner && (
          <div
            role={feedbackBanner.tone === 'error' ? 'alert' : 'status'}
            className={`px-gutter-md py-2 border-b flex items-center justify-between gap-gutter-sm font-body text-body-sm ${
              feedbackBanner.tone === 'error'
                ? 'bg-error/10 border-error/40 text-error'
                : feedbackBanner.tone === 'warning'
                  ? 'bg-bronze-95 border-muted-bronze text-deep-navy'
                  : 'bg-success/10 border-success/40 text-success'
            }`}
          >
            <span>{feedbackBanner.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="font-mono text-[11px] uppercase underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
          <aside
            className={`${
              mobileMenuOpen ? 'flex' : 'hidden'
            } lg:flex lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex-col gap-gutter-sm lg:sticky lg:top-[56px] lg:self-start lg:max-h-[calc(100vh-56px)] lg:overflow-y-auto arch-scroll`}
          >
            <div className="flex items-center justify-between pb-1 border-b border-light-outline-variant/60">
              <span className="font-label text-label-md uppercase text-bronze-40">
                Administration
              </span>
              <span className="font-mono text-[10px] text-light-outline tabular-nums">
                8 SECTIONS
              </span>
            </div>
            <nav aria-label="Organization Settings Navigation" className="flex flex-col gap-gutter-xs">
              {ADMIN_SECTIONS.map((sec) => {
                const active = activeNav === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpTo(sec.id)}
                    className={`w-full text-left px-gutter-sm py-2 rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface border-l-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-ivory-95 border-l-muted-bronze border-y border-r border-y-light-outline-variant/60 border-r-light-outline-variant/60 font-medium text-deep-navy'
                        : 'bg-light-surface-container-low/60 border-l-transparent border border-light-outline-variant/60 hover:border-light-secondary'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        active ? 'text-bronze-40' : 'text-light-outline'
                      }`}
                      aria-hidden="true"
                    >
                      {sec.icon}
                    </span>
                    <span className="truncate">{sec.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-gutter-md p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-[12px] text-charcoal/85">
              <span className="font-label text-[10px] uppercase text-bronze-40 block mb-1">
                Active Operator
              </span>
              <span className="font-medium text-deep-navy block">{user.name}</span>
              <span className="font-mono text-[11px] text-light-outline block">
                Role: {activeRole}
              </span>
              {!canAdminOrg && (
                <span className="text-error block mt-1">
                  Read-only mode: switch to Project Administrator to edit organization settings.
                </span>
              )}
            </div>

            {firebaseUser && (
              <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze/40 rounded-xs flex flex-col gap-1.5">
                <span className="font-label text-[10px] uppercase text-bronze-40">
                  Cloud Collaboration UID
                </span>
                <span className="font-mono text-[10px] text-deep-navy break-all">
                  {firebaseUser.uid}
                </span>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!collabUid.trim()) return;
                    try {
                      await inviteProjectMember(collabUid.trim());
                      setCollabFeedback(`Added member to ${activeProject.name}`);
                      setCollabUid('');
                    } catch (err) {
                      setCollabFeedback(
                        err instanceof Error ? err.message : 'Unable to add member.'
                      );
                    }
                  }}
                  className="flex gap-1 pt-1"
                >
                  <input
                    type="text"
                    value={collabUid}
                    onChange={(e) => setCollabUid(e.target.value)}
                    placeholder="Teammate UID..."
                    className="flex-1 min-w-0 px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px]"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 bg-deep-navy text-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Add
                  </button>
                </form>
                {collabFeedback && (
                  <span className="font-mono text-[10px] text-bronze-40">{collabFeedback}</span>
                )}
              </div>
            )}
          </aside>

          <div className="lg:col-span-9 p-gutter-md md:p-gutter-lg bg-light-surface flex flex-col gap-gutter-lg">
            <OrgProfileSection
              profile={draftProfile}
              errors={profileErrors}
              isDirty={profileDirty}
              canEdit={canAdminOrg}
              onChange={(patch) => setDraftProfile((prev) => ({ ...prev, ...patch }))}
              onSaveSection={() => handleSaveAll('profile')}
            />

            <TeamMembersSection
              members={orgState.members}
              roles={orgState.roles}
              projects={projects}
              ownerMemberId={orgState.profile.ownerMemberId}
              canManageMembers={canAdminOrg}
              onSelectMember={(m) => setSelectedMemberId(m.id)}
              onBulkStatusChange={(ids, status: MemberAccessStatus) => {
                const res = bulkUpdateMemberStatus(
                  activeOrg,
                  ids,
                  status,
                  user.name,
                  activeRole
                );
                if (!res.ok) showNotice('error', res.error || 'Bulk update blocked.');
                else
                  showNotice(
                    'success',
                    `Updated status to ${status} for ${res.updatedCount} member(s).`
                  );
              }}
              onOpenInviteModal={() => jumpTo('sec-invites')}
              onRequestRemoveMember={(m) => setMemberToRemove(m)}
              onRequestTransferOwnership={(m) => setMemberToMakeOwner(m)}
            />

            <RolesPermissionsSection
              roles={orgState.roles}
              canEditRoles={canAdminOrg}
              onSaveRole={(role: OrgRoleDefinition) => {
                upsertRole(activeOrg, role, user.name, activeRole);
                showNotice('success', `Saved permissions for role "${role.name}".`);
              }}
              onToggleRoleActive={(roleId) => {
                toggleRoleActive(activeOrg, roleId, user.name, activeRole);
                showNotice('success', 'Updated custom role active state.');
              }}
            />

            <ProjectAccessSection
              projects={projects}
              members={orgState.members}
              roles={orgState.roles}
              projectAccess={orgState.projectAccess}
              canManage={canAdminOrg}
              onUpsertAccess={(record) => {
                upsertProjectAccess(activeOrg, record, user.name, activeRole);
                showNotice('success', 'Updated project-level access assignment.');
              }}
            />

            <InvitationsSection
              invitations={orgState.invitations}
              roles={orgState.roles}
              projects={projects}
              canManage={canAdminOrg}
              cloudInvites={cloudInvites}
              activeCloudProjectId={activeCloudProjectId}
              onCreateInvite={(payload) => {
                const res = createInvitation(activeOrg, payload, user.name, activeRole);
                if (res.ok) {
                  if (firebaseUser?.emailVerified && activeCloudProjectId) {
                    const roleDef = orgState.roles.find((r) => r.id === payload.orgRoleId);
                    const roleName = roleDef?.name || 'Architect';
                    const mappedRole: UserRole =
                      roleName === 'Project Administrator' ||
                      roleName === 'Architect' ||
                      roleName === 'Structural Engineer' ||
                      roleName === 'MEP Engineer' ||
                      roleName === 'Contractor' ||
                      roleName === 'Customer'
                        ? (roleName as UserRole)
                        : payload.discipline === 'Structural'
                        ? 'Structural Engineer'
                        : payload.discipline === 'Electrical' ||
                          payload.discipline === 'Plumbing' ||
                          payload.discipline === 'HVAC'
                        ? 'MEP Engineer'
                        : payload.permissionScope === 'Client Review'
                        ? 'Customer'
                        : 'Architect';

                    inviteProjectMemberByEmail(payload.email, mappedRole)
                      .then((created) => {
                        setCloudInvites((prev) => [created, ...prev]);
                        showNotice(
                          'success',
                          `Cloud email invite issued for ${payload.email} (auto-claims on verified Google sign-in).`
                        );
                      })
                      .catch((err) => {
                        showNotice(
                          'warning',
                          `Saved local invite, but cloud invite failed: ${
                            err instanceof Error ? err.message : 'Network error'
                          }`
                        );
                      });
                  } else {
                    showNotice(
                      'success',
                      `Invitation queued for ${payload.email} (expires ${payload.expiresAt.slice(0, 10)}).`
                    );
                  }
                }
                return res;
              }}
              onResendInvite={(inv) => {
                const newExpiry = new Date(Date.now() + 14 * 86400000).toISOString();
                updateInvitation(
                  activeOrg,
                  inv.id,
                  {
                    status: 'Pending',
                    expiresAt: newExpiry,
                    deliveryNote: `Re-queued locally on ${new Date().toISOString().slice(0, 10)} (SMTP requires backend)`,
                  },
                  user.name,
                  activeRole,
                  'Resent Invitation'
                );
                showNotice('success', `Re-queued invitation for ${inv.email}.`);
              }}
              onRevokeInvite={(inv: OrgInvitation) => {
                updateInvitation(
                  activeOrg,
                  inv.id,
                  { status: 'Revoked' },
                  user.name,
                  activeRole,
                  'Revoked Invitation'
                );
                showNotice('warning', `Revoked invitation for ${inv.email}.`);
              }}
              onUpdateInvite={(inviteId, patch, actionLabel) => {
                updateInvitation(activeOrg, inviteId, patch, user.name, activeRole, actionLabel);
                showNotice('success', actionLabel);
              }}
            />

            <WorkspacePreferencesSection
              preferences={draftPrefs}
              projects={projects}
              isDirty={prefsDirty}
              canEdit={canAdminOrg}
              onChange={(patch) => setDraftPrefs((prev) => ({ ...prev, ...patch }))}
              onSaveSection={() => handleSaveAll('prefs')}
            />

            <SecuritySessionsSection
              sessions={orgState.sessions}
              securityPolicy={orgState.securityPolicy}
              sharedLinks={orgState.sharedLinks}
              projects={projects}
              canManageSecurity={canAdminOrg}
              cloudShareLinks={cloudShareLinks}
              activeCloudProjectId={activeCloudProjectId}
              onRevokeCloudShareLink={(tokenId) => {
                revokeProjectShareLink(tokenId)
                  .then(() => {
                    setCloudShareLinks((prev) =>
                      prev.map((l) => (l.id === tokenId ? { ...l, active: false } : l))
                    );
                    showNotice('warning', 'Revoked cloud client review link.');
                  })
                  .catch(() => showNotice('error', 'Failed to revoke cloud client link.'));
              }}
              onRevokeSession={(sessionId) => {
                revokeSession(activeOrg, sessionId, user.name, activeRole);
                showNotice('warning', 'Session revoked.');
              }}
              onRevokeAllOtherSessions={() => {
                const count = revokeAllOtherSessions(activeOrg, user.name, activeRole);
                showNotice('warning', `Revoked ${count} other active session(s).`);
              }}
              onCreateSharedLink={(link) => {
                createSharedLink(activeOrg, link, user.name, activeRole);
                if (firebaseUser?.emailVerified && activeCloudProjectId) {
                  createProjectShareLink(link.name)
                    .then((created) => {
                      setCloudShareLinks((prev) => [created, ...prev]);
                      showNotice(
                        'success',
                        `Created live cloud review link "${link.name}" — copy its client URL below.`
                      );
                    })
                    .catch(() =>
                      showNotice('success', `Created shared link "${link.name}" locally.`)
                    );
                } else {
                  showNotice('success', `Created shared link "${link.name}".`);
                }
              }}
              onRequestRevokeLink={(lnk) => setLinkToRevoke(lnk)}
            />

            <AuditLogsSection
              logs={orgState.auditLogs}
              projects={projects}
              orgName={orgState.profile.name}
              canExport={canAdminOrg}
              onRecordExport={(format, count) => {
                recordAuditEvent(activeOrg, {
                  actorName: user.name,
                  actorRole: activeRole,
                  category: 'export',
                  action: `Exported Audit Log (${format})`,
                  targetLabel: `${count} entries`,
                  details: `Downloaded organization audit trail in ${format} format.`,
                });
              }}
            />
          </div>
        </div>
      </div>

      <MemberDetailDrawer
        member={selectedMember}
        roles={orgState.roles}
        projects={projects}
        projectAccess={orgState.projectAccess}
        allActiveMembers={orgState.members}
        isOwner={selectedMember?.id === orgState.profile.ownerMemberId}
        canManage={canAdminOrg}
        onClose={() => setSelectedMemberId(null)}
        onUpdateMember={handleUpdateMember}
        onTransferProjectWork={handleTransferProjectWork}
        onRemoveMember={(m) => setMemberToRemove(m)}
      />

      <ConfirmModal
        open={Boolean(memberToRemove)}
        title={`Remove ${memberToRemove?.name} from Organization?`}
        description="Removing this team member deactivates their workspace access and clears active project assignments, while preserving historical authorship attribution on revisions and comments."
        confirmLabel="Remove Member"
        tone="danger"
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />

      <ConfirmModal
        open={Boolean(memberToMakeOwner)}
        title={`Transfer Organization Ownership to ${memberToMakeOwner?.name}?`}
        description="The recipient will become Organization Owner with unrestricted administrative and billing governance rights. The current owner will remain an active Organization Administrator."
        confirmLabel="Transfer Ownership"
        tone="warning"
        onConfirm={handleConfirmTransferOwnership}
        onCancel={() => setMemberToMakeOwner(null)}
      />

      <ConfirmModal
        open={Boolean(linkToRevoke)}
        title={`Revoke Shared Link "${linkToRevoke?.name}"?`}
        description="External recipients using this token link will immediately lose access until a new link is issued."
        confirmLabel="Revoke Link"
        tone="danger"
        onConfirm={() => {
          if (linkToRevoke) {
            revokeSharedLink(activeOrg, linkToRevoke.id, user.name, activeRole);
            showNotice('warning', `Revoked shared access link "${linkToRevoke.name}".`);
            setLinkToRevoke(null);
          }
        }}
        onCancel={() => setLinkToRevoke(null)}
      />

      <ConfirmModal
        open={Boolean(pendingNavRoute)}
        title="Discard Unsaved Organization Changes?"
        description="You have unsaved edits in Organization Profile or Workspace Preferences. Leave this page without saving?"
        confirmLabel="Leave Without Saving"
        cancelLabel="Stay & Save"
        tone="warning"
        onConfirm={() => {
          const dest = pendingNavRoute;
          setPendingNavRoute(null);
          if (dest) navigate(dest);
        }}
        onCancel={() => setPendingNavRoute(null)}
      />
    </AppShell>
  );
};

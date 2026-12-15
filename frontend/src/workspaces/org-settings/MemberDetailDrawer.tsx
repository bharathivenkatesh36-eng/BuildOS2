import React, { useMemo, useState } from 'react';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import {
  evaluateEffectiveMemberPermissions,
  PERMISSION_DESCRIPTORS,
} from '../../services/orgSettingsService';
import type { ProjectRecord } from '../../types/buildos';
import type {
  MemberAccessStatus,
  OrgRoleDefinition,
  OrgTeamMember,
  ProjectMembershipOverride,
} from '../../types/orgSettings';

interface MemberDetailDrawerProps {
  member: OrgTeamMember | null;
  roles: OrgRoleDefinition[];
  projects: ProjectRecord[];
  projectAccess: ProjectMembershipOverride[];
  allActiveMembers: OrgTeamMember[];
  isOwner: boolean;
  canManage: boolean;
  onClose: () => void;
  onUpdateMember: (memberId: string, patch: Partial<OrgTeamMember>) => void;
  onTransferProjectWork: (fromMemberId: string, toMemberId: string) => void;
  onRemoveMember: (member: OrgTeamMember) => void;
}

export const MemberDetailDrawer: React.FC<MemberDetailDrawerProps> = ({
  member,
  roles,
  projects,
  projectAccess,
  allActiveMembers,
  isOwner,
  canManage,
  onClose,
  onUpdateMember,
  onTransferProjectWork,
  onRemoveMember,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || 'PRJ-01');
  const [transferTargetId, setTransferTargetId] = useState('');

  const orgRole = useMemo(
    () =>
      member
        ? roles.find((r) => r.id === member.orgRoleId || r.name === member.orgRoleName)
        : undefined,
    [member, roles]
  );

  const memberOverride = useMemo(
    () =>
      member
        ? projectAccess.find(
            (pa) => pa.memberId === member.id && pa.projectId === selectedProjectId
          )
        : undefined,
    [member, projectAccess, selectedProjectId]
  );

  const projectRoleFallback = useMemo(
    () =>
      memberOverride
        ? roles.find((r) => r.id === memberOverride.projectRoleId)
        : undefined,
    [memberOverride, roles]
  );

  const effectivePerms = useMemo(
    () =>
      evaluateEffectiveMemberPermissions(orgRole, memberOverride, projectRoleFallback),
    [orgRole, memberOverride, projectRoleFallback]
  );

  if (!member) return null;

  const otherActive = allActiveMembers.filter(
    (m) => m.id !== member.id && m.status === 'Active'
  );

  function toggleProjectAssignment(projectId: string) {
    if (!member) return;
    const exists = member.assignedProjectIds.includes(projectId);
    const nextIds = exists
      ? member.assignedProjectIds.filter((id) => id !== projectId)
      : [...member.assignedProjectIds, projectId];
    onUpdateMember(member.id, { assignedProjectIds: nextIds });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-10/60 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Member profile ${member.name}`}
    >
      <div className="bg-white border-l border-light-outline-variant w-full max-w-xl h-full overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md shadow-2xl">
        <div className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <ImageWithFallback
              src={member.avatarUrl}
              alt={member.name}
              className="w-12 h-12 rounded-xs object-cover border border-light-outline-variant"
            />
            <div>
              <h3 className="font-headline text-headline-sm text-deep-navy">
                {member.name}
              </h3>
              <span className="font-mono text-mono-sm text-light-outline block">
                {member.email} · {member.title || member.discipline}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-xs py-1 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase hover:bg-soft-stone cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Role & Discipline & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Org Role
            </label>
            <select
              disabled={!canManage || isOwner}
              value={member.orgRoleName}
              onChange={(e) => {
                const chosen = roles.find((r) => r.name === e.target.value);
                if (chosen) {
                  onUpdateMember(member.id, {
                    orgRoleId: chosen.id,
                    orgRoleName: chosen.name,
                  });
                }
              }}
              className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm disabled:opacity-60"
            >
              {roles
                .filter((r) => r.isActive)
                .map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Discipline
            </label>
            <select
              disabled={!canManage}
              value={member.discipline}
              onChange={(e) =>
                onUpdateMember(member.id, { discipline: e.target.value })
              }
              className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm disabled:opacity-60"
            >
              <option>Architecture</option>
              <option>Structural</option>
              <option>Electrical</option>
              <option>Plumbing</option>
              <option>HVAC</option>
              <option>Interior Design</option>
              <option>Quantity Surveying</option>
              <option>Project Management</option>
              <option>Client / Owner</option>
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Access Status
            </label>
            <select
              disabled={!canManage}
              value={member.status}
              onChange={(e) =>
                onUpdateMember(member.id, {
                  status: e.target.value as MemberAccessStatus,
                })
              }
              className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm disabled:opacity-60"
            >
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
              <option value="Deactivated">Deactivated</option>
            </select>
          </div>
        </div>

        {/* Assigned projects */}
        <div className="border border-light-outline-variant rounded-xs p-gutter-sm bg-light-surface-container-low">
          <span className="font-label text-label-sm uppercase text-deep-navy block mb-2">
            Assigned Building Projects
          </span>
          <div className="flex flex-col gap-1.5">
            {projects.map((p) => {
              const assigned = member.assignedProjectIds.includes(p.id);
              return (
                <label
                  key={p.id}
                  className="flex items-center justify-between gap-2 px-2 py-1.5 bg-white border border-light-outline-variant rounded-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={assigned}
                      onChange={() => toggleProjectAssignment(p.id)}
                    />
                    <span className="font-body text-body-sm text-deep-navy">
                      {p.name}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-light-outline">
                    {p.id} · {p.revision}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Effective permission inspection */}
        <div className="border border-light-outline-variant rounded-xs p-gutter-sm flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Effective Permissions Preview
            </span>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              aria-label="Inspect effective permissions on project"
              className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[11px]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <p className="font-body text-[12px] text-light-outline">
            Organization-level denials always override project assignments.
          </p>
          <div className="max-h-52 overflow-y-auto divide-y divide-light-outline-variant border-t border-light-outline-variant">
            {PERMISSION_DESCRIPTORS.map((desc) => {
              const eff = effectivePerms[desc.key];
              return (
                <div
                  key={desc.key}
                  className="py-1.5 flex items-center justify-between gap-2 text-[12px]"
                >
                  <span className="text-charcoal">{desc.label}</span>
                  <span
                    className={`font-mono text-[10px] uppercase shrink-0 ${
                      eff.granted
                        ? 'text-success'
                        : eff.blockedByOrgDeny
                          ? 'text-error'
                          : 'text-warning'
                    }`}
                  >
                    {eff.granted
                      ? 'Allowed'
                      : eff.blockedByOrgDeny
                        ? 'Denied by Org Role'
                        : 'Restricted on Project'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Transfer responsibilities before deactivation/departure */}
        {canManage && otherActive.length > 0 && (
          <div className="border border-light-outline-variant rounded-xs p-gutter-sm bg-soft-stone flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Transfer Active Project Responsibilities
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={transferTargetId}
                onChange={(e) => setTransferTargetId(e.target.value)}
                aria-label="Select replacement member"
                className="flex-1 px-2 py-1.5 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                <option value="">Choose active team member...</option>
                {otherActive.map((other) => (
                  <option key={other.id} value={other.id}>
                    {other.name} ({other.orgRoleName})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!transferTargetId}
                onClick={() => {
                  if (transferTargetId) {
                    onTransferProjectWork(member.id, transferTargetId);
                    setTransferTargetId('');
                  }
                }}
                className="px-gutter-sm py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase disabled:opacity-40 cursor-pointer"
              >
                Transfer Work
              </button>
            </div>
          </div>
        )}

        {canManage && !isOwner && member.status !== 'Deactivated' && (
          <div className="pt-gutter-sm border-t border-light-outline-variant flex justify-between items-center">
            <span className="font-body text-[12px] text-light-outline">
              Removing preserves historical authored revisions and comments.
            </span>
            <button
              type="button"
              onClick={() => onRemoveMember(member)}
              className="px-gutter-sm py-gutter-xs border border-error text-error hover:bg-error/10 rounded-xs font-label text-label-sm uppercase cursor-pointer shrink-0"
            >
              Remove Member
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

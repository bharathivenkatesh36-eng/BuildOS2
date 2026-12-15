import React, { useMemo, useState } from 'react';
import {
  evaluateEffectiveMemberPermissions,
  PERMISSION_DESCRIPTORS,
} from '../../services/orgSettingsService';
import type { ProjectRecord } from '../../types/buildos';
import type {
  OrgRoleDefinition,
  OrgTeamMember,
  ProjectMembershipOverride,
  ProjectPermissionScope,
} from '../../types/orgSettings';

interface ProjectAccessSectionProps {
  projects: ProjectRecord[];
  members: OrgTeamMember[];
  roles: OrgRoleDefinition[];
  projectAccess: ProjectMembershipOverride[];
  canManage: boolean;
  onUpsertAccess: (record: ProjectMembershipOverride) => void;
}

export const ProjectAccessSection: React.FC<ProjectAccessSectionProps> = ({
  projects,
  members,
  roles,
  projectAccess,
  canManage,
  onUpsertAccess,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || 'PRJ-01');
  const [assignMemberId, setAssignMemberId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState(roles[4]?.id || roles[0]?.id || '');
  const [assignScope, setAssignScope] = useState<ProjectPermissionScope>('Full Discipline');
  const [inspectRecordId, setInspectRecordId] = useState<string | null>(null);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'Active'),
    [members]
  );

  const projectRows = useMemo(
    () => projectAccess.filter((pa) => pa.projectId === selectedProjectId),
    [projectAccess, selectedProjectId]
  );

  const inspectedRecord =
    projectRows.find((r) => r.id === inspectRecordId) || projectRows[0] || null;

  const inspectedMember = inspectedRecord
    ? members.find((m) => m.id === inspectedRecord.memberId)
    : undefined;
  const inspectedOrgRole = inspectedMember
    ? roles.find(
        (r) => r.id === inspectedMember.orgRoleId || r.name === inspectedMember.orgRoleName
      )
    : undefined;
  const inspectedProjRole = inspectedRecord
    ? roles.find((r) => r.id === inspectedRecord.projectRoleId)
    : undefined;

  const effectivePreview = useMemo(
    () =>
      inspectedRecord
        ? evaluateEffectiveMemberPermissions(
            inspectedOrgRole,
            inspectedRecord,
            inspectedProjRole
          )
        : null,
    [inspectedOrgRole, inspectedRecord, inspectedProjRole]
  );

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!assignMemberId) return;
    const member = members.find((m) => m.id === assignMemberId);
    const role = roles.find((r) => r.id === assignRoleId) || roles[0];
    if (!member || !role) return;

    const existing = projectAccess.find(
      (pa) => pa.projectId === selectedProjectId && pa.memberId === member.id
    );
    onUpsertAccess({
      id: existing?.id || `PA-${Date.now().toString(36).toUpperCase()}`,
      projectId: selectedProjectId,
      memberId: member.id,
      projectRoleId: role.id,
      projectRoleName: role.name,
      discipline: member.discipline,
      scope: assignScope,
      startDate: existing?.startDate || new Date().toISOString().slice(0, 10),
      status: 'Active',
      permissionOverrides: existing?.permissionOverrides || {},
      updatedAt: new Date().toISOString(),
    });
    setAssignMemberId('');
  }

  return (
    <section
      id="sec-project-access"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            PROJECT-LEVEL ACCESS &amp; OVERRIDE PRECEDENCE
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Project Access Assignments
          </h2>
        </div>

        <select
          value={selectedProjectId}
          onChange={(e) => {
            setSelectedProjectId(e.target.value);
            setInspectRecordId(null);
          }}
          aria-label="Select project for access control"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.id})
            </option>
          ))}
        </select>
      </div>

      {canManage && (
        <form
          onSubmit={handleAssign}
          className="grid grid-cols-1 md:grid-cols-4 gap-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-sm items-end"
        >
          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Team Member
            </label>
            <select
              value={assignMemberId}
              onChange={(e) => setAssignMemberId(e.target.value)}
              aria-label="Member to assign"
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="">Choose member...</option>
              {activeMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.orgRoleName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Project Role
            </label>
            <select
              value={assignRoleId}
              onChange={(e) => setAssignRoleId(e.target.value)}
              aria-label="Project role"
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {roles
                .filter((r) => r.isActive)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Permission Scope
            </label>
            <select
              value={assignScope}
              onChange={(e) => setAssignScope(e.target.value as ProjectPermissionScope)}
              aria-label="Permission scope"
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="Full Discipline">Full Discipline</option>
              <option value="Contribute & Comment">Contribute &amp; Comment</option>
              <option value="Read-Only">Read-Only</option>
              <option value="Client Review">Client Review</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!assignMemberId}
            className="px-gutter-sm py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase disabled:opacity-40 cursor-pointer"
          >
            Assign / Update
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
        <div className="xl:col-span-7 w-full overflow-x-auto border border-light-outline-variant rounded-xs">
          <table className="w-full min-w-[520px] text-left border-collapse font-body text-body-sm">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Member
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Org Role → Project Role
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Scope
                </th>
                <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {projectRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-gutter-md py-gutter-md text-center text-light-outline">
                    No project-specific assignments recorded for this project yet.
                  </td>
                </tr>
              ) : (
                projectRows.map((row) => {
                  const member = members.find((m) => m.id === row.memberId);
                  const selected = inspectedRecord?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setInspectRecordId(row.id)}
                      className={`cursor-pointer ${
                        selected ? 'bg-ivory-95' : 'hover:bg-soft-stone/50'
                      }`}
                    >
                      <td className="px-gutter-sm py-gutter-xs">
                        <span className="font-medium text-deep-navy block">
                          {member?.name || row.memberId}
                        </span>
                        <span className="font-mono text-[10px] text-light-outline">
                          {row.discipline} · Since {row.startDate}
                        </span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">
                        <span className="text-[11px] text-light-outline block">
                          Org: {member?.orgRoleName || 'Unknown'}
                        </span>
                        <span className="text-deep-navy">Proj: {row.projectRoleName}</span>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">
                        <select
                          disabled={!canManage}
                          value={row.scope}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            onUpsertAccess({
                              ...row,
                              scope: e.target.value as ProjectPermissionScope,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          aria-label={`Scope for ${member?.name}`}
                          className="px-1.5 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px]"
                        >
                          <option value="Full Discipline">Full Discipline</option>
                          <option value="Contribute & Comment">Contribute &amp; Comment</option>
                          <option value="Read-Only">Read-Only</option>
                          <option value="Client Review">Client Review</option>
                        </select>
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">
                        <button
                          type="button"
                          disabled={!canManage}
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpsertAccess({
                              ...row,
                              status: row.status === 'Active' ? 'Suspended' : 'Active',
                              updatedAt: new Date().toISOString(),
                            });
                          }}
                          className={`px-2 py-0.5 border rounded-xs font-mono text-[10px] uppercase cursor-pointer ${
                            row.status === 'Active'
                              ? 'bg-success/10 border-success/40 text-success'
                              : 'bg-warning/10 border-warning/40 text-warning'
                          }`}
                        >
                          {row.status}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Effective Permissions Inspector */}
        <div className="xl:col-span-5 border border-light-outline-variant rounded-xs p-gutter-sm bg-light-surface-container-low flex flex-col gap-2">
          <div className="border-b border-light-outline-variant pb-2">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              EFFECTIVE PERMISSION EVALUATOR
            </span>
            <h3 className="font-headline text-title-md text-deep-navy">
              {inspectedMember ? inspectedMember.name : 'Select a row'}
            </h3>
            <p className="font-body text-[12px] text-charcoal/80">
              Organization-level denials strictly block capabilities even if a project assignment attempts to allow them.
            </p>
          </div>

          {effectivePreview && inspectedRecord && (
            <div className="max-h-64 overflow-y-auto divide-y divide-light-outline-variant bg-white border border-light-outline-variant rounded-xs px-2">
              {PERMISSION_DESCRIPTORS.slice(0, 14).map((desc) => {
                const eff = effectivePreview[desc.key];
                return (
                  <div
                    key={desc.key}
                    className="py-1.5 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <span className="text-charcoal truncate">{desc.label}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {canManage && !eff.blockedByOrgDeny && (
                        <button
                          type="button"
                          onClick={() => {
                            const currVal = inspectedRecord.permissionOverrides[desc.key];
                            const nextOverrides = { ...inspectedRecord.permissionOverrides };
                            if (currVal === false) delete nextOverrides[desc.key];
                            else nextOverrides[desc.key] = false;
                            onUpsertAccess({
                              ...inspectedRecord,
                              permissionOverrides: nextOverrides,
                              updatedAt: new Date().toISOString(),
                            });
                          }}
                          className="px-1.5 py-0.5 border border-light-outline-variant rounded-xs font-mono text-[10px] hover:border-muted-bronze cursor-pointer"
                        >
                          {inspectedRecord.permissionOverrides[desc.key] === false
                            ? 'Unrestrict'
                            : 'Restrict'}
                        </button>
                      )}
                      <span
                        className={`font-mono text-[10px] uppercase w-28 text-right ${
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
                            ? 'Org Denied'
                            : 'Proj Restricted'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

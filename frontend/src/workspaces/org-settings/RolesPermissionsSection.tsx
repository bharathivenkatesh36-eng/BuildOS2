import React, { useMemo, useState } from 'react';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_DESCRIPTORS,
} from '../../services/orgSettingsService';
import type {
  OrgPermissionKey,
  OrgRoleDefinition,
  PermissionGroupId,
} from '../../types/orgSettings';

interface RolesPermissionsSectionProps {
  roles: OrgRoleDefinition[];
  canEditRoles: boolean;
  onSaveRole: (role: OrgRoleDefinition) => void;
  onToggleRoleActive: (roleId: string) => void;
}

const GROUPS: Array<{ id: PermissionGroupId; label: string }> = [
  { id: 'A_ORG_ADMIN', label: 'A · Organization Admin' },
  { id: 'B_PROJECT_ACCESS', label: 'B · Project Access' },
  { id: 'C_BIM_ENGINEERING', label: 'C · BIM & Engineering' },
  { id: 'D_COORDINATION', label: 'D · Coordination' },
  { id: 'E_COMMERCIAL', label: 'E · Commercial' },
  { id: 'F_DOCUMENTS_APPROVALS', label: 'F · Docs & Approvals' },
  { id: 'G_CUSTOMER_PORTAL', label: 'G · Customer Portal' },
];

export const RolesPermissionsSection: React.FC<RolesPermissionsSectionProps> = ({
  roles,
  canEditRoles,
  onSaveRole,
  onToggleRoleActive,
}) => {
  const [selectedRoleId, setSelectedRoleId] = useState(roles[0]?.id || '');
  const [compareRoleId, setCompareRoleId] = useState<string>('');
  const [groupFilter, setGroupFilter] = useState<PermissionGroupId | 'ALL'>('ALL');
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customDesc, setCustomDesc] = useState('');

  const selectedRole =
    roles.find((r) => r.id === selectedRoleId) || roles[0];
  const compareRole = roles.find((r) => r.id === compareRoleId);

  const visiblePermissions = useMemo(
    () =>
      groupFilter === 'ALL'
        ? PERMISSION_DESCRIPTORS
        : PERMISSION_DESCRIPTORS.filter((p) => p.groupId === groupFilter),
    [groupFilter]
  );

  function handleTogglePermission(key: OrgPermissionKey) {
    if (!canEditRoles || !selectedRole) return;
    // Safeguard: never strip org_roles_admin from Organization Owner
    if (selectedRole.name === 'Organization Owner' && key === 'org_roles_admin') return;
    onSaveRole({
      ...selectedRole,
      permissions: {
        ...selectedRole.permissions,
        [key]: !selectedRole.permissions[key],
      },
      updatedAt: new Date().toISOString(),
    });
  }

  function handleDuplicateAsCustom() {
    if (!canEditRoles || !selectedRole) return;
    const now = new Date().toISOString();
    const newRole: OrgRoleDefinition = {
      id: `ROLE-CUSTOM-${Date.now().toString(36).toUpperCase()}`,
      name: `${selectedRole.name} (Custom)`,
      isBuiltIn: false,
      isActive: true,
      description: `Derived from ${selectedRole.name}. ${selectedRole.description}`,
      permissions: { ...selectedRole.permissions },
      createdAt: now,
      updatedAt: now,
    };
    onSaveRole(newRole);
    setSelectedRoleId(newRole.id);
  }

  function handleCreateCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!customName.trim()) return;
    const now = new Date().toISOString();
    const emptyPerms = ALL_PERMISSION_KEYS.reduce((acc, k) => {
      acc[k] = k === 'bim_model_view';
      return acc;
    }, {} as Record<OrgPermissionKey, boolean>);
    const newRole: OrgRoleDefinition = {
      id: `ROLE-CUSTOM-${Date.now().toString(36).toUpperCase()}`,
      name: customName.trim(),
      isBuiltIn: false,
      isActive: true,
      description: customDesc.trim() || 'Custom organization role.',
      permissions: emptyPerms,
      createdAt: now,
      updatedAt: now,
    };
    onSaveRole(newRole);
    setSelectedRoleId(newRole.id);
    setCreatingCustom(false);
    setCustomName('');
    setCustomDesc('');
  }

  return (
    <section
      id="sec-roles"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            RBAC GOVERNANCE · {roles.length} ROLES ({roles.filter((r) => !r.isBuiltIn).length} CUSTOM)
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Roles &amp; Granular Permissions
          </h2>
        </div>

        {canEditRoles && (
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={handleDuplicateAsCustom}
              className="px-gutter-sm py-gutter-xs border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Duplicate Role
            </button>
            <button
              type="button"
              onClick={() => setCreatingCustom((v) => !v)}
              className="px-gutter-sm py-gutter-xs bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              {creatingCustom ? 'Cancel Custom' : 'New Custom Role'}
            </button>
          </div>
        )}
      </div>

      {creatingCustom && canEditRoles && (
        <form
          onSubmit={handleCreateCustom}
          className="bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-sm grid grid-cols-1 md:grid-cols-3 gap-gutter-sm items-end"
        >
          <div>
            <label className="font-label text-label-sm uppercase text-deep-navy block mb-1">
              Custom Role Name
            </label>
            <input
              type="text"
              required
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g., Sustainability Lead"
              className="w-full px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </div>
          <div>
            <label className="font-label text-label-sm uppercase text-deep-navy block mb-1">
              Scope Description
            </label>
            <input
              type="text"
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              placeholder="Capabilities and project scope summary"
              className="w-full px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </div>
          <button
            type="submit"
            className="px-gutter-md py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Create Role
          </button>
        </form>
      )}

      {/* Role Selector & Comparison Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
        <div className="lg:col-span-4 border border-light-outline-variant rounded-xs bg-light-surface-container-low p-gutter-xs flex flex-col gap-1 max-h-[420px] overflow-y-auto">
          {roles.map((r) => {
            const active = r.id === selectedRole?.id;
            const grantedCount = Object.values(r.permissions).filter(Boolean).length;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs border cursor-pointer flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-white border-muted-bronze text-deep-navy'
                    : 'bg-transparent border-transparent hover:bg-white/70 text-charcoal'
                } ${!r.isActive ? 'opacity-60' : ''}`}
              >
                <div className="min-w-0">
                  <span className="font-body text-body-sm font-medium block truncate">
                    {r.name}
                  </span>
                  <span className="font-mono text-[10px] text-light-outline">
                    {r.isBuiltIn ? 'Built-in' : 'Custom'} · {!r.isActive ? 'Inactive · ' : ''}
                    {grantedCount}/{ALL_PERMISSION_KEYS.length} capabilities
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 flex flex-col gap-gutter-sm">
          {selectedRole && (
            <>
              <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-wrap items-start justify-between gap-gutter-sm">
                <div>
                  <h3 className="font-headline text-title-md text-deep-navy">
                    {selectedRole.name}
                  </h3>
                  <p className="font-body text-body-sm text-charcoal/85 mt-0.5">
                    {selectedRole.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  <select
                    value={compareRoleId}
                    onChange={(e) => setCompareRoleId(e.target.value)}
                    aria-label="Compare against another role"
                    className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px]"
                  >
                    <option value="">Compare with role...</option>
                    {roles
                      .filter((r) => r.id !== selectedRole.id)
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                  {canEditRoles && !selectedRole.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onToggleRoleActive(selectedRole.id)}
                      className="px-2 py-1 border border-light-outline-variant bg-white rounded-xs font-label text-[11px] uppercase cursor-pointer"
                    >
                      {selectedRole.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </div>
              </div>

              {/* Group filter tabs */}
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setGroupFilter('ALL')}
                  className={`px-2 py-1 rounded-xs border font-mono text-[11px] cursor-pointer ${
                    groupFilter === 'ALL'
                      ? 'bg-deep-navy text-white border-deep-navy'
                      : 'bg-light-surface-container-low border-light-outline-variant text-charcoal'
                  }`}
                >
                  All Groups (7)
                </button>
                {GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroupFilter(g.id)}
                    className={`px-2 py-1 rounded-xs border font-mono text-[11px] cursor-pointer ${
                      groupFilter === g.id
                        ? 'bg-deep-navy text-white border-deep-navy'
                        : 'bg-light-surface-container-low border-light-outline-variant text-charcoal'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              {/* Matrix table */}
              <div className="w-full overflow-x-auto border border-light-outline-variant rounded-xs">
                <table className="w-full text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Capability
                      </th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Kind
                      </th>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center">
                        {selectedRole.name}
                      </th>
                      {compareRole && (
                        <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center text-bronze-40">
                          {compareRole.name}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {visiblePermissions.map((perm) => {
                      const allowed = Boolean(selectedRole.permissions[perm.key]);
                      const cmpAllowed = compareRole
                        ? Boolean(compareRole.permissions[perm.key])
                        : undefined;
                      const lockedOwner =
                        selectedRole.name === 'Organization Owner' &&
                        perm.key === 'org_roles_admin';

                      return (
                        <tr key={perm.key} className="hover:bg-soft-stone/40">
                          <td className="px-gutter-sm py-gutter-xs">
                            <span className="font-medium text-deep-navy block">
                              {perm.label}
                            </span>
                            <span className="text-[11px] text-light-outline block">
                              {perm.groupLabel} · {perm.description}
                            </span>
                          </td>
                          <td className="px-gutter-sm py-gutter-xs font-mono text-[10px] uppercase text-charcoal">
                            {perm.actionKind}
                          </td>
                          <td className="px-gutter-sm py-gutter-xs text-center">
                            <input
                              type="checkbox"
                              disabled={!canEditRoles || lockedOwner}
                              checked={allowed}
                              onChange={() => handleTogglePermission(perm.key)}
                              aria-label={`${selectedRole.name} - ${perm.label}`}
                              className="cursor-pointer disabled:opacity-50"
                            />
                          </td>
                          {compareRole && (
                            <td className="px-gutter-sm py-gutter-xs text-center font-mono text-[11px]">
                              <span
                                className={
                                  cmpAllowed !== allowed
                                    ? 'text-bronze-40 font-semibold'
                                    : cmpAllowed
                                      ? 'text-success'
                                      : 'text-light-outline'
                                }
                              >
                                {cmpAllowed ? 'Allowed' : 'Denied'}
                              </span>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};

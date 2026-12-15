import React, { useMemo, useState } from 'react';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import type { ProjectRecord } from '../../types/buildos';
import type {
  MemberAccessStatus,
  OrgRoleDefinition,
  OrgTeamMember,
} from '../../types/orgSettings';

interface TeamMembersSectionProps {
  members: OrgTeamMember[];
  roles: OrgRoleDefinition[];
  projects: ProjectRecord[];
  ownerMemberId: string;
  canManageMembers: boolean;
  onSelectMember: (member: OrgTeamMember) => void;
  onBulkStatusChange: (ids: string[], status: MemberAccessStatus) => void;
  onOpenInviteModal: () => void;
  onRequestRemoveMember: (member: OrgTeamMember) => void;
  onRequestTransferOwnership: (member: OrgTeamMember) => void;
}

type SortKey = 'name' | 'orgRoleName' | 'discipline' | 'status' | 'lastActiveAt';

export const TeamMembersSection: React.FC<TeamMembersSectionProps> = ({
  members,
  roles,
  projects,
  ownerMemberId,
  canManageMembers,
  onSelectMember,
  onBulkStatusChange,
  onOpenInviteModal,
  onRequestRemoveMember,
  onRequestTransferOwnership,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [disciplineFilter, setDisciplineFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const pageSize = 6;

  const disciplines = useMemo(
    () => Array.from(new Set(members.map((m) => m.discipline))).sort(),
    [members]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members
      .filter((m) => {
        if (q && !m.name.toLowerCase().includes(q) && !m.email.toLowerCase().includes(q)) {
          return false;
        }
        if (roleFilter !== 'All' && m.orgRoleName !== roleFilter) return false;
        if (disciplineFilter !== 'All' && m.discipline !== disciplineFilter) return false;
        if (projectFilter !== 'All' && !m.assignedProjectIds.includes(projectFilter)) return false;
        if (statusFilter !== 'All' && m.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const av = a[sortKey] || '';
        const bv = b[sortKey] || '';
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
  }, [members, search, roleFilter, disciplineFilter, projectFilter, statusFilter, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  function toggleSelectAllOnPage() {
    const pageIds = pageRows.map((m) => m.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }

  const activeCount = members.filter((m) => m.status === 'Active').length;

  return (
    <section
      id="sec-members"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            DIRECTORY · {activeCount} ACTIVE / {members.length} TOTAL
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Team Members
          </h2>
        </div>

        {canManageMembers && (
          <button
            type="button"
            onClick={onOpenInviteModal}
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              person_add
            </span>
            <span>Invite Team Member</span>
          </button>
        )}
      </div>

      {/* Filters toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-xs">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search name or email..."
          aria-label="Search team members"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
        />

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by organization role"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">All Org Roles</option>
          {roles.map((r) => (
            <option key={r.id} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>

        <select
          value={disciplineFilter}
          onChange={(e) => {
            setDisciplineFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by discipline"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">All Disciplines</option>
          {disciplines.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by assigned project"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by access status"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Invited">Invited</option>
          <option value="Suspended">Suspended</option>
          <option value="Deactivated">Deactivated</option>
        </select>
      </div>

      {/* Bulk action bar */}
      {canManageMembers && selectedIds.length > 0 && (
        <div className="bg-ivory-95 border border-muted-bronze rounded-xs px-gutter-sm py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-sm text-deep-navy">
            {selectedIds.length} member(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => {
                onBulkStatusChange(selectedIds, 'Active');
                setSelectedIds([]);
              }}
              className="px-gutter-xs py-1 bg-white border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-success cursor-pointer"
            >
              Activate Selected
            </button>
            <button
              type="button"
              onClick={() => {
                onBulkStatusChange(selectedIds, 'Suspended');
                setSelectedIds([]);
              }}
              className="px-gutter-xs py-1 bg-white border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-warning cursor-pointer"
            >
              Suspend Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-gutter-xs py-1 font-label text-label-sm uppercase text-charcoal cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[780px] text-left border-collapse font-body text-body-sm">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              {canManageMembers && (
                <th scope="col" className="px-gutter-xs py-gutter-xs w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all visible members"
                    checked={
                      pageRows.length > 0 &&
                      pageRows.every((r) => selectedIds.includes(r.id))
                    }
                    onChange={toggleSelectAllOnPage}
                    className="cursor-pointer"
                  />
                </th>
              )}
              <th scope="col" className="px-gutter-sm py-gutter-xs">
                <button
                  type="button"
                  onClick={() => toggleSort('name')}
                  className="font-label text-label-sm uppercase text-light-on-surface-variant hover:text-deep-navy cursor-pointer"
                >
                  Member {sortKey === 'name' ? (sortAsc ? '↑' : '↓') : ''}
                </button>
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs">
                <button
                  type="button"
                  onClick={() => toggleSort('orgRoleName')}
                  className="font-label text-label-sm uppercase text-light-on-surface-variant hover:text-deep-navy cursor-pointer"
                >
                  Org Role {sortKey === 'orgRoleName' ? (sortAsc ? '↑' : '↓') : ''}
                </button>
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs">
                <button
                  type="button"
                  onClick={() => toggleSort('discipline')}
                  className="font-label text-label-sm uppercase text-light-on-surface-variant hover:text-deep-navy cursor-pointer"
                >
                  Discipline {sortKey === 'discipline' ? (sortAsc ? '↑' : '↓') : ''}
                </button>
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">
                Projects
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs">
                <button
                  type="button"
                  onClick={() => toggleSort('status')}
                  className="font-label text-label-sm uppercase text-light-on-surface-variant hover:text-deep-navy cursor-pointer"
                >
                  Status {sortKey === 'status' ? (sortAsc ? '↑' : '↓') : ''}
                </button>
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant">
                Last Active / Joined
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {pageRows.length === 0 ? (
              <tr>
                <td
                  colSpan={canManageMembers ? 8 : 7}
                  className="px-gutter-md py-gutter-lg text-center text-light-outline"
                >
                  No team members match the current search or filter criteria.
                </td>
              </tr>
            ) : (
              pageRows.map((m) => {
                const isOwner = m.id === ownerMemberId;
                return (
                  <tr key={m.id} className="hover:bg-soft-stone/50">
                    {canManageMembers && (
                      <td className="px-gutter-xs py-gutter-xs">
                        <input
                          type="checkbox"
                          aria-label={`Select ${m.name}`}
                          checked={selectedIds.includes(m.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(m.id)
                                ? prev.filter((x) => x !== m.id)
                                : [...prev, m.id]
                            )
                          }
                          className="cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="px-gutter-sm py-gutter-xs">
                      <div className="flex items-center gap-gutter-sm">
                        <ImageWithFallback
                          src={m.avatarUrl}
                          alt={m.name}
                          className="w-8 h-8 rounded-xs object-cover border border-light-outline-variant shrink-0"
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectMember(m)}
                            className="font-medium text-deep-navy hover:text-bronze-40 text-left cursor-pointer block truncate"
                          >
                            {m.name}
                            {isOwner && (
                              <span className="ml-1.5 font-mono text-[10px] uppercase text-bronze-40">
                                [Owner]
                              </span>
                            )}
                          </button>
                          <span className="font-mono text-[11px] text-light-outline block truncate">
                            {m.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-gutter-sm py-gutter-xs">
                      <span className="text-deep-navy">{m.orgRoleName}</span>
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-charcoal">
                      {m.discipline}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                      {m.assignedProjectIds.length} assigned
                    </td>
                    <td className="px-gutter-sm py-gutter-xs">
                      <span
                        className={`px-1.5 py-0.5 rounded-xs border font-mono text-[10px] uppercase ${
                          m.status === 'Active'
                            ? 'bg-success/10 border-success/40 text-success'
                            : m.status === 'Suspended'
                              ? 'bg-warning/10 border-warning/40 text-warning'
                              : m.status === 'Deactivated'
                                ? 'bg-error/10 border-error/30 text-error'
                                : 'bg-ivory-95 border-muted-bronze text-bronze-40'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-[11px] text-light-outline tabular-nums">
                      <span className="block">{m.lastActiveAt.slice(0, 10)}</span>
                      <span>Joined {m.joinedAt}</span>
                    </td>
                    <td className="px-gutter-sm py-gutter-xs text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectMember(m)}
                          className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-deep-navy hover:border-light-secondary cursor-pointer"
                        >
                          Inspect
                        </button>
                        {canManageMembers && !isOwner && m.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() => onRequestTransferOwnership(m)}
                            title="Transfer Organization Ownership"
                            className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-bronze-40 hover:border-muted-bronze cursor-pointer"
                          >
                            Make Owner
                          </button>
                        )}
                        {canManageMembers && m.status !== 'Deactivated' && (
                          <button
                            type="button"
                            onClick={() => onRequestRemoveMember(m)}
                            className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-error hover:border-error cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
        <span className="font-mono text-mono-sm text-light-outline tabular-nums">
          Showing {pageRows.length} of {filtered.length} member(s) · Page {safePage} of {totalPages}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-gutter-sm py-1 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase disabled:opacity-40 cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-gutter-sm py-1 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
};

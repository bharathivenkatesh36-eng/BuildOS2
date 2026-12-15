import React, { useMemo, useState } from 'react';
import type { AuditEvent, DesignBranch } from '../../engines/version-control/types';

interface AuditTimelineProps {
  events: AuditEvent[];
  branches: DesignBranch[];
}

export const AuditTimeline: React.FC<AuditTimelineProps> = ({ events, branches }) => {
  const [actorFilter, setActorFilter] = useState('ALL');
  const [discFilter, setDiscFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const actors = useMemo(() => Array.from(new Set(events.map((e) => e.actor))), [events]);
  const branchNameMap = useMemo(
    () => new Map(branches.map((b) => [b.id, b.name])),
    [branches]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (actorFilter !== 'ALL' && ev.actor !== actorFilter) return false;
      if (discFilter !== 'ALL' && ev.discipline !== discFilter) return false;
      if (actionFilter !== 'ALL' && ev.actionType !== actionFilter) return false;
      if (q) {
        const hay = `${ev.actor} ${ev.actionType} ${ev.componentId || ''} ${ev.revisionId || ''} ${ev.changeRequestId || ''} ${ev.reason || ''} ${ev.newValue || ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [events, actorFilter, discFilter, actionFilter, search]);

  function exportCsv() {
    const headers = [
      'Timestamp',
      'Actor',
      'Role',
      'Action',
      'Branch',
      'Revision',
      'CR',
      'Component',
      'Discipline',
      'Property',
      'Old Value',
      'New Value',
      'Reason',
      'Approval Status',
    ];
    const rows = filtered.map((ev) => [
      ev.timestamp,
      ev.actor,
      ev.actorRole,
      ev.actionType,
      branchNameMap.get(ev.branchId) || ev.branchId,
      ev.revisionId || '',
      ev.changeRequestId || '',
      ev.componentId || '',
      ev.discipline || '',
      ev.property || '',
      ev.oldValue || '',
      ev.newValue || '',
      ev.reason || '',
      ev.approvalStatus || '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `buildos-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            aria-label="Filter audit by user"
            className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            <option value="ALL">All Users</option>
            {actors.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <select
            value={discFilter}
            onChange={(e) => setDiscFilter(e.target.value)}
            aria-label="Filter audit by discipline"
            className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            <option value="ALL">All Disciplines</option>
            {['Architecture', 'Structural', 'Electrical', 'Plumbing', 'HVAC', 'Interior'].map(
              (d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              )
            )}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label="Filter audit by event type"
            className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
          >
            <option value="ALL">All Events</option>
            <option value="snapshot-created">Snapshots</option>
            <option value="branch-created">Branch Created</option>
            <option value="branch-switched">Branch Switched</option>
            <option value="iso-state-changed">ISO 19650 State</option>
            <option value="review-decision">Review Decisions</option>
            <option value="cr-created">Change Requests</option>
            <option value="merge-executed">Merges</option>
            <option value="revision-restored">Restores</option>
            <option value="document-issued">Documents</option>
          </select>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search component, CR, rev..."
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px] w-44"
          />
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="px-2.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase text-deep-navy hover:border-deep-navy cursor-pointer"
        >
          Export Audit CSV ({filtered.length})
        </button>
      </div>

      <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs bg-white max-h-[280px] overflow-y-auto">
        {filtered.map((ev) => (
          <div key={ev.id} className="p-2.5 text-[12px]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="text-deep-navy font-semibold">
                {ev.actionType.toUpperCase()}
                {ev.componentId ? ` · #${ev.componentId}` : ''}
                {ev.changeRequestId ? ` · ${ev.changeRequestId}` : ''}
              </span>
              <span className="text-charcoal/70 tabular-nums">
                {new Date(ev.timestamp).toLocaleString()}
              </span>
            </div>
            <p className="font-body text-deep-navy mt-0.5">
              <strong>{ev.actor}</strong> ({ev.actorRole})
              {ev.reason ? ` — ${ev.reason}` : ''}
            </p>
            {(ev.oldValue || ev.newValue || ev.approver || ev.approvalStatus) && (
              <p className="font-mono text-[10px] text-bronze-40 mt-0.5 tabular-nums">
                Branch: {branchNameMap.get(ev.branchId) || ev.branchId}
                {ev.oldValue ? ` · Old: ${ev.oldValue}` : ''}
                {ev.newValue ? ` → New: ${ev.newValue}` : ''}
                {ev.approvalStatus ? ` · Status: ${ev.approvalStatus}` : ''}
                {ev.approver ? ` · Approver: ${ev.approver}` : ''}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

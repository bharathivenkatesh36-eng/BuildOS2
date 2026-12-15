import React, { useMemo, useState } from 'react';
import {
  buildAuditLogsCsv,
  buildAuditLogsJson,
} from '../../services/orgSettingsService';
import type { ProjectRecord } from '../../types/buildos';
import type { AuditEventCategory, AuditLogEntry } from '../../types/orgSettings';

interface AuditLogsSectionProps {
  logs: AuditLogEntry[];
  projects: ProjectRecord[];
  orgName: string;
  canExport: boolean;
  onRecordExport: (format: 'CSV' | 'JSON', count: number) => void;
}

export const AuditLogsSection: React.FC<AuditLogsSectionProps> = ({
  logs,
  projects,
  orgName,
  canExport,
  onRecordExport,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<AuditEventCategory | 'All'>('All');
  const [actorFilter, setActorFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [page, setPage] = useState(1);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const pageSize = 8;

  const actors = useMemo(
    () => Array.from(new Set(logs.map((l) => l.actorName))).sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (
        q &&
        !l.action.toLowerCase().includes(q) &&
        !l.targetLabel.toLowerCase().includes(q) &&
        !l.details.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== 'All' && l.category !== categoryFilter) return false;
      if (actorFilter !== 'All' && l.actorName !== actorFilter) return false;
      if (projectFilter !== 'All' && l.projectId !== projectFilter) return false;
      if (dateFrom && l.timestamp.slice(0, 10) < dateFrom) return false;
      return true;
    });
  }, [logs, search, categoryFilter, actorFilter, projectFilter, dateFrom]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageLogs = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function triggerDownload(format: 'CSV' | 'JSON') {
    if (!canExport) return;
    const content =
      format === 'CSV'
        ? buildAuditLogsCsv(filtered)
        : buildAuditLogsJson(filtered, orgName);
    const mime =
      format === 'CSV'
        ? 'text/csv;charset=utf-8;'
        : 'application/json;charset=utf-8;';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `buildos_audit_log_${new Date().toISOString().slice(0, 10)}.${format.toLowerCase()}`;
    a.click();
    URL.revokeObjectURL(url);
    onRecordExport(format, filtered.length);
    setExportNote(`Exported ${filtered.length} audit record(s) as ${format}.`);
    setTimeout(() => setExportNote(null), 3000);
  }

  return (
    <section
      id="sec-logs"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            READ-ONLY IMMUTABLE GOVERNANCE LEDGER · {logs.length} ENTRIES
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Activity Logs &amp; Audit Trail
          </h2>
        </div>

        {canExport && (
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => triggerDownload('CSV')}
              className="px-gutter-sm py-gutter-xs border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => triggerDownload('JSON')}
              className="px-gutter-sm py-gutter-xs border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Export JSON
            </button>
          </div>
        )}
      </div>

      {exportNote && (
        <span className="font-mono text-mono-sm text-success">{exportNote}</span>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-xs">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search action, target, detail..."
          aria-label="Search audit trail"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
        />

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as AuditEventCategory | 'All');
            setPage(1);
          }}
          aria-label="Filter by event category"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
        >
          <option value="All">All Event Types</option>
          <option value="member">Member Changes</option>
          <option value="invitation">Invitations</option>
          <option value="role">Roles &amp; Permissions</option>
          <option value="project-access">Project Access</option>
          <option value="profile">Organization Profile</option>
          <option value="preferences">Workspace Preferences</option>
          <option value="security">Security Policy</option>
          <option value="session">Sessions</option>
          <option value="shared-link">Shared Access Links</option>
          <option value="export">Audit / Report Exports</option>
          <option value="ownership">Ownership Transfers</option>
        </select>

        <select
          value={actorFilter}
          onChange={(e) => {
            setActorFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by actor"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
        >
          <option value="All">All Actors</option>
          {actors.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by project"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
        >
          <option value="All">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          aria-label="From date"
          className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
        />
      </div>

      {/* Log table */}
      <div className="w-full overflow-x-auto border border-light-outline-variant rounded-xs">
        <table className="w-full min-w-[700px] text-left border-collapse font-body text-body-sm">
          <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
            <tr>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                Timestamp
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                Actor
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                Event
              </th>
              <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                Target &amp; Details
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {pageLogs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-gutter-md py-gutter-lg text-center text-light-outline">
                  No audit entries match the current filters.
                </td>
              </tr>
            ) : (
              pageLogs.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-gutter-sm py-gutter-xs font-mono text-[11px] text-light-outline tabular-nums whitespace-nowrap">
                    {entry.timestamp.slice(0, 19).replace('T', ' ')}
                    {entry.isDemoData && (
                      <span className="block text-[10px] text-bronze-40">Demo Entry</span>
                    )}
                  </td>
                  <td className="px-gutter-sm py-gutter-xs whitespace-nowrap">
                    <span className="text-deep-navy font-medium block">{entry.actorName}</span>
                    <span className="font-mono text-[10px] text-light-outline">
                      {entry.actorRole}
                    </span>
                  </td>
                  <td className="px-gutter-sm py-gutter-xs">
                    <span className="font-mono text-[10px] uppercase text-bronze-40 block">
                      {entry.category}
                    </span>
                    <span className="text-deep-navy">{entry.action}</span>
                  </td>
                  <td className="px-gutter-sm py-gutter-xs">
                    <span className="font-medium text-deep-navy block">
                      {entry.targetLabel}
                      {entry.projectId ? ` · ${entry.projectId}` : ''}
                    </span>
                    <span className="text-[12px] text-charcoal/80 block">
                      {entry.details}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-1">
        <span className="font-mono text-mono-sm text-light-outline tabular-nums">
          Page {safePage} of {totalPages} ({filtered.length} entries)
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

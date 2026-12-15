import React from 'react';
import { DEFAULT_REPORT_FILTERS } from '../../services/projectReportService';
import type { CompiledProjectReport, GlobalReportFilters } from '../../types/reporting';

interface ReportFilterBarProps {
  filters: GlobalReportFilters;
  available: CompiledProjectReport['availableFilters'];
  onChange: (next: GlobalReportFilters) => void;
  onReset: () => void;
}

export const ReportFilterBar: React.FC<ReportFilterBarProps> = ({
  filters,
  available,
  onChange,
  onReset,
}) => {
  const activeCount = [
    filters.dateRange !== DEFAULT_REPORT_FILTERS.dateRange,
    filters.floor !== 'All',
    filters.discipline !== 'All',
    filters.revisionId !== 'All',
    filters.status !== 'All',
    filters.teamOwner !== 'All',
    filters.buildingBlock !== 'All',
  ].filter(Boolean).length;

  return (
    <div className="no-print bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
      <div className="flex flex-wrap items-center gap-gutter-xs">
        <select
          value={filters.dateRange}
          onChange={(e) =>
            onChange({
              ...filters,
              dateRange: e.target.value as GlobalReportFilters['dateRange'],
            })
          }
          aria-label="Reporting date range"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="7d">Period: Last 7 Days</option>
          <option value="30d">Period: Last 30 Days</option>
          <option value="90d">Period: Last 90 Days</option>
          <option value="all">Period: Full Project History</option>
          <option value="custom">Period: Custom Range</option>
        </select>

        {filters.dateRange === 'custom' && (
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={filters.customStartDate || ''}
              onChange={(e) => onChange({ ...filters, customStartDate: e.target.value })}
              aria-label="Custom start date"
              className="px-2 py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[11px]"
            />
            <span className="font-mono text-[11px] text-light-outline">to</span>
            <input
              type="date"
              value={filters.customEndDate || ''}
              onChange={(e) => onChange({ ...filters, customEndDate: e.target.value })}
              aria-label="Custom end date"
              className="px-2 py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[11px]"
            />
          </div>
        )}

        <select
          value={filters.buildingBlock}
          onChange={(e) => onChange({ ...filters, buildingBlock: e.target.value })}
          aria-label="Building or block filter"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">Block: All Blocks</option>
          {available.buildingBlocks.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          value={filters.floor}
          onChange={(e) => onChange({ ...filters, floor: e.target.value })}
          aria-label="Floor filter"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">Floor: All ({available.floors.length})</option>
          {available.floors.map((fl) => (
            <option key={fl} value={fl}>
              {fl}
            </option>
          ))}
        </select>

        <select
          value={filters.discipline}
          onChange={(e) => onChange({ ...filters, discipline: e.target.value })}
          aria-label="Discipline filter"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">Discipline: All ({available.disciplines.length})</option>
          {available.disciplines.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={filters.revisionId}
          onChange={(e) => onChange({ ...filters, revisionId: e.target.value })}
          aria-label="Revision filter"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">Revision: All ({available.revisions.length})</option>
          {available.revisions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => onChange({ ...filters, status: e.target.value })}
          aria-label="Status filter"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">Status: All</option>
          <option value="Approved">Approved</option>
          <option value="In Review">In Review</option>
          <option value="Open">Open</option>
          <option value="Resolved">Resolved</option>
          <option value="Draft">Draft</option>
        </select>

        <select
          value={filters.teamOwner}
          onChange={(e) => onChange({ ...filters, teamOwner: e.target.value })}
          aria-label="Responsible team or owner filter"
          className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
        >
          <option value="All">Owner / Lead: All</option>
          {available.teamOwners.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className="px-gutter-sm py-gutter-xs border border-muted-bronze bg-ivory-95 rounded-xs font-label text-label-sm uppercase text-bronze-30 hover:bg-bronze-95 cursor-pointer"
          >
            Reset Filters ({activeCount})
          </button>
        )}
      </div>
    </div>
  );
};

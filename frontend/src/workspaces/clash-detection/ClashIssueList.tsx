import React, { useState } from 'react';
import {
  CheckSquare,
  Filter,
  Search,
  SlidersHorizontal,
  Square,
  Users,
  X,
} from 'lucide-react';
import {
  ClashSeverityTier,
  ClashStatus,
  DetectedClash,
  DisciplineId,
  FloorLevel,
} from '../../cad/types';
import { ALL_DISCIPLINES } from '../../engines/clash-detection/clashRules';

export type ClashSortBy = 'severity' | 'overlap' | 'discipline' | 'date';

export interface ClashFilterState {
  search: string;
  discipline: DisciplineId | 'All';
  clashType: DetectedClash['severity'] | 'All';
  severityTier: ClashSeverityTier | 'All';
  status: ClashStatus | 'All';
  floorId: string | 'All';
  componentQuery: string;
  sortBy: ClashSortBy;
}

interface ClashIssueListProps {
  clashes: DetectedClash[];
  totalClashes: number;
  floors: FloorLevel[];
  activeClashId: string | null;
  filters: ClashFilterState;
  onChangeFilters: (next: Partial<ClashFilterState>) => void;
  onResetFilters: () => void;
  onSelectClash: (clashId: string) => void;
  selectedBulkIds: string[];
  onToggleBulkId: (clashId: string) => void;
  onSelectAllVisible: (clashIds: string[]) => void;
  onClearBulk: () => void;
  onBulkStatus: (status: ClashStatus) => void;
  onBulkAssign: (assignee: string) => void;
}

export const COORDINATOR_ASSIGNEES = [
  'Marcus Vance (BIM Lead)',
  'Elena Rostova (Structural)',
  'David Chen (MEP Lead)',
  'Sofia Alvarez (HVAC)',
  'Liam O’Connor (Electrical)',
  'Priya Patel (Plumbing)',
];

const SEVERITY_STYLE: Record<ClashSeverityTier, { dot: string; text: string }> = {
  Critical: { dot: 'bg-error', text: 'text-error' },
  Major: { dot: 'bg-bronze-30', text: 'text-bronze-30' },
  Moderate: { dot: 'bg-muted-bronze', text: 'text-bronze-40' },
  Minor: { dot: 'bg-light-outline', text: 'text-charcoal/75' },
};

const STATUS_STYLE: Record<ClashStatus, string> = {
  Open: 'border-error/40 text-error bg-error/5',
  Assigned: 'border-deep-navy/25 text-deep-navy bg-soft-stone',
  Review: 'border-muted-bronze/60 text-bronze-30 bg-ivory-95',
  Approved: 'border-success/40 text-success bg-success/10',
  Resolved: 'border-success/50 text-success bg-success/10',
  Reopened: 'border-warning/40 text-warning bg-bronze-95',
};

export const ClashIssueList: React.FC<ClashIssueListProps> = ({
  clashes,
  totalClashes,
  floors,
  activeClashId,
  filters,
  onChangeFilters,
  onResetFilters,
  onSelectClash,
  selectedBulkIds,
  onToggleBulkId,
  onSelectAllVisible,
  onClearBulk,
  onBulkStatus,
  onBulkAssign,
}) => {
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const allVisibleSelected =
    clashes.length > 0 && clashes.every((c) => selectedBulkIds.includes(c.id));

  const advancedFilterCount =
    (filters.clashType !== 'All' ? 1 : 0) +
    (filters.severityTier !== 'All' ? 1 : 0) +
    (filters.floorId !== 'All' ? 1 : 0) +
    (filters.componentQuery !== '' ? 1 : 0);

  const hasActiveFilter =
    filters.search !== '' ||
    filters.discipline !== 'All' ||
    filters.status !== 'All' ||
    advancedFilterCount > 0;

  return (
    <aside className="w-full lg:w-[288px] xl:w-[304px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col overflow-hidden">
      {/* Header & Clean Primary Filters */}
      <div className="p-3 border-b border-light-outline-variant space-y-2 bg-ivory-95/50">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-label text-label-sm uppercase tracking-wider text-deep-navy flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-bronze-40" />
              Clash Register
            </h2>
            <p className="text-[10px] font-mono text-light-outline tabular-nums">
              {clashes.length} of {totalClashes} active records
            </p>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="flex items-center gap-1 px-2 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] text-deep-navy hover:border-muted-bronze cursor-pointer"
            >
              <X className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-light-outline absolute left-2.5 top-2" />
          <input
            value={filters.search}
            onChange={(e) => onChangeFilters({ search: e.target.value })}
            placeholder="Search code, element, grid..."
            className="w-full h-8 pl-8 pr-2 bg-white border border-light-outline-variant rounded-xs font-body text-[11px] text-deep-navy focus:outline-none focus:border-muted-bronze"
          />
        </div>

        {/* Compact Primary Row + Collapsible Advanced Drawer */}
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Filter by discipline"
            value={filters.discipline}
            onChange={(e) =>
              onChangeFilters({ discipline: e.target.value as DisciplineId | 'All' })
            }
            className="flex-1 min-w-0 h-7 px-1.5 bg-white border border-light-outline-variant rounded-xs text-[10px] font-body text-deep-navy focus:outline-none cursor-pointer"
          >
            <option value="All">All Disciplines</option>
            {ALL_DISCIPLINES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) =>
              onChangeFilters({ status: e.target.value as ClashStatus | 'All' })
            }
            className="flex-1 min-w-0 h-7 px-1.5 bg-white border border-light-outline-variant rounded-xs text-[10px] font-body text-deep-navy focus:outline-none cursor-pointer"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Assigned">Assigned</option>
            <option value="Review">In Review</option>
            <option value="Approved">Approved</option>
            <option value="Resolved">Resolved</option>
            <option value="Reopened">Reopened</option>
          </select>

          <button
            type="button"
            onClick={() => setShowMoreFilters((v) => !v)}
            title="Toggle advanced filters"
            className={`h-7 px-2 border rounded-xs inline-flex items-center gap-1 font-mono text-[10px] cursor-pointer shrink-0 transition-colors ${
              showMoreFilters || advancedFilterCount > 0
                ? 'bg-deep-navy text-white border-deep-navy'
                : 'bg-white text-deep-navy border-light-outline-variant hover:border-muted-bronze'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            {advancedFilterCount > 0 && <span>{advancedFilterCount}</span>}
          </button>
        </div>

        {showMoreFilters && (
          <div className="pt-1.5 border-t border-light-outline-variant/60 space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Filter by clash type"
                value={filters.clashType}
                onChange={(e) =>
                  onChangeFilters({
                    clashType: e.target.value as DetectedClash['severity'] | 'All',
                  })
                }
                className="h-7 px-1.5 bg-white border border-light-outline-variant rounded-xs text-[10px] font-body text-deep-navy"
              >
                <option value="All">All Types</option>
                <option value="Hard Clash">Hard Clash</option>
                <option value="Clearance Issue">Clearance Issue</option>
              </select>

              <select
                aria-label="Filter by severity tier"
                value={filters.severityTier}
                onChange={(e) =>
                  onChangeFilters({
                    severityTier: e.target.value as ClashSeverityTier | 'All',
                  })
                }
                className="h-7 px-1.5 bg-white border border-light-outline-variant rounded-xs text-[10px] font-body text-deep-navy"
              >
                <option value="All">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="Major">Major</option>
                <option value="Moderate">Moderate</option>
                <option value="Minor">Minor</option>
              </select>

              <select
                aria-label="Filter by floor"
                value={filters.floorId}
                onChange={(e) => onChangeFilters({ floorId: e.target.value })}
                className="h-7 px-1.5 bg-white border border-light-outline-variant rounded-xs text-[10px] font-body text-deep-navy"
              >
                <option value="All">All Floors</option>
                {floors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort clashes"
                value={filters.sortBy}
                onChange={(e) => onChangeFilters({ sortBy: e.target.value as ClashSortBy })}
                className="h-7 px-1.5 bg-white border border-light-outline-variant rounded-xs text-[10px] font-body text-deep-navy"
              >
                <option value="severity">Sort: Severity</option>
                <option value="overlap">Sort: Overlap</option>
                <option value="discipline">Sort: Discipline</option>
                <option value="date">Sort: Date</option>
              </select>
            </div>

            <input
              value={filters.componentQuery}
              onChange={(e) => onChangeFilters({ componentQuery: e.target.value })}
              placeholder="Component ID or category..."
              className="w-full h-7 px-2 bg-white border border-light-outline-variant rounded-xs text-[10px] font-mono text-deep-navy focus:outline-none focus:border-muted-bronze"
            />
          </div>
        )}
      </div>

      {/* Bulk Selection Bar */}
      <div className="px-3 py-1.5 border-b border-light-outline-variant/80 bg-white flex items-center justify-between gap-2 text-[10px]">
        <button
          type="button"
          onClick={() =>
            allVisibleSelected
              ? onClearBulk()
              : onSelectAllVisible(clashes.map((c) => c.id))
          }
          className="flex items-center gap-1.5 text-deep-navy hover:text-bronze-40 font-body cursor-pointer"
        >
          {allVisibleSelected ? (
            <CheckSquare className="w-3.5 h-3.5 text-muted-bronze" />
          ) : (
            <Square className="w-3.5 h-3.5 text-light-outline" />
          )}
          <span>
            {selectedBulkIds.length > 0
              ? `${selectedBulkIds.length} selected`
              : 'Select all'}
          </span>
        </button>

        {selectedBulkIds.length > 0 && (
          <div className="flex items-center gap-1">
            <select
              aria-label="Bulk assign"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) {
                  onBulkAssign(e.target.value);
                  e.target.value = '';
                }
              }}
              className="h-6 px-1 bg-soft-stone border border-light-outline-variant rounded-xs text-[10px]"
            >
              <option value="" disabled>
                Assign...
              </option>
              {COORDINATOR_ASSIGNEES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onBulkStatus('Review')}
              className="px-1.5 h-6 bg-ivory-95 border border-muted-bronze/60 text-bronze-30 rounded-xs hover:bg-warm-ivory font-mono cursor-pointer"
            >
              Review
            </button>
            <button
              type="button"
              onClick={() => onBulkStatus('Resolved')}
              className="px-1.5 h-6 bg-success/10 border border-success/40 text-success rounded-xs hover:bg-success/20 font-mono cursor-pointer"
            >
              Resolve
            </button>
          </div>
        )}
      </div>

      {/* Clash Cards */}
      <div className="flex-1 overflow-y-auto divide-y divide-light-outline-variant/60 arch-scroll">
        {clashes.map((cl) => {
          const isActive = cl.id === activeClashId;
          const isChecked = selectedBulkIds.includes(cl.id);
          const tier: ClashSeverityTier =
            cl.severityTier || (cl.severity === 'Hard Clash' ? 'Critical' : 'Moderate');
          const sev = SEVERITY_STYLE[tier];
          return (
            <div
              key={cl.id}
              onClick={() => onSelectClash(cl.id)}
              className={`p-3.5 cursor-pointer transition-colors border-l-2 ${
                isActive
                  ? 'bg-ivory-95/75 border-l-muted-bronze'
                  : 'bg-white border-l-transparent hover:bg-soft-stone/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <button
                    type="button"
                    aria-label={`Select ${cl.code} for bulk action`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleBulkId(cl.id);
                    }}
                    className="text-light-outline hover:text-deep-navy cursor-pointer shrink-0"
                  >
                    {isChecked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-muted-bronze" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <span className="text-[11px] font-mono font-semibold text-deep-navy tabular-nums">
                    {cl.code}
                  </span>
                  <span className={`inline-flex items-center gap-1 font-mono text-[9px] uppercase ${sev.text}`}>
                    <span className={`w-1.5 h-1.5 ${sev.dot} shrink-0`} />
                    {tier}
                  </span>
                </div>
                <span
                  className={`px-1.5 py-0.5 text-[9px] font-mono uppercase border rounded-xs shrink-0 ${STATUS_STYLE[cl.status]}`}
                >
                  {cl.status}
                </span>
              </div>

              <div className="text-[12px] font-body font-medium text-deep-navy leading-snug mb-1.5">
                {cl.elementAName}
                <span className="text-muted-bronze mx-1">×</span>
                {cl.elementBName}
              </div>

              <div className="text-[10px] font-mono text-charcoal/70 flex items-center justify-between">
                <span>
                  {cl.disciplineA} ↔ {cl.disciplineB}
                </span>
                <span className="tabular-nums text-deep-navy">
                  {cl.severity === 'Hard Clash'
                    ? `${Math.round(cl.penetrationMm)} mm overlap`
                    : `${Math.round(cl.clearanceMm)} mm gap`}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-light-outline">
                <span>
                  Grid {cl.gridRef} · {cl.floorName || cl.floorId}
                </span>
                {cl.assignee ? (
                  <span className="flex items-center gap-1 text-deep-navy/80 truncate max-w-[120px]">
                    <Users className="w-2.5 h-2.5 shrink-0 text-bronze-40" />
                    {cl.assignee.split(' (')[0]}
                  </span>
                ) : (
                  <span>Unassigned</span>
                )}
              </div>
            </div>
          );
        })}

        {clashes.length === 0 && (
          <div className="p-8 text-center space-y-1.5">
            <div className="font-headline text-title-md text-deep-navy">
              {totalClashes === 0 ? 'Zero Geometric Clashes' : 'No Matching Clashes'}
            </div>
            <p className="font-body text-[12px] text-light-outline">
              {totalClashes === 0
                ? 'All active building disciplines satisfy current collision and clearance rules.'
                : 'Adjust discipline, status, or advanced filters to inspect other issues.'}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};

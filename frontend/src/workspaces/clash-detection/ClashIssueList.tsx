import React from 'react';
import {
  CheckSquare,
  Filter,
  Search,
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

const SEVERITY_BADGE: Record<ClashSeverityTier, string> = {
  Critical: 'bg-red-50 text-red-700 border-red-300',
  Major: 'bg-orange-50 text-orange-700 border-orange-300',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-300',
  Minor: 'bg-sky-50 text-sky-700 border-sky-300',
};

const STATUS_BADGE: Record<ClashStatus, string> = {
  Open: 'bg-red-50/70 text-red-700 border-red-200',
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Review: 'bg-blue-50 text-blue-700 border-blue-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Resolved: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  Reopened: 'bg-amber-50 text-amber-800 border-amber-300',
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
  const allVisibleSelected =
    clashes.length > 0 && clashes.every((c) => selectedBulkIds.includes(c.id));

  const hasActiveFilter =
    filters.search !== '' ||
    filters.discipline !== 'All' ||
    filters.clashType !== 'All' ||
    filters.severityTier !== 'All' ||
    filters.status !== 'All' ||
    filters.floorId !== 'All' ||
    filters.componentQuery !== '';

  return (
    <aside className="w-[332px] shrink-0 bg-white border-r border-[#C6BDB0] flex flex-col overflow-hidden">
      {/* Header & Search */}
      <div className="p-3 border-b border-[#C6BDB0]/70 space-y-2.5 bg-soft-stone">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-deep-navy flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-muted-bronze" />
              Clash Register
            </h2>
            <p className="text-[10px] font-mono text-charcoal/60">
              Showing {clashes.length} of {totalClashes} geometric clashes
            </p>
          </div>
          {hasActiveFilter && (
            <button
              onClick={onResetFilters}
              className="flex items-center gap-1 px-2 py-0.5 border border-[#C6BDB0] bg-white rounded-[2px] text-[10px] text-deep-navy hover:border-muted-bronze"
            >
              <X className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-charcoal/40 absolute left-2.5 top-2" />
          <input
            value={filters.search}
            onChange={(e) => onChangeFilters({ search: e.target.value })}
            placeholder="Search CL-code, element, grid, zone..."
            className="w-full h-8 pl-8 pr-2 bg-white border border-[#C6BDB0] rounded-[2px] text-[11px] text-deep-navy focus:outline-none focus:border-muted-bronze"
          />
        </div>

        {/* Multi-criteria Filters */}
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Filter by discipline"
            value={filters.discipline}
            onChange={(e) =>
              onChangeFilters({ discipline: e.target.value as DisciplineId | 'All' })
            }
            className="h-7 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy"
          >
            <option value="All">All Disciplines</option>
            {ALL_DISCIPLINES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by clash type"
            value={filters.clashType}
            onChange={(e) =>
              onChangeFilters({
                clashType: e.target.value as DetectedClash['severity'] | 'All',
              })
            }
            className="h-7 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy"
          >
            <option value="All">All Clash Types</option>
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
            className="h-7 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="Major">Major</option>
            <option value="Moderate">Moderate</option>
            <option value="Minor">Minor</option>
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status}
            onChange={(e) =>
              onChangeFilters({ status: e.target.value as ClashStatus | 'All' })
            }
            className="h-7 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Assigned">Assigned</option>
            <option value="Review">In Review</option>
            <option value="Approved">Approved</option>
            <option value="Resolved">Resolved</option>
            <option value="Reopened">Reopened</option>
          </select>

          <select
            aria-label="Filter by floor"
            value={filters.floorId}
            onChange={(e) => onChangeFilters({ floorId: e.target.value })}
            className="h-7 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy"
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
            className="h-7 px-1.5 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-medium text-deep-navy"
          >
            <option value="severity">Sort: Severity</option>
            <option value="overlap">Sort: Penetration / Deficit</option>
            <option value="discipline">Sort: Discipline Pair</option>
            <option value="date">Sort: Date Detected</option>
          </select>
        </div>

        {/* Component Investigation Filter */}
        <input
          value={filters.componentQuery}
          onChange={(e) => onChangeFilters({ componentQuery: e.target.value })}
          placeholder="Isolate by component ID / category (e.g. RT-301, Beam)..."
          className="w-full h-7 px-2 bg-white border border-[#C6BDB0] rounded-[2px] text-[10px] font-mono text-deep-navy focus:outline-none focus:border-muted-bronze"
        />
      </div>

      {/* Bulk Selection Bar */}
      <div className="px-3 py-1.5 border-b border-[#C6BDB0]/60 bg-white flex items-center justify-between gap-2 text-[10px]">
        <button
          onClick={() =>
            allVisibleSelected
              ? onClearBulk()
              : onSelectAllVisible(clashes.map((c) => c.id))
          }
          className="flex items-center gap-1.5 text-deep-navy hover:text-muted-bronze font-medium"
        >
          {allVisibleSelected ? (
            <CheckSquare className="w-3.5 h-3.5 text-muted-bronze" />
          ) : (
            <Square className="w-3.5 h-3.5 text-charcoal/50" />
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
              className="h-6 px-1 bg-soft-stone border border-[#C6BDB0] rounded-[2px] text-[10px]"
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
              onClick={() => onBulkStatus('Review')}
              className="px-1.5 h-6 bg-blue-50 border border-blue-200 text-blue-700 rounded-[2px] hover:bg-blue-100 font-medium"
            >
              Review
            </button>
            <button
              onClick={() => onBulkStatus('Resolved')}
              className="px-1.5 h-6 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-[2px] hover:bg-emerald-100 font-medium"
            >
              Resolve
            </button>
          </div>
        )}
      </div>

      {/* Clash Cards */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#C6BDB0]/45">
        {clashes.map((cl) => {
          const isActive = cl.id === activeClashId;
          const isChecked = selectedBulkIds.includes(cl.id);
          const tier = cl.severityTier || (cl.severity === 'Hard Clash' ? 'Critical' : 'Moderate');
          return (
            <div
              key={cl.id}
              onClick={() => onSelectClash(cl.id)}
              className={`p-3 cursor-pointer transition-colors border-l-2 ${
                isActive
                  ? 'bg-soft-stone border-l-muted-bronze'
                  : 'bg-white border-l-transparent hover:bg-soft-stone/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    aria-label={`Select ${cl.code} for bulk action`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleBulkId(cl.id);
                    }}
                    className="text-charcoal/50 hover:text-deep-navy"
                  >
                    {isChecked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-muted-bronze" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <span className="text-[11px] font-mono font-bold text-deep-navy">
                    {cl.code}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider border rounded-[2px] ${SEVERITY_BADGE[tier]}`}
                  >
                    {tier}
                  </span>
                </div>
                <span
                  className={`px-1.5 py-0.5 text-[9px] font-bold uppercase border rounded-[2px] shrink-0 ${STATUS_BADGE[cl.status]}`}
                >
                  {cl.status}
                </span>
              </div>

              <div className="text-[11px] font-semibold text-deep-navy leading-snug mb-1">
                {cl.elementAName}
                <span className="text-muted-bronze font-normal mx-1">×</span>
                {cl.elementBName}
              </div>

              <div className="text-[10px] font-mono text-charcoal/65 flex items-center justify-between">
                <span>
                  {cl.disciplineA} ↔ {cl.disciplineB}
                </span>
                <span>
                  {cl.severity === 'Hard Clash'
                    ? `${Math.round(cl.penetrationMm)}mm overlap`
                    : `${Math.round(cl.clearanceMm)}mm gap`}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[9px] font-mono text-charcoal/55">
                <span>
                  Grid {cl.gridRef} · {cl.floorName || cl.floorId}
                </span>
                {cl.assignee ? (
                  <span className="flex items-center gap-1 text-deep-navy/80 truncate max-w-[130px]">
                    <Users className="w-2.5 h-2.5 shrink-0" />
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
            <div className="text-sm font-serif text-deep-navy">
              {totalClashes === 0 ? 'Zero Geometric Clashes' : 'No Matching Clashes'}
            </div>
            <p className="text-[11px] text-charcoal/60">
              {totalClashes === 0
                ? 'All active building disciplines satisfy current collision and clearance rules.'
                : 'Adjust discipline, floor, severity, or component filters to inspect other issues.'}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};

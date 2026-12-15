import React, { useState } from 'react';
import type {
  BimRevisionSnapshot,
  DocumentCategory,
  DocumentRevisionRecord,
} from '../../engines/version-control/types';

interface DocumentRevisionListProps {
  documents: DocumentRevisionRecord[];
  activeHeadRevision: BimRevisionSnapshot;
  isReadOnly: boolean;
  onIssueDocument: (docId: string, linkedRevisionId: string, approved: boolean) => void;
}

export const DocumentRevisionList: React.FC<DocumentRevisionListProps> = ({
  documents,
  activeHeadRevision,
  isReadOnly,
  onIssueDocument,
}) => {
  const [catFilter, setCatFilter] = useState<'ALL' | 'OUTDATED' | DocumentCategory>('ALL');

  const categories = Array.from(new Set(documents.map((d) => d.category)));
  const outdatedCount = documents.filter((d) => d.superseded || d.metadataMismatch).length;

  const visible = documents.filter((d) => {
    if (catFilter === 'ALL') return true;
    if (catFilter === 'OUTDATED') return d.superseded || Boolean(d.metadataMismatch);
    return d.category === catFilter;
  });

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="text-deep-navy font-semibold">
            {documents.length} Controlled Documents
          </span>
          <span className="text-light-outline">·</span>
          <span className={outdatedCount > 0 ? 'text-warning font-semibold' : 'text-success'}>
            {outdatedCount} Superseded / Review Needed
          </span>
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}
          aria-label="Filter documents by category"
          className="px-2.5 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
        >
          <option value="ALL">All Categories ({documents.length})</option>
          <option value="OUTDATED">Flagged Outdated / Mismatch ({outdatedCount})</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs bg-white max-h-[300px] overflow-y-auto">
        {visible.map((doc) => {
          const isStale = doc.superseded || Boolean(doc.metadataMismatch);
          return (
            <div
              key={doc.id}
              className="p-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-soft-stone/50"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="font-semibold text-deep-navy">{doc.sheetNumber}</span>
                  <span className="text-light-outline">·</span>
                  <span className="text-bronze-40">Rev {doc.docRevision}</span>
                  <span className="text-light-outline">·</span>
                  <span className="text-charcoal/80">{doc.category}</span>
                  <span className="text-light-outline">·</span>
                  <span className="text-charcoal/70">{doc.fileFormat}</span>
                  <span className="text-light-outline">·</span>
                  <span className={doc.isoState === 'PUBLISHED' ? 'text-success' : 'text-bronze-30'}>
                    {doc.isoState}
                  </span>
                </div>
                <p className="font-body text-body-sm font-medium text-deep-navy mt-0.5 truncate">
                  {doc.title}
                </p>
                {isStale && (
                  <p className="font-mono text-[10px] text-warning mt-0.5">
                    ⚠ {doc.supersededReason || doc.metadataMismatch}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[10px] text-charcoal/75 tabular-nums">
                  Model REV {doc.linkedRevisionNumber} · {doc.approved ? 'Approved' : 'Unapproved'}
                </span>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => onIssueDocument(doc.id, activeHeadRevision.id, false)}
                    className="px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase text-deep-navy hover:border-deep-navy cursor-pointer"
                    title={`Re-issue sheet linked to ${activeHeadRevision.revisionLabel} (SHARED)`}
                  >
                    Sync {activeHeadRevision.revisionLabel}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

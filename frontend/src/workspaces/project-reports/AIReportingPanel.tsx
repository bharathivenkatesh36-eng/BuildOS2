import React, { useState } from 'react';
import { answerProjectReportQuery } from '../../services/projectReportService';
import type { UserRole } from '../../types/buildos';
import type { AIReportQueryResponse, CompiledProjectReport } from '../../types/reporting';

interface AIReportingPanelProps {
  report: CompiledProjectReport;
  viewerRole: UserRole;
}

const SUGGESTED_PROMPTS = [
  'Summarize open & overdue clashes',
  'Compare approved budget vs forecast & actuals',
  'What is the separated physical vs design completion?',
  'List pending customer approvals',
];

export const AIReportingPanel: React.FC<AIReportingPanelProps> = ({
  report,
  viewerRole,
}) => {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<AIReportQueryResponse | null>(null);

  function runQuery(qText: string) {
    const clean = qText.trim();
    if (!clean) return;
    setResponse(answerProjectReportQuery(clean, report, viewerRole));
  }

  return (
    <div className="no-print bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            GROUNDED REPORT INTELLIGENCE · CITATION VERIFIED
          </span>
          <h2 className="font-headline text-title-md text-light-on-surface">
            Ask About Retrieved Report Records
          </h2>
        </div>
        <span className="font-mono text-[10px] text-light-outline uppercase">
          Scope: {viewerRole} · Zero Uncited Fabrication
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SUGGESTED_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setQuery(p);
              runQuery(p);
            }}
            className="px-2 py-1 bg-light-surface-container-low border border-light-outline-variant hover:border-muted-bronze rounded-xs font-body text-[12px] text-deep-navy cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runQuery(query);
        }}
        className="flex flex-wrap gap-gutter-xs"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about open clashes, budget variance, revisions, or customer sign-offs..."
          aria-label="Ask report intelligence question"
          className="flex-1 min-w-[220px] px-gutter-sm py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
        />
        <button
          type="submit"
          className="px-gutter-md py-1.5 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
        >
          Analyze Report
        </button>
      </form>

      {response && (
        <div className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-2">
          <p className="font-body text-body-sm text-deep-navy leading-relaxed">
            {response.answer}
          </p>
          {response.restrictedNotice && (
            <p className="font-mono text-[11px] text-error">
              {response.restrictedNotice}
            </p>
          )}
          {response.uncertaintyNote && (
            <p className="font-mono text-[11px] text-bronze-40">
              Note: {response.uncertaintyNote}
            </p>
          )}
          {response.citations.length > 0 && (
            <div className="pt-1.5 border-t border-light-outline-variant flex flex-wrap gap-1.5">
              {response.citations.map((c, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-charcoal"
                >
                  [{c.section} · {c.recordId}] {c.summary}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

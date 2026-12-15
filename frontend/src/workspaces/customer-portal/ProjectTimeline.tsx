import React from 'react';
import type { CustomerNavSection } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

interface ProjectTimelineProps {
  onNavigateSection: (section: CustomerNavSection) => void;
}

export const ProjectTimeline: React.FC<ProjectTimelineProps> = ({ onNavigateSection }) => {
  const { portalState, authorizedDocuments } = useCustomerPortalData();

  const statusTone = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-success/10 border-success text-success';
      case 'Delayed':
        return 'bg-error/10 border-error text-error';
      case 'In Progress':
        return 'bg-ivory-95 border-muted-bronze text-bronze-30';
      default:
        return 'bg-soft-stone border-light-outline-variant text-light-outline';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-wrap items-start justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            PROJECT START TO FINAL HANDOVER
          </span>
          <h1 className="font-headline text-headline-sm text-deep-navy">
            Verified Project Timeline &amp; Milestones
          </h1>
          <p className="font-body text-body-sm text-light-outline mt-1 max-w-3xl">
            Tracks planned baseline dates against verified actual completion dates. Delay
            explanations reflect recorded site and approval blockers only.
          </p>
        </div>

        <div className="flex gap-gutter-md font-mono text-[11px] tabular-nums">
          <div className="px-3 py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="text-light-outline block text-[10px] uppercase">Contract Start</span>
            <span className="text-deep-navy font-medium">{portalState.projectContractStart}</span>
          </div>
          <div className="px-3 py-1.5 bg-ivory-95 border border-muted-bronze rounded-xs">
            <span className="text-bronze-40 block text-[10px] uppercase">Target Handover</span>
            <span className="text-deep-navy font-medium">{portalState.targetCompletionDate}</span>
          </div>
        </div>
      </section>

      {/* Visual Milestone Track */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg">
        <div className="flex flex-col gap-gutter-md">
          {portalState.milestones.map((ms, idx) => {
            const linkedDocs = authorizedDocuments.filter((d) =>
              ms.linkedDocumentIds.includes(d.id)
            );
            return (
              <div
                key={ms.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs"
              >
                <div className="lg:col-span-3 flex flex-col justify-between gap-1 border-b lg:border-b-0 lg:border-r border-light-outline-variant pb-2 lg:pb-0 lg:pr-gutter-md">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-xs bg-deep-navy text-white font-mono text-[11px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-mono text-[11px] uppercase text-bronze-40">
                      {ms.code} · {ms.phase}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-light-outline tabular-nums mt-1 space-y-0.5">
                    <div>Planned: {ms.plannedDate}</div>
                    <div>
                      Actual:{' '}
                      <span className="text-deep-navy">
                        {ms.actualDate || (ms.status === 'Completed' ? ms.plannedDate : 'Pending')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-headline text-title-lg text-deep-navy">{ms.title}</h2>
                    <span
                      className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${statusTone(
                        ms.status
                      )}`}
                    >
                      {ms.status}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-charcoal">{ms.description}</p>
                  <span className="font-mono text-[11px] text-light-outline">
                    Responsible Party: {ms.responsibleParty}
                  </span>

                  {ms.delayReason && (
                    <div className="mt-1 p-gutter-sm bg-white border border-error rounded-xs font-body text-body-sm text-error">
                      <strong>Recorded Delay Reason:</strong> {ms.delayReason}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-3 flex flex-col justify-between gap-2 lg:border-l border-light-outline-variant lg:pl-gutter-md">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-bronze-40 block mb-1">
                      Linked Documents
                    </span>
                    {linkedDocs.length === 0 ? (
                      <span className="font-body text-[12px] text-light-outline">
                        Issued upon milestone completion
                      </span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {linkedDocs.map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => onNavigateSection('documents')}
                            className="text-left font-mono text-[11px] text-deep-navy hover:text-bronze-40 underline cursor-pointer truncate"
                          >
                            {doc.docCode} · {doc.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

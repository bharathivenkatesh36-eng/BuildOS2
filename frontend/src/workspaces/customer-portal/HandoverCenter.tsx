import React, { useMemo, useState } from 'react';
import {
  customerPortalService,
  downloadCustomerDocumentSummary,
  isHandoverReadyForAcknowledgement,
} from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type { CustomerNavSection } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

interface HandoverCenterProps {
  onNavigateSection: (section: CustomerNavSection) => void;
}

export const HandoverCenter: React.FC<HandoverCenterProps> = ({ onNavigateSection }) => {
  const { activeProject, portalState, authorizedDocuments, accessCtx } = useCustomerPortalData();
  const toggleChecklistItem = useCustomerPortalStore((s) => s.toggleHandoverChecklistItem);
  const acknowledgeFinalHandover = useCustomerPortalStore((s) => s.acknowledgeFinalHandover);

  const [keysCount, setKeysCount] = useState(6);
  const [ackNotes, setAckNotes] = useState('');
  const [ackModalOpen, setAckModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const readiness = useMemo(
    () => isHandoverReadyForAcknowledgement(portalState.handoverChecklist),
    [portalState.handoverChecklist]
  );

  const handoverDocs = useMemo(
    () =>
      authorizedDocuments.filter(
        (d) =>
          d.category === 'Handover Package' ||
          d.category === 'Inspection Reports' ||
          d.category === 'Approved Architectural Drawings' ||
          d.category === 'Approved Structural Drawings' ||
          d.category === 'Approved MEP Drawings' ||
          d.category === 'Specifications'
      ),
    [authorizedDocuments]
  );

  const openSnagsCount = portalState.defects.filter(
    (d) => d.status !== 'Customer Confirmed' && d.status !== 'Closed'
  ).length;

  const handleConfirmHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await customerPortalService.acknowledgeHandover({
      ctx: accessCtx,
      projectId: activeProject.id,
      checklist: portalState.handoverChecklist,
      keysReceivedCount: keysCount,
      notes: ackNotes,
    });
    if (!res.ok || !res.data) {
      setFeedback({ ok: false, text: res.error || 'Handover could not be acknowledged yet.' });
      return;
    }
    acknowledgeFinalHandover({
      projectId: activeProject.id,
      actorName: accessCtx.userName,
      verificationRef: res.data.verificationRef,
      keysReceivedCount: keysCount,
      notes: ackNotes.trim() || 'Final handover pack and keys accepted.',
    });
    setAckModalOpen(false);
    setFeedback({
      ok: true,
      text: `Final handover formally acknowledged (${res.data.verificationRef}).`,
    });
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-wrap items-start justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            PROJECT CLOSEOUT, O&amp;M MANUALS &amp; WARRANTIES
          </span>
          <h1 className="font-headline text-headline-sm text-deep-navy">Handover Center</h1>
          <p className="font-body text-body-sm text-light-outline mt-1 max-w-3xl">
            Central repository for as-built drawings, equipment manuals, warranties, inspection
            certificates, snagging records, and final handover acknowledgement.
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          {portalState.handoverAcknowledgement.acknowledged ? (
            <span className="px-3 py-1.5 bg-success/10 border border-success text-success rounded-xs font-mono text-[11px] uppercase">
              Handover Completed · {portalState.handoverAcknowledgement.verificationRef}
            </span>
          ) : (
            <button
              type="button"
              disabled={!readiness.ready || !accessCtx.permissions.canAcknowledgeHandover}
              onClick={() => setAckModalOpen(true)}
              className="px-gutter-md py-2 bg-deep-navy text-white disabled:opacity-40 rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Final Handover Acknowledgement
            </button>
          )}
        </div>
      </section>

      {feedback && (
        <div
          className={`p-gutter-sm border rounded-xs font-body text-body-sm ${
            feedback.ok
              ? 'bg-success/10 border-success text-success'
              : 'bg-error/10 border-error text-error'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Gated Readiness Warning */}
      {!portalState.handoverAcknowledgement.acknowledged && !readiness.ready && (
        <div className="p-gutter-md bg-ivory-95 border border-muted-bronze rounded-xs flex flex-wrap items-center justify-between gap-2">
          <div className="font-body text-body-sm text-bronze-30">
            <strong>Final Acknowledgement Gated:</strong> {readiness.missingMandatory.length}{' '}
            mandatory handover item(s) must be verified before final handover sign-off unlocks.
          </div>
          <span className="font-mono text-[11px] text-deep-navy tabular-nums">
            Open Snags: {openSnagsCount}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Readiness Checklist */}
        <section className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h2 className="font-headline text-title-lg text-deep-navy">
              Handover Readiness Checklist
            </h2>
            <span className="font-mono text-[11px] text-bronze-40 tabular-nums">
              {portalState.handoverChecklist.filter((i) => i.confirmed).length}/
              {portalState.handoverChecklist.length} CONFIRMED
            </span>
          </div>

          <div className="divide-y divide-light-outline-variant">
            {portalState.handoverChecklist.map((item) => (
              <div key={item.id} className="py-gutter-sm flex items-start justify-between gap-3">
                <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={item.confirmed}
                    disabled={portalState.handoverAcknowledgement.acknowledged}
                    onChange={(e) =>
                      toggleChecklistItem(
                        activeProject.id,
                        item.id,
                        e.target.checked,
                        accessCtx.userName
                      )
                    }
                    className="mt-1"
                  />
                  <div>
                    <p className="font-body text-body-sm font-medium text-deep-navy">
                      {item.label}
                    </p>
                    <p className="font-mono text-[10px] text-light-outline">
                      {item.category} · {item.mandatory ? 'Mandatory Gate' : 'Recommended'}
                      {item.confirmed && item.verifiedBy
                        ? ` · Verified by ${item.verifiedBy} (${item.verifiedDate})`
                        : ''}
                    </p>
                  </div>
                </label>
                {item.linkedDocId && (
                  <button
                    type="button"
                    onClick={() => onNavigateSection('documents')}
                    className="font-mono text-[10px] uppercase text-bronze-40 hover:underline shrink-0 cursor-pointer"
                  >
                    View Doc
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* As-Builts, Manuals, Warranties & Snagging Summary */}
        <section className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h2 className="font-headline text-title-lg text-deep-navy">
              As-Builts, Manuals &amp; Warranties
            </h2>
            <button
              type="button"
              onClick={() => onNavigateSection('defects')}
              className="font-mono text-[10px] uppercase text-bronze-40 hover:underline cursor-pointer"
            >
              Snagging Summary ({openSnagsCount} open)
            </button>
          </div>

          <div className="divide-y divide-light-outline-variant">
            {handoverDocs.map((doc) => (
              <div
                key={doc.id}
                className="py-gutter-sm flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-body text-body-sm font-medium text-deep-navy truncate">
                    {doc.title}
                  </p>
                  <p className="font-mono text-[10px] text-light-outline">
                    {doc.docCode} · {doc.category} · {doc.revision} ({doc.status})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadCustomerDocumentSummary(doc, activeProject.name)}
                  className="px-2.5 py-1 border border-light-outline-variant hover:border-deep-navy rounded-xs font-mono text-[10px] uppercase text-deep-navy shrink-0 cursor-pointer"
                >
                  Download
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Final Acknowledgement Modal */}
      {ackModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/75 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmHandover}
            className="bg-white border border-light-outline-variant rounded-xs max-w-lg w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md"
          >
            <div>
              <span className="font-mono text-[10px] uppercase text-bronze-40">
                FINAL HANDOVER RECORD
              </span>
              <h2 className="font-headline text-headline-sm text-deep-navy">
                Acknowledge Project Handover
              </h2>
              <p className="font-body text-body-sm text-charcoal mt-1">
                All mandatory drawings, manuals, inspection certificates, and snag verifications are
                confirmed. Record physical key handover and owner acknowledgement below.
              </p>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Physical Keys &amp; Access Fobs Received
              </span>
              <input
                type="number"
                min={1}
                max={50}
                value={keysCount}
                onChange={(e) => setKeysCount(Number(e.target.value) || 1)}
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-body-sm tabular-nums"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Owner Handover Notes (Optional)
              </span>
              <textarea
                rows={3}
                value={ackNotes}
                onChange={(e) => setAckNotes(e.target.value)}
                placeholder="Any post-handover warranty notes..."
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </label>

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setAckModalOpen(false)}
                className="px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Confirm Final Handover
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

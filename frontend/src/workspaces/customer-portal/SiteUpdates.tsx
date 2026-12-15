import React, { useState } from 'react';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { sanitizeTextInput } from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import { useCustomerPortalData } from './customerPortalHooks';

export const SiteUpdates: React.FC = () => {
  const { activeProject, portalState, accessCtx } = useCustomerPortalData();
  const addSiteUpdateComment = useCustomerPortalStore((s) => s.addSiteUpdateComment);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const handleSubmitComment = (e: React.FormEvent, siteUpdateId: string) => {
    e.preventDefault();
    const clean = sanitizeTextInput(commentDrafts[siteUpdateId] || '', 1000);
    if (!clean) return;
    addSiteUpdateComment(activeProject.id, siteUpdateId, accessCtx.userName, clean);
    setCommentDrafts((prev) => ({ ...prev, [siteUpdateId]: '' }));
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg">
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          VERIFIED FIELD LOGS &amp; SITE ANNOUNCEMENTS
        </span>
        <h1 className="font-headline text-headline-sm text-deep-navy">
          Site Updates &amp; Walkthrough Feed
        </h1>
        <p className="font-body text-body-sm text-light-outline mt-1">
          Published directly by your Project Manager. Customer comments stay separate from internal
          engineering notes.
        </p>
      </section>

      <div className="flex flex-col gap-gutter-lg">
        {portalState.siteUpdates.map((su) => {
          const photos = portalState.progressPhotos.filter((p) => su.photoIds.includes(p.id));
          return (
            <article
              key={su.id}
              className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-mono text-[10px] uppercase text-bronze-40">
                    {su.date} · {su.floorName} · {su.stage}
                  </span>
                  <h2 className="font-headline text-headline-sm text-deep-navy mt-0.5">
                    {su.title}
                  </h2>
                  <p className="font-mono text-[11px] text-light-outline">
                    Published by {su.authorName} ({su.authorTitle})
                  </p>
                </div>
                <span className="px-2.5 py-1 bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-[10px] uppercase text-bronze-30">
                  {su.verifiedByPm ? 'PM Verified Update' : 'Field Update'}
                </span>
              </div>

              <p className="font-body text-body-md text-charcoal text-pretty">{su.observations}</p>

              {photos.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  {photos.map((ph) => (
                    <div
                      key={ph.id}
                      className="border border-light-outline-variant rounded-xs overflow-hidden bg-soft-stone"
                    >
                      <ImageWithFallback
                        src={ph.imageUrl}
                        alt={ph.title}
                        className="w-full h-48 object-cover block"
                      />
                      <div className="p-gutter-sm">
                        <p className="font-body text-body-sm font-medium text-deep-navy">
                          {ph.title}
                        </p>
                        <p className="font-mono text-[10px] text-light-outline">
                          {ph.capturedDate} · {ph.caption}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-success block mb-1">
                    Completed Work
                  </span>
                  <ul className="list-disc pl-4 font-body text-body-sm text-charcoal space-y-1">
                    {su.completedWork.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
                  <span className="font-label text-label-sm uppercase text-bronze-40 block mb-1">
                    Upcoming Site Work
                  </span>
                  <ul className="list-disc pl-4 font-body text-body-sm text-charcoal space-y-1">
                    {su.upcomingWork.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {(su.inspectionSummary || su.announcement) && (
                <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy space-y-1">
                  {su.inspectionSummary && (
                    <p>
                      <strong>Inspection Summary:</strong> {su.inspectionSummary}
                    </p>
                  )}
                  {su.announcement && (
                    <p>
                      <strong>Site Announcement:</strong> {su.announcement}
                    </p>
                  )}
                </div>
              )}

              {/* Client-Isolated Comments */}
              <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-bronze-40">
                  Your Comments ({su.customerComments.length})
                </span>
                {su.customerComments.map((c) => (
                  <div
                    key={c.id}
                    className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs"
                  >
                    <div className="flex justify-between font-mono text-[10px] text-bronze-40 mb-0.5">
                      <span>{c.authorName}</span>
                      <span className="tabular-nums">{c.timestamp}</span>
                    </div>
                    <p className="font-body text-body-sm text-deep-navy">{c.body}</p>
                  </div>
                ))}

                <form
                  onSubmit={(e) => handleSubmitComment(e, su.id)}
                  className="flex flex-wrap gap-gutter-xs"
                >
                  <input
                    type="text"
                    value={commentDrafts[su.id] || ''}
                    onChange={(e) =>
                      setCommentDrafts((prev) => ({ ...prev, [su.id]: e.target.value }))
                    }
                    placeholder="Add a client question or comment on this site update..."
                    className="flex-1 min-w-[220px] px-gutter-sm py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
                  />
                  <button
                    type="submit"
                    disabled={!accessCtx.permissions.canComment}
                    className="px-gutter-md py-1.5 bg-deep-navy text-white hover:bg-navy-20 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Post Comment
                  </button>
                </form>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

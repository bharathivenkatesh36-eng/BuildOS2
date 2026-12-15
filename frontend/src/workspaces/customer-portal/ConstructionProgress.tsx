import React, { useMemo, useState } from 'react';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useCustomerPortalData } from './customerPortalHooks';

export const ConstructionProgress: React.FC = () => {
  const { portalState, progressMetrics } = useCustomerPortalData();
  const [selectedFloorFilter, setSelectedFloorFilter] = useState<string>('ALL');
  const [comparePhotoId, setComparePhotoId] = useState<string | null>(
    portalState.progressPhotos.find((p) => p.beforePairId)?.id || null
  );

  const filteredPhotos = useMemo(() => {
    if (selectedFloorFilter === 'ALL') return portalState.progressPhotos;
    return portalState.progressPhotos.filter((p) => p.floorId === selectedFloorFilter);
  }, [portalState.progressPhotos, selectedFloorFilter]);

  const activeCompare = useMemo(() => {
    const current = portalState.progressPhotos.find((p) => p.id === comparePhotoId);
    const before = current?.beforePairId
      ? portalState.progressPhotos.find((p) => p.id === current.beforePairId)
      : undefined;
    return current && before ? { current, before } : null;
  }, [portalState.progressPhotos, comparePhotoId]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Verification Clarity Banner */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              VERIFIED CONSTRUCTION TRACKING
            </span>
            <h1 className="font-headline text-headline-sm text-deep-navy">
              Construction Progress &amp; Site Milestones
            </h1>
            <p className="font-body text-body-sm text-light-outline mt-1 max-w-3xl">
              Physical construction progress is reported separately from design completion and
              clearly distinguishes <strong>PM-Verified Progress</strong> (site-inspected) from{' '}
              <strong>Contractor-Submitted Claims</strong>.
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase px-2.5 py-1 bg-ivory-95 border border-muted-bronze text-bronze-30 rounded-xs">
            Stage: {portalState.currentConstructionStage}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              PM-Verified Overall Build
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono text-headline-md text-deep-navy tabular-nums">
                {progressMetrics.pmVerifiedConstructionPct}%
              </span>
              <span className="font-mono text-[10px] uppercase text-success">Site Inspected</span>
            </div>
            <div className="w-full h-2 bg-light-surface-container-highest rounded-xs mt-2 overflow-hidden">
              <div
                className="h-full bg-deep-navy"
                style={{ width: `${progressMetrics.pmVerifiedConstructionPct}%` }}
              />
            </div>
          </div>

          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Contractor-Submitted Claim
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono text-headline-md text-charcoal tabular-nums">
                {progressMetrics.contractorSubmittedConstructionPct}%
              </span>
              <span className="font-mono text-[10px] uppercase text-warning">Pending Audit</span>
            </div>
            <div className="w-full h-2 bg-light-surface-container-highest rounded-xs mt-2 overflow-hidden">
              <div
                className="h-full bg-muted-bronze"
                style={{ width: `${progressMetrics.contractorSubmittedConstructionPct}%` }}
              />
            </div>
          </div>

          <div className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              Design &amp; Engineering Readiness
            </span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono text-headline-md text-deep-navy tabular-nums">
                {progressMetrics.designProgressPct}%
              </span>
              <span className="font-mono text-[10px] uppercase text-bronze-40">BIM &amp; Approvals</span>
            </div>
            <div className="w-full h-2 bg-light-surface-container-highest rounded-xs mt-2 overflow-hidden">
              <div
                className="h-full bg-success"
                style={{ width: `${progressMetrics.designProgressPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Floor-by-Floor Progress */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            BY FLOOR LEVEL
          </span>
          <h2 className="font-headline text-title-lg text-deep-navy">Floor-by-Floor Breakdown</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          {portalState.floorProgress.map((fl) => (
            <div
              key={fl.floorId}
              className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-body text-title-sm text-deep-navy">{fl.floorName}</h3>
                <span className="font-mono text-title-sm text-deep-navy tabular-nums shrink-0">
                  {fl.pmVerifiedPct}%
                </span>
              </div>
              <div className="w-full h-2 bg-light-surface-container-highest rounded-xs overflow-hidden">
                <div className="h-full bg-deep-navy" style={{ width: `${fl.pmVerifiedPct}%` }} />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] text-light-outline tabular-nums">
                <span>PM Verified: {fl.pmVerifiedPct}%</span>
                <span>Submitted: {fl.contractorSubmittedPct}%</span>
              </div>
              <p className="font-body text-body-sm text-charcoal">{fl.activeWork}</p>
              <span className="font-mono text-[10px] text-bronze-40">
                Verified by {fl.verifiedBy} · {fl.verifiedAt}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Construction Phase Matrix */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            SITE PREPARATION TO FINAL INSPECTION
          </span>
          <h2 className="font-headline text-title-lg text-deep-navy">
            Construction Phase Completion
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant font-mono text-[10px] uppercase text-bronze-40">
                <th className="py-2 pr-4">Phase</th>
                <th className="py-2 pr-4">Schedule</th>
                <th className="py-2 pr-4 text-right">Submitted</th>
                <th className="py-2 pr-4 text-right">PM Verified</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Site Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant font-body text-body-sm">
              {portalState.constructionPhases.map((phase) => (
                <tr key={phase.id} className="hover:bg-soft-stone">
                  <td className="py-2.5 pr-4 font-medium text-deep-navy whitespace-nowrap">
                    {phase.order}. {phase.phaseName}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-[11px] text-light-outline tabular-nums whitespace-nowrap">
                    {phase.plannedStart} → {phase.plannedEnd}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[12px] text-light-outline tabular-nums">
                    {phase.contractorSubmittedPct}%
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[12px] font-medium text-deep-navy tabular-nums">
                    {phase.pmVerifiedPct}%
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${
                        phase.status === 'Completed'
                          ? 'bg-success/10 border-success text-success'
                          : phase.status === 'Delayed'
                          ? 'bg-error/10 border-error text-error'
                          : phase.status === 'Ongoing'
                          ? 'bg-ivory-95 border-muted-bronze text-bronze-30'
                          : 'bg-soft-stone border-light-outline-variant text-light-outline'
                      }`}
                    >
                      {phase.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-charcoal">
                    <p>{phase.notes}</p>
                    {phase.delayReason && (
                      <p className="font-mono text-[11px] text-error mt-0.5">
                        Delay Note: {phase.delayReason}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Before / After Visual Comparison + Dated Verified Site Photos */}
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              DATED &amp; VERIFIED SITE PHOTOGRAPHS
            </span>
            <h2 className="font-headline text-title-lg text-deep-navy">
              Visual Site Progress &amp; Comparison
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => setSelectedFloorFilter('ALL')}
              className={`px-2.5 py-1 rounded-xs font-mono text-[10px] uppercase cursor-pointer ${
                selectedFloorFilter === 'ALL'
                  ? 'bg-deep-navy text-white'
                  : 'bg-soft-stone border border-light-outline-variant text-deep-navy'
              }`}
            >
              All Floors
            </button>
            {portalState.floorProgress.map((fl) => (
              <button
                key={fl.floorId}
                type="button"
                onClick={() => setSelectedFloorFilter(fl.floorId)}
                className={`px-2.5 py-1 rounded-xs font-mono text-[10px] uppercase cursor-pointer ${
                  selectedFloorFilter === fl.floorId
                    ? 'bg-deep-navy text-white'
                    : 'bg-soft-stone border border-light-outline-variant text-deep-navy'
                }`}
              >
                {fl.floorId}
              </button>
            ))}
          </div>
        </div>

        {activeCompare && (
          <div className="p-gutter-md bg-soft-stone border border-muted-bronze rounded-xs flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase text-bronze-30">
                STAGE COMPARISON · {activeCompare.before.capturedDate} VS{' '}
                {activeCompare.current.capturedDate}
              </span>
              <span className="font-mono text-[10px] uppercase text-success">
                Verified by {activeCompare.current.capturedBy}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="bg-white border border-light-outline-variant rounded-xs overflow-hidden">
                <ImageWithFallback
                  src={activeCompare.before.imageUrl}
                  alt={activeCompare.before.title}
                  className="w-full h-52 object-cover block"
                />
                <div className="p-gutter-sm">
                  <span className="font-mono text-[10px] uppercase text-light-outline">
                    EARLIER · {activeCompare.before.stage} ({activeCompare.before.capturedDate})
                  </span>
                  <p className="font-body text-body-sm font-medium text-deep-navy">
                    {activeCompare.before.title}
                  </p>
                </div>
              </div>
              <div className="bg-white border border-light-secondary rounded-xs overflow-hidden">
                <ImageWithFallback
                  src={activeCompare.current.imageUrl}
                  alt={activeCompare.current.title}
                  className="w-full h-52 object-cover block"
                />
                <div className="p-gutter-sm">
                  <span className="font-mono text-[10px] uppercase text-bronze-40">
                    LATEST · {activeCompare.current.stage} ({activeCompare.current.capturedDate})
                  </span>
                  <p className="font-body text-body-sm font-medium text-deep-navy">
                    {activeCompare.current.title}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {filteredPhotos.map((photo) => (
            <div
              key={photo.id}
              className="bg-soft-stone border border-light-outline-variant rounded-xs overflow-hidden flex flex-col"
            >
              <ImageWithFallback
                src={photo.imageUrl}
                alt={photo.title}
                className="w-full h-44 object-cover block"
              />
              <div className="p-gutter-sm flex-1 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-bronze-40 tabular-nums">
                    <span>{photo.capturedDate}</span>
                    <span>{photo.verifiedByPm ? 'PM Verified' : 'Submitted'}</span>
                  </div>
                  <h3 className="font-body text-body-sm font-medium text-deep-navy mt-1">
                    {photo.title}
                  </h3>
                  <p className="font-body text-[12px] text-light-outline mt-0.5">{photo.caption}</p>
                </div>
                {photo.beforePairId && (
                  <button
                    type="button"
                    onClick={() => setComparePhotoId(photo.id)}
                    className="w-full py-1 border border-light-outline-variant bg-white hover:border-light-secondary rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
                  >
                    Compare Earlier Stage
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

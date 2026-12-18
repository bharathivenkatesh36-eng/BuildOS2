import React, { useMemo, useState } from 'react';
import { CadCanvas2D } from '../../components/CadCanvas2D';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { formatPortalCurrency } from '../../services/customerPortalService';
import type { CustomerNavSection } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

interface CustomerDashboardProps {
  onNavigateSection: (section: CustomerNavSection) => void;
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({ onNavigateSection }) => {
  const {
    activeProject,
    model,
    portalState,
    authorizedDocuments,
    progressMetrics,
    safeBudget,
    pendingApprovalsCount,
    unreadMessagesCount,
    nextMilestone,
  } = useCustomerPortalData();

  const [previewMode, setPreviewMode] = useState<'3d' | '2d'>('3d');

  const primaryPm = portalState.staffContacts[0];
  const leadArch = portalState.staffContacts[1] || portalState.staffContacts[0];
  const latestSiteUpdate = portalState.siteUpdates[0];
  const recentDocs = authorizedDocuments.slice(0, 4);

  const upcomingActivities = useMemo(
    () =>
      portalState.constructionPhases
        .filter((p) => p.status === 'Ongoing' || p.status === 'Upcoming' || p.status === 'Delayed')
        .slice(0, 3),
    [portalState.constructionPhases]
  );

  const outstandingClientActions = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      meta: string;
      section: CustomerNavSection;
      cta: string;
      urgent?: boolean;
    }> = [];

    portalState.approvals
      .filter(
        (a) =>
          a.status === 'Submitted' ||
          a.status === 'Under Review' ||
          a.status === 'Clarification Required'
      )
      .forEach((a) => {
        items.push({
          id: a.id,
          title: `${a.requestCode}: ${a.title}`,
          meta: `Due ${a.deadlineDate} · ${a.revisionNumber}`,
          section: 'approvals',
          cta: 'Review & Decide',
          urgent: true,
        });
      });

    portalState.invoices
      .filter((inv) => inv.status === 'Due' || inv.status === 'Overdue')
      .forEach((inv) => {
        items.push({
          id: inv.id,
          title: `${inv.invoiceNumber}: ${inv.title}`,
          meta: `${formatPortalCurrency(inv.amount - inv.paidAmount, safeBudget.currency)} due ${inv.dueDate}`,
          section: 'budget-payments',
          cta: 'View Invoice',
          urgent: inv.status === 'Overdue',
        });
      });

    portalState.defects
      .filter((d) => d.status === 'Resolved')
      .forEach((d) => {
        items.push({
          id: d.id,
          title: `Confirm Snag Closure: ${d.ticketCode}`,
          meta: `${d.roomIdOrName} · Marked resolved`,
          section: 'defects',
          cta: 'Confirm Resolution',
        });
      });

    return items;
  }, [portalState.approvals, portalState.invoices, portalState.defects, safeBudget.currency]);

  const activityTimeline = useMemo(() => {
    const entries: Array<{ id: string; date: string; kind: string; title: string; detail: string }> =
      [];

    portalState.siteUpdates.slice(0, 2).forEach((su) => {
      entries.push({
        id: `act-${su.id}`,
        date: su.date,
        kind: su.verifiedByPm ? 'PM Site Update' : 'Site Note',
        title: su.title,
        detail: `${su.floorName} · ${su.authorName}`,
      });
    });

    portalState.approvals.slice(0, 2).forEach((a) => {
      const lastAudit = a.auditHistory[a.auditHistory.length - 1];
      entries.push({
        id: `act-${a.id}`,
        date: lastAudit?.timestamp.slice(0, 10) || a.submittedDate,
        kind: `Approval · ${a.status}`,
        title: a.title,
        detail: `${a.requestCode} · ${a.revisionNumber}`,
      });
    });

    authorizedDocuments.slice(0, 2).forEach((d) => {
      entries.push({
        id: `act-${d.id}`,
        date: d.issuedDate,
        kind: `Document · ${d.status}`,
        title: d.title,
        detail: `${d.docCode} · ${d.revision}`,
      });
    });

    return entries.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }, [portalState.siteUpdates, portalState.approvals, authorizedDocuments]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Executive Project Header Banner */}
      <section className="bg-deep-navy text-warm-ivory border border-navy-20 border-t-2 border-t-muted-bronze rounded-xs overflow-hidden">
        <div className="grid grid-cols-1 xl:grid-cols-12">
          <div className="xl:col-span-7 p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div>
              <div className="flex flex-wrap items-center gap-gutter-sm mb-2.5">
                <span className="w-4 h-px bg-muted-bronze shrink-0" />
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 bg-navy-20 border border-muted-bronze/60 text-bronze-80 rounded-xs">
                  {activeProject.revision} · CLIENT EDITION
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 bg-navy-20/80 border border-navy-20 text-warm-ivory/85 rounded-xs">
                  {portalState.isDemoMode ? 'DEMO PROJECT RECORD' : 'LIVE PROJECT RECORD'}
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-white text-balance">
                {activeProject.name}
              </h1>
              <p className="font-body text-body-md text-warm-ivory/85 mt-1.5">
                {portalState.projectAddress} · Active Phase:{' '}
                <strong className="text-white font-medium">{portalState.currentConstructionStage}</strong>
              </p>
            </div>

            {/* Honest Separation: Design vs PM-Verified Physical Construction vs Contractor Claim */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm pt-gutter-md border-t border-navy-20">
              <div className="p-gutter-sm bg-navy-20/75 border border-navy-20 rounded-xs">
                <span className="font-label text-label-sm uppercase text-bronze-80 block">
                  PM-Verified Construction
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="font-mono text-title-lg text-white tabular-nums">
                    {progressMetrics.pmVerifiedConstructionPct}%
                  </span>
                  <span className="font-mono text-[10px] text-warm-ivory/70 tabular-nums">
                    Claimed: {progressMetrics.contractorSubmittedConstructionPct}%
                  </span>
                </div>
                <span className="font-body text-[12px] text-warm-ivory/75 block mt-0.5">
                  Verified physical work
                </span>
              </div>

              <div className="p-gutter-sm bg-navy-20/75 border border-navy-20 rounded-xs">
                <span className="font-label text-label-sm uppercase text-bronze-80 block">
                  Design Readiness
                </span>
                <span className="font-mono text-title-lg text-white tabular-nums block mt-0.5">
                  {progressMetrics.designProgressPct}%
                </span>
                <span className="font-body text-[12px] text-warm-ivory/75 block mt-0.5">
                  Separate from site build
                </span>
              </div>

              <div className="p-gutter-sm bg-navy-20/75 border border-muted-bronze/60 rounded-xs">
                <span className="font-label text-label-sm uppercase text-bronze-80 block">
                  Next Target Milestone
                </span>
                <span className="font-body text-title-sm text-white block mt-0.5 truncate">
                  {nextMilestone?.title || 'Scheduled Milestone'}
                </span>
                <span className="font-mono text-[11px] text-bronze-80 tabular-nums block mt-0.5">
                  Target: {nextMilestone?.plannedDate || portalState.targetCompletionDate}
                </span>
              </div>
            </div>
          </div>

          {/* Live Interactive Building Mini-Preview (3D or 2D) */}
          <div className="xl:col-span-5 bg-navy-10 border-t xl:border-t-0 xl:border-l border-navy-20 flex flex-col">
            <div className="px-gutter-md py-2 border-b border-navy-20 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-80">
                CANONICAL MODEL · {model.floors.length} FLOORS
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode('3d')}
                  className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase cursor-pointer transition-colors ${
                    previewMode === '3d'
                      ? 'bg-muted-bronze text-deep-navy font-semibold'
                      : 'text-warm-ivory hover:bg-navy-20'
                  }`}
                >
                  3D
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('2d')}
                  className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase cursor-pointer transition-colors ${
                    previewMode === '2d'
                      ? 'bg-muted-bronze text-deep-navy font-semibold'
                      : 'text-warm-ivory hover:bg-navy-20'
                  }`}
                >
                  2D Plan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('my-building')}
                  className="ml-1 px-2 py-0.5 border border-bronze-80/50 text-bronze-80 hover:bg-navy-20 rounded-xs font-mono text-[10px] uppercase cursor-pointer transition-colors"
                >
                  Expand
                </button>
              </div>
            </div>
            <div className="relative h-64 xl:h-full min-h-[250px] bg-soft-stone">
              {previewMode === '3d' ? (
                <ThreeBIMViewport compact readOnly lightingPreset="afternoon" />
              ) : (
                <CadCanvas2D compact readOnly />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Action Counters & Primary Contacts */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigateSection('approvals')}
          className="text-left p-gutter-md bg-white border border-light-outline-variant hover:border-muted-bronze hover:-translate-y-0.5 rounded-xs cursor-pointer transition-all duration-200 group"
        >
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Pending Approvals
          </span>
          <span className="font-mono text-headline-sm text-deep-navy tabular-nums block mt-1 group-hover:text-bronze-30 transition-colors">
            {pendingApprovalsCount}
          </span>
          <span className="font-body text-body-sm text-charcoal/70 block mt-0.5">
            {pendingApprovalsCount === 0
              ? 'All submitted decisions recorded'
              : 'Items awaiting your explicit confirmation'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('messages')}
          className="text-left p-gutter-md bg-white border border-light-outline-variant hover:border-muted-bronze hover:-translate-y-0.5 rounded-xs cursor-pointer transition-all duration-200 group"
        >
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Unread Messages
          </span>
          <span className="font-mono text-headline-sm text-deep-navy tabular-nums block mt-1 group-hover:text-bronze-30 transition-colors">
            {unreadMessagesCount}
          </span>
          <span className="font-body text-body-sm text-charcoal/70 block mt-0.5">
            Direct messages from project team
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('budget-payments')}
          className="text-left p-gutter-md bg-white border border-light-outline-variant hover:border-muted-bronze hover:-translate-y-0.5 rounded-xs cursor-pointer transition-all duration-200 group"
        >
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            Revised Contract Value
          </span>
          <span className="font-mono text-headline-sm text-deep-navy tabular-nums block mt-1 group-hover:text-bronze-30 transition-colors">
            {formatPortalCurrency(safeBudget.revisedContractValue, safeBudget.currency)}
          </span>
          <span className="font-body text-body-sm text-charcoal/70 tabular-nums block mt-0.5">
            Balance remaining: {formatPortalCurrency(safeBudget.remainingBalance, safeBudget.currency)}
          </span>
        </button>

        <div className="p-gutter-md bg-ivory-95/50 border border-light-outline-variant rounded-xs flex items-center gap-gutter-sm">
          <ImageWithFallback
            src={primaryPm?.avatarUrl || leadArch?.avatarUrl}
            alt={primaryPm?.name || 'Project Manager'}
            className="w-11 h-11 rounded-full object-cover border border-muted-bronze/60 shrink-0"
          />
          <div className="min-w-0">
            <span className="font-label text-[10px] uppercase text-bronze-40 block">
              PM &amp; Lead Architect
            </span>
            <p className="font-body text-body-sm font-medium text-deep-navy truncate">
              {primaryPm?.name}
            </p>
            <p className="font-body text-[12px] text-charcoal/70 truncate">
              {leadArch?.name}
            </p>
          </div>
        </div>
      </section>

      {/* Outstanding Client Actions + Latest Verified Site Update */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                Action Required
              </span>
              <h2 className="font-headline text-title-lg text-deep-navy">
                Outstanding Client Actions
              </h2>
            </div>
            <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
              {outstandingClientActions.length} OPEN
            </span>
          </div>

          {outstandingClientActions.length === 0 ? (
            <div className="py-gutter-md text-body-sm text-light-outline">
              No pending approvals, overdue invoices, or unconfirmed snag closures at this moment.
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {outstandingClientActions.map((item) => (
                <div
                  key={item.id}
                  className="py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0">
                    <p className="font-body text-body-sm font-medium text-deep-navy">
                      {item.title}
                    </p>
                    <p className="font-mono text-[11px] text-light-outline tabular-nums">
                      {item.meta}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateSection(item.section)}
                    className={`px-gutter-sm py-1 rounded-xs font-label text-[11px] uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                      item.urgent
                        ? 'bg-deep-navy text-white hover:bg-navy-20'
                        : 'border border-light-outline-variant text-deep-navy hover:border-light-secondary'
                    }`}
                  >
                    {item.cta}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                Site Journal
              </span>
              <h2 className="font-headline text-title-lg text-deep-navy">
                Latest Verified Site Update
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('site-updates')}
              className="font-mono text-[11px] uppercase text-bronze-40 hover:underline cursor-pointer"
            >
              View All Updates
            </button>
          </div>

          {latestSiteUpdate ? (
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-title-sm text-deep-navy">
                  {latestSiteUpdate.title}
                </span>
                <span className="font-mono text-[10px] uppercase px-2 py-0.5 bg-ivory-95 border border-muted-bronze text-bronze-30 rounded-xs">
                  {latestSiteUpdate.verifiedByPm ? 'PM Verified' : 'Site Entry'} · {latestSiteUpdate.date}
                </span>
              </div>
              <p className="font-body text-body-sm text-charcoal text-pretty">
                {latestSiteUpdate.observations}
              </p>
              <div className="text-body-sm text-light-outline">
                <span className="font-mono text-[10px] uppercase text-bronze-40 block mb-1">
                  Upcoming Construction Activities
                </span>
                <ul className="list-disc pl-4 space-y-0.5">
                  {latestSiteUpdate.upcomingWork.slice(0, 3).map((work, i) => (
                    <li key={i}>{work}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="font-body text-body-sm text-light-outline">No site updates logged yet.</p>
          )}
        </div>
      </section>

      {/* Upcoming Schedule Phases, Recent Authorized Documents & Activity Timeline */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-4 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h2 className="font-headline text-title-lg text-deep-navy">Upcoming Activities</h2>
            <button
              type="button"
              onClick={() => onNavigateSection('progress')}
              className="font-mono text-[10px] uppercase text-bronze-40 hover:underline cursor-pointer"
            >
              Progress
            </button>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {upcomingActivities.map((phase) => (
              <div key={phase.id} className="py-gutter-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm font-medium text-deep-navy">
                    {phase.phaseName}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-bronze-40 tabular-nums">
                    {phase.status}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-light-outline tabular-nums">
                  {phase.plannedStart} → {phase.plannedEnd} · {phase.pmVerifiedPct}% PM verified
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h2 className="font-headline text-title-lg text-deep-navy">Recent Documents</h2>
            <button
              type="button"
              onClick={() => onNavigateSection('documents')}
              className="font-mono text-[10px] uppercase text-bronze-40 hover:underline cursor-pointer"
            >
              All Files
            </button>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {recentDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => onNavigateSection('documents')}
                className="w-full py-gutter-xs text-left hover:text-bronze-40 cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-body text-body-sm text-deep-navy truncate">{doc.title}</p>
                  <p className="font-mono text-[10px] text-light-outline">
                    {doc.docCode} · {doc.revision} · {doc.status}
                  </p>
                </div>
                <span className="font-mono text-[10px] text-bronze-40 shrink-0 tabular-nums">
                  {doc.issuedDate}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
            <h2 className="font-headline text-title-lg text-deep-navy">Project Activity Feed</h2>
            <span className="font-mono text-[10px] uppercase text-light-outline">Chronological</span>
          </div>
          <div className="divide-y divide-light-outline-variant">
            {activityTimeline.map((evt) => (
              <div key={evt.id} className="py-gutter-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-bronze-40">{evt.kind}</span>
                  <span className="font-mono text-[10px] text-light-outline tabular-nums">
                    {evt.date}
                  </span>
                </div>
                <p className="font-body text-body-sm text-deep-navy truncate">{evt.title}</p>
                <p className="font-body text-[12px] text-light-outline truncate">{evt.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

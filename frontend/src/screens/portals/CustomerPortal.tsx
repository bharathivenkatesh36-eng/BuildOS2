import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { useBuildOS } from '../../context/BuildOSContext';
import type { CustomerNavSection } from '../../types/customerPortal';
import { ApprovalCenter } from '../../workspaces/customer-portal/ApprovalCenter';
import { ChangeRequestCenter } from '../../workspaces/customer-portal/ChangeRequestCenter';
import { ConstructionProgress } from '../../workspaces/customer-portal/ConstructionProgress';
import { CustomerBudget } from '../../workspaces/customer-portal/CustomerBudget';
import { CustomerBuildingViewer } from '../../workspaces/customer-portal/CustomerBuildingViewer';
import { CustomerDashboard } from '../../workspaces/customer-portal/CustomerDashboard';
import { CustomerMessages } from '../../workspaces/customer-portal/CustomerMessages';
import { CustomerPortalShell } from '../../workspaces/customer-portal/CustomerPortalShell';
import { CustomerSettings } from '../../workspaces/customer-portal/CustomerSettings';
import { DefectManagement } from '../../workspaces/customer-portal/DefectManagement';
import { DesignSelectionCenter } from '../../workspaces/customer-portal/DesignSelectionCenter';
import { DocumentCenter } from '../../workspaces/customer-portal/DocumentCenter';
import { HandoverCenter } from '../../workspaces/customer-portal/HandoverCenter';
import { ProjectTimeline } from '../../workspaces/customer-portal/ProjectTimeline';
import { SiteUpdates } from '../../workspaces/customer-portal/SiteUpdates';

export const CustomerPortal: React.FC = () => {
  const { clientReviewLink, clearClientReviewLink } = useBuildOS();
  const [activeSection, setActiveSection] = useState<CustomerNavSection>('dashboard');

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <CustomerDashboard onNavigateSection={setActiveSection} />;
      case 'my-building':
        return <CustomerBuildingViewer onNavigateSection={setActiveSection} />;
      case 'progress':
        return <ConstructionProgress />;
      case 'design-selections':
        return <DesignSelectionCenter />;
      case 'approvals':
        return <ApprovalCenter />;
      case 'change-requests':
        return <ChangeRequestCenter />;
      case 'budget-payments':
        return <CustomerBudget />;
      case 'timeline':
        return <ProjectTimeline onNavigateSection={setActiveSection} />;
      case 'documents':
        return <DocumentCenter />;
      case 'messages':
        return <CustomerMessages />;
      case 'site-updates':
        return <SiteUpdates />;
      case 'defects':
        return <DefectManagement />;
      case 'handover':
        return <HandoverCenter onNavigateSection={setActiveSection} />;
      case 'settings':
        return <CustomerSettings />;
      default:
        return <CustomerDashboard onNavigateSection={setActiveSection} />;
    }
  };

  return (
    <AppShell>
      {clientReviewLink && (
        <div className="bg-deep-navy text-warm-ivory border-b border-muted-bronze px-gutter-md py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-2 py-0.5 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase font-semibold">
              Shared Client Review Link
            </span>
            <span className="font-body text-body-sm font-medium text-white">
              {clientReviewLink.projectName}
            </span>
            <span className="font-mono text-[11px] text-bronze-80">
              · {clientReviewLink.label} · {clientReviewLink.location} · {clientReviewLink.revision} ·{' '}
              {clientReviewLink.clashFreePct}% Clash-Free ({clientReviewLink.statusLabel})
            </span>
          </div>
          <button
            type="button"
            onClick={clearClientReviewLink}
            className="px-2.5 py-1 border border-warm-ivory/30 hover:border-muted-bronze rounded-xs font-label text-[10px] uppercase text-warm-ivory hover:text-white cursor-pointer"
          >
            Exit Shared Preview
          </button>
        </div>
      )}
      <CustomerPortalShell activeSection={activeSection} onSelectSection={setActiveSection}>
        {renderSection()}
      </CustomerPortalShell>
    </AppShell>
  );
};

import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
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
    <AppShell fullBleed>
      <CustomerPortalShell activeSection={activeSection} onSelectSection={setActiveSection}>
        {renderSection()}
      </CustomerPortalShell>
    </AppShell>
  );
};

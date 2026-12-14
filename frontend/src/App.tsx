/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ScreenDirectorySwitcher } from './components/PublicChrome';
import { BuildOSProvider, useBuildOS } from './context/BuildOSContext';
import { EnterpriseAdmin } from './screens/admin/EnterpriseAdmin';
import { OrgSettingsScreen } from './screens/admin/OrgSettingsScreen';
import {
  CreateAccountScreen,
  PasswordRecoveryScreen,
  SignInScreen,
} from './screens/auth/AuthScreens';
import { CreateProjectScreen } from './screens/auth/CreateProjectScreen';
import { OnboardingScreen } from './screens/auth/OnboardingScreen';
import { CampusEdition } from './screens/portals/CampusEdition';
import { ComponentMarketplace } from './screens/portals/ComponentMarketplace';
import { CustomerPortal } from './screens/portals/CustomerPortal';
import { ContactDemo } from './screens/public/ContactDemo';
import { LandingPage } from './screens/public/LandingPage';
import { ProductShowcase } from './screens/public/ProductShowcase';
import { PublicEditorial } from './screens/public/PublicEditorial';
import { AIAssistantScreen } from './screens/workspace/AIAssistantScreen';
import { ClashDetectionWorkspace } from './screens/workspace/ClashDetectionWorkspace';
import { CollaborationCenter } from './screens/workspace/CollaborationCenter';
import { ComponentLibrary } from './screens/workspace/ComponentLibrary';
import { DesignStudio2D } from './screens/workspace/DesignStudio2D';
import { DrawingImportCenter } from './screens/workspace/DrawingImportCenter';
import { EngineeringWorkspace } from './screens/workspace/EngineeringWorkspace';
import { MainDashboard } from './screens/workspace/MainDashboard';
import { ProjectOverviewScreen } from './screens/workspace/ProjectOverviewScreen';
import { ProjectReports } from './screens/workspace/ProjectReports';
import { QuantityCostEstimation } from './screens/workspace/QuantityCostEstimation';
import { VersionControlCenter } from './screens/workspace/VersionControlCenter';
import { Workspace3D } from './screens/workspace/Workspace3D';

const BuildOSRouter: React.FC = () => {
  const { route } = useBuildOS();

  const renderScreen = () => {
    switch (route) {
      case 'landing':
        return <LandingPage />;
      case 'editorial':
        return <PublicEditorial />;
      case 'showcase':
        return <ProductShowcase />;
      case 'contact':
        return <ContactDemo />;
      case 'signin':
        return <SignInScreen />;
      case 'create-account':
        return <CreateAccountScreen />;
      case 'password-recovery':
        return <PasswordRecoveryScreen />;
      case 'onboarding':
        return <OnboardingScreen />;
      case 'dashboard':
        return <MainDashboard />;
      case 'create-project':
        return <CreateProjectScreen />;
      case 'project-overview':
        return <ProjectOverviewScreen />;
      case 'studio-2d':
        return <DesignStudio2D />;
      case 'component-library':
        return <ComponentLibrary />;
      case 'workspace-3d':
        return <Workspace3D />;
      case 'drawing-import':
        return <DrawingImportCenter />;
      case 'engineering':
      case 'application-workspace':
        return <EngineeringWorkspace />;
      case 'collaboration':
        return <CollaborationCenter />;
      case 'clash-detection':
        return <ClashDetectionWorkspace />;
      case 'ai-assistant':
        return <AIAssistantScreen />;
      case 'version-control':
        return <VersionControlCenter />;
      case 'cost-estimation':
        return <QuantityCostEstimation />;
      case 'project-reports':
        return <ProjectReports />;
      case 'customer-portal':
        return <CustomerPortal />;
      case 'org-settings':
        return <OrgSettingsScreen />;
      case 'marketplace':
        return <ComponentMarketplace />;
      case 'campus':
        return <CampusEdition />;
      case 'enterprise-admin':
        return <EnterpriseAdmin />;
      default:
        return <LandingPage />;
    }
  };

  return (
    <>
      {renderScreen()}
      <ScreenDirectorySwitcher />
    </>
  );
};

export default function App() {
  return (
    <BuildOSProvider>
      <BuildOSRouter />
    </BuildOSProvider>
  );
}

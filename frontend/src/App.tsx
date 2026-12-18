/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScreenDirectorySwitcher } from './components/PublicChrome';
import { BuildOSProvider, useBuildOS } from './context/BuildOSContext';
import { LandingPage } from './screens/public/LandingPage';

const PublicEditorial = lazy(() =>
  import('./screens/public/PublicEditorial').then((m) => ({ default: m.PublicEditorial }))
);
const ProductShowcase = lazy(() =>
  import('./screens/public/ProductShowcase').then((m) => ({ default: m.ProductShowcase }))
);
const ContactDemo = lazy(() =>
  import('./screens/public/ContactDemo').then((m) => ({ default: m.ContactDemo }))
);
const SignInScreen = lazy(() =>
  import('./screens/auth/AuthScreens').then((m) => ({ default: m.SignInScreen }))
);
const CreateAccountScreen = lazy(() =>
  import('./screens/auth/AuthScreens').then((m) => ({ default: m.CreateAccountScreen }))
);
const PasswordRecoveryScreen = lazy(() =>
  import('./screens/auth/AuthScreens').then((m) => ({ default: m.PasswordRecoveryScreen }))
);
const CreateProjectScreen = lazy(() =>
  import('./screens/auth/CreateProjectScreen').then((m) => ({ default: m.CreateProjectScreen }))
);
const OnboardingScreen = lazy(() =>
  import('./screens/auth/OnboardingScreen').then((m) => ({ default: m.OnboardingScreen }))
);
const MainDashboard = lazy(() =>
  import('./screens/workspace/MainDashboard').then((m) => ({ default: m.MainDashboard }))
);
const ProjectOverviewScreen = lazy(() =>
  import('./screens/workspace/ProjectOverviewScreen').then((m) => ({
    default: m.ProjectOverviewScreen,
  }))
);
const DesignStudio2D = lazy(() =>
  import('./screens/workspace/DesignStudio2D').then((m) => ({ default: m.DesignStudio2D }))
);
const ComponentLibrary = lazy(() =>
  import('./screens/workspace/ComponentLibrary').then((m) => ({ default: m.ComponentLibrary }))
);
const Workspace3D = lazy(() =>
  import('./screens/workspace/Workspace3D').then((m) => ({ default: m.Workspace3D }))
);
const DrawingImportCenter = lazy(() =>
  import('./screens/workspace/DrawingImportCenter').then((m) => ({
    default: m.DrawingImportCenter,
  }))
);
const EngineeringWorkspace = lazy(() =>
  import('./screens/workspace/EngineeringWorkspace').then((m) => ({
    default: m.EngineeringWorkspace,
  }))
);
const CollaborationCenter = lazy(() =>
  import('./screens/workspace/CollaborationCenter').then((m) => ({
    default: m.CollaborationCenter,
  }))
);
const ClashDetectionWorkspace = lazy(() =>
  import('./screens/workspace/ClashDetectionWorkspace').then((m) => ({
    default: m.ClashDetectionWorkspace,
  }))
);
const AIAssistantScreen = lazy(() =>
  import('./screens/workspace/AIAssistantScreen').then((m) => ({ default: m.AIAssistantScreen }))
);
const VersionControlCenter = lazy(() =>
  import('./screens/workspace/VersionControlCenter').then((m) => ({
    default: m.VersionControlCenter,
  }))
);
const QuantityCostEstimation = lazy(() =>
  import('./screens/workspace/QuantityCostEstimation').then((m) => ({
    default: m.QuantityCostEstimation,
  }))
);
const ProjectReports = lazy(() =>
  import('./screens/workspace/ProjectReports').then((m) => ({ default: m.ProjectReports }))
);
const CustomerPortal = lazy(() =>
  import('./screens/portals/CustomerPortal').then((m) => ({ default: m.CustomerPortal }))
);
const OrgSettingsScreen = lazy(() =>
  import('./screens/admin/OrgSettingsScreen').then((m) => ({ default: m.OrgSettingsScreen }))
);

const WorkspaceFallback: React.FC = () => (
  <div className="min-h-screen bg-soft-stone text-deep-navy flex items-center justify-center p-gutter-lg">
    <div className="flex flex-col items-center gap-gutter-sm">
      <div className="w-8 h-8 border-2 border-deep-navy border-t-muted-bronze rounded-full animate-spin" />
      <span className="font-mono text-mono-sm uppercase tracking-wider text-charcoal/70">
        Loading BuildOS Module...
      </span>
    </div>
  </div>
);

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
      default:
        return <LandingPage />;
    }
  };

  return (
    <Suspense fallback={<WorkspaceFallback />}>
      {renderScreen()}
      <ScreenDirectorySwitcher />
    </Suspense>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <BuildOSProvider>
        <BuildOSRouter />
      </BuildOSProvider>
    </ErrorBoundary>
  );
}

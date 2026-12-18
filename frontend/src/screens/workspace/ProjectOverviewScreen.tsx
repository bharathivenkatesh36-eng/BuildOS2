import React from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { ROLE_PERMISSIONS } from '../../data/part2Data';
import { ScreenRoute } from '../../types/buildos';

const WORKSPACE_LAUNCHERS: {
  route: ScreenRoute;
  group: string;
  title: string;
  desc: string;
  icon: string;
}[] = [
  {
    route: 'studio-2d',
    group: 'Building Design',
    title: '2D Design Studio',
    desc: 'Vector floor plans, dimensioning & parametric wall assemblies.',
    icon: 'straighten',
  },
  {
    route: 'component-library',
    group: 'Building Design',
    title: 'Component Library',
    desc: 'Standardized doors, structural profiles & MEP fixtures.',
    icon: 'category',
  },
  {
    route: 'workspace-3d',
    group: 'Building Design',
    title: '3D Building Workspace',
    desc: 'Interactive WebGL & photorealistic architectural views.',
    icon: 'view_in_ar',
  },
  {
    route: 'drawing-import',
    group: 'Building Design',
    title: 'Blueprint & CAD Import',
    desc: 'DWG, IFC & PDF parsing into canonical BIM geometry.',
    icon: 'upload_file',
  },
  {
    route: 'engineering',
    group: 'Engineering & AI',
    title: 'Engineering Workspace',
    desc: 'Six discipline layers with edit permissions & sign-offs.',
    icon: 'engineering',
  },
  {
    route: 'clash-detection',
    group: 'Engineering & AI',
    title: 'Clash Detection Center',
    desc: 'Multi-storey conflict pins, tolerance checks & assignments.',
    icon: 'warning',
  },
  {
    route: 'collaboration',
    group: 'Engineering & AI',
    title: 'Collaboration Center',
    desc: 'Change requests, element threads & live team presence.',
    icon: 'forum',
  },
  {
    route: 'ai-assistant',
    group: 'Intelligence & Control',
    title: 'AI Building Assistant',
    desc: 'Ask engineering & code questions grounded in the BIM model.',
    icon: 'auto_awesome',
  },
  {
    route: 'version-control',
    group: 'Intelligence & Control',
    title: 'Version Control Center',
    desc: 'Design branches, snapshots & side-by-side model diffs.',
    icon: 'history',
  },
  {
    route: 'cost-estimation',
    group: 'Management & Client',
    title: 'Quantity & Cost Estimation',
    desc: 'Live material takeoffs, labour budgets & floor breakdowns.',
    icon: 'calculate',
  },
  {
    route: 'project-reports',
    group: 'Management & Client',
    title: 'Project Reports',
    desc: '8-section executive PDF & CSV coordination deliverable.',
    icon: 'description',
  },
  {
    route: 'customer-portal',
    group: 'Management & Client',
    title: 'Customer Portal',
    desc: 'Client-friendly 3D walkthrough, updates & sign-off.',
    icon: 'home',
  },
];

export const ProjectOverviewScreen: React.FC = () => {
  const {
    activeProject,
    activeRole,
    navigate,
    elements,
    unifiedClashes,
    imports,
  } = useBuildOS();

  const allowedRoutes = ROLE_PERMISSIONS[activeRole].allowedRoutes;
  const availableLaunchers = WORKSPACE_LAUNCHERS.filter((w) =>
    allowedRoutes.includes(w.route)
  );
  const openClashes = unifiedClashes.filter((c) => c.status !== 'Resolved').length;

  return (
    <AppShell>
      <div className="max-w-[1360px] mx-auto px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
        {/* Project Hero Header */}
        <section className="bg-deep-navy text-white border border-navy-20 border-t-2 border-t-muted-bronze rounded-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-gutter-xl flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="px-2 py-0.5 bg-muted-bronze text-deep-navy font-mono text-mono-sm uppercase rounded-xs">
                  {activeProject.id}
                </span>
                <span className="px-2 py-0.5 border border-bronze-80/40 text-bronze-80 font-mono text-mono-sm uppercase rounded-xs">
                  {activeProject.revision}
                </span>
                <span className="px-2 py-0.5 bg-success/20 text-white border border-success font-mono text-mono-sm uppercase rounded-xs">
                  {activeProject.status}
                </span>
              </div>
              <h1 className="font-headline text-headline-lg text-white">
                {activeProject.name}
              </h1>
              <p className="font-body text-body-md text-warm-ivory/85">
                {activeProject.type} · {activeProject.location} · {activeProject.floors} Storeys ·{' '}
                {activeProject.areaSqFt.toLocaleString()} sq ft ({activeProject.units})
              </p>
            </div>

            <div className="flex flex-wrap gap-gutter-sm">
              {allowedRoutes.includes('workspace-3d') && (
                <button
                  type="button"
                  onClick={() => navigate('workspace-3d')}
                  className="px-gutter-md py-gutter-sm bg-muted-bronze text-deep-navy rounded-xs font-label text-label-sm uppercase hover:bg-bronze-80 cursor-pointer"
                >
                  Open 3D Workspace
                </button>
              )}
              {allowedRoutes.includes('studio-2d') && (
                <button
                  type="button"
                  onClick={() => navigate('studio-2d')}
                  className="px-gutter-md py-gutter-sm border border-warm-ivory/40 text-white rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer"
                >
                  Open 2D Studio
                </button>
              )}
              {allowedRoutes.includes('clash-detection') && (
                <button
                  type="button"
                  onClick={() => navigate('clash-detection')}
                  className="px-gutter-md py-gutter-sm border border-warm-ivory/40 text-warm-ivory rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer"
                >
                  Review Clashes ({openClashes})
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[240px] relative border-t lg:border-t-0 lg:border-l border-navy-20">
            <ImageWithFallback
              src={activeProject.image}
              alt={activeProject.name}
              className="w-full h-full object-cover"
              fallbackLabel={activeProject.name}
            />
          </div>
        </section>

        {/* Empty Project Onboarding Banner (when newly created without imports) */}
        {activeProject.isEmptyModel && (
          <EmptyStatePanel
            icon="architecture"
            title="Start Your Canonical Building Model"
            description="This newly created project has no imported blueprints or 3D geometry yet. Import an existing CAD/PDF sheet or launch the 2D Design Studio to begin drafting."
            actionLabel="Import Blueprints & CAD"
            onAction={() => navigate('drawing-import')}
            secondaryLabel="Open 2D Design Studio"
            onSecondary={() => navigate('studio-2d')}
          />
        )}

        {/* Project KPI Metrics */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {[
            { label: 'Model Elements', value: elements.length.toString(), sub: '6 Disciplines Tracked' },
            { label: 'Open Clashes', value: openClashes.toString(), sub: `${activeProject.clashFreePct}% Model Health` },
            { label: 'Imported Sheets', value: imports.length.toString(), sub: 'DWG · IFC · PDF' },
            { label: 'Active Role', value: activeRole, sub: 'Permissions Enforced' },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white border border-light-outline-variant hover:border-muted-bronze/70 rounded-xs p-gutter-md flex flex-col gap-1 transition-colors"
            >
              <span className="font-mono text-mono-sm uppercase text-bronze-40">
                {kpi.label}
              </span>
              <span className="font-headline text-headline-md text-deep-navy truncate">
                {kpi.value}
              </span>
              <span className="font-body text-body-sm text-light-outline">{kpi.sub}</span>
            </div>
          ))}
        </section>

        {/* Connected Project Workspaces Grid */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <span className="font-mono text-mono-sm uppercase text-bronze-40">
                PROJECT-LEVEL WORKSPACES
              </span>
              <h2 className="font-headline text-headline-md text-deep-navy">
                Connected Design, Engineering &amp; Delivery Modules
              </h2>
            </div>
            <span className="font-mono text-mono-sm text-light-outline">
              {availableLaunchers.length} MODULES AVAILABLE FOR {activeRole.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {availableLaunchers.map((w) => (
              <button
                key={w.route}
                type="button"
                onClick={() => navigate(w.route)}
                className="text-left bg-white border border-light-outline-variant rounded-xs p-gutter-lg hover:border-muted-bronze hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-gutter-md cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="w-10 h-10 rounded-xs bg-soft-stone border border-light-outline-variant flex items-center justify-center text-deep-navy group-hover:bg-deep-navy group-hover:text-bronze-80 transition-colors">
                    <span className="material-symbols-outlined text-[20px]">{w.icon}</span>
                  </div>
                  <span className="font-mono text-[10px] uppercase text-bronze-40">
                    {w.group}
                  </span>
                </div>
                <div>
                  <h3 className="font-headline text-headline-sm text-deep-navy group-hover:text-bronze-40 transition-colors">
                    {w.title}
                  </h3>
                  <p className="font-body text-body-sm text-charcoal/80 mt-1">{w.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};

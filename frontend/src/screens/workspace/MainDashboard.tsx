import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
import { ScreenRoute } from '../../types/buildos';

export const MainDashboard: React.FC = () => {
  const {
    navigate,
    user,
    activeOrg,
    projects,
    activeProjectId,
    setActiveProjectId,
    unifiedClashes,
  } = useBuildOS();

  const [searchQuery, setSearchQuery] = useState('');

  const openClashesCount = unifiedClashes.filter((c) => c.status !== 'Resolved').length;

  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.type.toLowerCase().includes(q) ||
      p.revision.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q)
    );
  });

  const handleOpenProject = (id: string, target: ScreenRoute = 'project-overview') => {
    setActiveProjectId(id);
    navigate(target);
  };

  return (
    <AppShell>
      <div className="p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-xl max-w-[1440px] mx-auto w-full">
        {/* Header & Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md pb-gutter-lg border-b border-light-outline-variant/80">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-4 h-px bg-bronze-40 shrink-0" />
              <span className="font-label text-label-md uppercase text-bronze-30">
                STUDIO OVERVIEW · {activeOrg.toUpperCase()}
              </span>
            </div>
            <h1 className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface">
              Good Morning, {user.name.split(' ')[0]}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('drawing-import')}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm bg-light-surface-container-lowest text-light-on-surface rounded-sm border border-light-outline-variant hover:border-light-primary font-label text-label-md uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">upload_file</span>
              <span>Import Blueprint</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('create-project')}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_box</span>
              <span className="font-label text-label-lg uppercase">Create New Project</span>
            </button>
          </div>
        </div>

        {/* 4 Compact Engineering KPI Cards */}
        <section
          aria-label="Key project metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
        >
          {[
            {
              label: 'Total Projects',
              icon: 'domain',
              val: String(projects.length + 10),
              sub: 'ALL TIME',
              subColor: 'text-light-outline',
            },
            {
              label: 'Active Projects',
              icon: 'layers',
              val: String(projects.filter((p) => p.status === 'Active').length + 6),
              sub: 'IN PROGRESS',
              subColor: 'text-success',
            },
            {
              label: 'Open Clashes & Reviews',
              icon: 'fact_check',
              val: String(openClashesCount),
              sub: 'ACTION NEEDED',
              subColor: 'text-warning',
            },
            {
              label: 'Team Members',
              icon: 'group',
              val: '24',
              sub: '6 DISCIPLINES',
              subColor: 'text-light-outline',
            },
          ].map((kpi) => (
            <article
              key={kpi.label}
              className="bg-light-surface-container-lowest border border-light-outline-variant/80 hover:border-muted-bronze hover:-translate-y-0.5 rounded-xs p-gutter-lg flex flex-col justify-between gap-gutter-sm transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md uppercase text-light-outline">
                  {kpi.label}
                </span>
                <span className="material-symbols-outlined text-[18px] text-bronze-40">
                  {kpi.icon}
                </span>
              </div>
              <div className="flex items-center justify-between pt-gutter-xs border-t border-light-outline-variant/50">
                <span className="font-headline font-medium tracking-tight text-headline-lg-mobile lg:text-headline-lg text-light-on-surface tabular-nums">
                  {kpi.val}
                </span>
                <span className={`font-mono text-mono-sm ${kpi.subColor}`}>{kpi.sub}</span>
              </div>
            </article>
          ))}
        </section>

        {/* Main 12-Col Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl items-start">
          {/* Left 8 Cols */}
          <div className="xl:col-span-8 flex flex-col gap-gutter-xl">
            {/* Recent Projects Table */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant/80 rounded-xs overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/80 flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-md">
                  <h2 className="font-headline font-medium tracking-tight text-headline-sm text-light-on-surface">
                    Recent Projects
                  </h2>
                  <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                    {filteredProjects.length} MODELS
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs px-gutter-sm py-1 bg-light-surface-container-low border border-light-outline-variant rounded-xs w-56">
                  <span className="material-symbols-outlined text-[15px] text-light-outline">
                    search
                  </span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Filter projects"
                    placeholder="Filter projects..."
                    className="w-full bg-transparent border-0 p-0 font-body text-body-sm text-light-on-surface placeholder:text-light-outline focus:outline-none"
                  />
                </div>
              </div>

              {filteredProjects.length === 0 ? (
                <div className="p-gutter-lg">
                  <EmptyStatePanel
                    icon="search_off"
                    title="No Projects Match Filter"
                    description={`No architectural models matched "${searchQuery}". Clear your search filter or initialize a new project.`}
                    actionLabel="Clear Search"
                    onAction={() => setSearchQuery('')}
                    secondaryLabel="Create New Project"
                    onSecondary={() => navigate('create-project')}
                  />
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left border-collapse">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant/80">
                      <tr>
                        <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md uppercase text-light-on-surface-variant">
                          Project
                        </th>
                        <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md uppercase text-light-on-surface-variant">
                          Building Type
                        </th>
                        <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md uppercase text-light-on-surface-variant">
                          Last Updated
                        </th>
                        <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md uppercase text-light-on-surface-variant">
                          Status
                        </th>
                        <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md uppercase text-light-on-surface-variant text-right">
                          Open In
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant/70">
                      {filteredProjects.map((proj) => {
                        const isSelected = proj.id === activeProjectId;
                        const statusClass =
                          proj.status === 'Approved'
                            ? 'bg-success text-on-success'
                            : proj.status === 'In Review'
                            ? 'bg-warning text-on-warning'
                            : 'bg-light-surface-container border border-light-outline-variant/80 text-light-on-surface';

                        return (
                          <tr
                            key={proj.id}
                            className={`hover:bg-light-surface-container-low/60 transition-colors duration-state-change ${
                              isSelected ? 'bg-light-surface-container-low/40' : ''
                            }`}
                          >
                            <td className="px-gutter-md py-gutter-sm">
                              <button
                                type="button"
                                onClick={() => handleOpenProject(proj.id, 'project-overview')}
                                className="flex items-center gap-gutter-sm text-left cursor-pointer"
                              >
                                <ImageWithFallback
                                  src={proj.image}
                                  alt={proj.name}
                                  className="w-12 h-9 object-cover rounded-xs border border-light-outline-variant/70 shrink-0"
                                />
                                <div className="flex flex-col">
                                  <span className="font-body text-title-sm text-light-on-surface hover:text-bronze-40">
                                    {proj.name}
                                  </span>
                                  <span className="font-mono text-mono-sm text-light-outline">
                                    {proj.revision} · {proj.location}
                                  </span>
                                </div>
                              </button>
                            </td>
                            <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                              {proj.type}
                            </td>
                            <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-outline tabular-nums">
                              {proj.lastUpdated}
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              <span
                                className={`font-label text-label-sm uppercase px-gutter-sm py-gutter-xs rounded-xs ${statusClass}`}
                              >
                                {proj.status}
                              </span>
                            </td>
                            <td className="px-gutter-md py-gutter-sm text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenProject(proj.id, 'project-overview')}
                                  className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm hover:border-light-primary cursor-pointer"
                                >
                                  Hub
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenProject(proj.id, 'studio-2d')}
                                  className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm hover:border-light-primary cursor-pointer"
                                >
                                  2D
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenProject(proj.id, 'workspace-3d')}
                                  className="px-2 py-1 bg-light-primary text-white rounded-xs font-mono text-mono-sm hover:bg-navy-20 cursor-pointer"
                                >
                                  3D
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Recent Activity */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant/80 rounded-xs overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/80 flex items-center justify-between">
                <h2 className="font-headline font-medium tracking-tight text-headline-sm text-light-on-surface">
                  Recent Activity
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('version-control')}
                  className="font-mono text-mono-sm text-bronze-40 uppercase hover:underline cursor-pointer"
                >
                  VIEW VERSION LOG →
                </button>
              </div>
              <ul className="divide-y divide-light-outline-variant/70">
                <li className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="w-2 h-2 rounded-full bg-muted-bronze shrink-0" />
                    <p className="font-body text-body-md text-light-on-surface">
                      <strong>Elena Vance</strong> updated structural span on{' '}
                      <span className="font-mono text-mono-sm">STR-042</span> (Camelback Ridge).
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-light-outline shrink-0 tabular-nums">
                    14m ago
                  </span>
                </li>
                <li className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="w-2 h-2 rounded-full bg-light-primary shrink-0" />
                    <p className="font-body text-body-md text-light-on-surface">
                      <strong>David Kim</strong> resolved HVAC clearance{' '}
                      <span className="font-mono text-mono-sm">CL-109</span> on Level 01.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-light-outline shrink-0 tabular-nums">
                    48m ago
                  </span>
                </li>
                <li className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="w-2 h-2 rounded-full bg-light-primary shrink-0" />
                    <p className="font-body text-body-md text-light-on-surface">
                      <strong>Sofia Laurent</strong> published Travertine Bookmatch Schedule{' '}
                      <span className="font-mono text-mono-sm">INT-209</span>.
                    </p>
                  </div>
                  <span className="font-mono text-mono-sm text-light-outline shrink-0 tabular-nums">
                    3h ago
                  </span>
                </li>
              </ul>
            </section>
          </div>

          {/* Right 4 Cols */}
          <div className="xl:col-span-4 flex flex-col gap-gutter-xl">
            {/* Pending Approvals */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant/80 rounded-xs overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/80 flex items-center justify-between">
                <h2 className="font-headline font-medium tracking-tight text-headline-sm text-light-on-surface">
                  Pending Approvals
                </h2>
                <span className="font-mono text-mono-sm text-warning tabular-nums">
                  {openClashesCount} ACTIVE
                </span>
              </div>
              <div className="divide-y divide-light-outline-variant/70">
                {[
                  {
                    tag: 'CL-104 · MEP / STRUCTURAL',
                    title: 'Plumbing Pipe vs Steel Beam',
                    proj: 'Camelback Ridge Pavilion',
                    target: 'clash-detection' as ScreenRoute,
                  },
                  {
                    tag: 'CR-048 · FACADE',
                    title: 'South Curtain Mullion Wind-Load Sign-Off',
                    proj: 'Camelback Ridge Pavilion',
                    target: 'collaboration' as ScreenRoute,
                  },
                  {
                    tag: 'E-402 · ELECTRICAL',
                    title: '240V Recessed Lighting Bus',
                    proj: 'Solstice Desert Villa',
                    target: 'engineering' as ScreenRoute,
                  },
                ].map((app) => (
                  <div key={app.tag} className="p-gutter-md flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-bronze-40">{app.tag}</span>
                      <span className="font-label text-label-sm uppercase text-warning">
                        Review
                      </span>
                    </div>
                    <h3 className="font-body text-title-sm text-light-on-surface">{app.title}</h3>
                    <div className="flex items-center justify-between pt-gutter-xs">
                      <span className="font-body text-body-sm text-light-outline">{app.proj}</span>
                      <button
                        type="button"
                        onClick={() => navigate(app.target)}
                        className="font-label text-label-sm uppercase text-light-on-surface hover:text-bronze-40 underline-offset-4 hover:underline cursor-pointer"
                      >
                        Inspect
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Team Activity */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant/80 rounded-xs overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant/80 flex items-center justify-between">
                <h2 className="font-headline font-medium tracking-tight text-headline-sm text-light-on-surface">
                  Team Activity
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('collaboration')}
                  className="font-mono text-mono-sm text-success tabular-nums hover:underline cursor-pointer"
                >
                  4 ONLINE
                </button>
              </div>

              <ul className="divide-y divide-light-outline-variant/70">
                {[
                  { name: 'Elena Vance, AIA', layer: 'Architecture · 01 Layer', img: IMAGES.avatar_elena },
                  { name: 'David Kim, PE', layer: 'Structural · 02 Layer', img: IMAGES.avatar_david },
                  { name: 'Sofia Laurent', layer: 'Interior Arch. · 05 Layer', img: IMAGES.avatar_sofia },
                  { name: 'Priya Nair, EE', layer: 'Electrical · 03 Layer', img: IMAGES.avatar_priya },
                ].map((member) => (
                  <li
                    key={member.name}
                    className="px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm">
                      <ImageWithFallback
                        src={member.img}
                        alt={member.name}
                        className="w-8 h-8 rounded-full object-cover border border-light-outline-variant/80 shrink-0"
                      />
                      <div className="flex flex-col">
                        <span className="font-body text-body-sm text-light-on-surface">
                          {member.name}
                        </span>
                        <span className="font-mono text-mono-sm text-light-outline">
                          {member.layer}
                        </span>
                      </div>
                    </div>
                    <span className="w-2 h-2 rounded-full bg-success" aria-label="Online" />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

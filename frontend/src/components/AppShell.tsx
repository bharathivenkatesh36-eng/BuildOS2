import React, { useEffect, useMemo, useState } from 'react';
import { useBuildingStore } from '../cad/store';
import { useBuildOS } from '../context/BuildOSContext';
import { ALL_USER_ROLES, ORGANIZATIONS, ROLE_PERMISSIONS } from '../data/part2Data';
import { useVersionControlStore } from '../engines/version-control/vcStore';
import { ScreenRoute } from '../types/buildos';
import { BrandLogo } from './PublicChrome';
import { OfflineBanner, PermissionDeniedView } from './UXPrimitives';

interface NavEntry {
  route: ScreenRoute;
  label: string;
  icon: string;
  badge?: string;
}

const SIDEBAR_GROUPS: { title: string; items: NavEntry[] }[] = [
  {
    title: 'Overview & Projects',
    items: [
      { route: 'dashboard', label: 'Overview', icon: 'dashboard' },
      { route: 'project-overview', label: 'Project Overview', icon: 'apartment' },
      { route: 'create-project', label: 'New Project', icon: 'add_box' },
    ],
  },
  {
    title: 'Design Workspace',
    items: [
      { route: 'studio-2d', label: 'Design Studio', icon: 'straighten' },
      { route: 'component-library', label: 'Component Library', icon: 'category' },
      { route: 'workspace-3d', label: '3D Workspace', icon: 'view_in_ar' },
      { route: 'drawing-import', label: 'Drawing Import', icon: 'upload_file' },
    ],
  },
  {
    title: 'Engineering & AI',
    items: [
      { route: 'engineering', label: 'Engineering', icon: 'engineering' },
      { route: 'collaboration', label: 'Collaboration', icon: 'forum' },
      { route: 'clash-detection', label: 'Clash Detection', icon: 'warning' },
      { route: 'ai-assistant', label: 'AI Assistant', icon: 'auto_awesome' },
      { route: 'version-control', label: 'Version History', icon: 'history' },
    ],
  },
  {
    title: 'Management & Portal',
    items: [
      { route: 'cost-estimation', label: 'Cost Estimation', icon: 'calculate' },
      { route: 'project-reports', label: 'Reports', icon: 'description' },
      { route: 'customer-portal', label: 'Customer Portal', icon: 'home' },
      { route: 'org-settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

const ROUTE_TITLES: Record<ScreenRoute, { section: string; title: string }> = {
  landing: { section: 'Public', title: 'Landing Page' },
  editorial: { section: 'Public', title: 'About BuildOS' },
  showcase: { section: 'Public', title: 'Product Showcase' },
  contact: { section: 'Public', title: 'Contact & Demo' },
  signin: { section: 'Auth', title: 'Sign In' },
  'create-account': { section: 'Auth', title: 'Create Account' },
  'password-recovery': { section: 'Auth', title: 'Password Recovery' },
  onboarding: { section: 'Onboarding', title: 'Studio Onboarding' },
  dashboard: { section: 'Projects', title: 'Main Dashboard' },
  'create-project': { section: 'Projects', title: 'Create New Project' },
  'project-overview': { section: 'Projects', title: 'Project Overview' },
  'studio-2d': { section: 'Design Workspace', title: '2D Design Studio' },
  'component-library': { section: 'Design Workspace', title: 'Building Component Library' },
  'workspace-3d': { section: 'Design Workspace', title: '3D Building Workspace' },
  'drawing-import': { section: 'Design Workspace', title: 'Blueprint & CAD Import' },
  engineering: { section: 'Engineering', title: 'Engineering Workspace' },
  'application-workspace': { section: 'Engineering', title: 'Engineering Workspace' },
  collaboration: { section: 'Engineering', title: 'Collaboration Center' },
  'clash-detection': { section: 'Engineering', title: 'Clash Detection Center' },
  'ai-assistant': { section: 'Intelligence', title: 'AI Building Assistant' },
  'version-control': { section: 'Intelligence', title: 'Version Control Center' },
  'cost-estimation': { section: 'Management', title: 'Quantity & Cost Estimation' },
  'project-reports': { section: 'Management', title: 'Project Reports' },
  'customer-portal': { section: 'Client Portal', title: 'Customer Portal' },
  'org-settings': { section: 'Administration', title: 'Team & Organization Settings' },
};

export const AppShell: React.FC<{
  children: React.ReactNode;
  fullBleed?: boolean;
}> = ({ children, fullBleed = false }) => {
  const {
    route,
    navigate,
    goBack,
    previousRoute,
    user,
    activeRole,
    setActiveRole,
    hasAccess,
    activeOrg,
    setActiveOrg,
    sidebarCollapsed,
    setSidebarCollapsed,
    offlineMode,
    setOfflineMode,
    projects,
    activeProjectId,
    setActiveProjectId,
    activeProject,
    unifiedClashes,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    firebaseUser,
    cloudSyncStatus,
    livePresence,
    signInWithGoogle,
    signOutCloud,
  } = useBuildOS();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const activeBimModel = useBuildingStore((s) => s.modelsByProject[activeProject.id]);
  const ensureProjectVC = useVersionControlStore((s) => s.ensureProjectVC);
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);

  useEffect(() => {
    if (activeBimModel) {
      ensureProjectVC(activeProject.id, activeBimModel, user.name || 'Elena Vance, AIA');
    }
  }, [activeProject.id, activeBimModel, ensureProjectVC, user.name]);

  const activeBranch = vcState?.branches.find((b) => b.id === vcState.activeBranchId);

  const visibleNotifications = useMemo(() => {
    const allowed = ROLE_PERMISSIONS[activeRole].allowedRoutes;
    return notifications.filter((n) => allowed.includes(n.targetRoute));
  }, [notifications, activeRole]);

  const openClashesCount = unifiedClashes.filter((c) => c.status !== 'Resolved').length;
  const unreadCount = visibleNotifications.filter((n) => n.unread).length;
  const routeMeta = ROUTE_TITLES[route] || { section: 'Workspace', title: 'BUILDOS' };

  const visibleGroups = useMemo(() => {
    const allowed = ROLE_PERMISSIONS[activeRole].allowedRoutes;
    return SIDEBAR_GROUPS.map((grp) => ({
      ...grp,
      items: grp.items.filter((item) => allowed.includes(item.route)),
    })).filter((grp) => grp.items.length > 0);
  }, [activeRole]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const allowed = ROLE_PERMISSIONS[activeRole].allowedRoutes;
    const modMatches = SIDEBAR_GROUPS.flatMap((g) => g.items)
      .filter((item) => allowed.includes(item.route) && item.label.toLowerCase().includes(q))
      .map((item) => ({
        kind: 'Module',
        label: item.label,
        meta: ROUTE_TITLES[item.route].section,
        onSelect: () => {
          navigate(item.route);
          setSearchQuery('');
        },
      }));
    const projMatches =
      activeRole === 'Customer'
        ? []
        : projects
            .filter(
              (p) =>
                p.name.toLowerCase().includes(q) ||
                p.location.toLowerCase().includes(q) ||
                p.id.toLowerCase().includes(q)
            )
            .map((p) => ({
              kind: 'Project',
              label: p.name,
              meta: `${p.location} · ${p.revision}`,
              onSelect: () => {
                setActiveProjectId(p.id);
                navigate('project-overview');
                setSearchQuery('');
              },
            }));
    return [...modMatches, ...projMatches].slice(0, 7);
  }, [searchQuery, activeRole, projects, navigate, setActiveProjectId]);

  const authorized = hasAccess(route);

  return (
    <div
      className={`${
        fullBleed ? 'min-h-screen lg:h-screen lg:overflow-hidden' : 'min-h-screen'
      } flex bg-soft-stone text-deep-navy`}
    >
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-10/60 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Deep Navy Collapsible Sidebar */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen bg-deep-navy text-warm-ivory border-r border-navy-20 flex flex-col transition-all duration-150 shrink-0 ${
          sidebarCollapsed ? 'w-16' : 'w-60'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand + Collapse Toggle */}
        <div className="h-14 px-gutter-md border-b border-navy-20 flex items-center justify-between gap-2 shrink-0">
          {!sidebarCollapsed ? (
            <BrandLogo compact onClick={() => navigate('landing')} />
          ) : (
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="w-7 h-7 mx-auto border border-muted-bronze flex items-center justify-center rounded-xs cursor-pointer"
              title="BUILDOS Public Home"
            >
              <span className="w-2.5 h-2.5 bg-muted-bronze block" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:inline-flex items-center justify-center w-7 h-7 rounded-xs text-warm-ivory/70 hover:text-white hover:bg-navy-20 cursor-pointer shrink-0"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <span className="material-symbols-outlined text-[18px]">
              {sidebarCollapsed ? 'dock_to_left' : 'dock_to_right'}
            </span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Application modules"
          className="flex-1 overflow-y-auto py-gutter-sm px-2 flex flex-col gap-gutter-md"
        >
          {visibleGroups.map((group) => {
            const isProjectsGroup = group.title === 'Overview & Projects';
            return (
              <div key={group.title} className="flex flex-col gap-0.5">
                {!sidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => isProjectsGroup && setProjectsExpanded((v) => !v)}
                    className={`px-2 py-1 flex items-center justify-between text-left font-mono text-[10px] uppercase tracking-wider text-bronze-80/75 ${
                      isProjectsGroup ? 'cursor-pointer hover:text-bronze-80' : 'cursor-default'
                    }`}
                  >
                    <span>{group.title}</span>
                    {isProjectsGroup && (
                      <span className="material-symbols-outlined text-[13px]">
                        {projectsExpanded ? 'expand_less' : 'expand_more'}
                      </span>
                    )}
                  </button>
                )}

                {(!isProjectsGroup || projectsExpanded || sidebarCollapsed) &&
                  group.items.map((item) => {
                    const active = route === item.route;
                    const showNestedIndent =
                      !sidebarCollapsed &&
                      isProjectsGroup &&
                      (item.route === 'project-overview' || item.route === 'create-project');

                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => {
                          navigate(item.route);
                          setMobileOpen(false);
                        }}
                        title={item.label}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xs font-body text-body-sm transition-colors cursor-pointer ${
                          showNestedIndent ? 'pl-5' : ''
                        } ${
                          active
                            ? 'bg-muted-bronze text-deep-navy font-medium'
                            : 'text-warm-ivory/85 hover:bg-navy-20 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="material-symbols-outlined text-[18px] shrink-0">
                            {item.icon}
                          </span>
                          {!sidebarCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>

                        {!sidebarCollapsed && item.route === 'clash-detection' && openClashesCount > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] shrink-0 ${
                              active
                                ? 'bg-deep-navy text-bronze-80'
                                : 'bg-error text-white'
                            }`}
                          >
                            {openClashesCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        {/* Bottom Role & Cloud Auth Summary */}
        {!sidebarCollapsed && (
          <div className="p-gutter-sm border-t border-navy-20 bg-navy-10/60 flex flex-col gap-2">
            <div className="px-2 py-1 flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-muted-bronze text-deep-navy flex items-center justify-center font-mono text-[11px] font-semibold shrink-0">
                {user.initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-body text-body-sm text-white truncate">{user.name}</p>
                <p className="font-mono text-[10px] text-bronze-80 truncate">{activeRole}</p>
              </div>
            </div>
            {firebaseUser ? (
              <div className="px-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase text-success truncate">
                  {cloudSyncStatus === 'syncing' ? 'Syncing Cloud' : 'Cloud Synced'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void signOutCloud();
                  }}
                  className="font-mono text-[10px] uppercase text-warm-ivory/75 hover:text-white cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void signInWithGoogle().catch(() => {});
                }}
                className="mx-2 px-2 py-1 bg-navy-20 hover:bg-muted-bronze hover:text-deep-navy text-warm-ivory border border-navy-30 rounded-xs font-mono text-[10px] uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[13px]">cloud_sync</span>
                <span>Google Cloud Sync</span>
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Global Workspace Top Bar */}
        <header
          className={`no-print ${
            fullBleed ? 'h-12' : 'h-14'
          } bg-white border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-sm sticky top-0 z-30 shrink-0`}
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 border border-light-outline-variant rounded-xs text-deep-navy cursor-pointer"
              aria-label="Open navigation menu"
            >
              <span className="material-symbols-outlined text-[18px]">menu</span>
            </button>

            {/* Organization Selector */}
            <label className="hidden xl:flex items-center gap-1.5 border border-light-outline-variant rounded-xs px-2 py-1 bg-soft-stone">
              <span className="material-symbols-outlined text-[14px] text-bronze-40">
                apartment
              </span>
              <select
                value={activeOrg}
                onChange={(e) => setActiveOrg(e.target.value)}
                aria-label="Active Organization"
                className="bg-transparent font-body text-body-sm text-deep-navy focus:outline-none cursor-pointer max-w-[175px]"
              >
                {ORGANIZATIONS.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </select>
            </label>

            {/* Project Selector */}
            <label className="flex items-center gap-1.5 border border-light-outline-variant rounded-xs px-2 py-1 bg-soft-stone">
              <span className="font-mono text-[10px] uppercase text-bronze-40 hidden sm:inline">
                PROJECT
              </span>
              <select
                value={activeProject.id}
                onChange={(e) => setActiveProjectId(e.target.value)}
                aria-label="Active Project"
                className="bg-transparent font-body text-body-sm font-medium text-deep-navy focus:outline-none cursor-pointer max-w-[160px] sm:max-w-[210px]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.revision})
                  </option>
                ))}
              </select>
            </label>

            {/* Role Switcher */}
            <label className="hidden md:flex items-center gap-1.5 border border-muted-bronze/50 rounded-xs px-2 py-1 bg-ivory-95">
              <span className="font-mono text-[10px] uppercase text-bronze-30">ROLE</span>
              <select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as typeof activeRole)}
                aria-label="Switch Active User Role"
                className="bg-transparent font-body text-body-sm text-deep-navy focus:outline-none cursor-pointer"
              >
                {ALL_USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Search + Notifications + Help */}
          <div className="flex items-center gap-gutter-sm shrink-0">
            {/* Global Search */}
            <div className="relative hidden sm:block w-52 lg:w-64">
              <span className="material-symbols-outlined text-[16px] text-light-outline absolute left-2.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules or projects..."
                className="w-full pl-8 pr-2.5 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy focus:border-deep-navy focus:outline-none"
              />
              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute right-0 left-0 top-full mt-1 bg-white border border-light-outline-variant rounded-sm shadow-xl z-50 overflow-hidden">
                  {searchResults.length === 0 ? (
                    <div className="p-gutter-md text-center">
                      <p className="font-body text-body-sm text-charcoal">
                        No matching modules or projects found for &ldquo;{searchQuery}&rdquo;.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-light-outline-variant">
                      {searchResults.map((res, idx) => (
                        <li key={idx}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              res.onSelect();
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-soft-stone flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <p className="font-body text-body-sm text-deep-navy">{res.label}</p>
                              <p className="font-mono text-[10px] text-light-outline">{res.meta}</p>
                            </div>
                            <span className="font-mono text-[10px] uppercase text-bronze-40">
                              {res.kind}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-8 h-8 border border-light-outline-variant rounded-xs flex items-center justify-center text-deep-navy hover:bg-soft-stone cursor-pointer"
                aria-label="Notifications"
              >
                <span className="material-symbols-outlined text-[18px]">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error text-white font-mono text-[9px] flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-80 bg-white border border-light-outline-variant rounded-sm shadow-2xl z-50">
                  <div className="px-3 py-2 border-b border-light-outline-variant flex items-center justify-between">
                    <span className="font-label text-label-sm uppercase text-deep-navy">
                      Project Notifications
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="font-mono text-[10px] uppercase text-bronze-40 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
                    {visibleNotifications.length === 0 ? (
                      <div className="p-3 font-body text-body-sm text-light-outline">
                        No global alerts for your role. Check Client Alerts inside the portal.
                      </div>
                    ) : (
                      visibleNotifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.targetRoute);
                          }}
                          className={`w-full text-left p-3 hover:bg-soft-stone cursor-pointer ${
                            n.unread ? 'bg-ivory-95/60' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-body text-body-sm font-medium text-deep-navy">
                              {n.title}
                            </span>
                            <span className="font-mono text-[10px] text-light-outline shrink-0">
                              {n.time}
                            </span>
                          </div>
                          <p className="font-body text-body-sm text-charcoal/80 mt-0.5">{n.detail}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Help & QA Controls */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="w-8 h-8 border border-light-outline-variant rounded-xs flex items-center justify-center text-deep-navy hover:bg-soft-stone cursor-pointer"
              aria-label="Workspace help and diagnostics"
              title="Workspace Help"
            >
              <span className="material-symbols-outlined text-[18px]">help_outline</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('landing')}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-charcoal hover:bg-soft-stone cursor-pointer"
              title="Return to Public Site"
            >
              <span className="material-symbols-outlined text-[14px]">public</span>
              Public
            </button>
          </div>
        </header>

        {/* Subheader: Back + Breadcrumb + Canonical Model Status Strip */}
        <div
          className={`no-print bg-ivory-95 border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg ${
            fullBleed ? 'py-1' : 'py-1.5'
          } flex flex-wrap items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-2 text-body-sm">
            {previousRoute && (
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px] text-deep-navy hover:border-deep-navy cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]">arrow_back</span>
                Back
              </button>
            )}
            <span className="font-mono text-[11px] text-bronze-40 uppercase">
              {routeMeta.section}
            </span>
            <span className="text-light-outline">/</span>
            <span className="font-body text-body-sm font-medium text-deep-navy">
              {routeMeta.title}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {firebaseUser && livePresence.length > 0 && (
              <div
                className="hidden md:flex items-center gap-1.5 pr-2 border-r border-light-outline-variant"
                title="Active studio collaborators in this project"
              >
                <span className="font-mono text-[10px] uppercase text-bronze-40">
                  LIVE ({livePresence.length})
                </span>
                <div className="flex items-center -space-x-1">
                  {livePresence.slice(0, 4).map((member) => {
                    const parts = member.name.trim().split(/\s+/);
                    const initials =
                      parts.length >= 2
                        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
                        : member.name.slice(0, 2).toUpperCase();
                    return (
                      <span
                        key={member.uid}
                        title={`${member.name} · ${member.role} · ${member.route}${member.selectedId ? ` (${member.selectedId})` : ''}`}
                        className="w-5 h-5 rounded-full bg-deep-navy text-warm-ivory border border-white flex items-center justify-center font-mono text-[9px] font-semibold"
                      >
                        {initials}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-deep-navy">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  cloudSyncStatus === 'synced'
                    ? 'bg-success'
                    : cloudSyncStatus === 'syncing'
                      ? 'bg-muted-bronze'
                      : cloudSyncStatus === 'error'
                        ? 'bg-error'
                        : 'bg-light-outline'
                }`}
              />
              {firebaseUser ? `CLOUD · ${cloudSyncStatus.toUpperCase()} · ` : 'LOCAL · '}
              {activeRole === 'Customer'
                ? `CLIENT EDITION · ${activeProject.name.toUpperCase()} · ${activeProject.revision}`
                : `SHARED CANONICAL MODEL · ${activeProject.name.toUpperCase()} · ${activeProject.revision}${
                    activeBranch
                      ? ` · BRANCH: ${activeBranch.name.toUpperCase()} (${activeBranch.isoState})`
                      : ''
                  }`}
            </span>
          </div>
        </div>

        {/* Offline Mode Banner */}
        {offlineMode && <OfflineBanner onRetry={() => setOfflineMode(false)} />}

        {/* Main View or RBAC Guard */}
        <main
          className={`flex-1 min-w-0 min-h-0 ${
            fullBleed ? 'flex flex-col lg:overflow-y-auto' : ''
          }`}
        >
          {authorized ? (
            children
          ) : (
            <PermissionDeniedView
              activeRole={activeRole}
              attemptedRoute={route}
              onReturnSafe={() => navigate(ROLE_PERMISSIONS[activeRole].defaultRoute)}
              onSwitchRole={(r) => setActiveRole(r)}
            />
          )}
        </main>
      </div>

      {/* Help Modal */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-light-outline-variant rounded-sm max-w-md w-full p-gutter-lg shadow-2xl">
            <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant">
              <h3 className="font-headline text-headline-sm text-deep-navy">
                BUILDOS Workspace Guide
              </h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="text-light-outline hover:text-deep-navy cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="py-gutter-md space-y-gutter-sm font-body text-body-sm text-charcoal">
              <p>
                <strong>Canonical Project Context:</strong> Switching projects in the top bar updates geometry, clashes, costs, and revisions across every workspace.
              </p>
              <p>
                <strong>Role-Based Views:</strong> Active role (currently <strong>{activeRole}</strong>) tailors visible modules and protects restricted workflows.
              </p>
              <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between">
                <span>Preview Offline Banner State</span>
                <button
                  type="button"
                  onClick={() => setOfflineMode(!offlineMode)}
                  className={`px-2.5 py-1 rounded-xs border font-mono text-[11px] uppercase cursor-pointer ${
                    offlineMode
                      ? 'bg-muted-bronze text-deep-navy border-muted-bronze'
                      : 'bg-soft-stone text-deep-navy border-light-outline-variant'
                  }`}
                >
                  {offlineMode ? 'Offline: ON' : 'Offline: OFF'}
                </button>
              </div>
            </div>
            <div className="pt-gutter-sm border-t border-light-outline-variant flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-gutter-md py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

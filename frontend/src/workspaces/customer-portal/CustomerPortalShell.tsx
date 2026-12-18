import React, { useState } from 'react';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type { CustomerNavSection } from '../../types/customerPortal';
import { CustomerAIAssistant } from './CustomerAIAssistant';
import { useCustomerPortalData } from './customerPortalHooks';

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: CustomerNavSection; label: string; icon: string }>;
}> = [
  {
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'My Dashboard', icon: 'home' },
      { id: 'my-building', label: 'My Building', icon: 'view_in_ar' },
      { id: 'progress', label: 'Construction Progress', icon: 'trending_up' },
    ],
  },
  {
    title: 'Design & Decisions',
    items: [
      { id: 'design-selections', label: 'Design & Materials', icon: 'palette' },
      { id: 'approvals', label: 'Approvals Center', icon: 'verified' },
      { id: 'change-requests', label: 'Change Requests', icon: 'edit_note' },
    ],
  },
  {
    title: 'Schedule & Finance',
    items: [
      { id: 'budget-payments', label: 'Budget & Payments', icon: 'account_balance_wallet' },
      { id: 'timeline', label: 'Project Timeline', icon: 'calendar_month' },
      { id: 'site-updates', label: 'Site Updates', icon: 'photo_camera' },
    ],
  },
  {
    title: 'Records & Support',
    items: [
      { id: 'documents', label: 'Documents', icon: 'folder_open' },
      { id: 'messages', label: 'Messages', icon: 'forum' },
      { id: 'defects', label: 'Support & Defects', icon: 'build' },
      { id: 'handover', label: 'Handover Center', icon: 'key' },
      { id: 'settings', label: 'Profile & Settings', icon: 'manage_accounts' },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

interface CustomerPortalShellProps {
  activeSection: CustomerNavSection;
  onSelectSection: (section: CustomerNavSection) => void;
  children: React.ReactNode;
}

export const CustomerPortalShell: React.FC<CustomerPortalShellProps> = ({
  activeSection,
  onSelectSection,
  children,
}) => {
  const {
    activeProject,
    portalState,
    pendingApprovalsCount,
    unreadMessagesCount,
    unreadNotificationsCount,
  } = useCustomerPortalData();

  const markNotificationRead = useCustomerPortalStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useCustomerPortalStore((s) => s.markAllNotificationsRead);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const badgeFor = (id: CustomerNavSection): number | undefined => {
    if (id === 'approvals' && pendingApprovalsCount > 0) return pendingApprovalsCount;
    if (id === 'messages' && unreadMessagesCount > 0) return unreadMessagesCount;
    return undefined;
  };

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col lg:flex-row bg-soft-stone text-deep-navy ${
        portalState.preferences.largeText ? 'text-[16px]' : ''
      } ${portalState.preferences.highContrast ? 'contrast-125' : ''}`}
    >
      {/* Mobile / Tablet Compact Header Strip */}
      <div className="lg:hidden bg-white border-b border-light-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-light-outline-variant rounded-xs font-label text-[11px] uppercase text-deep-navy cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">menu</span>
          <span>
            {ALL_NAV_ITEMS.find((n) => n.id === activeSection)?.label || 'Customer Navigation'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="px-2.5 py-1 border border-muted-bronze bg-ivory-95 rounded-xs font-mono text-[10px] uppercase text-bronze-30 cursor-pointer"
          >
            Assistant
          </button>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="relative px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy cursor-pointer"
          >
            Alerts ({unreadNotificationsCount})
          </button>
        </div>
      </div>

      {/* Left Customer Portal Navigation Rail (Pinned flush under 56px AppShell bar) */}
      <aside
        aria-label="Customer Portal Sections"
        className={`${
          mobileNavOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-light-outline-variant shrink-0 lg:sticky lg:top-[56px] lg:self-start lg:max-h-[calc(100vh-56px)] lg:overflow-y-auto arch-scroll`}
      >
        <div className="p-gutter-md border-b border-light-outline-variant border-t-2 border-t-muted-bronze bg-ivory-95/75">
          <div className="flex items-center gap-2">
            <span className="w-3 h-px bg-muted-bronze shrink-0" />
            <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-40 block">
              CLIENT PORTAL
            </span>
          </div>
          <p className="font-headline text-title-lg text-deep-navy truncate mt-1">
            {activeProject.name}
          </p>
          <span className="font-mono text-[10px] text-charcoal/65 block mt-0.5">
            {activeProject.revision} · {portalState.isDemoMode ? 'Sample Demo' : 'Live Synced'}
          </span>
        </div>

        <nav className="p-2.5 flex flex-col gap-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-0.5">
              <span className="px-2.5 py-1 font-mono text-[9px] uppercase tracking-widest text-bronze-40">
                {group.title}
              </span>
              {group.items.map((item) => {
                const active = activeSection === item.id;
                const badge = badgeFor(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xs font-body text-body-sm border-l-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-ivory-95/90 border-l-muted-bronze text-deep-navy font-medium'
                        : 'border-l-transparent text-charcoal/85 hover:bg-soft-stone hover:text-deep-navy'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[16px] shrink-0 ${
                          active ? 'text-deep-navy' : 'text-bronze-40'
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badge !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] tabular-nums shrink-0 ${
                          active
                            ? 'bg-deep-navy text-warm-ivory'
                            : 'bg-ivory-95 border border-muted-bronze/40 text-bronze-30'
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Contextual Bar (Frosted Sticky) */}
        <div className="hidden lg:flex items-center justify-between px-gutter-lg py-2.5 bg-white/90 backdrop-blur-md border-b border-light-outline-variant shrink-0 sticky top-[56px] z-20">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-40">
              CUSTOMER PORTAL
            </span>
            <span className="text-light-outline">/</span>
            <span className="font-body text-body-sm font-medium text-deep-navy">
              {ALL_NAV_ITEMS.find((n) => n.id === activeSection)?.label}
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm relative">
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-ivory-95 border border-muted-bronze hover:bg-warm-ivory rounded-xs font-label text-[11px] uppercase text-bronze-30 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">auto_awesome</span>
              Project Assistant
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-light-outline-variant hover:border-deep-navy rounded-xs font-label text-[11px] uppercase text-deep-navy cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]">notifications</span>
              <span>Client Alerts</span>
              {unreadNotificationsCount > 0 && (
                <span className="px-1.5 py-0.5 bg-deep-navy text-white font-mono text-[10px] rounded-xs tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-80 bg-white border border-light-outline-variant rounded-xs shadow-2xl z-40">
                <div className="px-3 py-2 border-b border-light-outline-variant flex items-center justify-between">
                  <span className="font-label text-label-sm uppercase text-deep-navy">
                    Client Notifications
                  </span>
                  <button
                    type="button"
                    onClick={() => markAllNotificationsRead(activeProject.id)}
                    className="font-mono text-[10px] uppercase text-bronze-40 hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="divide-y divide-light-outline-variant max-h-72 overflow-y-auto">
                  {portalState.notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(activeProject.id, n.id);
                        setNotifOpen(false);
                        onSelectSection(n.targetSection);
                      }}
                      className={`w-full text-left p-3 hover:bg-soft-stone cursor-pointer ${
                        n.read ? 'bg-white' : 'bg-ivory-95/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase text-bronze-40">
                          {n.category}
                        </span>
                        <span className="font-mono text-[10px] text-light-outline tabular-nums">
                          {n.timestamp}
                        </span>
                      </div>
                      <p className="font-body text-body-sm font-medium text-deep-navy mt-0.5">
                        {n.title}
                      </p>
                      <p className="font-body text-[12px] text-charcoal mt-0.5">{n.detail}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="p-gutter-md lg:p-gutter-lg max-w-[1440px] w-full mx-auto">{children}</div>
      </div>

      <CustomerAIAssistant open={assistantOpen} onClose={() => setAssistantOpen(false)} />
    </div>
  );
};

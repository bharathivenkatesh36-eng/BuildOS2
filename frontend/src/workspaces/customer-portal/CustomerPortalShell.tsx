import React, { useState } from 'react';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type { CustomerNavSection } from '../../types/customerPortal';
import { CustomerAIAssistant } from './CustomerAIAssistant';
import { useCustomerPortalData } from './customerPortalHooks';

const NAV_ITEMS: Array<{
  id: CustomerNavSection;
  label: string;
  icon: string;
}> = [
  { id: 'dashboard', label: 'My Dashboard', icon: 'home' },
  { id: 'my-building', label: 'My Building', icon: 'view_in_ar' },
  { id: 'progress', label: 'Construction Progress', icon: 'trending_up' },
  { id: 'design-selections', label: 'Design & Materials', icon: 'palette' },
  { id: 'approvals', label: 'Approvals Center', icon: 'verified' },
  { id: 'change-requests', label: 'Change Requests', icon: 'edit_note' },
  { id: 'budget-payments', label: 'Budget & Payments', icon: 'account_balance_wallet' },
  { id: 'timeline', label: 'Project Timeline', icon: 'calendar_month' },
  { id: 'documents', label: 'Documents', icon: 'folder_open' },
  { id: 'messages', label: 'Messages', icon: 'forum' },
  { id: 'site-updates', label: 'Site Updates', icon: 'photo_camera' },
  { id: 'defects', label: 'Support & Defects', icon: 'build' },
  { id: 'handover', label: 'Handover Center', icon: 'key' },
  { id: 'settings', label: 'Profile & Settings', icon: 'manage_accounts' },
];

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
            {NAV_ITEMS.find((n) => n.id === activeSection)?.label || 'Customer Navigation'}
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="px-2.5 py-1 border border-muted-bronze bg-ivory-95 rounded-xs font-mono text-[10px] uppercase text-bronze-30 cursor-pointer"
          >
            Ask AI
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

      {/* Left Customer Portal Navigation Rail */}
      <aside
        aria-label="Customer Portal Sections"
        className={`${
          mobileNavOpen ? 'block' : 'hidden'
        } lg:block w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-light-outline-variant shrink-0 lg:overflow-y-auto`}
      >
        <div className="p-gutter-md border-b border-light-outline-variant bg-ivory-95">
          <span className="font-mono text-[10px] uppercase text-bronze-40 block">
            CLIENT EXPERIENCE · PORTAL
          </span>
          <p className="font-headline text-title-lg text-deep-navy truncate mt-0.5">
            {activeProject.name}
          </p>
          <span className="font-mono text-[10px] text-light-outline block">
            {activeProject.revision} · {portalState.isDemoMode ? 'Sample Demo' : 'Live Synced'}
          </span>
        </div>

        <nav className="p-2 flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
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
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xs font-body text-body-sm transition-colors cursor-pointer ${
                  active
                    ? 'bg-deep-navy text-white font-medium'
                    : 'text-deep-navy hover:bg-soft-stone'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`material-symbols-outlined text-[17px] shrink-0 ${
                      active ? 'text-bronze-80' : 'text-bronze-40'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {badge !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] tabular-nums shrink-0 ${
                      active ? 'bg-muted-bronze text-deep-navy' : 'bg-ivory-95 text-bronze-30'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto">
        {/* Desktop Contextual Bar */}
        <div className="hidden lg:flex items-center justify-between px-gutter-lg py-gutter-sm bg-white border-b border-light-outline-variant shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase text-bronze-40">
              CUSTOMER PORTAL
            </span>
            <span className="text-light-outline">/</span>
            <span className="font-body text-body-sm font-medium text-deep-navy">
              {NAV_ITEMS.find((n) => n.id === activeSection)?.label}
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

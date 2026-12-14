import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ConfirmModal, EmptyStatePanel } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';

interface AdminUser {
  name: string;
  email: string;
  role: string;
  mfa: string;
  status: 'Active' | 'Suspended';
}

const INITIAL_USERS: AdminUser[] = [
  {
    name: 'Elena Vance, AIA',
    email: 'elena@vance-arch.example',
    role: 'Principal Architect',
    mfa: 'Hardware Key',
    status: 'Active',
  },
  {
    name: 'David Kim, PE',
    email: 'david@vance-arch.example',
    role: 'Discipline Engineer',
    mfa: 'Authenticator',
    status: 'Active',
  },
  {
    name: 'Priya Nair, EE',
    email: 'priya@vance-arch.example',
    role: 'Discipline Engineer',
    mfa: 'Authenticator',
    status: 'Active',
  },
  {
    name: 'Sofia Laurent',
    email: 'sofia@vance-arch.example',
    role: 'BIM Reviewer',
    mfa: 'Pending',
    status: 'Active',
  },
];

const AUDIT_LOGS = [
  {
    ts: 'Dec 13, 18:42',
    actor: 'Elena Vance, AIA',
    action: 'Updated Customer Portal link policy',
    resource: 'Sonoran Ridge · REV 04.2',
    status: 'Verified',
  },
  {
    ts: 'Dec 13, 16:15',
    actor: 'David Kim, PE',
    action: 'Verified SAML 2.0 SSO certificate rotation',
    resource: 'Tenant Security',
    status: 'Verified',
  },
  {
    ts: 'Dec 12, 11:04',
    actor: 'Priya Nair, EE',
    action: 'Connected Revit 2027 MCP Bridge',
    resource: 'Integration Bus',
    status: 'Verified',
  },
];

export const EnterpriseAdmin: React.FC = () => {
  const { navigate, activeOrg } = useBuildOS();

  const [users, setUsers] = useState<AdminUser[]>(INITIAL_USERS);
  const [userSearch, setUserSearch] = useState('');
  const [auditExported, setAuditExported] = useState(false);
  const [pendingToggleUser, setPendingToggleUser] = useState<AdminUser | null>(null);

  const q = userSearch.trim().toLowerCase();
  const visibleUsers = users.filter(
    (u) => !q || u.name.toLowerCase().includes(q) || u.role.toLowerCase().includes(q)
  );

  function handleConfirmToggleUser() {
    if (!pendingToggleUser) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.email === pendingToggleUser.email
          ? { ...u, status: u.status === 'Active' ? 'Suspended' : 'Active' }
          : u
      )
    );
    setPendingToggleUser(null);
  }

  function handleExportAudit() {
    const csv = [
      'Timestamp,Actor,Action,Resource,Status',
      ...AUDIT_LOGS.map(
        (l) => `"${l.ts}","${l.actor}","${l.action}","${l.resource}",${l.status}`
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'buildos_enterprise_audit_log.csv';
    a.click();
    URL.revokeObjectURL(url);
    setAuditExported(true);
    setTimeout(() => setAuditExported(false), 3000);
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">Enterprise Administration</span>
            <span className="font-mono text-mono-sm text-bronze-80">
              {activeOrg.toUpperCase()} · TENANT CONSOLE
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('org-settings')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                settings
              </span>
              <span>Org Settings</span>
            </button>
            <button
              type="button"
              onClick={handleExportAudit}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-secondary text-light-on-secondary hover:bg-bronze-80 rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                download
              </span>
              <span>{auditExported ? 'Audit Log Ready' : 'Export Audit Log'}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 p-gutter-md md:p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  ORGANIZATION OVERVIEW
                </span>
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Enterprise Governance &amp; Tenant Metrics
                </h1>
              </div>
              <span className="px-gutter-sm py-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs font-mono text-mono-sm text-success">
                TENANT DIRECTORY · VERIFIED
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Total Users
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  148
                </span>
                <span className="font-mono text-mono-sm text-success tabular-nums">
                  134 Active · 14 Pending
                </span>
              </div>
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Active Projects
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  24
                </span>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  18 Residential · 6 Commercial
                </span>
              </div>
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Storage Usage
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  2.4 TB <span className="text-body-sm text-light-outline">/ 5.0 TB</span>
                </span>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  48% Enterprise Pool
                </span>
              </div>
              <div className="p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-outline">
                  Project Activity
                </span>
                <span className="font-mono text-headline-sm text-light-on-surface tabular-nums">
                  1,284
                </span>
                <span className="font-mono text-mono-sm text-success tabular-nums">
                  +14% Commits (7 Days)
                </span>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-md">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Storage Usage Breakdown
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                  2.40 TB USED
                </span>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <div>
                  <div className="flex justify-between font-body text-body-sm mb-1">
                    <span>3D Canonical BIM Models</span>
                    <span className="font-mono tabular-nums">1.38 TB (58%)</span>
                  </div>
                  <div className="w-full h-2.5 bg-light-surface-container rounded-xs">
                    <div className="h-full bg-light-primary rounded-xs" style={{ width: '58%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-body text-body-sm mb-1">
                    <span>Imported CAD &amp; PDF Sheets</span>
                    <span className="font-mono tabular-nums">0.62 TB (26%)</span>
                  </div>
                  <div className="w-full h-2.5 bg-light-surface-container rounded-xs">
                    <div className="h-full bg-light-secondary rounded-xs" style={{ width: '26%' }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-body text-body-sm mb-1">
                    <span>Version Snapshots &amp; Renders</span>
                    <span className="font-mono tabular-nums">0.40 TB (16%)</span>
                  </div>
                  <div className="w-full h-2.5 bg-light-surface-container rounded-xs">
                    <div className="h-full bg-bronze-40 rounded-xs" style={{ width: '16%' }} />
                  </div>
                </div>
              </div>
            </section>

            <section className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Project Activity (7-Day Commits &amp; Clash Runs)
                </h2>
                <span className="font-mono text-mono-sm text-light-outline tabular-nums">
                  PEAK: 242 / DAY
                </span>
              </div>
              <svg
                viewBox="0 0 420 110"
                className="w-full h-32"
                role="img"
                aria-label="7-Day Project Activity Bar Chart"
              >
                <line x1="20" y1="90" x2="400" y2="90" stroke="#C7C7C3" strokeWidth="1" />
                <rect x="35" y="42" width="30" height="48" fill="#172A35" />
                <rect x="88" y="28" width="30" height="62" fill="#172A35" />
                <rect x="141" y="18" width="30" height="72" fill="#B18B60" />
                <rect x="194" y="34" width="30" height="56" fill="#172A35" />
                <rect x="247" y="22" width="30" height="68" fill="#172A35" />
                <rect x="300" y="56" width="30" height="34" fill="#785832" />
                <rect x="353" y="64" width="30" height="26" fill="#785832" />
                <text x="50" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">MON</text>
                <text x="103" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">TUE</text>
                <text x="156" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">WED</text>
                <text x="209" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">THU</text>
                <text x="262" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">FRI</text>
                <text x="315" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">SAT</text>
                <text x="368" y="104" textAnchor="middle" className="fill-light-outline font-mono text-[9px]">SUN</text>
              </svg>
            </section>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
            <section className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  User Access Management
                </h2>
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Filter users..."
                  aria-label="Filter users"
                  className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                />
              </div>

              {visibleUsers.length === 0 ? (
                <EmptyStatePanel
                  icon="person_search"
                  title="No Users Found"
                  description={`No user directory accounts match "${userSearch}".`}
                  actionLabel="Clear Search"
                  onAction={() => setUserSearch('')}
                />
              ) : (
                <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left border-collapse font-body text-body-sm">
                    <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <tr>
                        <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                          User
                        </th>
                        <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                          Role
                        </th>
                        <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                          MFA
                        </th>
                        <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                          Status
                        </th>
                        <th
                          scope="col"
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-right"
                        >
                          Access
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant">
                      {visibleUsers.map((u) => {
                        const isAct = u.status === 'Active';
                        return (
                          <tr key={u.email}>
                            <td className="px-gutter-sm py-gutter-xs">
                              <span className="block">{u.name}</span>
                              <span className="font-mono text-mono-sm text-light-outline">
                                {u.email}
                              </span>
                            </td>
                            <td className="px-gutter-sm py-gutter-xs">{u.role}</td>
                            <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                              {u.mfa}
                            </td>
                            <td className="px-gutter-sm py-gutter-xs">
                              <span
                                className={`px-gutter-xs rounded-xs font-label text-label-sm uppercase ${
                                  isAct ? 'bg-success text-on-success' : 'bg-error text-on-error'
                                }`}
                              >
                                {u.status}
                              </span>
                            </td>
                            <td className="px-gutter-sm py-gutter-xs text-right">
                              <button
                                type="button"
                                onClick={() => setPendingToggleUser(u)}
                                className="px-gutter-xs py-gutter-xs border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                              >
                                {isAct ? 'Suspend' : 'Restore'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">Role Management</h2>
                <span className="font-mono text-mono-sm text-bronze-40 tabular-nums">148 SEATS</span>
              </div>
              <div className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                <div className="py-gutter-xs flex justify-between">
                  <span>Enterprise Administrator</span>
                  <span className="font-mono text-mono-sm tabular-nums">4 Seats</span>
                </div>
                <div className="py-gutter-xs flex justify-between">
                  <span>Principal Architect</span>
                  <span className="font-mono text-mono-sm tabular-nums">28 Seats</span>
                </div>
                <div className="py-gutter-xs flex justify-between">
                  <span>Discipline Engineer</span>
                  <span className="font-mono text-mono-sm tabular-nums">64 Seats</span>
                </div>
                <div className="py-gutter-xs flex justify-between">
                  <span>BIM Reviewer</span>
                  <span className="font-mono text-mono-sm tabular-nums">22 Seats</span>
                </div>
                <div className="py-gutter-xs flex justify-between">
                  <span>Client / Customer</span>
                  <span className="font-mono text-mono-sm tabular-nums">30 Seats</span>
                </div>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">Security Settings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-sm">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>SAML 2.0 Single Sign-On</span>
                  <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                    Enabled
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>Hardware 2FA Policy</span>
                  <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                    Enforced
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>Session Timeout</span>
                  <span className="font-mono text-mono-sm text-light-on-surface">8 Hours</span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>Corporate IP Allowlist</span>
                  <span className="font-mono text-mono-sm text-bronze-40">4 Subnets</span>
                </div>
              </div>
            </section>

            <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Integration Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-sm">
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>Revit 2027 MCP Bridge</span>
                  <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                    Connected
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>Microsoft Entra ID</span>
                  <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                    Synced
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>Procore Field Sync</span>
                  <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                    Connected
                  </span>
                </div>
                <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                  <span>IFC4 Cloud Archive</span>
                  <span className="px-gutter-xs bg-ivory-95 border border-muted-bronze text-bronze-40 rounded-xs font-label text-label-sm uppercase">
                    Standby
                  </span>
                </div>
              </div>
            </section>
          </div>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Organization Audit Logs
              </h2>
              <span className="font-mono text-mono-sm text-light-outline">
                IMMUTABLE LEDGER · RETENTION 365D
              </span>
            </div>
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse font-body text-body-sm">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Timestamp
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Actor
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Action
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Resource
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {AUDIT_LOGS.map((log, idx) => (
                    <tr key={idx}>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm tabular-nums">
                        {log.ts}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs">{log.actor}</td>
                      <td className="px-gutter-sm py-gutter-xs">{log.action}</td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm">
                        {log.resource}
                      </td>
                      <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-success">
                        {log.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingToggleUser)}
        title={
          pendingToggleUser?.status === 'Active'
            ? `Suspend Access for ${pendingToggleUser?.name}?`
            : `Restore Access for ${pendingToggleUser?.name}?`
        }
        description={
          pendingToggleUser?.status === 'Active'
            ? 'Suspending this account immediately revokes BIM workspace sessions and SSO tokens across active projects.'
            : 'Restoring this account re-enables studio access under its previously assigned discipline role.'
        }
        confirmLabel={pendingToggleUser?.status === 'Active' ? 'Suspend User' : 'Restore Access'}
        tone={pendingToggleUser?.status === 'Active' ? 'danger' : 'primary'}
        onConfirm={handleConfirmToggleUser}
        onCancel={() => setPendingToggleUser(null)}
      />
    </AppShell>
  );
};

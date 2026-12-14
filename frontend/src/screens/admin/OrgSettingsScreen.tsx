import React, { FormEvent, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { ConfirmModal } from '../../components/UXPrimitives';
import { useBuildOS } from '../../context/BuildOSContext';
import { PART2_IMAGES } from '../../data/part2Data';

interface TeamMember {
  name: string;
  avatar: string;
  role: string;
  disc: string;
  status: string;
}

interface RolePerm {
  role: string;
  editModel: boolean;
  clashReview: boolean;
  approveRevs: boolean;
  costReports: boolean;
  orgAdmin: boolean;
}

const INITIAL_MEMBERS: TeamMember[] = [
  {
    name: 'Elena Vance, AIA',
    avatar: PART2_IMAGES.avatarElena,
    role: 'Project Administrator',
    disc: 'Architecture',
    status: 'Active',
  },
  {
    name: 'David Kim, PE',
    avatar: PART2_IMAGES.avatarDavid,
    role: 'Structural Engineer',
    disc: 'Structural',
    status: 'Active',
  },
  {
    name: 'Priya Nair, EE',
    avatar: PART2_IMAGES.avatarPriya,
    role: 'MEP Engineer',
    disc: 'Electrical',
    status: 'Active',
  },
  {
    name: 'Sofia Laurent',
    avatar: PART2_IMAGES.avatarSofia,
    role: 'Interior Designer',
    disc: 'Interior Design',
    status: 'Active',
  },
];

const INITIAL_ROLES: RolePerm[] = [
  { role: 'Project Administrator', editModel: true, clashReview: true, approveRevs: true, costReports: true, orgAdmin: true },
  { role: 'Architect', editModel: true, clashReview: true, approveRevs: true, costReports: true, orgAdmin: false },
  { role: 'Structural Engineer', editModel: true, clashReview: true, approveRevs: true, costReports: false, orgAdmin: false },
  { role: 'MEP Engineer', editModel: true, clashReview: true, approveRevs: false, costReports: false, orgAdmin: false },
  { role: 'Reviewer', editModel: false, clashReview: true, approveRevs: true, costReports: true, orgAdmin: false },
  { role: 'Customer', editModel: false, clashReview: false, approveRevs: true, costReports: false, orgAdmin: false },
];

const ADMIN_SECTIONS = [
  { id: 'sec-profile', label: 'Organization Profile', icon: 'apartment' },
  { id: 'sec-members', label: 'Team Members', icon: 'group' },
  { id: 'sec-roles', label: 'Roles and Permissions', icon: 'admin_panel_settings' },
  { id: 'sec-invites', label: 'Invitations', icon: 'mail' },
  { id: 'sec-prefs', label: 'Workspace Preferences', icon: 'tune' },
  { id: 'sec-security', label: 'Security', icon: 'shield' },
  { id: 'sec-logs', label: 'Activity Logs', icon: 'receipt_long' },
];

export const OrgSettingsScreen: React.FC = () => {
  const { navigate, activeOrg, activeProject } = useBuildOS();

  const [activeNav, setActiveNav] = useState('sec-profile');
  const [unsavedChanges, setUnsavedChanges] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [logoVariant, setLogoVariant] = useState<'navy' | 'bronze'>('navy');
  const [orgName, setOrgName] = useState(activeOrg || 'Vance Architectural Partners');
  const [orgIndustry, setOrgIndustry] = useState('Architecture, Engineering & Construction');
  const [orgDesc, setOrgDesc] = useState(
    'Multidisciplinary residential and boutique commercial architecture practice operating on unified BIM.'
  );
  const [orgEmail, setOrgEmail] = useState('studio@vance-arch.example');
  const [orgPhone, setOrgPhone] = useState('+1 (480) 555-0194 · Scottsdale, AZ');

  const [members, setMembers] = useState<TeamMember[]>(INITIAL_MEMBERS);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Architect');
  const [invites, setInvites] = useState([
    { email: 'marcus.chen@mep.example', meta: 'MEP Engineer · Sent Dec 12' },
    { email: 'claire.bennett@client.example', meta: 'Customer · Sent Dec 13' },
  ]);
  const [roleMatrix, setRoleMatrix] = useState<RolePerm[]>(INITIAL_ROLES);
  const [units, setUnits] = useState('Dual (ft-in / mm)');
  const [autoSnap, setAutoSnap] = useState('Every 15 Minutes');
  const [linkRevoked, setLinkRevoked] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [logs, setLogs] = useState([
    { text: 'Elena Vance updated Customer Portal permissions', time: '14m ago' },
    { text: 'David Kim verified SSO & 2FA enforcement', time: '3h ago' },
    { text: 'Sofia Laurent exported REV 04.2 PDF package', time: 'Yesterday' },
  ]);

  function jumpTo(id: string) {
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function markDirty() {
    setUnsavedChanges(true);
    setSavedNotice(false);
  }

  function handleSaveSettings() {
    setSavedNotice(true);
    setUnsavedChanges(false);
    setLogs((prev) => [
      { text: 'Organization profile and workspace settings saved', time: 'Just now' },
      ...prev,
    ]);
  }

  function handleInvite(e: FormEvent) {
    e.preventDefault();
    const em = inviteEmail.trim();
    if (!em) return;
    setInvites((prev) => [{ email: em, meta: `${inviteRole} · Sent just now` }, ...prev]);
    setInviteEmail('');
    setLogs((prev) => [{ text: `Sent workspace invitation to ${em}`, time: 'Just now' }, ...prev]);
  }

  function handleConfirmRemoveMember() {
    if (!memberToRemove) return;
    setMembers((prev) => prev.filter((item) => item.name !== memberToRemove.name));
    setLogs((prev) => [
      { text: `Removed ${memberToRemove.name} from organization directory`, time: 'Just now' },
      ...prev,
    ]);
    setMemberToRemove(null);
  }

  function handleConfirmRevokeLink() {
    setLinkRevoked(true);
    setRevokeModalOpen(false);
    setLogs((prev) => [
      { text: `Revoked Customer Portal link for ${activeProject.name}`, time: 'Just now' },
      ...prev,
    ]);
  }

  function togglePerm(roleName: string, field: keyof Omit<RolePerm, 'role'>) {
    setRoleMatrix((prev) =>
      prev.map((r) => (r.role === roleName ? { ...r, [field]: !r[field] } : r))
    );
    markDirty();
  }

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface">
        {/* Sub-header toolbar */}
        <div className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-body text-title-sm text-white">
              Team &amp; Organization Settings
            </span>
            <span className="font-mono text-mono-sm text-bronze-80">
              {orgName.toUpperCase()} · GOVERNANCE
            </span>
            {unsavedChanges && (
              <span className="px-2 py-0.5 rounded-xs bg-bronze-95 text-bronze-30 font-mono text-[10px] uppercase">
                Unsaved changes
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={handleSaveSettings}
              className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                savedNotice
                  ? 'bg-success text-on-success'
                  : 'bg-light-secondary text-light-on-secondary hover:bg-bronze-80'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {savedNotice ? 'check' : 'save'}
              </span>
              <span>{savedNotice ? 'Saved' : 'Save Settings'}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
          <aside className="lg:col-span-3 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-label text-label-md uppercase text-light-outline">
              Administration
            </span>
            <nav aria-label="Organization Settings Navigation" className="flex flex-col gap-gutter-xs">
              {ADMIN_SECTIONS.map((sec) => {
                const active = activeNav === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpTo(sec.id)}
                    className={`w-full text-left px-gutter-sm py-gutter-xs rounded-xs inline-flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface border cursor-pointer ${
                      active
                        ? 'bg-ivory-95 border-light-secondary'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:border-light-secondary'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        active ? 'text-bronze-40' : 'text-light-outline'
                      }`}
                      aria-hidden="true"
                    >
                      {sec.icon}
                    </span>
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="lg:col-span-9 p-gutter-md md:p-gutter-lg bg-light-surface flex flex-col gap-gutter-lg">
            <section
              id="sec-profile"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    ORGANIZATION
                  </span>
                  <h1 className="font-headline text-headline-sm text-light-on-surface">
                    Organization Profile
                  </h1>
                </div>
                <div className="flex items-center gap-gutter-sm">
                  <div
                    className={`w-10 h-10 border border-muted-bronze rounded-xs flex items-center justify-center ${
                      logoVariant === 'navy' ? 'bg-light-primary' : 'bg-bronze-30'
                    }`}
                  >
                    <span className="font-display text-title-md text-bronze-80">VA</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLogoVariant((v) => (v === 'navy' ? 'bronze' : 'navy'));
                      markDirty();
                    }}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Update Logo
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <div>
                  <label
                    htmlFor="org-name"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Organization Name
                  </label>
                  <input
                    id="org-name"
                    type="text"
                    value={orgName}
                    onChange={(e) => {
                      setOrgName(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                  />
                </div>
                <div>
                  <label
                    htmlFor="org-industry"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Industry
                  </label>
                  <input
                    id="org-industry"
                    type="text"
                    value={orgIndustry}
                    onChange={(e) => {
                      setOrgIndustry(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                  />
                </div>
                <div className="md:col-span-2">
                  <label
                    htmlFor="org-desc"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Description
                  </label>
                  <input
                    id="org-desc"
                    type="text"
                    value={orgDesc}
                    onChange={(e) => {
                      setOrgDesc(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                  />
                </div>
                <div>
                  <label
                    htmlFor="org-email"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Contact Email
                  </label>
                  <input
                    id="org-email"
                    type="email"
                    value={orgEmail}
                    onChange={(e) => {
                      setOrgEmail(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary"
                  />
                </div>
                <div>
                  <label
                    htmlFor="org-phone"
                    className="font-label text-label-sm uppercase text-light-outline block mb-1"
                  >
                    Contact Phone &amp; Office
                  </label>
                  <input
                    id="org-phone"
                    type="text"
                    value={orgPhone}
                    onChange={(e) => {
                      setOrgPhone(e.target.value);
                      markDirty();
                    }}
                    className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary"
                  />
                </div>
              </div>
            </section>

            <section
              id="sec-members"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <h2 className="font-headline text-title-lg text-light-on-surface">Team Members</h2>
                <form onSubmit={handleInvite} className="flex flex-wrap items-center gap-gutter-xs">
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@studio.example"
                    aria-label="Colleague email"
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    aria-label="Invite role"
                    className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
                  >
                    <option>Architect</option>
                    <option>Structural Engineer</option>
                    <option>MEP Engineer</option>
                    <option>Interior Designer</option>
                    <option>Reviewer</option>
                    <option>Customer</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      person_add
                    </span>
                    <span>Invite Member</span>
                  </button>
                </form>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Member
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Role
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Discipline
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant"
                      >
                        Access Status
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-light-on-surface-variant text-right"
                      >
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {members.map((m) => (
                      <tr key={m.name}>
                        <td className="px-gutter-sm py-gutter-xs">
                          <div className="flex items-center gap-gutter-sm">
                            <ImageWithFallback
                              src={m.avatar}
                              alt={m.name}
                              className="w-7 h-7 rounded-full object-cover border border-light-outline-variant"
                            />
                            <span>{m.name}</span>
                          </div>
                        </td>
                        <td className="px-gutter-sm py-gutter-xs">{m.role}</td>
                        <td className="px-gutter-sm py-gutter-xs text-light-outline">{m.disc}</td>
                        <td className="px-gutter-sm py-gutter-xs">
                          <span className="px-gutter-xs bg-success text-on-success rounded-xs font-label text-label-sm uppercase">
                            {m.status}
                          </span>
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-right">
                          <button
                            type="button"
                            onClick={() => setMemberToRemove(m)}
                            className="px-gutter-xs py-gutter-xs border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-error hover:border-error cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              id="sec-roles"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Roles &amp; Permissions
                </h2>
                <span className="font-mono text-mono-sm text-bronze-40">6 ROLES CONFIGURED</span>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full min-w-[600px] text-left border-collapse font-body text-body-sm">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase">
                        Role
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                      >
                        Edit Model
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                      >
                        Clash Review
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                      >
                        Approve Revisions
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                      >
                        Cost &amp; Reports
                      </th>
                      <th
                        scope="col"
                        className="px-gutter-sm py-gutter-xs font-label text-label-sm uppercase text-center"
                      >
                        Org Admin
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {roleMatrix.map((r) => (
                      <tr key={r.role}>
                        <td className="px-gutter-sm py-gutter-xs">{r.role}</td>
                        <td className="px-gutter-sm py-gutter-xs text-center">
                          <input
                            type="checkbox"
                            checked={r.editModel}
                            onChange={() => togglePerm(r.role, 'editModel')}
                            aria-label={`${r.role} edit model`}
                            className="rounded-xs text-light-primary cursor-pointer"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-center">
                          <input
                            type="checkbox"
                            checked={r.clashReview}
                            onChange={() => togglePerm(r.role, 'clashReview')}
                            aria-label={`${r.role} clash review`}
                            className="rounded-xs text-light-primary cursor-pointer"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-center">
                          <input
                            type="checkbox"
                            checked={r.approveRevs}
                            onChange={() => togglePerm(r.role, 'approveRevs')}
                            aria-label={`${r.role} approve revisions`}
                            className="rounded-xs text-light-primary cursor-pointer"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-center">
                          <input
                            type="checkbox"
                            checked={r.costReports}
                            onChange={() => togglePerm(r.role, 'costReports')}
                            aria-label={`${r.role} cost and reports`}
                            className="rounded-xs text-light-primary cursor-pointer"
                          />
                        </td>
                        <td className="px-gutter-sm py-gutter-xs text-center">
                          <input
                            type="checkbox"
                            checked={r.orgAdmin}
                            onChange={() => togglePerm(r.role, 'orgAdmin')}
                            aria-label={`${r.role} org admin`}
                            className="rounded-xs text-light-primary cursor-pointer"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
              <section
                id="sec-invites"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Pending Invitations
                </h2>
                <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                  {invites.map((inv, idx) => (
                    <li key={idx} className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                      <div>
                        <span className="block">{inv.email}</span>
                        <span className="font-mono text-mono-sm text-light-outline">{inv.meta}</span>
                      </div>
                      <span className="px-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-label text-label-sm uppercase text-bronze-40">
                        Pending
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section
                id="sec-prefs"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Workspace Preferences
                </h2>
                <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
                  <div>
                    <label
                      htmlFor="pref-units"
                      className="font-label text-label-sm uppercase text-light-outline block mb-1"
                    >
                      Measurement Units
                    </label>
                    <select
                      id="pref-units"
                      value={units}
                      onChange={(e) => {
                        setUnits(e.target.value);
                        markDirty();
                      }}
                      className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs focus:outline-none"
                    >
                      <option>Dual (ft-in / mm)</option>
                      <option>Metric (mm / m²)</option>
                      <option>Imperial (ft / sq ft)</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="pref-snap"
                      className="font-label text-label-sm uppercase text-light-outline block mb-1"
                    >
                      Auto-Snapshot
                    </label>
                    <select
                      id="pref-snap"
                      value={autoSnap}
                      onChange={(e) => {
                        setAutoSnap(e.target.value);
                        markDirty();
                      }}
                      className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs focus:outline-none"
                    >
                      <option>Every 15 Minutes</option>
                      <option>Every 30 Minutes</option>
                      <option>On Major Commit</option>
                    </select>
                  </div>
                </div>
              </section>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-md">
              <section
                id="sec-security"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Security &amp; Active Sessions
                </h2>
                <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
                  <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between">
                    <div>
                      <span className="block">macOS · Chrome 131 · Scottsdale, AZ</span>
                      <span className="font-mono text-mono-sm text-success">CURRENT SESSION</span>
                    </div>
                    <span className="font-mono text-mono-sm text-light-outline">2FA ON</span>
                  </div>
                  <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex items-center justify-between gap-2">
                    <div>
                      <span className="block">
                        Shared Link · Customer Portal ({activeProject.revision})
                      </span>
                      <span className="font-mono text-mono-sm text-light-outline">
                        {linkRevoked
                          ? 'LINK REVOKED · ACCESS DISABLED'
                          : 'EXPIRES DEC 28 · READ/APPROVE'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevokeModalOpen(true)}
                      disabled={linkRevoked}
                      className={`px-gutter-xs py-gutter-xs border rounded-xs font-label text-label-sm uppercase ${
                        linkRevoked
                          ? 'border-light-outline-variant text-light-outline cursor-default'
                          : 'border-light-outline-variant text-error hover:border-error cursor-pointer'
                      }`}
                    >
                      {linkRevoked ? 'Revoked' : 'Revoke'}
                    </button>
                  </div>
                </div>
              </section>

              <section
                id="sec-logs"
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface">Activity Logs</h2>
                <ul className="flex flex-col divide-y divide-light-outline-variant font-body text-body-sm">
                  {logs.map((l, idx) => (
                    <li key={idx} className="py-gutter-xs flex justify-between gap-2">
                      <span>{l.text}</span>
                      <span className="font-mono text-mono-sm text-light-outline shrink-0">
                        {l.time}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(memberToRemove)}
        title={`Remove ${memberToRemove?.name} from Organization?`}
        description="Removing this team member immediately revokes their project directory membership and discipline sign-off privileges."
        confirmLabel="Remove Member"
        tone="danger"
        onConfirm={handleConfirmRemoveMember}
        onCancel={() => setMemberToRemove(null)}
      />

      <ConfirmModal
        open={revokeModalOpen}
        title="Revoke Customer Portal Access Link?"
        description={`Clients viewing "${activeProject.name}" via the shared portal link will immediately lose access until a new link is issued.`}
        confirmLabel="Revoke Link"
        tone="danger"
        onConfirm={handleConfirmRevokeLink}
        onCancel={() => setRevokeModalOpen(false)}
      />
    </AppShell>
  );
};

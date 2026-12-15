import React, { useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import { sanitizeTextInput } from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type { CoOwnerMember, CustomerPreferenceSettings } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

export const CustomerSettings: React.FC = () => {
  const { user, updateUser } = useBuildOS();
  const { activeProject, portalState } = useCustomerPortalData();

  const updatePreferences = useCustomerPortalStore((s) => s.updatePreferences);
  const inviteCoOwner = useCustomerPortalStore((s) => s.inviteCoOwner);
  const removeCoOwner = useCustomerPortalStore((s) => s.removeCoOwner);
  const toggleDemoMode = useCustomerPortalStore((s) => s.toggleDemoMode);

  const [profileName, setProfileName] = useState(
    portalState.coOwners[0]?.name || user.name || 'Marcus Bennett'
  );
  const [phone, setPhone] = useState(portalState.preferences.phone);
  const [contactMethod, setContactMethod] = useState(
    portalState.preferences.preferredContactMethod
  );
  const [inviteName, setInviteName] = useState('');
  const [inviteRel, setInviteRel] = useState('Family Member');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] =
    useState<CoOwnerMember['accessLevel']>('Review & Comment Only');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeTextInput(profileName, 80);
    if (!cleanName) return;
    updateUser({ name: cleanName });
    updatePreferences(activeProject.id, {
      phone: sanitizeTextInput(phone, 32),
      preferredContactMethod: contactMethod,
    });
    setFeedback({ ok: true, text: 'Profile and contact preferences saved.' });
  };

  const handleInviteCoOwner = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeTextInput(inviteName, 80);
    const cleanEmail = sanitizeTextInput(inviteEmail, 120);
    if (!cleanName || !cleanEmail.includes('@')) {
      setFeedback({ ok: false, text: 'Enter a valid name and email address for the co-owner.' });
      return;
    }
    inviteCoOwner(activeProject.id, {
      name: cleanName,
      relationship: sanitizeTextInput(inviteRel, 50) || 'Co-Owner',
      email: cleanEmail,
      accessLevel: inviteRole,
      canApprove: inviteRole === 'Full Co-Owner',
      canViewBudget: inviteRole === 'Full Co-Owner' || inviteRole === 'Financial Viewer',
    });
    setInviteName('');
    setInviteEmail('');
    setFeedback({ ok: true, text: `Invitation queued for ${cleanName} (${inviteRole}).` });
  };

  const handlePasswordUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentPwd.length < 6 || newPwd.length < 10) {
      setFeedback({
        ok: false,
        text: 'New password must be at least 10 characters long.',
      });
      return;
    }
    if (newPwd !== confirmPwd) {
      setFeedback({ ok: false, text: 'New password and confirmation do not match.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    updatePreferences(activeProject.id, { lastPasswordUpdated: today });
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setFeedback({
      ok: true,
      text: `Security policy check passed and password rotation timestamp recorded (${today}).`,
    });
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg">
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          ACCOUNT, CO-OWNER ACCESS &amp; ACCESSIBILITY
        </span>
        <h1 className="font-headline text-headline-sm text-deep-navy">Profile &amp; Settings</h1>
        {feedback && (
          <div
            className={`mt-3 p-gutter-sm border rounded-xs font-body text-body-sm ${
              feedback.ok
                ? 'bg-success/10 border-success text-success'
                : 'bg-error/10 border-error text-error'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Owner Profile & Contact Preferences */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <h2 className="font-headline text-title-lg text-deep-navy border-b border-light-outline-variant pb-gutter-xs">
            Customer Profile
          </h2>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">Full Name</span>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">Phone Number</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Preferred Contact Method
            </span>
            <select
              value={contactMethod}
              onChange={(e) =>
                setContactMethod(
                  e.target.value as CustomerPreferenceSettings['preferredContactMethod']
                )
              }
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="Portal & Email">Portal &amp; Email</option>
              <option value="Email Only">Email Only</option>
              <option value="Phone Call">Phone Call</option>
            </select>
          </label>
          <button
            type="submit"
            className="mt-2 px-gutter-md py-2 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer self-start"
          >
            Save Profile
          </button>
        </form>

        {/* Notifications, Language & Accessibility */}
        <div className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-deep-navy border-b border-light-outline-variant pb-gutter-xs">
            Notifications, Language &amp; Accessibility
          </h2>

          <div className="space-y-2 font-body text-body-sm">
            {(
              [
                ['notifyApprovals', 'Approval requests & deadline reminders'],
                ['notifySiteUpdates', 'PM-verified site updates & photo releases'],
                ['notifyInvoices', 'Payment milestones & invoice statements'],
                ['notifyMessages', 'Direct messages from architect & PM'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between cursor-pointer py-1">
                <span className="text-deep-navy">{label}</span>
                <input
                  type="checkbox"
                  checked={portalState.preferences[key]}
                  onChange={(e) =>
                    updatePreferences(activeProject.id, { [key]: e.target.checked })
                  }
                />
              </label>
            ))}
          </div>

          <div className="pt-gutter-sm border-t border-light-outline-variant space-y-2">
            <label className="flex items-center justify-between gap-2 font-body text-body-sm">
              <span className="text-deep-navy">Portal Language</span>
              <select
                value={portalState.preferences.language}
                onChange={(e) =>
                  updatePreferences(activeProject.id, {
                    language: e.target.value as CustomerPreferenceSettings['language'],
                  })
                }
                className="px-2.5 py-1 bg-soft-stone border border-light-outline-variant rounded-xs"
              >
                <option value="English (US)">English (US)</option>
                <option value="English (UK)">English (UK)</option>
                <option value="Deutsch">Deutsch</option>
                <option value="Français">Français</option>
              </select>
            </label>

            <label className="flex items-center justify-between cursor-pointer font-body text-body-sm py-1">
              <span className="text-deep-navy">Large Reading Text</span>
              <input
                type="checkbox"
                checked={portalState.preferences.largeText}
                onChange={(e) =>
                  updatePreferences(activeProject.id, { largeText: e.target.checked })
                }
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer font-body text-body-sm py-1">
              <span className="text-deep-navy">High-Contrast Borders &amp; Labels</span>
              <input
                type="checkbox"
                checked={portalState.preferences.highContrast}
                onChange={(e) =>
                  updatePreferences(activeProject.id, { highContrast: e.target.checked })
                }
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer font-body text-body-sm py-1 border-t border-light-outline-variant pt-2">
              <span className="text-charcoal">
                Display Sample Demonstration Dataset Flag ({portalState.isDemoMode ? 'Demo' : 'Live'})
              </span>
              <input
                type="checkbox"
                checked={portalState.isDemoMode}
                onChange={(e) => toggleDemoMode(activeProject.id, e.target.checked)}
              />
            </label>
          </div>
        </div>

        {/* Authorized Family Members / Co-Owners */}
        <section className="lg:col-span-7 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-deep-navy border-b border-light-outline-variant pb-gutter-xs">
            Authorized Family Members &amp; Co-Owners
          </h2>

          <div className="divide-y divide-light-outline-variant">
            {portalState.coOwners.map((member) => (
              <div
                key={member.id}
                className="py-gutter-sm flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <p className="font-body text-body-sm font-medium text-deep-navy">
                    {member.name} ·{' '}
                    <span className="text-bronze-40">{member.relationship}</span>
                  </p>
                  <p className="font-mono text-[11px] text-light-outline">
                    {member.email} · {member.accessLevel} ({member.status})
                  </p>
                </div>
                {member.relationship !== 'Primary Owner' && (
                  <button
                    type="button"
                    onClick={() => removeCoOwner(activeProject.id, member.id)}
                    className="px-2.5 py-1 border border-error text-error rounded-xs font-mono text-[10px] uppercase cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleInviteCoOwner}
            className="pt-gutter-sm border-t border-light-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm"
          >
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Co-owner full name"
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Email address"
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
            <input
              type="text"
              value={inviteRel}
              onChange={(e) => setInviteRel(e.target.value)}
              placeholder="Relationship (e.g. Co-Owner)"
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as CoOwnerMember['accessLevel'])}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="Full Co-Owner">Full Co-Owner (Approve &amp; Budget)</option>
              <option value="Review & Comment Only">Review &amp; Comment Only</option>
              <option value="Financial Viewer">Financial Viewer</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-2 py-2 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Grant Authorized Project Access
            </button>
          </form>
        </section>

        {/* Security & Password */}
        <form
          onSubmit={handlePasswordUpdate}
          className="lg:col-span-5 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <div className="border-b border-light-outline-variant pb-gutter-xs flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-deep-navy">Security</h2>
            <span className="font-mono text-[10px] text-light-outline tabular-nums">
              Updated {portalState.preferences.lastPasswordUpdated}
            </span>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Current Password
            </span>
            <input
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              New Password (10+ characters)
            </span>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Confirm New Password
            </span>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </label>
          <button
            type="submit"
            className="mt-2 py-2 border border-deep-navy text-deep-navy hover:bg-deep-navy hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};

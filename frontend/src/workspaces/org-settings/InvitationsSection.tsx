import React, { useState } from 'react';
import type { CloudProjectInvite } from '../../services/cloudSyncService';
import type { ProjectRecord } from '../../types/buildos';
import type {
  OrgInvitation,
  OrgRoleDefinition,
  ProjectPermissionScope,
} from '../../types/orgSettings';

interface InvitationsSectionProps {
  invitations: OrgInvitation[];
  roles: OrgRoleDefinition[];
  projects: ProjectRecord[];
  canManage: boolean;
  cloudInvites?: CloudProjectInvite[];
  activeCloudProjectId?: string | null;
  onCreateInvite: (payload: {
    email: string;
    orgRoleId: string;
    projectIds: string[];
    discipline: string;
    permissionScope: ProjectPermissionScope;
    expiresAt: string;
    personalMessage?: string;
  }) => { ok: boolean; error?: string };
  onResendInvite: (invite: OrgInvitation) => void;
  onRevokeInvite: (invite: OrgInvitation) => void;
  onUpdateInvite: (inviteId: string, patch: Partial<OrgInvitation>, actionLabel: string) => void;
}

export const InvitationsSection: React.FC<InvitationsSectionProps> = ({
  invitations,
  roles,
  projects,
  canManage,
  cloudInvites = [],
  activeCloudProjectId = null,
  onCreateInvite,
  onResendInvite,
  onRevokeInvite,
  onUpdateInvite,
}) => {
  const defaultExpiry = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState(roles[4]?.id || roles[0]?.id || '');
  const [projectId, setProjectId] = useState(projects[0]?.id || 'PRJ-01');
  const [discipline, setDiscipline] = useState('Architecture');
  const [scope, setScope] = useState<ProjectPermissionScope>('Full Discipline');
  const [expiresAt, setExpiresAt] = useState(defaultExpiry);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [selectedInvite, setSelectedInvite] = useState<OrgInvitation | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = onCreateInvite({
      email,
      orgRoleId: roleId,
      projectIds: [projectId],
      discipline,
      permissionScope: scope,
      expiresAt: `${expiresAt}T23:59:59Z`,
      personalMessage: message,
    });
    if (!res.ok) {
      setFormError(res.error || 'Unable to create invitation.');
      return;
    }
    setFormError(null);
    setEmail('');
    setMessage('');
  }

  async function handleCopyInviteLink(inv: OrgInvitation) {
    const url = `${typeof window !== 'undefined' ? window.location.origin : 'https://buildos.local'}/accept-invite?token=${inv.inviteToken}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopyNotice(`Copied invite link for ${inv.email}`);
      setTimeout(() => setCopyNotice(null), 2500);
    } catch {
      setCopyNotice(`Invite token: ${inv.inviteToken}`);
    }
  }

  return (
    <section
      id="sec-invites"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            ONBOARDING QUEUE · {invitations.filter((i) => i.status === 'Pending').length} PENDING
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Invitation Management
          </h2>
        </div>
        {copyNotice && (
          <span className="font-mono text-mono-sm text-success">{copyNotice}</span>
        )}
      </div>

      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-sm grid grid-cols-1 md:grid-cols-3 gap-gutter-sm"
        >
          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Recipient Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="engineer@firm.example"
              className="w-full px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Organization Role
            </label>
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {roles
                .filter((r) => r.isActive)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Assigned Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Discipline
            </label>
            <select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value)}
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option>Architecture</option>
              <option>Structural</option>
              <option>Electrical</option>
              <option>Plumbing</option>
              <option>HVAC</option>
              <option>Interior Design</option>
              <option>Quantity Surveying</option>
              <option>Client / Owner</option>
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Permission Scope
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as ProjectPermissionScope)}
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="Full Discipline">Full Discipline</option>
              <option value="Contribute & Comment">Contribute &amp; Comment</option>
              <option value="Read-Only">Read-Only</option>
              <option value="Client Review">Client Review</option>
            </select>
          </div>

          <div>
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Expiration Date
            </label>
            <input
              type="date"
              required
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-gutter-xs py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-mono text-mono-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
              Personal Message (Optional)
            </label>
            <input
              type="text"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Welcome to the coordination workspace..."
              className="w-full px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full px-gutter-md py-gutter-xs bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              Issue Invitation
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="md:col-span-3 px-gutter-sm py-1.5 bg-error/10 border border-error/40 rounded-xs font-body text-body-sm text-error"
            >
              {formError}
            </div>
          )}
        </form>
      )}

      {activeCloudProjectId && (
        <div className="bg-ivory-95/70 border border-muted-bronze/50 rounded-xs p-gutter-sm flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-label text-[10px] uppercase text-bronze-40 block">
                LIVE FIRESTORE EMAIL INVITATIONS · AUTO-CLAIM ON SIGN-IN
              </span>
              <p className="font-body text-[12px] text-charcoal/80">
                Recipients signing in with a matching verified Google email automatically join this cloud project, or can open their invite link directly.
              </p>
            </div>
            <span className="font-mono text-[10px] text-deep-navy tabular-nums">
              {cloudInvites.length} CLOUD INVITES
            </span>
          </div>
          {cloudInvites.length > 0 && (
            <div className="divide-y divide-light-outline-variant bg-white border border-light-outline-variant rounded-xs">
              {cloudInvites.map((ci) => (
                <div
                  key={ci.id}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-body text-body-sm font-medium text-deep-navy">
                        {ci.email}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${
                          ci.status === 'accepted'
                            ? 'bg-success/10 border-success/40 text-success'
                            : 'bg-ivory-95 border-muted-bronze text-bronze-40'
                        }`}
                      >
                        {ci.status}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-light-outline block">
                      {ci.role} · Project {ci.projectName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const joinUrl = `${window.location.origin}/?inviteProject=${encodeURIComponent(
                        activeCloudProjectId
                      )}&inviteId=${encodeURIComponent(ci.id)}`;
                      try {
                        await navigator.clipboard.writeText(joinUrl);
                        setCopyNotice(`Copied cloud invite URL for ${ci.email}`);
                        setTimeout(() => setCopyNotice(null), 2800);
                      } catch {
                        setCopyNotice(joinUrl);
                      }
                    }}
                    className="px-2.5 py-1 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Copy Join URL
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Invitation list */}
      <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs">
        {invitations.length === 0 ? (
          <p className="p-gutter-md text-center font-body text-body-sm text-light-outline">
            No invitations issued yet.
          </p>
        ) : (
          invitations.map((inv) => {
            const isExpired =
              inv.status === 'Pending' &&
              new Date(inv.expiresAt).getTime() < Date.now();
            const displayStatus = isExpired ? 'Expired' : inv.status;

            return (
              <div
                key={inv.id}
                className="p-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm hover:bg-soft-stone/40"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-body text-body-sm font-medium text-deep-navy">
                      {inv.email}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 border rounded-xs font-mono text-[10px] uppercase ${
                        displayStatus === 'Pending'
                          ? 'bg-ivory-95 border-muted-bronze text-bronze-40'
                          : displayStatus === 'Accepted'
                            ? 'bg-success/10 border-success/40 text-success'
                            : 'bg-error/10 border-error/30 text-error'
                      }`}
                    >
                      {displayStatus}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-light-outline block">
                    {inv.orgRoleName} · {inv.discipline} · {inv.permissionScope} · Expires {inv.expiresAt.slice(0, 10)}
                  </span>
                  <span className="font-body text-[11px] text-charcoal/70 block">
                    {inv.deliveryNote}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedInvite(inv)}
                    className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase hover:border-light-secondary cursor-pointer"
                  >
                    Details
                  </button>
                  {inv.status === 'Pending' && !isExpired && (
                    <button
                      type="button"
                      onClick={() => handleCopyInviteLink(inv)}
                      className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase hover:border-light-secondary cursor-pointer"
                    >
                      Copy Link
                    </button>
                  )}
                  {canManage && (inv.status === 'Pending' || isExpired) && (
                    <>
                      <button
                        type="button"
                        onClick={() => onResendInvite(inv)}
                        className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-deep-navy hover:border-light-secondary cursor-pointer"
                      >
                        Resend
                      </button>
                      <button
                        type="button"
                        onClick={() => onRevokeInvite(inv)}
                        className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase text-error hover:border-error cursor-pointer"
                      >
                        Revoke
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Detail inspection modal/panel */}
      {selectedInvite && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/60 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          aria-label={`Invitation ${selectedInvite.id}`}
        >
          <div className="bg-white border border-light-outline-variant rounded-xs max-w-lg w-full p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-start justify-between border-b border-light-outline-variant pb-2">
              <div>
                <span className="font-mono text-[11px] text-bronze-40 uppercase">
                  {selectedInvite.id}
                </span>
                <h3 className="font-headline text-title-lg text-deep-navy">
                  {selectedInvite.email}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvite(null)}
                className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-[11px] uppercase cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 font-body text-body-sm">
              <div>
                <span className="text-light-outline text-[11px] block">Role</span>
                <span>{selectedInvite.orgRoleName}</span>
              </div>
              <div>
                <span className="text-light-outline text-[11px] block">Scope</span>
                <span>{selectedInvite.permissionScope}</span>
              </div>
              <div>
                <span className="text-light-outline text-[11px] block">Invited By</span>
                <span>{selectedInvite.invitedBy}</span>
              </div>
              <div>
                <span className="text-light-outline text-[11px] block">Expires</span>
                <span className="font-mono">{selectedInvite.expiresAt.slice(0, 10)}</span>
              </div>
            </div>
            {selectedInvite.personalMessage && (
              <p className="p-2 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm">
                "{selectedInvite.personalMessage}"
              </p>
            )}
            {canManage && selectedInvite.status === 'Pending' && (
              <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between gap-2">
                <select
                  value={selectedInvite.orgRoleId}
                  onChange={(e) => {
                    const nextRole = roles.find((r) => r.id === e.target.value);
                    if (nextRole) {
                      const updated = {
                        ...selectedInvite,
                        orgRoleId: nextRole.id,
                        orgRoleName: nextRole.name,
                      };
                      setSelectedInvite(updated);
                      onUpdateInvite(
                        selectedInvite.id,
                        { orgRoleId: nextRole.id, orgRoleName: nextRole.name },
                        'Edited Pending Invitation Role'
                      );
                    }
                  }}
                  aria-label="Edit pending invite role"
                  className="px-2 py-1 border border-light-outline-variant rounded-xs font-body text-body-sm"
                >
                  {roles
                    .filter((r) => r.isActive)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    handleCopyInviteLink(selectedInvite);
                  }}
                  className="px-gutter-sm py-1 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Copy Invite Link
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

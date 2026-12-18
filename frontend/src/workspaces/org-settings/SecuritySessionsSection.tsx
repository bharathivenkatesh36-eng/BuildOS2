import React, { useState } from 'react';
import type { CloudClientShareLink } from '../../services/cloudSyncService';
import type { ProjectRecord } from '../../types/buildos';
import type {
  ActiveSessionRecord,
  SecurityPolicySummary,
  SharedAccessLinkRecord,
} from '../../types/orgSettings';

interface SecuritySessionsSectionProps {
  sessions: ActiveSessionRecord[];
  securityPolicy: SecurityPolicySummary;
  sharedLinks: SharedAccessLinkRecord[];
  projects: ProjectRecord[];
  canManageSecurity: boolean;
  cloudShareLinks?: CloudClientShareLink[];
  activeCloudProjectId?: string | null;
  onRevokeCloudShareLink?: (tokenId: string) => void;
  onRevokeSession: (sessionId: string) => void;
  onRevokeAllOtherSessions: () => void;
  onCreateSharedLink: (link: Omit<SharedAccessLinkRecord, 'id' | 'createdAt' | 'status' | 'tokenPreview'>) => void;
  onRequestRevokeLink: (link: SharedAccessLinkRecord) => void;
}

export const SecuritySessionsSection: React.FC<SecuritySessionsSectionProps> = ({
  sessions,
  securityPolicy,
  sharedLinks,
  projects,
  canManageSecurity,
  cloudShareLinks = [],
  activeCloudProjectId = null,
  onRevokeCloudShareLink,
  onRevokeSession,
  onRevokeAllOtherSessions,
  onCreateSharedLink,
  onRequestRevokeLink,
}) => {
  const [linkName, setLinkName] = useState('');
  const [linkRecipient, setLinkRecipient] = useState('');
  const [linkProjectId, setLinkProjectId] = useState(projects[0]?.id || 'PRJ-01');
  const [linkScope, setLinkScope] = useState<SharedAccessLinkRecord['scope']>('Read & Approve');
  const [linkExpiry, setLinkExpiry] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [showNewLinkForm, setShowNewLinkForm] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const otherActiveSessions = sessions.filter((s) => !s.isCurrent && s.status === 'Active');

  function handleIssueLink(e: React.FormEvent) {
    e.preventDefault();
    if (!linkName.trim() || !linkRecipient.trim()) return;
    const proj = projects.find((p) => p.id === linkProjectId) || projects[0];
    onCreateSharedLink({
      name: linkName.trim(),
      projectId: proj.id,
      projectName: proj.name,
      recipientLabel: linkRecipient.trim(),
      scope: linkScope,
      expiresAt: `${linkExpiry}T23:59:59Z`,
    });
    setLinkName('');
    setLinkRecipient('');
    setShowNewLinkForm(false);
  }

  return (
    <section
      id="sec-security"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            SESSIONS, ACCESS LINKS &amp; IDENTITY POLICY
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Security &amp; Active Sessions
          </h2>
        </div>

        {canManageSecurity && otherActiveSessions.length > 0 && (
          <button
            type="button"
            onClick={onRevokeAllOtherSessions}
            className="px-gutter-sm py-gutter-xs border border-error text-error hover:bg-error/10 rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Revoke All Other Sessions ({otherActiveSessions.length})
          </button>
        )}
      </div>

      {/* Honest Account Security Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
        <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Two-Factor Authentication
          </span>
          <span
            className={`font-mono text-mono-sm block mt-1 ${
              securityPolicy.twoFactorConfigured ? 'text-success' : 'text-bronze-40'
            }`}
          >
            {securityPolicy.twoFactorConfigured ? 'Configured & Active' : 'Not Enforced (Local Mode)'}
          </span>
          <span className="font-body text-[11px] text-charcoal/80 block mt-0.5">
            {securityPolicy.twoFactorMethodLabel}
          </span>
        </div>

        <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            SSO &amp; Login Policy
          </span>
          <span className="font-mono text-mono-sm text-deep-navy block mt-1">
            {securityPolicy.ssoConfigured ? 'SAML / OIDC Active' : 'Standard Workspace Auth'}
          </span>
          <span className="font-body text-[11px] text-charcoal/80 block mt-0.5">
            {securityPolicy.loginPolicySummary}
          </span>
        </div>

        <div className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs">
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Credential Hygiene
          </span>
          <span className="font-mono text-mono-sm text-deep-navy block mt-1">
            Managed by Identity Provider
          </span>
          <span className="font-body text-[11px] text-charcoal/80 block mt-0.5">
            Session lifetime: {securityPolicy.sessionTimeoutHours}h · Password secrets are never stored in browser settings.
          </span>
        </div>
      </div>

      {/* Active Sessions */}
      <div>
        <h3 className="font-label text-label-md uppercase text-deep-navy mb-2">
          Active Sessions ({sessions.filter((s) => s.status === 'Active').length})
        </h3>
        <div className="flex flex-col gap-gutter-xs">
          {sessions.map((sess) => (
            <div
              key={sess.id}
              className="p-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-body text-body-sm font-medium text-deep-navy">
                    {sess.deviceLabel}
                  </span>
                  {sess.isCurrent && (
                    <span className="px-1.5 py-0.5 bg-success/10 border border-success/40 rounded-xs font-mono text-[10px] uppercase text-success">
                      Current Session
                    </span>
                  )}
                  {sess.status === 'Revoked' && (
                    <span className="px-1.5 py-0.5 bg-error/10 border border-error/30 rounded-xs font-mono text-[10px] uppercase text-error">
                      Revoked
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-light-outline block">
                  {sess.browserSummary} · {sess.approximateRegion}
                </span>
                <span className="font-mono text-[10px] text-charcoal/70 block">
                  Started {sess.startedAt.slice(0, 16).replace('T', ' ')} · Expires {sess.expiresAt.slice(0, 10)}
                </span>
              </div>

              {!sess.isCurrent && canManageSecurity && (
                <button
                  type="button"
                  disabled={sess.status === 'Revoked'}
                  onClick={() => onRevokeSession(sess.id)}
                  className="px-gutter-sm py-1 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-error hover:border-error disabled:opacity-40 cursor-pointer"
                >
                  {sess.status === 'Revoked' ? 'Revoked' : 'Revoke Session'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Shared Access Links */}
      <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-label text-label-md uppercase text-deep-navy">
            Shared External Access Links ({sharedLinks.length})
          </h3>
          {canManageSecurity && (
            <button
              type="button"
              onClick={() => setShowNewLinkForm((v) => !v)}
              className="px-gutter-sm py-1 border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              {showNewLinkForm ? 'Cancel' : 'Create Access Link'}
            </button>
          )}
        </div>

        {showNewLinkForm && canManageSecurity && (
          <form
            onSubmit={handleIssueLink}
            className="bg-ivory-95 border border-muted-bronze rounded-xs p-gutter-sm grid grid-cols-1 md:grid-cols-5 gap-2 items-end"
          >
            <input
              type="text"
              required
              value={linkName}
              onChange={(e) => setLinkName(e.target.value)}
              placeholder="Link label"
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
            <input
              type="text"
              required
              value={linkRecipient}
              onChange={(e) => setLinkRecipient(e.target.value)}
              placeholder="Recipient name"
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
            <select
              value={linkProjectId}
              onChange={(e) => setLinkProjectId(e.target.value)}
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={linkScope}
              onChange={(e) => setLinkScope(e.target.value as SharedAccessLinkRecord['scope'])}
              className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              <option value="Read & Approve">Read &amp; Approve</option>
              <option value="Read-Only Drawings">Read-Only Drawings</option>
              <option value="Milestone Progress">Milestone Progress</option>
            </select>
            <div className="flex gap-1">
              <input
                type="date"
                required
                value={linkExpiry}
                onChange={(e) => setLinkExpiry(e.target.value)}
                className="flex-1 px-1.5 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[11px]"
              />
              <button
                type="submit"
                className="px-3 py-1 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-xs">
          {sharedLinks.map((lnk) => (
            <div
              key={lnk.id}
              className="p-gutter-sm flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <span className="font-body text-body-sm font-medium text-deep-navy block">
                  {lnk.name} · <span className="text-bronze-40">{lnk.scope}</span>
                </span>
                <span className="font-mono text-[11px] text-light-outline block">
                  Recipient: {lnk.recipientLabel} · {lnk.tokenPreview} · Expires {lnk.expiresAt.slice(0, 10)}
                  {lnk.lastUsedAt ? ` · Last used ${lnk.lastUsedAt.slice(0, 10)}` : ''}
                </span>
              </div>
              <button
                type="button"
                disabled={!canManageSecurity || lnk.status === 'Revoked'}
                onClick={() => onRequestRevokeLink(lnk)}
                className={`px-gutter-sm py-1 border rounded-xs font-label text-label-sm uppercase ${
                  lnk.status === 'Revoked'
                    ? 'border-light-outline-variant text-light-outline cursor-default'
                    : 'border-light-outline-variant text-error hover:border-error cursor-pointer'
                }`}
              >
                {lnk.status === 'Revoked' ? 'Revoked' : 'Revoke Link'}
              </button>
            </div>
          ))}
        </div>

        {activeCloudProjectId && cloudShareLinks.length > 0 && (
          <div className="mt-2 bg-ivory-95/70 border border-muted-bronze/50 rounded-xs p-gutter-sm flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-[10px] uppercase text-bronze-40">
                LIVE CLOUD CLIENT REVIEW LINKS ({cloudShareLinks.length})
              </span>
              {copiedToken && (
                <span className="font-mono text-[10px] text-success">
                  Copied review link ({copiedToken.slice(0, 10)}…)
                </span>
              )}
            </div>
            <div className="divide-y divide-light-outline-variant bg-white border border-light-outline-variant rounded-xs">
              {cloudShareLinks.map((cl) => (
                <div
                  key={cl.id}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-body text-body-sm font-medium text-deep-navy">
                        {cl.label}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${
                          cl.active
                            ? 'bg-success/10 border-success/40 text-success'
                            : 'bg-error/10 border-error/30 text-error'
                        }`}
                      >
                        {cl.active ? 'Active' : 'Revoked'}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-light-outline block">
                      {cl.projectName} · {cl.revision} · {cl.clashFreePct}% Clash-Free
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {cl.active && (
                      <button
                        type="button"
                        onClick={async () => {
                          const shareUrl = `${window.location.origin}/?portal=client&project=${encodeURIComponent(
                            activeCloudProjectId
                          )}&token=${encodeURIComponent(cl.id)}`;
                          try {
                            await navigator.clipboard.writeText(shareUrl);
                            setCopiedToken(cl.id);
                            setTimeout(() => setCopiedToken(null), 2500);
                          } catch {
                            setCopiedToken(shareUrl);
                          }
                        }}
                        className="px-2.5 py-1 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                      >
                        Copy Client URL
                      </button>
                    )}
                    {canManageSecurity && cl.active && onRevokeCloudShareLink && (
                      <button
                        type="button"
                        onClick={() => onRevokeCloudShareLink(cl.id)}
                        className="px-2.5 py-1 border border-error/40 text-error hover:bg-error/10 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

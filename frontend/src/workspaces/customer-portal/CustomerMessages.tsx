import React, { useEffect, useMemo, useState } from 'react';
import { useBuildOS } from '../../context/BuildOSContext';
import {
  createPortalUpdateCloud,
  subscribeProjectPortalUpdates,
  type CloudPortalUpdate,
} from '../../services/cloudSyncService';
import { sanitizeTextInput } from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import { useCustomerPortalData } from './customerPortalHooks';

export const CustomerMessages: React.FC = () => {
  const { authReady, firebaseUser, activeCloudProjectId } = useBuildOS();
  const { activeProject, portalState, accessCtx } = useCustomerPortalData();
  const addMessageReply = useCustomerPortalStore((s) => s.addMessageReply);
  const createMessageThread = useCustomerPortalStore((s) => s.createMessageThread);
  const markThreadRead = useCustomerPortalStore((s) => s.markThreadRead);
  const [cloudMessages, setCloudMessages] = useState<CloudPortalUpdate[]>([]);

  const isCloudLive = Boolean(authReady && firebaseUser && firebaseUser.emailVerified && activeCloudProjectId);

  useEffect(() => {
    if (!isCloudLive || !activeCloudProjectId) {
      setCloudMessages([]);
      return;
    }
    const unsub = subscribeProjectPortalUpdates(activeCloudProjectId, (items) => {
      setCloudMessages(items.filter((i) => i.kind === 'message'));
    });
    return () => unsub();
  }, [isCloudLive, activeCloudProjectId]);

  const [selectedThreadId, setSelectedThreadId] = useState<string>(
    portalState.threads[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [replyText, setReplyText] = useState('');
  const [attachmentLabel, setAttachmentLabel] = useState('');
  const [newThreadOpen, setNewThreadOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newStaffId, setNewStaffId] = useState(portalState.staffContacts[0]?.id || '');
  const [newLinkedContext, setNewLinkedContext] = useState('');
  const [newBody, setNewBody] = useState('');

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return portalState.threads;
    return portalState.threads.filter(
      (t) =>
        t.subject.toLowerCase().includes(q) ||
        t.participantName.toLowerCase().includes(q) ||
        t.messages.some((m) => m.body.toLowerCase().includes(q))
    );
  }, [portalState.threads, searchQuery]);

  const activeThread =
    filteredThreads.find((t) => t.id === selectedThreadId) || filteredThreads[0] || null;

  const handleSelectThread = (threadId: string) => {
    setSelectedThreadId(threadId);
    markThreadRead(activeProject.id, threadId);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread) return;
    const clean = sanitizeTextInput(replyText, 2000);
    if (!clean) return;
    addMessageReply(
      activeProject.id,
      activeThread.id,
      accessCtx.userName,
      clean,
      attachmentLabel || undefined
    );
    if (isCloudLive && activeCloudProjectId && firebaseUser) {
      void createPortalUpdateCloud(activeCloudProjectId, firebaseUser.uid, {
        authorName: accessCtx.userName,
        kind: 'message',
        title: activeThread.subject,
        detail: clean,
        status: 'pending',
      }).catch(() => {});
    }
    setReplyText('');
    setAttachmentLabel('');
  };

  const handleCreateThread = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSub = sanitizeTextInput(newSubject, 160);
    const cleanBody = sanitizeTextInput(newBody, 2000);
    if (!cleanSub || !cleanBody) return;
    const staff =
      portalState.staffContacts.find((s) => s.id === newStaffId) || portalState.staffContacts[0];
    createMessageThread({
      projectId: activeProject.id,
      subject: cleanSub,
      participantName: staff?.name || 'David Kim, PE',
      participantRole: staff?.title || 'Assigned Project Manager',
      linkedContextLabel: sanitizeTextInput(newLinkedContext, 100) || undefined,
      senderName: accessCtx.userName,
      body: cleanBody,
    });
    if (isCloudLive && activeCloudProjectId && firebaseUser) {
      void createPortalUpdateCloud(activeCloudProjectId, firebaseUser.uid, {
        authorName: accessCtx.userName,
        kind: 'message',
        title: cleanSub,
        detail: cleanBody,
        status: 'pending',
      }).catch(() => {});
    }
    setNewSubject('');
    setNewLinkedContext('');
    setNewBody('');
    setNewThreadOpen(false);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            PROJECT COMMUNICATION LOG
          </span>
          <h1 className="font-headline text-headline-sm text-deep-navy">
            Messages with Your Project Team
          </h1>
          <p className="font-body text-body-sm text-light-outline mt-1">
            Direct conversations with your assigned Project Manager, Lead Architect, and Interior
            Designer.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setNewThreadOpen(true)}
          className="inline-flex items-center gap-1.5 px-gutter-md py-2 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-label-sm uppercase cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">add_comment</span>
          New Conversation
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Thread List */}
        <div className="lg:col-span-4 bg-white border border-light-outline-variant rounded-xs flex flex-col">
          <div className="p-gutter-sm border-b border-light-outline-variant">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              aria-label="Search conversations"
              className="w-full px-gutter-sm py-1.5 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
            />
          </div>

          <div className="divide-y divide-light-outline-variant">
            {filteredThreads.length === 0 ? (
              <div className="p-gutter-md text-body-sm text-light-outline">
                No conversations match your search.
              </div>
            ) : (
              filteredThreads.map((thr) => {
                const isSelected = activeThread?.id === thr.id;
                return (
                  <button
                    key={thr.id}
                    type="button"
                    onClick={() => handleSelectThread(thr.id)}
                    className={`w-full text-left p-gutter-md cursor-pointer ${
                      isSelected ? 'bg-ivory-95' : 'hover:bg-soft-stone'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase text-bronze-40 truncate">
                        {thr.participantName}
                      </span>
                      {thr.unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 bg-deep-navy text-white font-mono text-[10px] rounded-xs tabular-nums">
                          {thr.unreadCount} NEW
                        </span>
                      )}
                    </div>
                    <h2 className="font-body text-title-sm text-deep-navy mt-0.5">{thr.subject}</h2>
                    {thr.linkedContextLabel && (
                      <p className="font-mono text-[10px] text-light-outline mt-0.5">
                        {thr.linkedContextLabel}
                      </p>
                    )}
                    <p className="font-mono text-[10px] text-light-outline mt-1 tabular-nums">
                      Updated {thr.updatedAt}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation */}
        <div className="lg:col-span-8 bg-white border border-light-outline-variant rounded-xs flex flex-col">
          {!activeThread ? (
            <div className="p-gutter-xl text-center font-body text-body-sm text-light-outline">
              Select a conversation to view messages.
            </div>
          ) : (
            <>
              <div className="p-gutter-md border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2 bg-soft-stone">
                <div>
                  <h2 className="font-headline text-title-lg text-deep-navy">
                    {activeThread.subject}
                  </h2>
                  <p className="font-mono text-[11px] text-bronze-40">
                    {activeThread.participantName} · {activeThread.participantRole}
                    {activeThread.linkedContextLabel ? ` · ${activeThread.linkedContextLabel}` : ''}
                  </p>
                </div>
              </div>

              <div className="p-gutter-md flex flex-col gap-gutter-sm max-h-[420px] overflow-y-auto">
                {activeThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-gutter-md border rounded-xs ${
                      msg.isCustomer
                        ? 'bg-ivory-95 border-muted-bronze ml-0 sm:ml-8'
                        : 'bg-soft-stone border-light-outline-variant mr-0 sm:mr-8'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-bronze-40 mb-1">
                      <span>
                        {msg.senderName} · {msg.senderRole}
                      </span>
                      <span className="tabular-nums">{msg.timestamp}</span>
                    </div>
                    <p className="font-body text-body-sm text-deep-navy whitespace-pre-wrap break-words">
                      {msg.body}
                    </p>
                    {msg.attachments.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {msg.attachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              attach_file
                            </span>
                            {att.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {cloudMessages.length > 0 && (
                  <div className="p-gutter-sm bg-ivory-95/80 border border-muted-bronze/40 rounded-xs">
                    <span className="font-mono text-[10px] uppercase text-bronze-40 block mb-1">
                      Live Cloud Thread Feed ({cloudMessages.length})
                    </span>
                    <div className="space-y-1">
                      {cloudMessages.slice(0, 3).map((cm) => (
                        <div key={cm.id} className="font-body text-body-sm text-deep-navy">
                          <span className="font-mono text-[10px] text-bronze-40">{cm.authorName}:</span>{' '}
                          {cm.detail || cm.title}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm bg-soft-stone"
              >
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a message to your project team..."
                  aria-label="Reply message"
                  className="w-full p-gutter-sm bg-white border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-mono text-[11px] text-charcoal cursor-pointer">
                    <span className="material-symbols-outlined text-[16px] text-bronze-40">
                      attach_file
                    </span>
                    <span>{attachmentLabel || 'Attach reference file (optional)'}</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setAttachmentLabel(file.name);
                      }}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!accessCtx.permissions.canComment}
                    className="px-gutter-md py-1.5 bg-deep-navy text-white hover:bg-navy-20 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Send Reply
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New Thread Modal */}
      {newThreadOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateThread}
            className="bg-white border border-light-outline-variant rounded-xs max-w-lg w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <h2 className="font-headline text-headline-sm text-deep-navy">
                Start New Conversation
              </h2>
              <button
                type="button"
                onClick={() => setNewThreadOpen(false)}
                className="text-light-outline hover:text-deep-navy cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Authorized Recipient
              </span>
              <select
                value={newStaffId}
                onChange={(e) => setNewStaffId(e.target.value)}
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                {portalState.staffContacts.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} · {st.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">Subject</span>
              <input
                type="text"
                required
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="e.g. Primary Bath Vanity Mirror Height"
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Linked Room / Request (Optional)
              </span>
              <input
                type="text"
                value={newLinkedContext}
                onChange={(e) => setNewLinkedContext(e.target.value)}
                placeholder="e.g. Primary Suite · Level 02"
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">Message</span>
              <textarea
                rows={4}
                required
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Type your question or update..."
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              />
            </label>

            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setNewThreadOpen(false)}
                className="px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Send Message
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

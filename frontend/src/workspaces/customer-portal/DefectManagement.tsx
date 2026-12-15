import React, { useMemo, useState } from 'react';
import { sanitizeTextInput } from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type { DefectCategory, DefectTicketRecord } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

const DEFECT_CATEGORIES: DefectCategory[] = [
  'Paint / Wall Finish',
  'Flooring / Tile Alignment',
  'Door / Window Hardware',
  'Plumbing Leak / Drainage',
  'Electrical / Lighting',
  'HVAC Airflow / Noise',
  'Millwork / Cabinetry',
];

export const DefectManagement: React.FC = () => {
  const { activeProject, model, portalState, accessCtx } = useCustomerPortalData();
  const createDefectTicket = useCustomerPortalStore((s) => s.createDefectTicket);
  const updateDefectStatusByCustomer = useCustomerPortalStore(
    (s) => s.updateDefectStatusByCustomer
  );

  const [floorId, setFloorId] = useState(model.floors[0]?.id || 'FL-1');
  const [roomName, setRoomName] = useState(model.rooms[0]?.name || 'Great Room');
  const [componentName, setComponentName] = useState('');
  const [category, setCategory] = useState<DefectCategory>('Paint / Wall Finish');
  const [priority, setPriority] = useState<'Standard' | 'Urgent'>('Standard');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<
    Array<{ id: string; name: string; dataUrl: string }>
  >([]);
  const [disputeDrafts, setDisputeDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const floorRooms = useMemo(
    () => model.rooms.filter((r) => r.floorId === floorId),
    [model.rooms, floorId]
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
      setFeedback('Please attach an image file under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachments((prev) => [
          ...prev,
          { id: `DF-ATT-${Date.now()}`, name: file.name, dataUrl: reader.result as string },
        ]);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitDefect = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDesc = sanitizeTextInput(description, 1500);
    if (cleanDesc.length < 8) {
      setFeedback('Please provide a clear description (at least 8 characters).');
      return;
    }
    const ticket = createDefectTicket(activeProject.id, {
      floorId,
      roomIdOrName: roomName,
      componentName: sanitizeTextInput(componentName, 120) || roomName,
      category,
      priority,
      description: cleanDesc,
      attachments,
      submittedBy: accessCtx.userName,
    });
    setComponentName('');
    setDescription('');
    setAttachments([]);
    setFeedback(`Logged snag ticket ${ticket.ticketCode} (${ticket.assignedTeam}).`);
  };

  const statusTone = (status: DefectTicketRecord['status']) => {
    switch (status) {
      case 'Customer Confirmed':
      case 'Closed':
        return 'bg-success/10 border-success text-success';
      case 'Resolved':
        return 'bg-ivory-95 border-muted-bronze text-bronze-30';
      default:
        return 'bg-soft-stone border-light-outline-variant text-deep-navy';
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg">
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          SNAGGING, WARRANTY &amp; ISSUE RESOLUTION
        </span>
        <h1 className="font-headline text-headline-sm text-deep-navy">
          Support &amp; Defect Management
        </h1>
        <p className="font-body text-body-sm text-light-outline mt-1">
          Report site finish or system snags by room, track assigned crew progress, and confirm or
          dispute resolutions before ticket closure.
        </p>
        {feedback && (
          <div className="mt-3 p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy">
            {feedback}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Report Defect Form */}
        <form
          onSubmit={handleSubmitDefect}
          className="lg:col-span-5 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <h2 className="font-headline text-title-lg text-deep-navy border-b border-light-outline-variant pb-gutter-xs">
            Report a Defect or Snag
          </h2>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">Floor Level</span>
            <select
              value={floorId}
              onChange={(e) => {
                setFloorId(e.target.value);
                const first = model.rooms.find((r) => r.floorId === e.target.value);
                if (first) setRoomName(first.name);
              }}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {model.floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.shortLabel} · {f.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">Room / Zone</span>
            <select
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {floorRooms.length === 0 ? (
                <option value="Entry Vestibule">Entry Vestibule</option>
              ) : (
                floorRooms.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))
              )}
              <option value="Exterior Courtyard">Exterior Courtyard</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Specific Component / Fixture
            </span>
            <input
              type="text"
              value={componentName}
              onChange={(e) => setComponentName(e.target.value)}
              placeholder="e.g. Pivot Door Handle, Travertine Grout Seam"
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DefectCategory)}
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                {DEFECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Standard' | 'Urgent')}
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                <option value="Standard">Standard (5 Days)</option>
                <option value="Urgent">Urgent (48 Hours)</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">Description</span>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the observed defect clearly..."
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-deep-navy">
              Photo Evidence (Optional)
            </span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} />
            {attachments.length > 0 && (
              <span className="font-mono text-[10px] text-success">
                Attached: {attachments.map((a) => a.name).join(', ')}
              </span>
            )}
          </label>

          <button
            type="submit"
            disabled={!accessCtx.permissions.canReportDefects}
            className="mt-2 py-2 bg-deep-navy text-white hover:bg-navy-20 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase cursor-pointer"
          >
            Submit Defect Ticket
          </button>
        </form>

        {/* Defect Lifecycle Tracker */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          {portalState.defects.map((ticket) => (
            <div
              key={ticket.id}
              className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-gutter-xs">
                <div>
                  <span className="font-mono text-[11px] uppercase text-bronze-40">
                    {ticket.ticketCode} · {ticket.category} · {ticket.priority}
                  </span>
                  <h3 className="font-headline text-title-lg text-deep-navy">
                    {ticket.roomIdOrName} — {ticket.componentName}
                  </h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${statusTone(
                    ticket.status
                  )}`}
                >
                  {ticket.status}
                </span>
              </div>

              <p className="font-body text-body-sm text-charcoal">{ticket.description}</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] bg-soft-stone p-gutter-sm border border-light-outline-variant rounded-xs">
                <div>
                  <span className="text-light-outline block text-[10px] uppercase">Assigned Crew</span>
                  <span className="text-deep-navy">{ticket.assignedTeam}</span>
                </div>
                <div>
                  <span className="text-light-outline block text-[10px] uppercase">Submitted</span>
                  <span className="text-deep-navy tabular-nums">{ticket.submittedAt}</span>
                </div>
                <div>
                  <span className="text-light-outline block text-[10px] uppercase">
                    Expected Response
                  </span>
                  <span className="text-deep-navy tabular-nums">{ticket.expectedResponseDate}</span>
                </div>
              </div>

              {ticket.resolutionNotes && (
                <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy">
                  <strong>Resolution Notes:</strong> {ticket.resolutionNotes}
                </div>
              )}

              {/* Customer Confirm or Dispute */}
              {ticket.status === 'Resolved' && (
                <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateDefectStatusByCustomer(
                          activeProject.id,
                          ticket.id,
                          'Customer Confirmed',
                          'Client inspected and confirmed resolution.'
                        )
                      }
                      className="px-3 py-1.5 bg-success text-white rounded-xs font-label text-[11px] uppercase cursor-pointer"
                    >
                      Confirm Resolution
                    </button>
                    <input
                      type="text"
                      value={disputeDrafts[ticket.id] || ''}
                      onChange={(e) =>
                        setDisputeDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                      }
                      placeholder="If unresolved, describe issue..."
                      className="flex-1 min-w-[180px] px-2.5 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateDefectStatusByCustomer(
                          activeProject.id,
                          ticket.id,
                          'Work in Progress',
                          sanitizeTextInput(
                            disputeDrafts[ticket.id] || 'Client requested re-inspection.',
                            400
                          )
                        )
                      }
                      className="px-3 py-1.5 border border-error text-error hover:bg-error/10 rounded-xs font-label text-[11px] uppercase cursor-pointer"
                    >
                      Dispute / Reopen
                    </button>
                  </div>
                </div>
              )}

              {ticket.status === 'Customer Confirmed' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateDefectStatusByCustomer(
                        activeProject.id,
                        ticket.id,
                        'Closed',
                        'Closed after client confirmation.'
                      )
                    }
                    className="px-3 py-1 border border-light-outline-variant rounded-xs font-mono text-[10px] uppercase text-deep-navy cursor-pointer"
                  >
                    Archive as Closed
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

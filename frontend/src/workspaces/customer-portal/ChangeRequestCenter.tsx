import React, { useMemo, useState } from 'react';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import {
  customerPortalService,
  formatPortalCurrency,
  sanitizeTextInput,
} from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type { CustomerChangeCategory } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

const CHANGE_CATEGORIES: CustomerChangeCategory[] = [
  'Room Layout Adjustment',
  'Door / Window Change',
  'Material Change',
  'Kitchen / Bath Layout',
  'Electrical Point Addition',
  'Plumbing Fixture Location',
  'Interior Finish Change',
  'Budget Optimization',
];

export const ChangeRequestCenter: React.FC = () => {
  const { activeProject, model, portalState, accessCtx, safeBudget } = useCustomerPortalData();
  const addChangeRequest = useCustomerPortalStore((s) => s.addChangeRequest);
  const createVcChangeRequest = useVersionControlStore((s) => s.createChangeRequest);
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);

  const [step, setStep] = useState<number>(1);
  const [floorId, setFloorId] = useState<string>(model.floors[0]?.id || 'FL-1');
  const [roomOrComponentId, setRoomOrComponentId] = useState<string>(
    model.rooms[0]?.id || 'RM-101'
  );
  const [category, setCategory] = useState<CustomerChangeCategory>('Room Layout Adjustment');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<
    Array<{ id: string; name: string; dataUrl: string; sizeBytes: number }>
  >([]);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedFloor = model.floors.find((f) => f.id === floorId) || model.floors[0];

  const componentOptions = useMemo(() => {
    const rooms = model.rooms
      .filter((r) => r.floorId === floorId)
      .map((r) => ({ id: r.id, label: `Room: ${r.name} (${r.code})` }));
    const openings = model.openings
      .filter((o) => o.floorId === floorId)
      .slice(0, 12)
      .map((o) => ({ id: o.id, label: `${o.kind === 'door' ? 'Door' : 'Window'}: ${o.name}` }));
    const interiorObjs = model.objects
      .filter((o) => o.floorId === floorId && (o.discipline === 'Interior' || o.kind === 'furniture'))
      .slice(0, 12)
      .map((o) => ({ id: o.id, label: `Feature: ${o.name}` }));
    return [...rooms, ...openings, ...interiorObjs];
  }, [model.rooms, model.openings, model.objects, floorId]);

  const selectedTarget =
    componentOptions.find((c) => c.id === roomOrComponentId) || componentOptions[0];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setFeedback({ ok: false, text: 'Only image files (PNG, JPG, WebP) are supported.' });
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        setFeedback({ ok: false, text: `${file.name} exceeds the 2 MB attachment limit.` });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev,
            {
              id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              name: file.name,
              dataUrl: reader.result as string,
              sizeBytes: file.size,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedDesc = sanitizeTextInput(description, 1500);
    const payload = {
      floorId: selectedFloor?.id || floorId,
      floorName: selectedFloor?.name || floorId,
      roomOrComponentId: selectedTarget?.id || roomOrComponentId,
      roomOrComponentName: selectedTarget?.label || 'Selected Building Area',
      category,
      description: cleanedDesc,
      attachments,
      reviewDisclaimerAccepted: disclaimerAccepted,
    };

    setSubmitting(true);
    const res = await customerPortalService.submitChangeRequest({
      ctx: accessCtx,
      projectId: activeProject.id,
      draft: payload,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'Unable to submit change request.' });
      return;
    }

    // Link directly into Version Control Change Requests if VC state is active
    let linkedVcId: string | undefined;
    if (vcState) {
      const targetBranchId = vcState.activeBranchId;
      const headRevId =
        vcState.branches.find((b) => b.id === targetBranchId)?.headRevisionId ||
        vcState.revisions[0]?.id ||
        '';
      const createdVc = createVcChangeRequest(activeProject.id, {
        title: `[Client Request] ${category} — ${payload.roomOrComponentName}`,
        description: cleanedDesc,
        reason: 'Customer modification request submitted from Client Portal.',
        proposedSolution: 'Pending architectural and engineering feasibility assessment.',
        riskAssessment: 'Requires structural, cost, and schedule check prior to approval.',
        priority: 'Medium',
        requester: accessCtx.userName,
        requesterRole: 'Client / Owner',
        assignedReviewer: 'Elena Vance, AIA',
        assignedReviewerRole: 'Architect',
        linkedBranchId: targetBranchId,
        linkedRevisionId: headRevId,
        affectedComponentIds: [payload.roomOrComponentId],
        affectedDisciplines: ['Architecture', 'Interior'],
        affectedDocumentIds: [],
        status: 'Submitted',
      });
      linkedVcId = createdVc.id;
    }

    const created = addChangeRequest(activeProject.id, {
      ...payload,
      submittedBy: accessCtx.userName,
      linkedVcChangeRequestId: linkedVcId,
    });

    setDescription('');
    setAttachments([]);
    setDisclaimerAccepted(false);
    setStep(1);
    setFeedback({
      ok: true,
      text: `${created.requestCode} submitted for technical, structural, cost, and schedule feasibility review.`,
    });
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-sm">
        <span className="font-label text-label-sm uppercase text-bronze-40 block">
          STRUCTURED 6-STEP MODIFICATION WORKFLOW
        </span>
        <h1 className="font-headline text-headline-sm text-deep-navy">
          Request a Building Change
        </h1>
        <p className="font-body text-body-sm text-light-outline max-w-3xl">
          Submit a structured modification request linked directly to a floor and space in your
          building model. All requests undergo architectural, structural, cost, and schedule
          feasibility assessment before implementation.
        </p>

        {feedback && (
          <div
            className={`p-gutter-sm border rounded-xs font-body text-body-sm flex items-center justify-between gap-2 mt-2 ${
              feedback.ok
                ? 'bg-success/10 border-success text-success'
                : 'bg-error/10 border-error text-error'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-mono text-[10px] uppercase underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* 6-Step Guided Request Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md"
        >
          {/* Step Indicator */}
          <div className="grid grid-cols-6 gap-1">
            {[
              '1. Floor',
              '2. Area',
              '3. Type',
              '4. Details',
              '5. Photos',
              '6. Submit',
            ].map((lbl, idx) => {
              const stepNum = idx + 1;
              return (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setStep(stepNum)}
                  className={`py-1.5 px-1 rounded-xs font-mono text-[10px] uppercase cursor-pointer text-center ${
                    step === stepNum
                      ? 'bg-deep-navy text-white'
                      : step > stepNum
                      ? 'bg-ivory-95 border border-muted-bronze text-bronze-30'
                      : 'bg-soft-stone border border-light-outline-variant text-light-outline'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>

          {/* Step 1: Floor */}
          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm uppercase text-deep-navy">
              Step 1 · Select Floor
            </label>
            <select
              value={floorId}
              onChange={(e) => {
                setFloorId(e.target.value);
                setStep(2);
              }}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {model.floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.shortLabel} · {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Room or Component */}
          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm uppercase text-deep-navy">
              Step 2 · Select Room or Building Component
            </label>
            <select
              value={selectedTarget?.id || ''}
              onChange={(e) => {
                setRoomOrComponentId(e.target.value);
                setStep(3);
              }}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {componentOptions.length === 0 ? (
                <option value="GENERAL">General Floor Area</option>
              ) : (
                componentOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Step 3: Category */}
          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm uppercase text-deep-navy">
              Step 3 · Change Category
            </label>
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as CustomerChangeCategory);
                setStep(4);
              }}
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm"
            >
              {CHANGE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Step 4: Description */}
          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm uppercase text-deep-navy">
              Step 4 · Describe Requested Change
            </label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (step < 5) setStep(5);
              }}
              placeholder="Explain what you would like adjusted and why (dimensions, placement, or finish preference)..."
              className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
            />
          </div>

          {/* Step 5: Optional Photo Upload */}
          <div className="flex flex-col gap-1">
            <label className="font-label text-label-sm uppercase text-deep-navy">
              Step 5 · Attach Reference Image or Sketch (Optional, max 2 MB)
            </label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoUpload}
              className="font-body text-body-sm text-charcoal"
            />
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 px-2 py-1 bg-soft-stone border border-light-outline-variant rounded-xs font-mono text-[10px]"
                  >
                    <span>{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      className="text-error cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 6: Review Disclaimer & Submit */}
          <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs flex flex-col gap-2">
            <span className="font-mono text-[10px] uppercase text-bronze-30">
              Step 6 · Technical &amp; Cost Review Notice
            </span>
            <label className="flex items-start gap-2 font-body text-body-sm text-deep-navy cursor-pointer">
              <input
                type="checkbox"
                checked={disclaimerAccepted}
                onChange={(e) => {
                  setDisclaimerAccepted(e.target.checked);
                  setStep(6);
                }}
                className="mt-1"
              />
              <span>
                I understand that submitting this request does not guarantee structural feasibility,
                schedule neutrality, or final pricing until assessed by the engineering and project
                management team.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting || !accessCtx.permissions.canRequestChanges}
            className="w-full py-2.5 bg-deep-navy text-white hover:bg-navy-20 disabled:opacity-50 rounded-xs font-label text-label-md uppercase cursor-pointer"
          >
            {submitting ? 'Submitting Request...' : 'Submit Change Request for Review'}
          </button>
        </form>

        {/* Change Request History & Feasibility Status */}
        <div className="lg:col-span-6 bg-white border border-light-outline-variant rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                REQUEST TRACKER
              </span>
              <h2 className="font-headline text-title-lg text-deep-navy">
                Submitted Change Requests
              </h2>
            </div>
            <span className="font-mono text-[11px] text-light-outline tabular-nums">
              {portalState.changeRequests.length} TOTAL
            </span>
          </div>

          {portalState.changeRequests.length === 0 ? (
            <p className="font-body text-body-sm text-light-outline">
              No modification requests submitted yet.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {portalState.changeRequests.map((cr) => (
                <div
                  key={cr.id}
                  className="p-gutter-md bg-soft-stone border border-light-outline-variant rounded-xs flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase text-bronze-40">
                      {cr.requestCode} · {cr.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border bg-white border-muted-bronze text-bronze-30">
                      {cr.status}
                    </span>
                  </div>
                  <h3 className="font-body text-title-sm text-deep-navy">
                    {cr.floorName} · {cr.roomOrComponentName}
                  </h3>
                  <p className="font-body text-body-sm text-charcoal">{cr.description}</p>

                  {cr.technicalAssessmentNote ? (
                    <div className="p-gutter-sm bg-white border border-light-outline-variant rounded-xs text-body-sm space-y-1">
                      <span className="font-mono text-[10px] uppercase text-success block">
                        Team Feasibility Assessment
                      </span>
                      <p className="text-deep-navy">{cr.technicalAssessmentNote}</p>
                      <div className="font-mono text-[11px] text-bronze-40 tabular-nums">
                        Assessed Cost Impact:{' '}
                        {cr.estimatedCostDelta !== undefined
                          ? formatPortalCurrency(cr.estimatedCostDelta, safeBudget.currency)
                          : 'Pending'}
                        {' · '}
                        Schedule:{' '}
                        {cr.estimatedScheduleDays !== undefined
                          ? `+${cr.estimatedScheduleDays} day(s)`
                          : 'Pending'}
                      </div>
                    </div>
                  ) : (
                    <p className="font-mono text-[10px] text-light-outline">
                      Submitted {cr.submittedAt} · Awaiting engineering feasibility and cost review
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

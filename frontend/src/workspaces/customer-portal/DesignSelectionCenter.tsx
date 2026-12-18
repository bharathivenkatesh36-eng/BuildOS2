import React, { useMemo, useState } from 'react';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import {
  customerPortalService,
  formatPortalCurrency,
} from '../../services/customerPortalService';
import { useCustomerPortalStore } from '../../state/customerPortalStore';
import type {
  MaterialSelectionCategory,
  MaterialSelectionOption,
} from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

const SELECTION_CATEGORIES: Array<'ALL' | MaterialSelectionCategory> = [
  'ALL',
  'Flooring',
  'Wall Finishes',
  'Paint Colors',
  'Kitchen Finishes',
  'Cabinets',
  'Doors',
  'Windows',
  'Lighting',
  'Bathroom Fixtures',
  'Furniture',
];

export const DesignSelectionCenter: React.FC = () => {
  const { activeProject, portalState, accessCtx } = useCustomerPortalData();
  const submitPreferenceInStore = useCustomerPortalStore((s) => s.submitMaterialPreference);

  const [activeCategory, setActiveCategory] = useState<'ALL' | MaterialSelectionCategory>('ALL');
  const [compareBaselineId, setCompareBaselineId] = useState<string>('SEL-FLR-1');
  const [compareAltId, setCompareAltId] = useState<string>('SEL-FLR-2');
  const [prefModalOption, setPrefModalOption] = useState<MaterialSelectionOption | null>(null);
  const [prefNote, setPrefNote] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredOptions = useMemo(() => {
    if (activeCategory === 'ALL') return portalState.materialSelections;
    return portalState.materialSelections.filter((m) => m.category === activeCategory);
  }, [portalState.materialSelections, activeCategory]);

  const compareBaseline =
    portalState.materialSelections.find((m) => m.id === compareBaselineId) ||
    portalState.materialSelections[0];
  const compareAlt =
    portalState.materialSelections.find((m) => m.id === compareAltId) ||
    portalState.materialSelections.find((m) => !m.isCurrentBaseline) ||
    portalState.materialSelections[1] ||
    portalState.materialSelections[0];

  const handleSubmitPreference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefModalOption) return;
    setSubmitting(true);
    const res = await customerPortalService.submitMaterialPreference({
      ctx: accessCtx,
      projectId: activeProject.id,
      option: prefModalOption,
      note: prefNote,
    });
    setSubmitting(false);

    if (!res.ok) {
      setStatusMessage({ ok: false, text: res.error || 'Could not submit material preference.' });
      return;
    }

    submitPreferenceInStore(
      activeProject.id,
      prefModalOption.id,
      prefNote.trim() || 'Requested design studio adoption review.',
      accessCtx.userName
    );
    setPrefModalOption(null);
    setPrefNote('');
    setStatusMessage({
      ok: true,
      text: `Preference submitted (${res.data?.verificationRef}). Sent to architect & cost review — BIM baseline stays unchanged until formally approved.`,
    });
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Governance Notice */}
      <section className="bg-white border border-light-outline-variant border-t-2 border-t-muted-bronze rounded-xs p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              FINISHES, FIXTURES &amp; SPECIFICATION EXPLORER
            </span>
            <h1 className="font-headline text-headline-sm text-deep-navy">
              Design &amp; Material Selection Center
            </h1>
            <p className="font-body text-body-sm text-light-outline mt-1 max-w-3xl">
              Review approved baseline materials, compare alternative finishes by budget and
              maintenance impact, and submit your preferences for architectural verification.
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase px-2.5 py-1 bg-ivory-95 border border-muted-bronze text-bronze-30 rounded-xs">
            Studio Sign-Off Required Before Model Update
          </span>
        </div>

        {statusMessage && (
          <div
            className={`p-gutter-sm border rounded-xs font-body text-body-sm flex items-center justify-between gap-2 ${
              statusMessage.ok
                ? 'bg-success/10 border-success text-success'
                : 'bg-error/10 border-error text-error'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="font-mono text-[10px] uppercase underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 10 Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-gutter-sm border-t border-light-outline-variant">
          {SELECTION_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-2.5 py-1 rounded-xs font-label text-[11px] uppercase cursor-pointer whitespace-nowrap ${
                activeCategory === cat
                  ? 'bg-deep-navy text-white'
                  : 'bg-soft-stone border border-light-outline-variant text-deep-navy hover:border-light-secondary'
              }`}
            >
              {cat === 'ALL' ? 'All Categories (10)' : cat}
            </button>
          ))}
        </div>
      </section>

      {/* Original vs Alternative Side-by-Side Comparison */}
      {compareBaseline && compareAlt && (
        <section className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <span className="font-label text-label-sm uppercase text-bronze-40 block">
                OPTION COMPARISON
              </span>
              <h2 className="font-headline text-title-lg text-deep-navy">
                Compare Approved Baseline vs Alternative Option
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm font-body text-body-sm">
              <select
                value={compareBaseline.id}
                onChange={(e) => setCompareBaselineId(e.target.value)}
                aria-label="Select baseline material to compare"
                className="px-2.5 py-1 bg-soft-stone border border-light-outline-variant rounded-xs"
              >
                {portalState.materialSelections.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.category}: {m.name}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[10px] uppercase text-bronze-40">VS</span>
              <select
                value={compareAlt.id}
                onChange={(e) => setCompareAltId(e.target.value)}
                aria-label="Select alternative material to compare"
                className="px-2.5 py-1 bg-soft-stone border border-light-outline-variant rounded-xs"
              >
                {portalState.materialSelections.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.category}: {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {[
              { label: 'APPROVED BASELINE', item: compareBaseline, highlight: false },
              { label: 'ALTERNATIVE OPTION', item: compareAlt, highlight: true },
            ].map(({ label, item, highlight }) => (
              <div
                key={`${label}-${item.id}`}
                className={`p-gutter-md border rounded-xs flex flex-col gap-gutter-sm ${
                  highlight ? 'bg-ivory-95 border-muted-bronze' : 'bg-soft-stone border-light-outline-variant'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-bronze-40">{label}</span>
                  <span className="font-mono text-[10px] uppercase text-deep-navy">
                    {item.availability}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xs border border-light-outline-variant shrink-0"
                    style={{ backgroundColor: item.swatchHex }}
                  />
                  <div>
                    <h3 className="font-body text-title-sm text-deep-navy">{item.name}</h3>
                    <p className="font-mono text-[11px] text-light-outline">
                      {item.brand} · {item.finish}
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-light-outline-variant font-body text-body-sm">
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-light-outline">
                      Client Price Delta
                    </dt>
                    <dd className="font-mono font-medium text-deep-navy tabular-nums">
                      {item.priceDifferenceAmount === 0
                        ? 'Included in Baseline'
                        : `+${formatPortalCurrency(item.priceDifferenceAmount, item.currency)}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-light-outline">
                      Schedule Impact
                    </dt>
                    <dd className="font-mono text-deep-navy tabular-nums">
                      {item.scheduleImpactDays === 0
                        ? 'No Delay (0 days)'
                        : `+${item.scheduleImpactDays} days lead`}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="font-mono text-[10px] uppercase text-light-outline">
                      Performance &amp; Maintenance
                    </dt>
                    <dd className="text-charcoal">
                      {item.performanceNotes} {item.maintenanceNotes}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Selection Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
        {filteredOptions.map((option) => (
          <div
            key={option.id}
            className="bg-white border border-light-outline-variant hover:border-muted-bronze hover:-translate-y-0.5 rounded-xs overflow-hidden flex flex-col justify-between transition-all duration-200"
          >
            <div>
              {option.imageUrl ? (
                <ImageWithFallback
                  src={option.imageUrl}
                  alt={option.name}
                  className="w-full h-36 object-cover border-b border-light-outline-variant block"
                />
              ) : (
                <div
                  className="w-full h-24 border-b border-light-outline-variant flex items-end p-gutter-sm"
                  style={{ backgroundColor: option.swatchHex }}
                >
                  <span className="px-2 py-0.5 bg-white/90 font-mono text-[10px] uppercase text-deep-navy rounded-xs">
                    {option.finish}
                  </span>
                </div>
              )}

              <div className="p-gutter-md flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-bronze-40">
                    {option.category} · {option.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase border ${
                      option.approvalStatus === 'Approved'
                        ? 'bg-success/10 border-success text-success'
                        : option.approvalStatus === 'Preference Submitted'
                        ? 'bg-ivory-95 border-muted-bronze text-bronze-30'
                        : 'bg-soft-stone border-light-outline-variant text-deep-navy'
                    }`}
                  >
                    {option.approvalStatus}
                  </span>
                </div>

                <h3 className="font-body text-title-sm text-deep-navy">{option.name}</h3>
                <p className="font-mono text-[11px] text-light-outline">
                  {option.brand} · {option.dimensionsOrUnit}
                </p>

                <div className="text-body-sm text-charcoal space-y-1 pt-2 border-t border-light-outline-variant">
                  <p>
                    <strong className="font-medium text-deep-navy">Rooms:</strong>{' '}
                    {option.roomNames.join(', ')}
                  </p>
                  <p>
                    <strong className="font-medium text-deep-navy">Availability:</strong>{' '}
                    {option.availability}
                  </p>
                  <p>
                    <strong className="font-medium text-deep-navy">Budget Delta:</strong>{' '}
                    <span className="font-mono tabular-nums">
                      {option.priceDifferenceAmount === 0
                        ? 'Baseline Included'
                        : `+${formatPortalCurrency(option.priceDifferenceAmount, option.currency)}`}
                    </span>
                  </p>
                  <p className="text-[12px] text-light-outline">{option.maintenanceNotes}</p>
                </div>
              </div>
            </div>

            <div className="px-gutter-md py-gutter-sm bg-soft-stone border-t border-light-outline-variant flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCompareAltId(option.id)}
                className="font-mono text-[10px] uppercase text-deep-navy hover:text-bronze-40 cursor-pointer"
              >
                Compare
              </button>
              {option.isCurrentBaseline ? (
                <span className="font-mono text-[10px] uppercase text-success">
                  Active Specification
                </span>
              ) : (
                <button
                  type="button"
                  disabled={option.approvalStatus === 'Preference Submitted'}
                  onClick={() => setPrefModalOption(option)}
                  className="px-3 py-1 bg-deep-navy text-white disabled:opacity-50 hover:bg-navy-20 rounded-xs font-label text-[10px] uppercase cursor-pointer"
                >
                  {option.approvalStatus === 'Preference Submitted'
                    ? 'Submitted for Review'
                    : 'Submit Preference'}
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Preference Submission Modal */}
      {prefModalOption && (
        <div
          className="fixed inset-0 z-50 bg-navy-10/70 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitPreference}
            className="bg-white border border-light-outline-variant rounded-xs max-w-lg w-full p-gutter-lg shadow-2xl flex flex-col gap-gutter-md"
          >
            <div>
              <span className="font-mono text-[10px] uppercase text-bronze-40">
                FORMAL DESIGN PREFERENCE REVIEW
              </span>
              <h2 className="font-headline text-headline-sm text-deep-navy">
                Submit Material Preference
              </h2>
              <p className="font-body text-body-sm text-charcoal mt-1">
                Selected option: <strong>{prefModalOption.name}</strong> ({prefModalOption.brand}).
                Submitting a preference routes to your Architect &amp; QS for technical and budget
                confirmation — it will not automatically alter your approved BIM model.
              </p>
            </div>

            <div className="p-gutter-sm bg-ivory-95 border border-muted-bronze rounded-xs font-mono text-[11px] text-bronze-30 space-y-1">
              <div>
                Estimated Price Delta:{' '}
                {prefModalOption.priceDifferenceAmount === 0
                  ? 'No change'
                  : `+${formatPortalCurrency(
                      prefModalOption.priceDifferenceAmount,
                      prefModalOption.currency
                    )}`}
              </div>
              <div>
                Lead-Time / Schedule Impact:{' '}
                {prefModalOption.scheduleImpactDays === 0
                  ? '0 days'
                  : `+${prefModalOption.scheduleImpactDays} days`}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-deep-navy">
                Preference Notes (Optional)
              </span>
              <textarea
                rows={3}
                value={prefNote}
                onChange={(e) => setPrefNote(e.target.value)}
                placeholder="Specify rooms or finish preferences for your design team..."
                className="p-gutter-sm bg-soft-stone border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-deep-navy"
              />
            </label>

            <div className="flex justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setPrefModalOption(null)}
                className="px-gutter-md py-1.5 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-gutter-md py-1.5 bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Confirm & Send for Approval'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

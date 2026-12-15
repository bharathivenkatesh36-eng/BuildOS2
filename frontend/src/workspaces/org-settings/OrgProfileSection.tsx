import React, { useRef, useState } from 'react';
import {
  OrgProfileValidationErrors,
  validateLogoFile,
} from '../../services/orgSettingsService';
import type { CurrencyCode } from '../../types/estimation';
import type { OrgProfile } from '../../types/orgSettings';

interface OrgProfileSectionProps {
  profile: OrgProfile;
  errors: OrgProfileValidationErrors;
  isDirty: boolean;
  canEdit: boolean;
  onChange: (patch: Partial<OrgProfile>) => void;
  onSaveSection: () => void;
}

export const OrgProfileSection: React.FC<OrgProfileSectionProps> = ({
  profile,
  errors,
  isDirty,
  canEdit,
  onChange,
  onSaveSection,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  const initials = profile.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'BO';

  function handleLogoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateLogoFile(file);
    if (!check.valid) {
      setLogoError(check.error || 'Invalid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoError(null);
        onChange({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <section
      id="sec-profile"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <div className="flex items-center gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              ORGANIZATION GOVERNANCE
            </span>
            {profile.isDemoData && (
              <span className="px-1.5 py-0.5 border border-light-outline-variant bg-soft-stone rounded-xs font-mono text-[10px] uppercase text-charcoal">
                Demo Seed Profile
              </span>
            )}
            {isDirty && (
              <span className="px-1.5 py-0.5 bg-bronze-95 border border-muted-bronze rounded-xs font-mono text-[10px] uppercase text-bronze-30">
                Section Modified
              </span>
            )}
          </div>
          <h1 className="font-headline text-headline-sm text-light-on-surface mt-0.5">
            Organization Profile
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div
            className={`w-12 h-12 border border-muted-bronze rounded-xs flex items-center justify-center overflow-hidden ${
              profile.logoVariant === 'navy' ? 'bg-light-primary' : 'bg-bronze-30'
            }`}
          >
            {profile.logoDataUrl ? (
              <img
                src={profile.logoDataUrl}
                alt={`${profile.name} logo`}
                className="w-full h-full object-contain bg-white"
              />
            ) : (
              <span className="font-display text-title-md text-bronze-80">{initials}</span>
            )}
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoSelect}
                className="hidden"
                aria-label="Upload organization logo"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                {profile.logoDataUrl ? 'Replace Logo' : 'Upload Logo'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    logoVariant: profile.logoVariant === 'navy' ? 'bronze' : 'navy',
                  })
                }
                className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Mark Style
              </button>
              {profile.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => onChange({ logoDataUrl: undefined })}
                  className="px-gutter-xs py-gutter-xs border border-light-outline-variant hover:border-error text-error rounded-xs font-label text-label-sm uppercase cursor-pointer"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={onSaveSection}
                disabled={!isDirty}
                className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
                  isDirty
                    ? 'bg-deep-navy text-white hover:bg-navy-20'
                    : 'bg-light-surface-container-low border border-light-outline-variant text-light-outline cursor-default'
                }`}
              >
                Save Profile
              </button>
            </div>
          )}
        </div>
      </div>

      {logoError && (
        <div
          role="alert"
          className="px-gutter-sm py-gutter-xs bg-error/10 border border-error/40 rounded-xs font-body text-body-sm text-error"
        >
          {logoError}
        </div>
      )}

      {/* Read-only provenance strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Organization Owner
          </span>
          <span className="font-body text-body-sm text-deep-navy font-medium">
            {profile.ownerName}
          </span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Record Created
          </span>
          <span className="font-mono text-mono-sm text-charcoal tabular-nums">
            {profile.createdAt}
          </span>
        </div>
        <div>
          <span className="font-label text-label-sm uppercase text-light-outline block">
            Organization ID
          </span>
          <span className="font-mono text-mono-sm text-charcoal tabular-nums">
            {profile.id}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        <div>
          <label
            htmlFor="org-name"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Organization Name *
          </label>
          <input
            id="org-name"
            type="text"
            disabled={!canEdit}
            value={profile.name}
            onChange={(e) => onChange({ name: e.target.value })}
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
          {errors.name && (
            <p className="mt-1 font-body text-body-sm text-error">{errors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="org-type"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Organization Type
          </label>
          <select
            id="org-type"
            disabled={!canEdit}
            value={profile.orgType}
            onChange={(e) =>
              onChange({ orgType: e.target.value as OrgProfile['orgType'] })
            }
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none disabled:opacity-60"
          >
            <option value="Architecture Practice">Architecture Practice</option>
            <option value="Multidisciplinary Engineering">Multidisciplinary Engineering</option>
            <option value="Design-Build Firm">Design-Build Firm</option>
            <option value="Owner / Developer">Owner / Developer</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="org-industry"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Industry Classification
          </label>
          <input
            id="org-industry"
            type="text"
            disabled={!canEdit}
            value={profile.industry}
            onChange={(e) => onChange({ industry: e.target.value })}
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="org-reg-id"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Registration / Practice License ID (Optional)
          </label>
          <input
            id="org-reg-id"
            type="text"
            disabled={!canEdit}
            value={profile.registrationId || ''}
            onChange={(e) => onChange({ registrationId: e.target.value })}
            placeholder="Unregistered / Internal Practice"
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="org-desc"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Practice Description
          </label>
          <textarea
            id="org-desc"
            rows={2}
            disabled={!canEdit}
            value={profile.description}
            onChange={(e) => onChange({ description: e.target.value })}
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor="org-address"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Registered Office Address
          </label>
          <input
            id="org-address"
            type="text"
            disabled={!canEdit}
            value={profile.registeredAddress}
            onChange={(e) => onChange({ registeredAddress: e.target.value })}
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="org-email"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Contact Email *
          </label>
          <input
            id="org-email"
            type="email"
            disabled={!canEdit}
            value={profile.contactEmail}
            onChange={(e) => onChange({ contactEmail: e.target.value })}
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
          {errors.contactEmail && (
            <p className="mt-1 font-body text-body-sm text-error">{errors.contactEmail}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="org-phone"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Contact Phone *
          </label>
          <input
            id="org-phone"
            type="text"
            disabled={!canEdit}
            value={profile.contactPhone}
            onChange={(e) => onChange({ contactPhone: e.target.value })}
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
          {errors.contactPhone && (
            <p className="mt-1 font-body text-body-sm text-error">{errors.contactPhone}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="org-website"
            className="font-label text-label-sm uppercase text-light-outline block mb-1"
          >
            Website URL
          </label>
          <input
            id="org-website"
            type="url"
            disabled={!canEdit}
            value={profile.website}
            onChange={(e) => onChange({ website: e.target.value })}
            placeholder="https://example.com"
            className="w-full px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none focus:border-light-primary disabled:opacity-60"
          />
          {errors.website && (
            <p className="mt-1 font-body text-body-sm text-error">{errors.website}</p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-gutter-xs">
          <div>
            <label
              htmlFor="org-tz"
              className="font-label text-label-sm uppercase text-light-outline block mb-1"
            >
              Timezone
            </label>
            <select
              id="org-tz"
              disabled={!canEdit}
              value={profile.defaultTimezone}
              onChange={(e) => onChange({ defaultTimezone: e.target.value })}
              className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              <option value="America/Phoenix (UTC-07:00)">America/Phoenix (UTC-07:00)</option>
              <option value="Europe/Zurich (UTC+01:00)">Europe/Zurich (UTC+01:00)</option>
              <option value="Asia/Kolkata (UTC+05:30)">Asia/Kolkata (UTC+05:30)</option>
              <option value="Europe/London (UTC+00:00)">Europe/London (UTC+00:00)</option>
              <option value="America/New_York (UTC-05:00)">America/New_York (UTC-05:00)</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="org-curr"
              className="font-label text-label-sm uppercase text-light-outline block mb-1"
            >
              Currency
            </label>
            <select
              id="org-curr"
              disabled={!canEdit}
              value={profile.defaultCurrency}
              onChange={(e) => onChange({ defaultCurrency: e.target.value as CurrencyCode })}
              className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm focus:outline-none"
            >
              <option value="USD">USD ($)</option>
              <option value="CHF">CHF</option>
              <option value="INR">INR (₹)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AED">AED</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="org-meas"
              className="font-label text-label-sm uppercase text-light-outline block mb-1"
            >
              Units
            </label>
            <select
              id="org-meas"
              disabled={!canEdit}
              value={profile.defaultMeasurementSystem}
              onChange={(e) =>
                onChange({
                  defaultMeasurementSystem: e.target.value as OrgProfile['defaultMeasurementSystem'],
                })
              }
              className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm focus:outline-none"
            >
              <option value="Dual">Dual</option>
              <option value="Metric">Metric</option>
              <option value="Imperial">Imperial</option>
            </select>
          </div>
        </div>
      </div>
    </section>
  );
};

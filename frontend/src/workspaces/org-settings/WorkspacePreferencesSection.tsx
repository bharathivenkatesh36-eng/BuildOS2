import React, { useState } from 'react';
import type { ProjectRecord } from '../../types/buildos';
import type { CurrencyCode } from '../../types/estimation';
import type { OrgWorkspacePreferences } from '../../types/orgSettings';

interface WorkspacePreferencesSectionProps {
  preferences: OrgWorkspacePreferences;
  projects: ProjectRecord[];
  isDirty: boolean;
  canEdit: boolean;
  onChange: (patch: Partial<OrgWorkspacePreferences>) => void;
  onSaveSection: () => void;
}

export const WorkspacePreferencesSection: React.FC<WorkspacePreferencesSectionProps> = ({
  preferences,
  projects,
  isDirty,
  canEdit,
  onChange,
  onSaveSection,
}) => {
  const [unitCurrencyNotice, setUnitCurrencyNotice] = useState<string | null>(null);
  const [overrideProjectId, setOverrideProjectId] = useState(projects[0]?.id || 'PRJ-01');

  const projOverride = preferences.projectOverrides[overrideProjectId] || {
    projectId: overrideProjectId,
  };

  function handleUnitsChange(next: OrgWorkspacePreferences['defaultUnits']) {
    onChange({ defaultUnits: next });
    setUnitCurrencyNotice(
      `Default display unit preference changed to "${next}". Existing project geometry, BOQ quantities, and historical snapshots keep their recorded values and are not silently rewritten.`
    );
  }

  function handleCurrencyChange(next: CurrencyCode) {
    onChange({ defaultCurrency: next });
    setUnitCurrencyNotice(
      `Default reporting currency preference changed to ${next}. Existing project cost estimates and invoices retain their stored currency until explicitly converted in Cost Estimation.`
    );
  }

  function updateProjectOverride(patch: Partial<typeof projOverride>) {
    onChange({
      projectOverrides: {
        ...preferences.projectOverrides,
        [overrideProjectId]: {
          ...projOverride,
          ...patch,
          projectId: overrideProjectId,
        },
      },
    });
  }

  return (
    <section
      id="sec-prefs"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            DEFAULTS &amp; RETENTION POLICIES
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Workspace Preferences
          </h2>
        </div>

        {canEdit && (
          <button
            type="button"
            disabled={!isDirty}
            onClick={onSaveSection}
            className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase cursor-pointer ${
              isDirty
                ? 'bg-deep-navy text-white hover:bg-navy-20'
                : 'bg-light-surface-container-low border border-light-outline-variant text-light-outline cursor-default'
            }`}
          >
            Save Preferences
          </button>
        )}
      </div>

      {unitCurrencyNotice && (
        <div
          role="status"
          className="px-gutter-sm py-gutter-xs bg-bronze-95 border border-muted-bronze rounded-xs font-body text-body-sm text-deep-navy flex items-start gap-2"
        >
          <span className="material-symbols-outlined text-[18px] text-bronze-30 shrink-0">
            info
          </span>
          <span>{unitCurrencyNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Default Units
          </label>
          <select
            disabled={!canEdit}
            value={preferences.defaultUnits}
            onChange={(e) =>
              handleUnitsChange(
                e.target.value as OrgWorkspacePreferences['defaultUnits']
              )
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option value="Dual">Dual (ft-in / mm)</option>
            <option value="Metric">Metric (mm / m²)</option>
            <option value="Imperial">Imperial (ft / sq ft)</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Default Currency
          </label>
          <select
            disabled={!canEdit}
            value={preferences.defaultCurrency}
            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
          >
            <option value="USD">USD ($)</option>
            <option value="INR">INR (₹)</option>
            <option value="CHF">CHF</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="AED">AED</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Default Engineering Discipline
          </label>
          <select
            disabled={!canEdit}
            value={preferences.defaultDiscipline}
            onChange={(e) =>
              onChange({
                defaultDiscipline: e.target.value as OrgWorkspacePreferences['defaultDiscipline'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option>Architecture</option>
            <option>Structural</option>
            <option>Electrical</option>
            <option>Plumbing</option>
            <option>HVAC</option>
            <option>Interior Design</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Date Format
          </label>
          <select
            disabled={!canEdit}
            value={preferences.dateFormat}
            onChange={(e) =>
              onChange({
                dateFormat: e.target.value as OrgWorkspacePreferences['dateFormat'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
          >
            <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
            <option value="DD MMM YYYY">DD MMM YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Number Format
          </label>
          <select
            disabled={!canEdit}
            value={preferences.numberFormat}
            onChange={(e) =>
              onChange({
                numberFormat: e.target.value as OrgWorkspacePreferences['numberFormat'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
          >
            <option value="1,234.56">1,234.56 (Standard)</option>
            <option value="1 234,56">1 234,56 (European)</option>
            <option value="12,34,567.89">12,34,567.89 (Indian Lakhs)</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Interface Language
          </label>
          <select
            disabled={!canEdit}
            value={preferences.language}
            onChange={(e) =>
              onChange({
                language: e.target.value as OrgWorkspacePreferences['language'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option>English (US)</option>
            <option>English (UK)</option>
            <option>Deutsch</option>
            <option>Français</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Auto-Snapshot Frequency
          </label>
          <select
            disabled={!canEdit}
            value={preferences.autoSnapshotFrequency}
            onChange={(e) =>
              onChange({
                autoSnapshotFrequency: e.target.value as OrgWorkspacePreferences['autoSnapshotFrequency'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option>Every 15 Minutes</option>
            <option>Every 30 Minutes</option>
            <option>On Major Commit</option>
            <option>Manual Only</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Snapshot Retention Policy
          </label>
          <select
            disabled={!canEdit}
            value={preferences.versionRetentionDays}
            onChange={(e) =>
              onChange({
                versionRetentionDays: Number(e.target.value) as OrgWorkspacePreferences['versionRetentionDays'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option value={90}>90 Days</option>
            <option value={180}>180 Days</option>
            <option value={365}>365 Days (1 Year)</option>
            <option value={730}>730 Days (2 Years)</option>
          </select>
        </div>

        <div>
          <label className="font-label text-label-sm uppercase text-light-outline block mb-1">
            Version Storage Mode
          </label>
          <select
            disabled={!canEdit}
            value={preferences.versionStoragePreference}
            onChange={(e) =>
              onChange({
                versionStoragePreference: e.target.value as OrgWorkspacePreferences['versionStoragePreference'],
              })
            }
            className="w-full px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            <option>Incremental Deltas + Milestone Snapshots</option>
            <option>Full Immutable Snapshots</option>
          </select>
        </div>
      </div>

      {/* Notification toggles */}
      <div className="border-t border-light-outline-variant pt-gutter-sm grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
        <div className="flex flex-wrap gap-gutter-md items-center">
          <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={preferences.notifications.emailEnabled}
              onChange={(e) =>
                onChange({
                  notifications: {
                    ...preferences.notifications,
                    emailEnabled: e.target.checked,
                  },
                })
              }
            />
            <span>Email Notifications</span>
          </label>
          <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={preferences.notifications.inAppEnabled}
              onChange={(e) =>
                onChange({
                  notifications: {
                    ...preferences.notifications,
                    inAppEnabled: e.target.checked,
                  },
                })
              }
            />
            <span>In-App Alerts</span>
          </label>
          <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={preferences.notifications.approvalAlerts}
              onChange={(e) =>
                onChange({
                  notifications: {
                    ...preferences.notifications,
                    approvalAlerts: e.target.checked,
                  },
                })
              }
            />
            <span>Approval Alerts</span>
          </label>
          <label className="inline-flex items-center gap-2 font-body text-body-sm cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={preferences.notifications.clashAlerts}
              onChange={(e) =>
                onChange({
                  notifications: {
                    ...preferences.notifications,
                    clashAlerts: e.target.checked,
                  },
                })
              }
            />
            <span>Clash Alerts</span>
          </label>
        </div>

        {/* Per-project preference override */}
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-xs flex flex-wrap items-center gap-2">
          <span className="font-label text-[10px] uppercase text-bronze-40">
            Project Override:
          </span>
          <select
            value={overrideProjectId}
            onChange={(e) => setOverrideProjectId(e.target.value)}
            aria-label="Choose project for preference override"
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px]"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            disabled={!canEdit}
            value={projOverride.units || ''}
            onChange={(e) =>
              updateProjectOverride({
                units: (e.target.value || undefined) as OrgWorkspacePreferences['defaultUnits'] | undefined,
              })
            }
            aria-label="Project unit override"
            className="px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-[12px]"
          >
            <option value="">Inherit Org Units ({preferences.defaultUnits})</option>
            <option value="Metric">Override: Metric</option>
            <option value="Imperial">Override: Imperial</option>
            <option value="Dual">Override: Dual</option>
          </select>
        </div>
      </div>
    </section>
  );
};

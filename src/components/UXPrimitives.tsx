import React from 'react';
import { ScreenRoute, UserRole } from '../types/buildos';

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm Action',
  cancelLabel = 'Cancel',
  tone = 'warning',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const confirmStyle =
    tone === 'danger'
      ? 'bg-error text-white border-error hover:bg-error/90'
      : tone === 'warning'
      ? 'bg-muted-bronze text-deep-navy border-muted-bronze hover:bg-bronze-80'
      : 'bg-deep-navy text-white border-deep-navy hover:bg-navy-20';

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-10/70 backdrop-blur-[2px] flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-white border border-light-outline-variant rounded-sm max-w-md w-full p-gutter-lg shadow-2xl">
        <div className="flex items-start gap-gutter-sm mb-gutter-md">
          <span
            className={`material-symbols-outlined text-[22px] shrink-0 mt-0.5 ${
              tone === 'danger' ? 'text-error' : 'text-bronze-40'
            }`}
          >
            {tone === 'danger' ? 'gpp_maybe' : 'help'}
          </span>
          <div>
            <h3
              id="confirm-modal-title"
              className="font-headline text-headline-sm text-deep-navy"
            >
              {title}
            </h3>
            <p className="font-body text-body-sm text-charcoal mt-1 leading-relaxed">
              {description}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onCancel}
            className="px-gutter-md py-gutter-xs border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-charcoal hover:bg-soft-stone cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-gutter-md py-gutter-xs border rounded-xs font-label text-label-sm uppercase cursor-pointer transition-colors ${confirmStyle}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const EmptyStatePanel: React.FC<{
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}> = ({
  icon = 'layers_clear',
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}) => (
  <div className="bg-white border border-light-outline-variant rounded-sm p-gutter-xl text-center flex flex-col items-center justify-center gap-gutter-sm">
    <div className="w-12 h-12 rounded-xs bg-soft-stone border border-light-outline-variant flex items-center justify-center text-bronze-40">
      <span className="material-symbols-outlined text-[26px]">{icon}</span>
    </div>
    <h3 className="font-headline text-headline-sm text-deep-navy">{title}</h3>
    <p className="font-body text-body-sm text-charcoal/80 max-w-md">{description}</p>
    {(actionLabel || secondaryLabel) && (
      <div className="flex flex-wrap items-center justify-center gap-gutter-sm mt-gutter-xs">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="px-gutter-md py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className="px-gutter-md py-gutter-xs border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-deep-navy hover:bg-soft-stone cursor-pointer"
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    )}
  </div>
);

export const OfflineBanner: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => (
  <div
    className="bg-bronze-95 border-b border-muted-bronze/40 px-gutter-lg py-2 flex items-center justify-between gap-gutter-md no-print"
    role="status"
  >
    <div className="flex items-center gap-gutter-sm">
      <span className="material-symbols-outlined text-[18px] text-bronze-30">
        cloud_off
      </span>
      <span className="font-body text-body-sm text-deep-navy">
        <strong>Offline Mode Active:</strong> Local edits to canonical model specifications are cached in this browser until connection is restored.
      </span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-gutter-sm py-1 bg-white border border-muted-bronze rounded-xs font-mono text-mono-sm uppercase text-bronze-30 hover:bg-soft-stone cursor-pointer shrink-0"
      >
        Reconnect
      </button>
    )}
  </div>
);

export const PermissionDeniedView: React.FC<{
  activeRole: UserRole;
  attemptedRoute: ScreenRoute;
  onReturnSafe: () => void;
  onSwitchRole: (role: UserRole) => void;
}> = ({ activeRole, attemptedRoute, onReturnSafe, onSwitchRole }) => (
  <div className="min-h-[70vh] flex items-center justify-center p-gutter-lg bg-soft-stone">
    <div className="bg-white border border-light-outline-variant rounded-sm max-w-lg w-full p-gutter-xl text-center">
      <div className="w-12 h-12 mx-auto rounded-xs bg-error/10 border border-error/30 flex items-center justify-center text-error mb-gutter-md">
        <span className="material-symbols-outlined text-[24px]">lock</span>
      </div>
      <span className="font-mono text-mono-sm uppercase tracking-wider text-error block mb-1">
        ROLE ACCESS RESTRICTION · {activeRole}
      </span>
      <h2 className="font-headline text-headline-md text-deep-navy mb-gutter-sm">
        Workspace Restricted for Current Role
      </h2>
      <p className="font-body text-body-md text-charcoal mb-gutter-lg">
        The <span className="font-mono text-mono-sm px-1.5 py-0.5 bg-soft-stone border border-light-outline-variant rounded-xs">{attemptedRoute}</span> module is outside the active permissions for <strong>{activeRole}</strong>. Return to your primary workspace or switch to Project Administrator to inspect all modules.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
        <button
          type="button"
          onClick={onReturnSafe}
          className="px-gutter-md py-gutter-sm bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase hover:bg-navy-20 cursor-pointer"
        >
          Return to Authorized Workspace
        </button>
        <button
          type="button"
          onClick={() => onSwitchRole('Project Administrator')}
          className="px-gutter-md py-gutter-sm border border-muted-bronze text-bronze-40 rounded-xs font-label text-label-sm uppercase hover:bg-bronze-95 cursor-pointer"
        >
          Switch to Project Administrator
        </button>
      </div>
    </div>
  </div>
);

export const LoadingPanel: React.FC<{ label?: string }> = ({
  label = 'Synchronizing Canonical Building Model...',
}) => (
  <div className="bg-white border border-light-outline-variant rounded-sm p-gutter-xl flex flex-col items-center justify-center gap-gutter-sm">
    <span className="material-symbols-outlined text-[28px] text-muted-bronze animate-spin">
      progress_activity
    </span>
    <span className="font-mono text-mono-sm uppercase text-deep-navy tracking-wider">
      {label}
    </span>
  </div>
);

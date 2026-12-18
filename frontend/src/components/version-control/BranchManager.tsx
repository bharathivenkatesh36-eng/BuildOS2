import React, { useState } from 'react';
import type { BimRevisionSnapshot, DesignBranch, Iso19650State } from '../../engines/version-control/types';

interface BranchManagerProps {
  branches: DesignBranch[];
  revisions: BimRevisionSnapshot[];
  activeBranchId: string;
  isReadOnly: boolean;
  onSwitchBranch: (branchId: string) => void;
  onCreateBranch: (name: string, description: string, fromBranchId: string, switchImmediately: boolean) => void;
  onRenameBranch: (branchId: string, newName: string) => void;
  onDuplicateBranch: (branchId: string) => void;
  onArchiveBranch: (branchId: string, archived: boolean) => void;
  onOpenMerge: (sourceBranchId: string, targetBranchId: string) => void;
}

function isoBadgeClass(state: Iso19650State): string {
  switch (state) {
    case 'PUBLISHED':
      return 'text-success';
    case 'SHARED':
      return 'text-bronze-40';
    case 'ARCHIVED':
      return 'text-light-outline';
    default:
      return 'text-deep-navy';
  }
}

export const BranchManager: React.FC<BranchManagerProps> = ({
  branches,
  revisions,
  activeBranchId,
  isReadOnly,
  onSwitchBranch,
  onCreateBranch,
  onRenameBranch,
  onDuplicateBranch,
  onArchiveBranch,
  onOpenMerge,
}) => {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [fromBranchId, setFromBranchId] = useState(activeBranchId);
  const [switchNow, setSwitchNow] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const defaultBranch = branches.find((b) => b.isDefault) || branches[0];
  const visibleBranches = showArchived ? branches : branches.filter((b) => !b.archived);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-bronze-30">
          Design Branches ({branches.filter((b) => !b.archived).length})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="font-mono text-[10px] text-charcoal/70 hover:text-deep-navy cursor-pointer"
          >
            {showArchived ? 'Hide Archived' : 'Show Archived'}
          </button>
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                setFromBranchId(activeBranchId);
                setCreating((v) => !v);
              }}
              className="px-2 py-0.5 bg-deep-navy text-warm-ivory rounded-xs font-mono text-[10px] uppercase hover:bg-navy-20 cursor-pointer"
            >
              + Branch
            </button>
          )}
        </div>
      </div>

      {creating && (
        <div className="p-2.5 bg-soft-stone border border-light-outline-variant rounded-xs space-y-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Branch name (e.g., Double-Height Atrium)"
            className="w-full px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Engineering rationale..."
            className="w-full px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-deep-navy"
          />
          <div className="flex items-center justify-between gap-2">
            <select
              value={fromBranchId}
              onChange={(e) => setFromBranchId(e.target.value)}
              className="flex-1 px-2 py-1 bg-white border border-light-outline-variant rounded-xs font-mono text-[10px] text-deep-navy"
            >
              {branches
                .filter((b) => !b.archived)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    From: {b.name}
                  </option>
                ))}
            </select>
            <label className="inline-flex items-center gap-1 font-mono text-[10px] text-charcoal cursor-pointer">
              <input
                type="checkbox"
                checked={switchNow}
                onChange={(e) => setSwitchNow(e.target.checked)}
              />
              Activate
            </label>
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-2 py-0.5 border border-light-outline-variant bg-white rounded-xs font-mono text-[10px] uppercase cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!newName.trim()}
              onClick={() => {
                onCreateBranch(newName, newDesc, fromBranchId, switchNow);
                setNewName('');
                setNewDesc('');
                setCreating(false);
              }}
              className="px-2.5 py-0.5 bg-muted-bronze text-deep-navy rounded-xs font-mono text-[10px] uppercase font-medium disabled:opacity-40 cursor-pointer"
            >
              Create Branch
            </button>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        {visibleBranches.map((br) => {
          const isActive = br.id === activeBranchId;
          const headRev = revisions.find((r) => r.id === br.headRevisionId);
          return (
            <div
              key={br.id}
              className={`p-2 rounded-xs border transition-colors ${
                isActive
                  ? 'bg-ivory-95 border-light-outline-variant border-l-2 border-l-muted-bronze'
                  : 'bg-white border-light-outline-variant hover:bg-soft-stone/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                {renamingId === br.id ? (
                  <div className="flex items-center gap-1 flex-1">
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="flex-1 px-1.5 py-0.5 border border-deep-navy rounded-xs font-body text-body-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (renameText.trim()) onRenameBranch(br.id, renameText);
                        setRenamingId(null);
                      }}
                      className="px-1.5 py-0.5 bg-deep-navy text-white rounded-xs font-mono text-[10px] cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={br.archived}
                    onClick={() => onSwitchBranch(br.id)}
                    className="text-left min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed"
                    title={isActive ? 'Currently active branch in 2D/3D workspace' : 'Switch workspace to this branch'}
                  >
                    <p className="font-body text-body-sm font-medium text-deep-navy truncate">
                      {br.name}
                    </p>
                    <p className="font-mono text-[10px] text-charcoal/75 tabular-nums truncate">
                      {isActive ? 'ACTIVE MODEL' : 'Switch Model'} ·{' '}
                      <span className={isoBadgeClass(br.isoState)}>{br.isoState}</span> ·{' '}
                      {headRev?.revisionLabel || `REV ${br.workingModel.revision}`}
                    </p>
                  </button>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  {!br.isDefault && !br.archived && defaultBranch && !isReadOnly && (
                    <button
                      type="button"
                      onClick={() => onOpenMerge(br.id, defaultBranch.id)}
                      className="px-1.5 py-0.5 border border-muted-bronze text-deep-navy bg-ivory-95 rounded-xs font-mono text-[9px] uppercase hover:bg-muted-bronze/30 cursor-pointer"
                      title={`Merge ${br.name} into ${defaultBranch.name}`}
                    >
                      Merge
                    </button>
                  )}
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(br.id);
                        setRenameText(br.name);
                      }}
                      className="p-0.5 text-charcoal/60 hover:text-deep-navy cursor-pointer"
                      title="Rename branch"
                    >
                      <span className="material-symbols-outlined text-[13px]">edit</span>
                    </button>
                  )}
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => onDuplicateBranch(br.id)}
                      className="p-0.5 text-charcoal/60 hover:text-deep-navy cursor-pointer"
                      title="Duplicate branch"
                    >
                      <span className="material-symbols-outlined text-[13px]">content_copy</span>
                    </button>
                  )}
                  {!isReadOnly && !br.isDefault && !isActive && (
                    <button
                      type="button"
                      onClick={() => onArchiveBranch(br.id, !br.archived)}
                      className="p-0.5 text-charcoal/60 hover:text-error cursor-pointer"
                      title={br.archived ? 'Restore branch' : 'Archive branch'}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {br.archived ? 'unarchive' : 'archive'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

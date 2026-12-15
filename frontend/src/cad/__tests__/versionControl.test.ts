import { beforeEach, describe, expect, it } from 'vitest';
import { createSampleBuildingModel } from '../sampleModels';
import { useBuildingStore } from '../store';
import { diffBuildingModels } from '../../engines/version-control/diffEngine';
import { analyzeChangeImpact } from '../../engines/version-control/impactEngine';
import { computeThreeWayMergePreview } from '../../engines/version-control/mergeEngine';
import { useVersionControlStore } from '../../engines/version-control/vcStore';

describe('BUILDOS BIM Version Control & Design Change Management', () => {
  const PID = 'VC-TEST-PRJ';

  beforeEach(() => {
    const bim = useBuildingStore.getState();
    const model = bim.ensureProjectModel(PID, 'Version Control Studio', { isEmptyModel: false });
    useVersionControlStore.getState().ensureProjectVC(PID, model, 'Elena Vance, AIA');
  });

  it('detects added, removed, moved, modified, and relationship changes accurately', () => {
    const base = createSampleBuildingModel(PID, 'Diff Test', 'metric');
    const target = JSON.parse(JSON.stringify(base)) as typeof base;

    // Modify existing wall thickness + material (modified)
    target.walls = target.walls.map((w) =>
      w.id === 'W-104' ? { ...w, thicknessMm: 320, materialId: 'brick' } : w
    );
    // Remove an interior partition (removed)
    const removedWall = target.walls.find((w) => w.id === 'W-106');
    target.walls = target.walls.filter((w) => w.id !== 'W-106');
    // Move an existing object (moved)
    if (target.objects[0]) {
      target.objects[0] = { ...target.objects[0], xMm: target.objects[0].xMm + 450 };
    }
    // Add a new object (added)
    target.objects.push({
      id: 'FRN-TEST-ADD',
      code: 'ISL-900',
      kind: 'furniture',
      name: 'Test Studio Island',
      floorId: 'fl-1',
      layerId: 'furniture',
      discipline: 'Interior',
      xMm: 4500,
      yMm: 5500,
      zMm: 0,
      widthMm: 2200,
      depthMm: 900,
      heightMm: 900,
      rotationDeg: 0,
      materialId: 'marble',
      locked: false,
      visible: true,
    });
    // Add a new system connection (relationship change)
    target.connections.push({
      id: 'CONN-TEST-1',
      discipline: 'Electrical',
      fromId: 'ELC-PNL',
      toId: 'ISL-900',
      relation: 'feeds power',
    });

    const diff = diffBuildingModels(base, target);
    expect(diff.componentChanges.find((c) => c.id === 'W-104')?.changeKind).toBe('modified');
    expect(diff.componentChanges.find((c) => c.id === 'W-104')?.dimensionChanged).toBe(true);
    expect(diff.componentChanges.find((c) => c.id === 'W-104')?.materialChanged).toBe(true);
    if (removedWall) {
      expect(diff.componentChanges.find((c) => c.id === 'W-106')?.changeKind).toBe('removed');
    }
    if (base.objects[0]) {
      const movedChange = diff.componentChanges.find((c) => c.id === base.objects[0].id);
      expect(movedChange?.changeKind).toBe('moved');
      expect(movedChange?.shiftMm).toBe(450);
    }
    expect(diff.componentChanges.find((c) => c.id === 'FRN-TEST-ADD')?.changeKind).toBe('added');
    expect(diff.relationshipChanges.some((r) => r.kind === 'system-connection')).toBe(true);
  });

  it('isolates branch models and genuinely switches the shared BIM store model', () => {
    const vc = useVersionControlStore.getState();
    const state = vc.getProjectVC(PID)!;
    const mainBranch = state.branches.find((b) => b.isDefault)!;
    const altBranch = state.branches.find((b) => b.name === 'Open Kitchen Alternative')!;

    expect(state.activeBranchId).toBe(mainBranch.id);
    const mainWallStartX = useBuildingStore
      .getState()
      .modelsByProject[PID].walls.find((w) => w.id === 'W-106')?.startMm.x;
    expect(mainWallStartX).toBe(6200);

    const switchRes = vc.switchBranch(PID, altBranch.id, 'Elena Vance, AIA', 'Architect');
    expect(switchRes.ok).toBe(true);
    const altWallStartX = useBuildingStore
      .getState()
      .modelsByProject[PID].walls.find((w) => w.id === 'W-106')?.startMm.x;
    expect(altWallStartX).toBe(10200);

    // Switch back to Main Design -> preserves original 6200 mm start
    vc.switchBranch(PID, mainBranch.id, 'Elena Vance, AIA', 'Architect');
    const restoredMainX = useBuildingStore
      .getState()
      .modelsByProject[PID].walls.find((w) => w.id === 'W-106')?.startMm.x;
    expect(restoredMainX).toBe(6200);
  });

  it('analyzes confirmed geometric impacts, QTO deltas, and inferred risks', () => {
    const vcState = useVersionControlStore.getState().getProjectVC(PID)!;
    const baseRev = vcState.revisions.find((r) => r.snapshotKind === 'baseline')!;
    const altRev = vcState.revisions.find((r) => r.name.includes('Open Kitchen'))!;

    const diff = diffBuildingModels(baseRev.model, altRev.model);
    const impact = analyzeChangeImpact(baseRev.model, altRev.model, diff, vcState.documents);

    expect(impact.directlyModifiedIds.length).toBeGreaterThan(0);
    expect(impact.confirmedGeometricImpacts.length).toBeGreaterThan(0);
    expect(impact.qtoDelta.hasUnitRateBasis).toBe(true);
    expect(impact.requiredReviewRoles).toContain('Architect');
    expect(impact.requiredReviewRoles).toContain('BIM Coordinator');
  });

  it('enforces ISO 19650 publish gate and approval-gated 3-way merge with conflict detection', () => {
    const vc = useVersionControlStore.getState();
    const state = vc.getProjectVC(PID)!;
    const altBranch = state.branches.find((b) => b.name === 'Open Kitchen Alternative')!;
    const mainBranch = state.branches.find((b) => b.isDefault)!;

    // Publishing before all review decisions are approved must fail
    const publishFail = vc.transitionIsoState(
      PID,
      altBranch.headRevisionId,
      'PUBLISHED',
      'Elena Vance, AIA',
      'Architect'
    );
    expect(publishFail.ok).toBe(false);

    // 3-way conflict check when both branches edit W-104 incompatibly
    const baseModel = state.revisions.find((r) => r.id === altBranch.baseRevisionId)!.model;
    const targetModel = JSON.parse(JSON.stringify(mainBranch.workingModel)) as typeof baseModel;
    const sourceModel = JSON.parse(JSON.stringify(altBranch.workingModel)) as typeof baseModel;
    targetModel.walls = targetModel.walls.map((w) =>
      w.id === 'W-104' ? { ...w, thicknessMm: 300 } : w
    );
    sourceModel.walls = sourceModel.walls.map((w) =>
      w.id === 'W-104' ? { ...w, thicknessMm: 210 } : w
    );

    const previewBlocked = computeThreeWayMergePreview({
      sourceBranchId: altBranch.id,
      targetBranchId: mainBranch.id,
      sourceHeadRevisionId: altBranch.headRevisionId,
      targetHeadRevisionId: mainBranch.headRevisionId,
      commonAncestorRevisionId: altBranch.baseRevisionId,
      baseModel,
      targetModel,
      sourceModel,
    });
    expect(previewBlocked.conflicts.some((c) => c.componentId === 'W-104')).toBe(true);
    expect(previewBlocked.canMerge).toBe(false);

    // Resolve W-104 conflict explicitly
    const w104Conflict = previewBlocked.conflicts.find((c) => c.componentId === 'W-104')!;
    const previewResolved = computeThreeWayMergePreview({
      sourceBranchId: altBranch.id,
      targetBranchId: mainBranch.id,
      sourceHeadRevisionId: altBranch.headRevisionId,
      targetHeadRevisionId: mainBranch.headRevisionId,
      commonAncestorRevisionId: altBranch.baseRevisionId,
      baseModel,
      targetModel,
      sourceModel,
      resolutions: {
        [w104Conflict.id]: { strategy: 'accept-source' },
      },
    });
    expect(previewResolved.canMerge).toBe(true);
    expect(
      previewResolved.mergedPreviewModel.walls.find((w) => w.id === 'W-104')?.thicknessMm
    ).toBe(210);
  });

  it('performs non-destructive rollback by creating a new revision without deleting newer history', () => {
    const vc = useVersionControlStore.getState();
    const initialState = vc.getProjectVC(PID)!;
    const baselineRev = initialState.revisions.find((r) => r.snapshotKind === 'baseline')!;

    // Capture a newer manual snapshot on Main Design
    const newerSnap = vc.createSnapshot(PID, {
      name: 'Temporary Framing Edit',
      description: 'Before rollback test',
      kind: 'manual',
      author: 'Elena Vance, AIA',
      authorRole: 'Architect',
    });

    const countBeforeRestore = vc.getProjectVC(PID)!.revisions.length;
    const restored = vc.restoreRevision(
      PID,
      baselineRev.id,
      'Elena Vance, AIA',
      'Architect',
      'Rollback to verified baseline'
    );
    expect(restored).not.toBeNull();
    expect(restored!.snapshotKind).toBe('restore');

    const afterState = vc.getProjectVC(PID)!;
    expect(afterState.revisions.length).toBe(countBeforeRestore + 1);
    expect(afterState.revisions.some((r) => r.id === newerSnap.id)).toBe(true);
  });
});

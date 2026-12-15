import { runGeometricClashDetection } from '../cad/clashEngine';
import { detectEnclosedRooms } from '../cad/geometry';
import type { CanonicalBuildingModel, DisciplineId } from '../cad/types';
import { analyzeChangeImpact } from '../engines/version-control/impactEngine';
import { diffBuildingModels } from '../engines/version-control/diffEngine';
import { computeThreeWayMergePreview } from '../engines/version-control/mergeEngine';
import type {
  ApprovalRuleConfig,
  ApprovalWorkflowRecord,
  AuditEvent,
  BimRevisionSnapshot,
  ChangeImpactAnalysis,
  ChangeRequestRecord,
  ComparisonColorConfig,
  ConflictResolutionStrategy,
  DesignBranch,
  DocumentRevisionRecord,
  Iso19650State,
  MergePreviewResult,
  ProjectVersionControlState,
  ReviewRole,
  RevisionDiffResult,
  SnapshotKind,
  VersionControlNotification,
} from '../engines/version-control/types';

export interface IVersionControlService {
  readonly mode: 'local-engine' | 'remote-api';
  loadProjectState(projectId: string): ProjectVersionControlState | null;
  saveProjectState(state: ProjectVersionControlState): boolean;
  compareModels(
    baseModel: CanonicalBuildingModel,
    targetModel: CanonicalBuildingModel,
    meta?: {
      baseRevisionId?: string;
      targetRevisionId?: string;
      baseLabel?: string;
      targetLabel?: string;
    }
  ): Promise<RevisionDiffResult>;
  analyzeImpact(
    baseModel: CanonicalBuildingModel,
    targetModel: CanonicalBuildingModel,
    diff: RevisionDiffResult,
    documents: DocumentRevisionRecord[]
  ): Promise<ChangeImpactAnalysis>;
  previewMerge(opts: {
    sourceBranchId: string;
    targetBranchId: string;
    sourceHeadRevisionId: string;
    targetHeadRevisionId: string;
    commonAncestorRevisionId: string | null;
    baseModel: CanonicalBuildingModel;
    targetModel: CanonicalBuildingModel;
    sourceModel: CanonicalBuildingModel;
    resolutions?: Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >;
    extraBlockers?: string[];
  }): Promise<MergePreviewResult>;
}

const VC_STORAGE_PREFIX = 'buildos_vc_state_v1_';

export const DEFAULT_COMPARISON_COLORS: ComparisonColorConfig = {
  added: '#2D5A43',
  removed: '#C23934',
  modified: '#B18B60',
  unchanged: '#94A3B8',
  changedConnection: '#0284C7',
};

export const DEFAULT_APPROVAL_RULES: ApprovalRuleConfig = {
  requireAffectedDisciplinesBeforePublish: true,
  requireCoordinatorBeforeMergeToMain: true,
  requireZeroCriticalHardClashesForPublish: false,
  minimumApprovalsCount: 1,
};

function cloneModel(m: CanonicalBuildingModel): CanonicalBuildingModel {
  return JSON.parse(JSON.stringify(m)) as CanonicalBuildingModel;
}

function buildOpenKitchenAlternativeModel(base: CanonicalBuildingModel): CanonicalBuildingModel {
  const m = cloneModel(base);
  m.revision = base.revision + 2;
  m.updatedAt = new Date(Date.now() - 18 * 60_000).toISOString();

  // 1. Modify Courtyard Gallery Cross Wall (W-106) into shorter peninsula opening to merge Kitchen & Gallery
  m.walls = m.walls.map((w) => {
    if (w.id === 'W-106') {
      return {
        ...w,
        startMm: { x: 10200, y: 4800 },
        name: 'Open Kitchen Peninsula Partition',
        notes: 'Shortened 4,000 mm to create open-concept kitchen-gallery span.',
      };
    }
    return w;
  });

  // 2. Increase South Curtain Mullion glazing / width on WN-101 if present
  m.openings = m.openings.map((op) => {
    if (op.id === 'WN-101') {
      return {
        ...op,
        widthMm: op.widthMm + 400,
        mullionCount: (op.mullionCount || 3) + 1,
        notes: 'Expanded glazing width +400 mm and 150 mm deep thermal mullion.',
      };
    }
    return op;
  });

  // 3. Add Kitchen Island / Clerestory or Island Object if not already added
  if (!m.objects.some((o) => o.id === 'FRN-ISL-204')) {
    m.objects.push({
      id: 'FRN-ISL-204',
      code: 'ISL-204',
      kind: 'furniture',
      furnitureType: 'island',
      name: 'Honed Travertine Kitchen Island',
      floorId: 'fl-1',
      layerId: 'furniture',
      discipline: 'Interior',
      phaseId: 'phase-5-finishes',
      xMm: 8600,
      yMm: 5900,
      zMm: 0,
      widthMm: 2800,
      depthMm: 1050,
      heightMm: 910,
      rotationDeg: 0,
      materialId: 'travertine',
      secondaryMaterialId: 'oak',
      locked: false,
      visible: true,
      notes: 'Introduced in Open Kitchen Alternative branch.',
    });
  }

  // 4. Update floor finish on RM-101 / RM-102 to travertine if rooms exist
  m.rooms = detectEnclosedRooms(m.walls, 'fl-1', m.rooms, 3400);
  m.rooms = m.rooms.map((rm) =>
    rm.id === 'RM-101' || rm.id === 'RM-102'
      ? { ...rm, materialId: 'travertine' }
      : rm
  );

  // Also preserve fl-2 rooms
  const fl2Rooms = base.rooms.filter((r) => r.floorId !== 'fl-1');
  m.rooms = [...m.rooms, ...fl2Rooms];
  m.clashes = runGeometricClashDetection(m);
  return m;
}

function buildStructuralRevisionModel(base: CanonicalBuildingModel): CanonicalBuildingModel {
  const m = cloneModel(base);
  m.revision = base.revision + 1;
  m.updatedAt = new Date(Date.now() - 2 * 3600_000).toISOString();

  // Upgrade primary girder / beam depth on STR-042 or first beam/column so structural vs MEP clearance shifts
  let updatedStruct = false;
  m.objects = m.objects.map((o) => {
    if ((o.kind === 'beam' || o.kind === 'column') && !updatedStruct) {
      updatedStruct = true;
      return {
        ...o,
        heightMm: o.heightMm + 120,
        depthMm: o.depthMm + 50,
        structuralProps: {
          ...(o.structuralProps || {}),
          steelSection: 'W18x65 (Deepened)',
          loadKn: (o.structuralProps?.loadKn || 240) + 45,
        },
        notes: 'Increased girder depth +120 mm for 8.6 m clear kitchen span.',
      };
    }
    return o;
  });

  // Shift supply HVAC duct slightly downward to test clearance impact
  m.routes = (m.routes || []).map((r, idx) =>
    idx === 0 && r.discipline === 'HVAC'
      ? {
          ...r,
          pointsMm: r.pointsMm.map((pt) => ({ ...pt, z: pt.z - 80 })),
          notes: 'Lowered duct soffit -80 mm under deepened W18x65 girder.',
        }
      : r
  );

  m.clashes = runGeometricClashDetection(m);
  return m;
}

export function createInitialProjectVCState(
  projectId: string,
  baseModel: CanonicalBuildingModel,
  defaultAuthor = 'Elena Vance, AIA'
): ProjectVersionControlState {
  const now = Date.now();
  const baselineModel = cloneModel(baseModel);
  baselineModel.clashes = runGeometricClashDetection(baselineModel);

  const altModel = buildOpenKitchenAlternativeModel(baselineModel);
  const structModel = buildStructuralRevisionModel(baselineModel);

  const revBaseId = `REV-${projectId}-010`;
  const revStructId = `REV-${projectId}-011`;
  const revAltId = `REV-${projectId}-012`;

  const mainBranchId = `BR-${projectId}-MAIN`;
  const altBranchId = `BR-${projectId}-OPEN-KITCHEN`;
  const structBranchId = `BR-${projectId}-STRUCT-OPT`;

  const diffAlt = diffBuildingModels(baselineModel, altModel, {
    baseRevisionId: revBaseId,
    targetRevisionId: revAltId,
  });
  const diffStruct = diffBuildingModels(baselineModel, structModel, {
    baseRevisionId: revBaseId,
    targetRevisionId: revStructId,
  });

  const revBaseline: BimRevisionSnapshot = {
    id: revBaseId,
    revisionNumber: baselineModel.revision,
    revisionLabel: `REV 0${baselineModel.revision}.0`,
    name: 'Baseline Coordination Milestone',
    branchId: mainBranchId,
    parentId: null,
    snapshotKind: 'baseline',
    author: defaultAuthor,
    authorRole: 'Architect',
    createdAt: new Date(now - 26 * 3600_000).toISOString(),
    description:
      'Published 6-discipline baseline model across architecture, structural frame, MEP routing, and interior layouts.',
    isoState: 'PUBLISHED',
    approvalStatus: 'Approved',
    approvedBy: 'Marcus Sterling, PMP',
    approvedAt: new Date(now - 24 * 3600_000).toISOString(),
    changedComponentIds: [],
    affectedDisciplines: ['Architecture', 'Structural', 'Electrical', 'Plumbing', 'HVAC', 'Interior'],
    associatedDocumentIds: [`DOC-${projectId}-A101`, `DOC-${projectId}-S201`, `DOC-${projectId}-M301`],
    model: cloneModel(baselineModel),
    comments: [
      {
        id: 'CMT-BASE-1',
        author: 'Marcus Sterling, PMP',
        role: 'Project Manager',
        text: 'Issued baseline REV for multi-discipline coordination and branch exploration.',
        createdAt: new Date(now - 24 * 3600_000).toISOString(),
      },
    ],
  };

  const revStruct: BimRevisionSnapshot = {
    id: revStructId,
    revisionNumber: structModel.revision,
    revisionLabel: `REV 0${baselineModel.revision}.1`,
    name: 'Transfer Girder W18x65 Span Check',
    branchId: structBranchId,
    parentId: revBaseId,
    snapshotKind: 'manual',
    author: 'David Kim, PE',
    authorRole: 'Structural Engineer',
    createdAt: new Date(now - 2 * 3600_000).toISOString(),
    description:
      'Deepened structural frame member +120 mm for clear-span opening and evaluated HVAC duct clearance.',
    isoState: 'SHARED',
    approvalStatus: 'Pending Review',
    changedComponentIds: diffStruct.componentChanges.map((c) => c.id),
    affectedDisciplines: diffStruct.summary.disciplinesAffected.length
      ? diffStruct.summary.disciplinesAffected
      : ['Structural', 'HVAC'],
    associatedDocumentIds: [`DOC-${projectId}-S201`, `DOC-${projectId}-M301`],
    linkedChangeRequestId: 'CR-048',
    model: cloneModel(structModel),
    comments: [
      {
        id: 'CMT-STR-1',
        author: 'David Kim, PE',
        role: 'Structural Engineer',
        text: 'Transfer span checked clear; HVAC plenum height lowered 80 mm under soffit.',
        createdAt: new Date(now - 95 * 60_000).toISOString(),
      },
    ],
  };

  const revAlt: BimRevisionSnapshot = {
    id: revAltId,
    revisionNumber: altModel.revision,
    revisionLabel: `REV 0${baselineModel.revision}.2`,
    name: 'Open Kitchen & Mullion Study',
    branchId: altBranchId,
    parentId: revBaseId,
    snapshotKind: 'manual',
    author: defaultAuthor,
    authorRole: 'Architect',
    createdAt: new Date(now - 18 * 60_000).toISOString(),
    description:
      'Shortened partition W-106 by 4,000 mm, expanded south glazing WN-101, added honed travertine island ISL-204, and unified Level 01 travertine flooring.',
    isoState: 'SHARED',
    approvalStatus: 'Pending Review',
    changedComponentIds: diffAlt.componentChanges.map((c) => c.id),
    affectedDisciplines: diffAlt.summary.disciplinesAffected.length
      ? diffAlt.summary.disciplinesAffected
      : ['Architecture', 'Interior'],
    associatedDocumentIds: [`DOC-${projectId}-A101`, `DOC-${projectId}-I401`, `DOC-${projectId}-Q501`],
    linkedChangeRequestId: 'CR-048',
    model: cloneModel(altModel),
    comments: [
      {
        id: 'CMT-ALT-1',
        author: 'David Kim, PE',
        role: 'Structural Engineer',
        text: 'Opening W-106 clear span requires verifying header load transfer on Grid B-2.',
        createdAt: new Date(now - 12 * 60_000).toISOString(),
        linkedComponentId: 'W-106',
      },
    ],
  };

  const branches: DesignBranch[] = [
    {
      id: mainBranchId,
      name: 'Main Design',
      description: 'Published coordination baseline synchronized across all disciplines.',
      parentBranchId: null,
      baseRevisionId: revBaseId,
      headRevisionId: revBaseId,
      workingModel: cloneModel(baselineModel),
      isoState: 'PUBLISHED',
      isDefault: true,
      archived: false,
      createdAt: revBaseline.createdAt,
      createdBy: defaultAuthor,
      updatedAt: revBaseline.createdAt,
    },
    {
      id: altBranchId,
      name: 'Open Kitchen Alternative',
      description: 'Architectural & interior layout study opening the Level 01 kitchen-gallery bay.',
      parentBranchId: mainBranchId,
      baseRevisionId: revBaseId,
      headRevisionId: revAltId,
      workingModel: cloneModel(altModel),
      isoState: 'SHARED',
      isDefault: false,
      archived: false,
      createdAt: new Date(now - 6 * 3600_000).toISOString(),
      createdBy: defaultAuthor,
      updatedAt: revAlt.createdAt,
    },
    {
      id: structBranchId,
      name: 'Structural Revision',
      description: 'Long-span transfer girder depth & MEP plenum coordination branch.',
      parentBranchId: mainBranchId,
      baseRevisionId: revBaseId,
      headRevisionId: revStructId,
      workingModel: cloneModel(structModel),
      isoState: 'WIP',
      isDefault: false,
      archived: false,
      createdAt: new Date(now - 5 * 3600_000).toISOString(),
      createdBy: 'David Kim, PE',
      updatedAt: revStruct.createdAt,
    },
  ];

  const documents: DocumentRevisionRecord[] = [
    {
      id: `DOC-${projectId}-A101`,
      sheetNumber: 'A-101',
      title: 'Level 01 Architectural Floor Plan & Partition Schedule',
      category: 'Architectural Drawing',
      discipline: 'Architecture',
      docRevision: 'C',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'PUBLISHED',
      author: defaultAuthor,
      updatedAt: new Date(now - 25 * 3600_000).toISOString(),
      approved: true,
      superseded: true,
      supersededReason: `Model updated in ${revAlt.revisionLabel} (W-106 & WN-101 geometry modified). Re-issue sheet A-101.`,
      fileFormat: 'DWG',
    },
    {
      id: `DOC-${projectId}-S201`,
      sheetNumber: 'S-201',
      title: 'Level 01/02 Structural Framing & Transfer Girder Plan',
      category: 'Structural Drawing',
      discipline: 'Structural',
      docRevision: 'B',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'SHARED',
      author: 'David Kim, PE',
      updatedAt: new Date(now - 24 * 3600_000).toISOString(),
      approved: true,
      superseded: true,
      supersededReason: `Superseded by ${revStruct.revisionLabel} girder depth update.`,
      fileFormat: 'PDF',
    },
    {
      id: `DOC-${projectId}-E301`,
      sheetNumber: 'E-301',
      title: 'Level 01 Power, Lighting & Cable Tray Routing',
      category: 'Electrical Drawing',
      discipline: 'Electrical',
      docRevision: 'B',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'PUBLISHED',
      author: 'Priya Nair, EE',
      updatedAt: new Date(now - 23 * 3600_000).toISOString(),
      approved: true,
      superseded: false,
      fileFormat: 'DWG',
    },
    {
      id: `DOC-${projectId}-P301`,
      sheetNumber: 'P-301',
      title: 'Plumbing Supply, Drainage & Riser Isometric',
      category: 'Plumbing Drawing',
      discipline: 'Plumbing',
      docRevision: 'B',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'PUBLISHED',
      author: 'Liam O’Connor',
      updatedAt: new Date(now - 23 * 3600_000).toISOString(),
      approved: true,
      superseded: false,
      fileFormat: 'PDF',
    },
    {
      id: `DOC-${projectId}-M301`,
      sheetNumber: 'M-301',
      title: 'HVAC Ductwork & Ceiling Plenum Coordination Plan',
      category: 'HVAC Drawing',
      discipline: 'HVAC',
      docRevision: 'B',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'SHARED',
      author: 'Priya Nair, EE',
      updatedAt: new Date(now - 22 * 3600_000).toISOString(),
      approved: false,
      superseded: true,
      supersededReason: 'Check plenum clearance under Structural Revision girder.',
      fileFormat: 'DWG',
    },
    {
      id: `DOC-${projectId}-I401`,
      sheetNumber: 'I-401',
      title: 'Interior Finishes, Millwork & Island Plan',
      category: 'Interior Drawing',
      discipline: 'Interior',
      docRevision: 'A',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'WIP',
      author: 'Sofia Laurent',
      updatedAt: new Date(now - 20 * 3600_000).toISOString(),
      approved: false,
      superseded: true,
      supersededReason: `New island ISL-204 & floor material change in ${revAlt.revisionLabel} not yet issued.`,
      fileFormat: 'PDF',
    },
    {
      id: `DOC-${projectId}-SPEC-09`,
      sheetNumber: 'SPEC-09',
      title: 'Division 09 Architectural Stone & Finish Specification',
      category: 'Specification',
      discipline: 'Interior',
      docRevision: '02',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'SHARED',
      author: 'Sofia Laurent',
      updatedAt: new Date(now - 19 * 3600_000).toISOString(),
      approved: true,
      superseded: false,
      fileFormat: 'PDF',
    },
    {
      id: `DOC-${projectId}-MAT-01`,
      sheetNumber: 'SCH-MAT',
      title: 'Room Finish & Material Takeoff Schedule',
      category: 'Material Schedule',
      discipline: 'Interior',
      docRevision: '03',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'SHARED',
      author: 'Sofia Laurent',
      updatedAt: new Date(now - 18 * 3600_000).toISOString(),
      approved: false,
      superseded: true,
      supersededReason: 'Material swaps in Open Kitchen Alternative invalidate cached schedule quantities.',
      fileFormat: 'CSV',
    },
    {
      id: `DOC-${projectId}-Q501`,
      sheetNumber: 'SCH-QTO',
      title: '6-Discipline Parametric Quantity & BOQ Schedule',
      category: 'Quantity Schedule',
      discipline: 'Architecture',
      docRevision: '04',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'WIP',
      author: defaultAuthor,
      updatedAt: new Date(now - 16 * 3600_000).toISOString(),
      approved: false,
      superseded: true,
      supersededReason: 'Partition length & glazing area modified in active design branch.',
      fileFormat: 'CSV',
    },
    {
      id: `DOC-${projectId}-RPT-01`,
      sheetNumber: 'RPT-STR',
      title: 'Structural Load Path & Clear-Span Calculation Report',
      category: 'Engineering Report',
      discipline: 'Structural',
      docRevision: '01',
      linkedRevisionId: revStructId,
      linkedRevisionNumber: structModel.revision,
      isoState: 'SHARED',
      author: 'David Kim, PE',
      updatedAt: new Date(now - 90 * 60_000).toISOString(),
      approved: true,
      superseded: false,
      fileFormat: 'PDF',
    },
    {
      id: `DOC-${projectId}-SUB-14`,
      sheetNumber: 'SUB-014',
      title: 'Thermally Broken South Curtain Mullion Submittal',
      category: 'Submittal',
      discipline: 'Architecture',
      docRevision: '01',
      linkedRevisionId: revBaseId,
      linkedRevisionNumber: baselineModel.revision,
      isoState: 'SHARED',
      author: defaultAuthor,
      updatedAt: new Date(now - 12 * 3600_000).toISOString(),
      approved: false,
      superseded: false,
      metadataMismatch: 'Submittal width references 120 mm baseline; check WN-101 update.',
      fileFormat: 'PDF',
    },
  ];

  const reviews: ApprovalWorkflowRecord[] = [
    {
      id: `REVW-${projectId}-01`,
      revisionId: revAltId,
      revisionLabel: revAlt.revisionLabel,
      branchId: altBranchId,
      requestedBy: defaultAuthor,
      requestedAt: new Date(now - 16 * 60_000).toISOString(),
      targetIsoState: 'PUBLISHED',
      status: 'Pending Review',
      reviewers: [
        {
          id: 'RD-ARCH',
          role: 'Architect',
          reviewerName: defaultAuthor,
          status: 'Approved',
          comment: 'Open kitchen sightlines and glazing module verified.',
          decidedAt: new Date(now - 14 * 60_000).toISOString(),
          deadline: 'Dec 18, 17:00',
        },
        {
          id: 'RD-STR',
          role: 'Structural Engineer',
          reviewerName: 'David Kim, PE',
          status: 'Pending',
          comment: '',
          deadline: 'Dec 18, 17:00',
        },
        {
          id: 'RD-INT',
          role: 'Interior Designer',
          reviewerName: 'Sofia Laurent',
          status: 'Pending',
          comment: '',
          deadline: 'Dec 19, 12:00',
        },
        {
          id: 'RD-BIM',
          role: 'BIM Coordinator',
          reviewerName: 'Marcus Sterling, PMP',
          status: 'Pending',
          comment: '',
          deadline: 'Dec 19, 17:00',
        },
      ],
      history: [
        {
          id: 'RH-1',
          actor: defaultAuthor,
          role: 'Architect',
          action: 'Submitted revision for multi-discipline review',
          timestamp: new Date(now - 16 * 60_000).toISOString(),
        },
        {
          id: 'RH-2',
          actor: defaultAuthor,
          role: 'Architect',
          action: 'Approved Architecture discipline review',
          timestamp: new Date(now - 14 * 60_000).toISOString(),
        },
      ],
    },
  ];

  const changeRequests: ChangeRequestRecord[] = [
    {
      id: 'CR-048',
      title: 'Open Kitchen Bay & Expand South Curtain Mullion Depth (WN-101 / W-106)',
      description:
        'Remove 4,000 mm of Courtyard Gallery Cross Wall W-106, introduce kitchen island ISL-204, and widen WN-101 south curtain glazing by 400 mm.',
      requester: defaultAuthor,
      requesterRole: 'Architect',
      assignedReviewer: 'David Kim, PE',
      assignedReviewerRole: 'Structural Engineer',
      reason: 'Client requested uninterrupted great-room sightlines toward courtyard terrace.',
      proposedSolution: 'Shorten W-106 to peninsula stub and verify Grid B-2 girder transfer.',
      riskAssessment: 'Moderate — requires structural span confirmation and finish schedule re-issue.',
      priority: 'High',
      status: 'In Review',
      affectedComponentIds: ['W-106', 'WN-101', 'FRN-ISL-204'],
      affectedDisciplines: ['Architecture', 'Structural', 'Interior'],
      affectedDocumentIds: [`DOC-${projectId}-A101`, `DOC-${projectId}-I401`, `DOC-${projectId}-Q501`],
      linkedBranchId: altBranchId,
      linkedRevisionId: revAltId,
      createdAt: new Date(now - 4 * 3600_000).toISOString(),
      updatedAt: new Date(now - 16 * 60_000).toISOString(),
      comments: [
        {
          id: 'CRC-1',
          author: 'David Kim, PE',
          role: 'Structural Engineer',
          text: 'Evaluating transfer girder deflection paired with Structural Revision.',
          createdAt: new Date(now - 12 * 60_000).toISOString(),
        },
      ],
    },
    {
      id: 'CR-049',
      title: 'Relocate Electrical Cable Tray Drop Near Utility Soffit',
      description: 'Coordinate electrical tray elevation with deepened structural framing.',
      requester: 'Priya Nair, EE',
      requesterRole: 'Electrical Engineer',
      assignedReviewer: defaultAuthor,
      assignedReviewerRole: 'Architect',
      reason: 'Maintain 50 mm minimum clearance above ceiling plenum datum.',
      proposedSolution: 'Offset RT-ELC-01 segment by +65 mm inside soffit chase.',
      riskAssessment: 'Low — isolated within ceiling plenum.',
      priority: 'Medium',
      status: 'Submitted',
      affectedComponentIds: ['RT-ELC-01'],
      affectedDisciplines: ['Electrical', 'Architecture'],
      affectedDocumentIds: [`DOC-${projectId}-E301`],
      linkedBranchId: mainBranchId,
      createdAt: new Date(now - 8 * 3600_000).toISOString(),
      updatedAt: new Date(now - 3 * 3600_000).toISOString(),
      comments: [],
    },
    {
      id: 'CR-046',
      title: 'Align Exterior Travertine Coursing with Structural Grid B-2',
      description: 'Standardize perimeter wall joint module across Level 01.',
      requester: defaultAuthor,
      requesterRole: 'Architect',
      assignedReviewer: 'David Kim, PE',
      assignedReviewerRole: 'Structural Engineer',
      reason: 'Ensure curtain anchor embeds align with masonry reveals.',
      proposedSolution: 'Adopt 240 mm wall thickness module on W-104.',
      riskAssessment: 'Low — baseline verified.',
      priority: 'Low',
      status: 'Approved',
      affectedComponentIds: ['W-104'],
      affectedDisciplines: ['Architecture', 'Structural'],
      affectedDocumentIds: [`DOC-${projectId}-A101`, `DOC-${projectId}-S201`],
      linkedBranchId: mainBranchId,
      linkedRevisionId: revBaseId,
      createdAt: new Date(now - 30 * 3600_000).toISOString(),
      updatedAt: new Date(now - 24 * 3600_000).toISOString(),
      comments: [],
    },
  ];

  const auditTrail: AuditEvent[] = [
    {
      id: 'AUD-1',
      timestamp: revBaseline.createdAt,
      actor: defaultAuthor,
      actorRole: 'Architect',
      actionType: 'snapshot-created',
      branchId: mainBranchId,
      revisionId: revBaseId,
      discipline: 'Architecture',
      newValue: `${revBaseline.revisionLabel} (PUBLISHED)`,
      reason: 'Baseline coordination milestone issued',
      approver: 'Marcus Sterling, PMP',
      approvalStatus: 'Approved',
    },
    {
      id: 'AUD-2',
      timestamp: new Date(now - 6 * 3600_000).toISOString(),
      actor: defaultAuthor,
      actorRole: 'Architect',
      actionType: 'branch-created',
      branchId: altBranchId,
      revisionId: revBaseId,
      newValue: 'Open Kitchen Alternative',
      reason: 'Explore open kitchen-gallery configuration (CR-048)',
    },
    {
      id: 'AUD-3',
      timestamp: revStruct.createdAt,
      actor: 'David Kim, PE',
      actorRole: 'Structural Engineer',
      actionType: 'snapshot-created',
      branchId: structBranchId,
      revisionId: revStructId,
      discipline: 'Structural',
      componentId: 'STR-042',
      property: 'girderHeightMm',
      oldValue: '420 mm',
      newValue: '540 mm',
      reason: 'Long-span transfer girder depth update',
      approvalStatus: 'Pending Review',
    },
    {
      id: 'AUD-4',
      timestamp: revAlt.createdAt,
      actor: defaultAuthor,
      actorRole: 'Architect',
      actionType: 'snapshot-created',
      branchId: altBranchId,
      revisionId: revAltId,
      changeRequestId: 'CR-048',
      discipline: 'Architecture',
      componentId: 'W-106',
      property: 'startMm.x',
      oldValue: '6200 mm',
      newValue: '10200 mm',
      reason: 'Open Kitchen & Mullion Study checkpoint',
      reviewer: 'David Kim, PE',
      affectedDocumentIds: [`DOC-${projectId}-A101`, `DOC-${projectId}-I401`],
      approvalStatus: 'Pending Review',
    },
  ];

  const notifications: VersionControlNotification[] = [
    {
      id: 'VCN-1',
      kind: 'review-request',
      title: 'Approval Requested · Open Kitchen Alternative',
      detail: `${revAlt.revisionLabel} awaits Structural Engineer, Interior Designer, and BIM Coordinator sign-off.`,
      actor: defaultAuthor,
      nextAction: 'Open Review & Sign-Off',
      targetTab: 'reviews',
      read: false,
      createdAt: new Date(now - 15 * 60_000).toISOString(),
    },
    {
      id: 'VCN-2',
      kind: 'superseded-doc',
      title: '5 Drawings / Schedules Superseded',
      detail: 'A-101, S-201, M-301, I-401, and QTO schedules reference an older baseline revision.',
      actor: 'Document Control',
      nextAction: 'Review Document Control',
      targetTab: 'documents',
      read: false,
      createdAt: new Date(now - 10 * 60_000).toISOString(),
    },
  ];

  return {
    projectId,
    activeBranchId: mainBranchId,
    selectedBaseRevisionId: revBaseId,
    selectedTargetRevisionId: revAltId,
    branches,
    revisions: [revAlt, revStruct, revBaseline],
    approvalRules: { ...DEFAULT_APPROVAL_RULES },
    reviews,
    changeRequests,
    documents,
    auditTrail,
    notifications,
    comparisonColors: { ...DEFAULT_COMPARISON_COLORS },
  };
}

export class LocalVersionControlService implements IVersionControlService {
  readonly mode = 'local-engine' as const;

  loadProjectState(projectId: string): ProjectVersionControlState | null {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(`${VC_STORAGE_PREFIX}${projectId}`);
      if (!raw) return null;
      return JSON.parse(raw) as ProjectVersionControlState;
    } catch {
      return null;
    }
  }

  saveProjectState(state: ProjectVersionControlState): boolean {
    if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return true;
    const key = `${VC_STORAGE_PREFIX}${state.projectId}`;
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch {
      // Quota guard: prune oldest automatic snapshots while keeping baseline/manual/milestone/approved snapshots
      try {
        const autoIds = state.revisions
          .filter((r) => r.snapshotKind === 'auto')
          .slice(4)
          .map((r) => r.id);
        const autoSet = new Set(autoIds);
        const trimmed: ProjectVersionControlState = {
          ...state,
          revisions: state.revisions.filter((r) => !autoSet.has(r.id)),
          auditTrail: state.auditTrail.slice(0, 120),
        };
        window.localStorage.setItem(key, JSON.stringify(trimmed));
        return true;
      } catch {
        return false;
      }
    }
  }

  async compareModels(
    baseModel: CanonicalBuildingModel,
    targetModel: CanonicalBuildingModel,
    meta?: {
      baseRevisionId?: string;
      targetRevisionId?: string;
      baseLabel?: string;
      targetLabel?: string;
    }
  ): Promise<RevisionDiffResult> {
    return diffBuildingModels(baseModel, targetModel, meta);
  }

  async analyzeImpact(
    baseModel: CanonicalBuildingModel,
    targetModel: CanonicalBuildingModel,
    diff: RevisionDiffResult,
    documents: DocumentRevisionRecord[]
  ): Promise<ChangeImpactAnalysis> {
    return analyzeChangeImpact(baseModel, targetModel, diff, documents);
  }

  async previewMerge(opts: {
    sourceBranchId: string;
    targetBranchId: string;
    sourceHeadRevisionId: string;
    targetHeadRevisionId: string;
    commonAncestorRevisionId: string | null;
    baseModel: CanonicalBuildingModel;
    targetModel: CanonicalBuildingModel;
    sourceModel: CanonicalBuildingModel;
    resolutions?: Record<
      string,
      {
        strategy: ConflictResolutionStrategy;
        manualOverridePatch?: Record<string, unknown>;
        resolutionNote?: string;
      }
    >;
    extraBlockers?: string[];
  }): Promise<MergePreviewResult> {
    return computeThreeWayMergePreview(opts);
  }
}

export const versionControlService = new LocalVersionControlService();

export function summarizeDisciplinesFromDiff(diff: RevisionDiffResult): DisciplineId[] {
  return diff.summary.disciplinesAffected.length > 0
    ? diff.summary.disciplinesAffected
    : ['Architecture'];
}

export function createDocumentRecordDefaults(
  projectId: string,
  revisionId: string,
  revisionNum: number
): Partial<DocumentRevisionRecord>[] {
  return [{ id: `DOC-${projectId}-A101`, linkedRevisionId: revisionId, linkedRevisionNumber: revisionNum }];
}

export function nextRevisionKindLabel(kind: SnapshotKind): string {
  switch (kind) {
    case 'baseline':
      return 'Baseline';
    case 'manual':
      return 'Manual Save';
    case 'auto':
      return 'Auto Snapshot';
    case 'milestone':
      return 'Milestone';
    case 'approved':
      return 'Approved Release';
    case 'restore':
      return 'Restored Revision';
    case 'merge':
      return 'Branch Merge';
  }
}

export function isValidIsoTransition(from: Iso19650State, to: Iso19650State): boolean {
  if (from === to) return true;
  if (from === 'WIP') return to === 'SHARED' || to === 'ARCHIVED';
  if (from === 'SHARED') return to === 'WIP' || to === 'PUBLISHED' || to === 'ARCHIVED';
  if (from === 'PUBLISHED') return to === 'SHARED' || to === 'ARCHIVED';
  if (from === 'ARCHIVED') return to === 'WIP';
  return false;
}

export function mapUserRoleToReviewRole(role: string): ReviewRole {
  if (role === 'Structural Engineer') return 'Structural Engineer';
  if (role === 'MEP Engineer') return 'HVAC Engineer';
  if (role === 'Interior Designer') return 'Interior Designer';
  if (role === 'Reviewer') return 'BIM Coordinator';
  if (role === 'Customer') return 'Client / Owner';
  if (role === 'Project Administrator') return 'Project Manager';
  return 'Architect';
}

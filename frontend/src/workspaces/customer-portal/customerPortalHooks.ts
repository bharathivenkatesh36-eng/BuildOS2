import { useEffect, useMemo } from 'react';
import { useBuildingStore } from '../../cad/store';
import { useBuildOS } from '../../context/BuildOSContext';
import { useVersionControlStore } from '../../engines/version-control/vcStore';
import {
  buildCustomerAccessContext,
  filterAuthorizedDocuments,
  sanitizeCustomerBudgetSummary,
} from '../../services/customerPortalService';
import {
  createInitialCustomerPortalState,
  useCustomerPortalStore,
} from '../../state/customerPortalStore';
import type {
  ConstructionPhaseProgress,
  CustomerApprovalItem,
  CustomerDocumentRecord,
  ProjectCustomerPortalState,
} from '../../types/customerPortal';

export interface DerivedProgressMetrics {
  /** Weighted PM-verified physical construction completion across all stages (0-100) */
  pmVerifiedConstructionPct: number;
  /** Contractor-submitted physical construction claim (0-100), explicitly separated from PM-verified */
  contractorSubmittedConstructionPct: number;
  /** BIM / Design approval completeness computed from design model & client approvals (0-100) */
  designProgressPct: number;
}

export function computeDerivedProgressMetrics(params: {
  phases: ConstructionPhaseProgress[];
  approvals: CustomerApprovalItem[];
  roomsCount: number;
  wallsCount: number;
}): DerivedProgressMetrics {
  const count = Math.max(1, params.phases.length);
  const pmVerifiedConstructionPct = Math.round(
    params.phases.reduce((sum, p) => sum + p.pmVerifiedPct, 0) / count
  );
  const contractorSubmittedConstructionPct = Math.round(
    params.phases.reduce((sum, p) => sum + p.contractorSubmittedPct, 0) / count
  );

  const totalApprovals = params.approvals.length;
  const approvedCount = params.approvals.filter((a) => a.status === 'Approved').length;
  const modelCompleteness = params.roomsCount > 0 && params.wallsCount >= 4 ? 75 : 35;
  const approvalContribution =
    totalApprovals > 0 ? Math.round((approvedCount / totalApprovals) * 25) : 25;

  return {
    pmVerifiedConstructionPct,
    contractorSubmittedConstructionPct,
    designProgressPct: Math.min(100, modelCompleteness + approvalContribution),
  };
}

export function useCustomerPortalData() {
  const { activeProject, activeRole, user } = useBuildOS();
  const getActiveModel = useBuildingStore((s) => s.getActiveModel);
  useBuildingStore((s) => s.modelsByProject[s.activeProjectId]);
  const model = getActiveModel();

  const storedPortal = useCustomerPortalStore((s) => s.byProject[activeProject.id]);
  const ensureProjectPortal = useCustomerPortalStore((s) => s.ensureProjectPortal);
  const vcState = useVersionControlStore((s) => s.statesByProject[activeProject.id]);

  useEffect(() => {
    if (!storedPortal) {
      ensureProjectPortal({
        projectId: activeProject.id,
        projectName: activeProject.name,
        location: activeProject.location,
        revision: activeProject.revision,
        isDemoMode: true,
      });
    }
  }, [
    storedPortal,
    ensureProjectPortal,
    activeProject.id,
    activeProject.name,
    activeProject.location,
    activeProject.revision,
  ]);

  const portalState: ProjectCustomerPortalState = useMemo(
    () =>
      storedPortal ||
      createInitialCustomerPortalState({
        projectId: activeProject.id,
        projectName: activeProject.name,
        location: activeProject.location,
        revision: activeProject.revision,
        isDemoMode: true,
      }),
    [storedPortal, activeProject.id, activeProject.name, activeProject.location, activeProject.revision]
  );

  const accessCtx = useMemo(() => {
    const matchedCoOwner = portalState.coOwners.find(
      (c) => c.name.toLowerCase() === (user.name || '').toLowerCase()
    );
    return buildCustomerAccessContext({
      userId: matchedCoOwner?.id || 'CUST-PRIMARY-01',
      userName: activeRole === 'Customer' ? 'Marcus Bennett' : user.name,
      activeRole,
      projectId: activeProject.id,
      coOwnerOverride: matchedCoOwner ? { canApprove: matchedCoOwner.canApprove } : undefined,
    });
  }, [portalState.coOwners, user.name, activeRole, activeProject.id]);

  // Merge strictly customer-authorized issued documents from Version Control
  const authorizedDocuments: CustomerDocumentRecord[] = useMemo(() => {
    const baseDocs = filterAuthorizedDocuments(portalState.documents);
    const vcIssuedDocs: CustomerDocumentRecord[] = (vcState?.documents || [])
      .filter(
        (d) =>
          d.approved &&
          !d.superseded &&
          (d.isoState === 'PUBLISHED' || d.isoState === 'SHARED')
      )
      .map((d) => ({
        id: `VC-${d.id}`,
        docCode: d.sheetNumber || d.id,
        title: d.title,
        category:
          d.category === 'Structural Drawing'
            ? 'Approved Structural Drawings'
            : d.category === 'Electrical Drawing' ||
              d.category === 'Plumbing Drawing' ||
              d.category === 'HVAC Drawing'
            ? 'Approved MEP Drawings'
            : d.category === 'Interior Drawing'
            ? 'Interior Design Drawings'
            : 'Approved Architectural Drawings',
        revision: d.docRevision,
        status: d.isoState === 'PUBLISHED' ? 'Published' : 'Approved',
        authorizedForCustomer: true,
        issuedDate: d.updatedAt.slice(0, 10),
        issuedBy: d.author,
        fileSizeLabel: 'Issued BIM Sheet',
        summary: `Customer-authorized construction sheet linked to REV ${d.linkedRevisionNumber}.`,
        linkedRoomOrFloor: d.discipline,
        revisionHistory: [
          {
            revision: d.docRevision,
            date: d.updatedAt.slice(0, 10),
            note: 'Approved for Construction release.',
            status: d.isoState === 'PUBLISHED' ? 'Published' : 'Approved',
          },
        ],
      }));
    const existingCodes = new Set(baseDocs.map((b) => b.docCode));
    return [...baseDocs, ...vcIssuedDocs.filter((v) => !existingCodes.has(v.docCode))];
  }, [portalState.documents, vcState?.documents]);

  const progressMetrics = useMemo(
    () =>
      computeDerivedProgressMetrics({
        phases: portalState.constructionPhases,
        approvals: portalState.approvals,
        roomsCount: model.rooms.filter((r) => r.visible).length,
        wallsCount: model.walls.filter((w) => w.visible).length,
      }),
    [portalState.constructionPhases, portalState.approvals, model.rooms, model.walls]
  );

  const safeBudget = useMemo(
    () => sanitizeCustomerBudgetSummary(portalState.budget, portalState.approvals),
    [portalState.budget, portalState.approvals]
  );

  const pendingApprovalsCount = useMemo(
    () =>
      portalState.approvals.filter(
        (a) =>
          a.status === 'Submitted' ||
          a.status === 'Under Review' ||
          a.status === 'Clarification Required'
      ).length,
    [portalState.approvals]
  );

  const unreadMessagesCount = useMemo(
    () => portalState.threads.reduce((sum, t) => sum + t.unreadCount, 0),
    [portalState.threads]
  );

  const unreadNotificationsCount = useMemo(
    () => portalState.notifications.filter((n) => !n.read).length,
    [portalState.notifications]
  );

  const nextMilestone = useMemo(
    () =>
      portalState.milestones.find((m) => m.status === 'In Progress' || m.status === 'Delayed') ||
      portalState.milestones.find((m) => m.status === 'Upcoming') ||
      portalState.milestones[0],
    [portalState.milestones]
  );

  return {
    activeProject,
    activeRole,
    model,
    portalState,
    accessCtx,
    authorizedDocuments,
    progressMetrics,
    safeBudget,
    pendingApprovalsCount,
    unreadMessagesCount,
    unreadNotificationsCount,
    nextMilestone,
    vcState,
  };
}

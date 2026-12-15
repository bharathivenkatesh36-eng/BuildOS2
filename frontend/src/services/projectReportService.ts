import type { CanonicalBuildingModel } from '../cad/types';
import { INITIAL_DISCIPLINES } from '../data/part2Data';
import type { ProjectVersionControlState } from '../engines/version-control/types';
import type { ProjectEstimationState } from '../state/estimationStore';
import type { ProjectRecord, UnifiedClashIssue, UserRole } from '../types/buildos';
import type { ProjectCustomerPortalState } from '../types/customerPortal';
import type {
  BoqLineItem,
  CompleteProjectCostPlan,
  EstimateQualitySummary,
} from '../types/estimation';
import type {
  AIReportQueryResponse,
  ClashIssueReportRow,
  CompiledProjectReport,
  CustomerApprovalReportRow,
  DesignRevisionReportRow,
  EngineeringDisciplineReportRow,
  GeneratedReportSnapshot,
  GlobalReportFilters,
  MaterialCostReportRow,
  QuantityBasisTag,
  QuantityEstimationReportRow,
  ReportSectionId,
  TeamActivityReportRow,
} from '../types/reporting';

export interface ReportAggregationInputs {
  project: ProjectRecord;
  orgName: string;
  viewerRole: UserRole;
  model: CanonicalBuildingModel;
  vcState?: ProjectVersionControlState;
  estState: ProjectEstimationState;
  boqItems: BoqLineItem[];
  costPlan: CompleteProjectCostPlan;
  quality: EstimateQualitySummary;
  unifiedClashes: UnifiedClashIssue[];
  customerPortal?: ProjectCustomerPortalState;
  filters: GlobalReportFilters;
}

export const DEFAULT_REPORT_FILTERS: GlobalReportFilters = {
  dateRange: '30d',
  buildingBlock: 'All',
  floor: 'All',
  discipline: 'All',
  revisionId: 'All',
  status: 'All',
  teamOwner: 'All',
};

function normalizeDiscipline(raw?: string): string {
  const s = (raw || 'Architecture').trim();
  if (s === 'Interior') return 'Interior Design';
  if (s === 'Structure') return 'Structural';
  return s;
}

function isWithinDateFilter(isoDate: string | undefined, filters: GlobalReportFilters): boolean {
  if (!isoDate || filters.dateRange === 'all') return true;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return true;

  const refNow = new Date('2026-12-16T23:59:59Z').getTime();
  const maxRef = Math.max(refNow, Date.now());

  if (filters.dateRange === '7d') return ts >= maxRef - 7 * 86400000;
  if (filters.dateRange === '30d') return ts >= maxRef - 30 * 86400000;
  if (filters.dateRange === '90d') return ts >= maxRef - 90 * 86400000;
  if (filters.dateRange === 'custom') {
    if (filters.customStartDate && isoDate.slice(0, 10) < filters.customStartDate) return false;
    if (filters.customEndDate && isoDate.slice(0, 10) > filters.customEndDate) return false;
  }
  return true;
}

function mapConfidenceToBasisTag(confidence: string, verified: boolean): QuantityBasisTag {
  if (confidence === 'directly-measured-bim' || confidence === 'extracted-property') {
    return 'BIM-measured';
  }
  if (confidence === 'drawing-takeoff') return 'Drawing-measured';
  if (confidence === 'manual-entry') return 'Manually entered';
  if (confidence === 'calculated-dimensions') return 'Calculated';
  if (confidence === 'approximate-allowance') return 'Provisional';
  return verified ? 'Calculated' : 'Missing or unverified';
}

export function computeProjectFingerprint(inputs: Omit<ReportAggregationInputs, 'filters'>): string {
  const revCount = inputs.vcState?.revisions.length || 0;
  const latestRevId = inputs.vcState?.revisions[inputs.vcState.revisions.length - 1]?.id || inputs.project.revision;
  const clashSig = `${inputs.model.clashes.length}:${inputs.unifiedClashes.filter((c) => c.status !== 'Resolved').length}`;
  const costSig = Math.round(inputs.costPlan.totalDevelopmentCost);
  const approvalSig = inputs.customerPortal?.approvals.map((a) => `${a.id}:${a.status}`).join('|') || 'none';
  return `FP-${inputs.project.id}-${inputs.model.revision}-${revCount}-${latestRevId}-${clashSig}-${costSig}-${approvalSig.length}`;
}

export function compileProjectReport(inputs: ReportAggregationInputs): CompiledProjectReport {
  const {
    project,
    orgName,
    viewerRole,
    model,
    vcState,
    estState,
    boqItems,
    costPlan,
    quality,
    unifiedClashes,
    customerPortal,
    filters,
  } = inputs;

  const isClientSensitiveRestricted = viewerRole === 'Customer';

  const revisions = vcState?.revisions || [];
  const approvedRevs = revisions.filter(
    (r) => r.isoState === 'PUBLISHED' || r.approvalStatus === 'Approved'
  );
  const activeApprovedRev =
    approvedRevs[approvedRevs.length - 1]?.revisionLabel || project.revision;
  const latestWorkingRev =
    revisions[revisions.length - 1]?.revisionLabel || project.revision;

  const floors = model.floors.map((f) => f.name);
  const buildingBlocks = [model.buildingName || project.name];

  const rawDisciplines = Array.from(
    new Set([
      'Architecture',
      'Structural',
      'Electrical',
      'Plumbing',
      'HVAC',
      'Interior Design',
      'Site & External',
    ])
  );

  // Selected revision context
  const selectedRev =
    filters.revisionId !== 'All'
      ? revisions.find((r) => r.id === filters.revisionId || r.revisionLabel === filters.revisionId)
      : undefined;

  // --- 4. Clash and Issue (Deduplicated!) ---
  const mergedClashes: ClashIssueReportRow[] = [];
  const seenKeys = new Set<string>();
  let deduplicatedRemovedCount = 0;

  const refDateMs = Date.now();
  for (const c of model.clashes) {
    const key = `${c.code}::${[c.elementAId, c.elementBId].sort().join('+')}::${c.floorId}`;
    if (seenKeys.has(key)) {
      deduplicatedRemovedCount += 1;
      continue;
    }
    seenKeys.add(key);
    const createdIso = c.detectedAt || '2026-12-08T10:00:00Z';
    const agingDays = Math.max(
      0,
      Math.round((refDateMs - new Date(createdIso).getTime()) / 86400000)
    );
    const mappedStatus: ClashIssueReportRow['status'] =
      c.status === 'Resolved'
        ? 'Resolved'
        : c.status === 'Review' || c.status === 'Approved'
          ? 'In Review'
          : 'Open';
    const sev = c.severityTier || (c.severity === 'Hard Clash' ? 'Critical' : 'Major');

    mergedClashes.push({
      id: c.id,
      code: c.code,
      title: `${c.elementAName} vs ${c.elementBName}`,
      category: c.severity,
      affectedComponents: `${c.elementAName} ↔ ${c.elementBName}`,
      disciplines: `${normalizeDiscipline(c.disciplineA)} vs ${normalizeDiscipline(c.disciplineB)}`,
      location: c.gridRef || c.zoneName || 'Model Grid',
      floorName: c.floorName || model.floors.find((f) => f.id === c.floorId)?.name || 'Level 01',
      severity: sev,
      status: mappedStatus,
      assignee: c.assignee || 'Unassigned',
      createdDate: createdIso.slice(0, 10),
      dueDate: '2026-12-22',
      resolutionDate: mappedStatus === 'Resolved' ? model.updatedAt.slice(0, 10) : undefined,
      relatedRevision: latestWorkingRev,
      agingDays,
      overdue: mappedStatus !== 'Resolved' && agingDays > 14,
      dedupKey: key,
      provenance: 'Real BIM / Store',
    });
  }

  for (const uc of unifiedClashes) {
    const floorMatch = uc.shortLoc.startsWith('L2')
      ? 'Level 02'
      : uc.shortLoc.startsWith('L1')
        ? 'Level 01'
        : 'Level 01';
    const key = `${uc.id}::${uc.comps.slice().sort().join('+')}::${floorMatch}`;
    const alreadyPresent = mergedClashes.some(
      (m) => m.code === uc.id || m.id === uc.id
    );
    if (alreadyPresent || seenKeys.has(key)) {
      deduplicatedRemovedCount += 1;
      continue;
    }
    seenKeys.add(key);
    const createdIso = '2026-12-01T09:00:00Z';
    const agingDays = Math.max(
      0,
      Math.round((refDateMs - new Date(createdIso).getTime()) / 86400000)
    );
    mergedClashes.push({
      id: uc.id,
      code: uc.id,
      title: uc.title,
      category: uc.type,
      affectedComponents: uc.comps.join(' ↔ '),
      disciplines: `${normalizeDiscipline(uc.d1)} vs ${normalizeDiscipline(uc.d2)}`,
      location: uc.loc,
      floorName: floorMatch,
      severity: uc.sev,
      status: uc.status,
      assignee: uc.assignee,
      createdDate: createdIso.slice(0, 10),
      dueDate: '2026-12-20',
      resolutionDate: uc.status === 'Resolved' ? '2026-12-14' : undefined,
      relatedRevision: activeApprovedRev,
      agingDays,
      overdue: uc.status !== 'Resolved' && agingDays > 14,
      dedupKey: key,
      provenance: 'Demo Seed',
    });
  }

  const filteredClashes = mergedClashes.filter((cl) => {
    if (filters.floor !== 'All' && !cl.floorName.includes(filters.floor)) return false;
    if (
      filters.discipline !== 'All' &&
      !cl.disciplines.toLowerCase().includes(filters.discipline.toLowerCase())
    ) {
      return false;
    }
    if (filters.status !== 'All' && cl.status !== filters.status) return false;
    if (
      filters.teamOwner !== 'All' &&
      !cl.assignee.toLowerCase().includes(filters.teamOwner.toLowerCase())
    ) {
      return false;
    }
    if (!isWithinDateFilter(cl.createdDate, filters)) return false;
    return true;
  });

  const openClashesFiltered = filteredClashes.filter((c) => c.status !== 'Resolved');
  const clashAging = {
    openUnder7d: openClashesFiltered.filter((c) => c.agingDays < 7).length,
    open7to14d: openClashesFiltered.filter((c) => c.agingDays >= 7 && c.agingDays <= 14).length,
    overdueOver14d: openClashesFiltered.filter((c) => c.overdue).length,
    resolvedCount: filteredClashes.filter((c) => c.status === 'Resolved').length,
    deduplicatedRemovedCount,
  };

  // --- 3. Design Revision Report ---
  const revisionRows: DesignRevisionReportRow[] = revisions
    .map((rev, idx) => {
      const parent = revisions.find((r) => r.id === rev.parentId);
      const lifecycle: DesignRevisionReportRow['lifecycleState'] =
        rev.isoState === 'ARCHIVED'
          ? 'Superseded'
          : rev.isoState === 'PUBLISHED' || rev.approvalStatus === 'Approved'
            ? 'Approved'
            : rev.isoState === 'SHARED' || rev.approvalStatus === 'Pending Review'
              ? 'In Review'
              : 'Draft';
      return {
        id: rev.id,
        revisionLabel: rev.revisionLabel,
        parentLabel: parent?.revisionLabel || (idx === 0 ? 'Initial Baseline' : '—'),
        author: rev.author,
        createdAt: rev.createdAt.slice(0, 10),
        lifecycleState: lifecycle,
        isoState: rev.isoState,
        approvalStatus: rev.approvalStatus,
        approvedBy: rev.approvedBy || (lifecycle === 'Approved' ? 'Design Lead' : 'Pending Sign-off'),
        changedComponentsCount: rev.changedComponentIds.length,
        affectedDisciplines: rev.affectedDisciplines.map(normalizeDiscipline),
        affectedDocumentsCount: rev.associatedDocumentIds.length,
        summary: rev.description || rev.name,
        quantityImpactNote: `${rev.model.walls.length} walls · ${rev.model.objects.length} objects · ${rev.model.routes.length} MEP routes`,
        provenance: 'Real BIM / Store' as const,
      };
    })
    .filter((row) => {
      if (
        filters.revisionId !== 'All' &&
        row.id !== filters.revisionId &&
        row.revisionLabel !== filters.revisionId
      ) {
        return false;
      }
      if (
        filters.discipline !== 'All' &&
        row.affectedDisciplines.length > 0 &&
        !row.affectedDisciplines.includes(filters.discipline)
      ) {
        return false;
      }
      if (filters.status !== 'All' && row.lifecycleState !== filters.status) return false;
      if (
        filters.teamOwner !== 'All' &&
        !row.author.toLowerCase().includes(filters.teamOwner.toLowerCase())
      ) {
        return false;
      }
      if (!isWithinDateFilter(row.createdAt, filters)) return false;
      return true;
    });

  // --- 2. Engineering Progress Report ---
  const engineeringRows: EngineeringDisciplineReportRow[] = rawDisciplines
    .map((disc) => {
      const legacyKey = disc === 'Structural' ? 'Structural' : disc;
      const legacy = (INITIAL_DISCIPLINES as Record<string, (typeof INITIAL_DISCIPLINES)['Architecture']>)[legacyKey];

      const discDocs = (vcState?.documents || []).filter(
        (d) => normalizeDiscipline(d.discipline) === disc
      );
      const approvedDocs = discDocs.filter((d) => d.approved || d.isoState === 'PUBLISHED').length;

      const discBoq = boqItems.filter((b) => normalizeDiscipline(b.discipline) === disc);
      const discElementsCount =
        disc === 'Architecture'
          ? model.walls.length + model.openings.length + model.rooms.length
          : disc === 'Site & External'
            ? (estState.siteInput.verifiedByQS ? 4 : 1)
            : model.objects.filter((o) => normalizeDiscipline(o.discipline || o.layerId) === disc).length +
              model.routes.filter((r) => normalizeDiscipline(r.discipline) === disc).length;

      const discOpenClashes = openClashesFiltered.filter((c) =>
        c.disciplines.toLowerCase().includes(disc.toLowerCase())
      ).length;
      const discOpenCrs = (vcState?.changeRequests || []).filter(
        (cr) =>
          cr.status !== 'Implemented' &&
          cr.status !== 'Rejected' &&
          cr.affectedDisciplines.some((d) => normalizeDiscipline(d) === disc)
      ).length;

      const docRatio = discDocs.length > 0 ? (approvedDocs / discDocs.length) * 100 : 0;
      const modelFactor = discElementsCount > 0 ? Math.min(100, 60 + Math.min(40, discElementsCount * 4)) : 0;
      const clashPenalty = Math.min(20, discOpenClashes * 4);
      const actualPct =
        discDocs.length > 0 || discElementsCount > 0
          ? Math.max(0, Math.min(100, Math.round(docRatio * 0.55 + modelFactor * 0.45 - clashPenalty)))
          : discBoq.length > 0
            ? 50
            : 0;
      const plannedPct = Math.min(100, Math.max(actualPct, 85));

      const deliverables = [
        ...discDocs.map((d) => ({
          id: d.sheetNumber,
          title: d.title,
          status: d.approved ? 'Approved' : d.isoState,
          meta: `${d.docRevision} · ${d.updatedAt.slice(0, 10)}`,
        })),
        ...(legacy?.tasks || []).map((t, i) => ({
          id: `${disc.slice(0, 3).toUpperCase()}-T${i + 1}`,
          title: t.title,
          status: t.status,
          meta: t.meta,
        })),
      ];

      const pendingDeliverablesCount = deliverables.filter(
        (d) => d.status !== 'Approved' && d.status !== 'Done' && d.status !== 'PUBLISHED'
      ).length;

      return {
        discipline: disc,
        owner: legacy?.owner.replace(/^Lead:\s*/i, '') || (disc === 'Site & External' ? 'Civil / QS Lead' : 'Discipline Lead'),
        plannedPct,
        actualPct,
        variancePct: actualPct - plannedPct,
        statusLabel: legacy?.badge || (pendingDeliverablesCount === 0 ? 'Approved' : 'In Progress'),
        pendingDeliverablesCount,
        openIssuesCount: discOpenClashes + discOpenCrs,
        lastUpdated: model.updatedAt.slice(0, 10),
        weightingRule: '55% Approved Drawing Deliverables + 45% Canonical Model Elements − Open Clash Penalty',
        provenance: discDocs.length > 0 || discElementsCount > 0 ? ('Calculated' as const) : ('Provisional' as const),
        deliverables,
      };
    })
    .filter((row) => {
      if (filters.discipline !== 'All' && row.discipline !== filters.discipline) return false;
      if (
        filters.teamOwner !== 'All' &&
        !row.owner.toLowerCase().includes(filters.teamOwner.toLowerCase())
      ) {
        return false;
      }
      if (filters.status !== 'All') {
        if (filters.status === 'Approved' && row.statusLabel !== 'Approved') return false;
        if (filters.status === 'In Review' && row.statusLabel !== 'In Review') return false;
      }
      return true;
    });

  // --- 5. Quantity Estimation Report ---
  const quantityRows: QuantityEstimationReportRow[] = boqItems
    .map((item) => {
      const takeoffMatch = estState.verifiedQuantityIds[item.sourceQuantityId || ''];
      const verified = Boolean(takeoffMatch);
      const basisTag = mapConfidenceToBasisTag(item.confidence, verified);
      const estimatedQty = Math.round(item.quantity * 100) / 100;
      const approvedQty = activeApprovedRev ? estimatedQty : null;
      return {
        id: item.id,
        boqCode: item.itemCode,
        description: item.description,
        discipline: normalizeDiscipline(item.discipline),
        floorName: item.floorName || 'All Floors',
        unit: item.unit,
        estimatedQty,
        approvedQty,
        previousRevisionQty: selectedRev ? estimatedQty : null,
        varianceQty: selectedRev ? 0 : null,
        sourceModelOrDrawing:
          item.sourceElementIds.length > 0
            ? `Canonical BIM (${item.sourceElementIds.length} elem)`
            : item.isCustomItem
              ? 'Manual BOQ Entry'
              : 'Project Takeoff / Drawing',
        measurementRule: item.measurementReference || estState.setup.measurementStandard,
        revisionRef: latestWorkingRev,
        measurementDate: estState.setup.estimateDate,
        basisTag,
        verifiedByQS: verified,
        provenance:
          basisTag === 'Provisional'
            ? ('Provisional' as const)
            : basisTag === 'Missing or unverified'
              ? ('Missing' as const)
              : ('Real BIM / Store' as const),
      };
    })
    .filter((row) => {
      if (filters.floor !== 'All' && !row.floorName.includes(filters.floor)) return false;
      if (filters.discipline !== 'All' && row.discipline !== filters.discipline) return false;
      if (!isWithinDateFilter(row.measurementDate, filters)) return false;
      return true;
    });

  // --- 6. Material and Cost Report (with RBAC confidentiality redaction!) ---
  const costRows: MaterialCostReportRow[] = boqItems
    .filter((item) => {
      if (filters.floor !== 'All' && !(item.floorName || '').includes(filters.floor)) return false;
      if (filters.discipline !== 'All' && normalizeDiscipline(item.discipline) !== filters.discipline) {
        return false;
      }
      return true;
    })
    .map((item) => {
      const actualLinked = estState.actualExpenses
        .filter((e) => e.boqItemCode === item.itemCode)
        .reduce((acc, e) => acc + e.paidAmount, 0);
      const approvedAmt = item.rate !== null ? item.amount : null;
      return {
        id: `COST-${item.id}`,
        category: item.workSection,
        boqItem: `${item.itemCode} · ${item.description}`,
        discipline: normalizeDiscipline(item.discipline),
        quantity: Math.round(item.quantity * 100) / 100,
        unit: item.unit,
        unitRate: isClientSensitiveRestricted ? null : item.rate,
        estimatedAmount: item.amount,
        approvedAmount: approvedAmt,
        actualAmount: actualLinked > 0 ? actualLinked : null,
        varianceAmount: actualLinked > 0 && approvedAmt !== null ? actualLinked - approvedAmt : null,
        rateSource: isClientSensitiveRestricted ? 'Restricted (Internal Commercial)' : item.rateSource,
        rateDate: estState.setup.estimateDate,
        taxTreatment: `${estState.costConfig.taxPct}% GST / Tax (ITC ${estState.costConfig.taxRecoverableInputCreditPct}%)`,
        wastageAssumption: 'Standard IS-1200 / Wastage Matrix',
        provenance: item.rate === null ? 'Missing' : estState.setup.isDemoMode ? 'Demo Seed' : 'Calculated',
      };
    });

  const committedSpend = estState.actualExpenses.reduce((acc, e) => acc + e.committedAmount, 0);
  const actualPaidSpend = estState.actualExpenses.reduce((acc, e) => acc + e.paidAmount, 0);

  const costLayerSummary = {
    currency: costPlan.currency,
    estimatedDirectMaterial: costPlan.materialCost,
    estimatedLabour: costPlan.labourCost,
    estimatedEquipment: costPlan.equipmentCost,
    estimatedTransport: costPlan.transportAndLogisticsCost,
    estimatedSubcontract: costPlan.subcontractCost,
    sitePreliminaries: costPlan.sitePreliminaries,
    contractorOverheadsRedacted: isClientSensitiveRestricted,
    contractorOverheads: isClientSensitiveRestricted ? null : costPlan.contractorOverheads,
    contractorProfitRedacted: isClientSensitiveRestricted,
    contractorProfit: isClientSensitiveRestricted ? null : costPlan.contractorProfit,
    contingency: costPlan.riskAndContingency,
    escalation: costPlan.priceEscalation,
    netTax: costPlan.netProjectTax,
    totalEstimatedCost: costPlan.totalDevelopmentCost,
    approvedBudgetBase: estState.setup.approvedBudgetBase,
    committedSpend,
    actualPaidSpend,
    budgetVariance: costPlan.totalDevelopmentCost - estState.setup.approvedBudgetBase,
    pendingRateItemsCount: costPlan.pendingRateItemsCount,
    expiredRateItemsCount: costPlan.expiredRateItemsCount,
  };

  // --- 7. Team Activity Report (Operational Log ONLY, never productivity score) ---
  const memberActivityMap = new Map<string, TeamActivityReportRow>();
  if (!isClientSensitiveRestricted) {
    for (const evt of vcState?.auditTrail || []) {
      if (!isWithinDateFilter(evt.timestamp, filters)) continue;
      const disc = normalizeDiscipline(evt.discipline);
      if (filters.discipline !== 'All' && disc !== filters.discipline) continue;
      if (
        filters.teamOwner !== 'All' &&
        !evt.actor.toLowerCase().includes(filters.teamOwner.toLowerCase())
      ) {
        continue;
      }

      const existing = memberActivityMap.get(evt.actor) || {
        id: `TEAM-${evt.actor}`,
        memberName: evt.actor,
        role: evt.actorRole,
        discipline: disc,
        projectName: project.name,
        activityType: evt.actionType,
        completedCount: 0,
        reviewSubmissionsCount: 0,
        modelRevisionsCount: 0,
        approvalsCount: 0,
        openAssignedTasksCount: openClashesFiltered.filter((c) =>
          c.assignee.toLowerCase().includes(evt.actor.split(',')[0].toLowerCase())
        ).length,
        lastActivityAt: evt.timestamp,
        provenance: 'Real BIM / Store' as const,
      };

      existing.completedCount += 1;
      if (evt.actionType === 'review-requested' || evt.actionType === 'cr-created') {
        existing.reviewSubmissionsCount += 1;
      }
      if (evt.actionType === 'snapshot-created' || evt.actionType === 'merge-executed') {
        existing.modelRevisionsCount += 1;
      }
      if (evt.actionType === 'review-decision' || evt.actionType === 'iso-state-changed') {
        existing.approvalsCount += 1;
      }
      if (evt.timestamp > existing.lastActivityAt) {
        existing.lastActivityAt = evt.timestamp;
        existing.activityType = evt.actionType;
      }
      memberActivityMap.set(evt.actor, existing);
    }
  }
  const teamActivityRows = Array.from(memberActivityMap.values());

  // --- 8. Customer Approval Report ---
  const customerApprovalRows: CustomerApprovalReportRow[] = (customerPortal?.approvals || [])
    .map((ap) => {
      const latestAudit = ap.auditHistory[0];
      return {
        id: ap.id,
        requestCode: ap.requestCode,
        title: ap.title,
        category: ap.category,
        relatedRevision: ap.revisionNumber,
        submissionDate: ap.submittedDate,
        customerActor:
          ap.status === 'Approved' || ap.status === 'Rejected'
            ? latestAudit?.actorName || 'Property Owner'
            : 'Awaiting Client Decision',
        status: ap.status,
        decisionDate:
          ap.status === 'Approved' || ap.status === 'Rejected' || ap.status === 'Clarification Required'
            ? latestAudit?.timestamp.slice(0, 10) || 'Recorded'
            : 'Pending',
        costImpact: ap.costImpactAmount,
        scheduleImpactDays: ap.scheduleImpactDays,
        responsibleOwner: ap.submittedBy,
        commentsSummary: latestAudit?.note || ap.description,
        auditTrailCount: ap.auditHistory.length,
        isFormalSignOff: ap.status === 'Approved',
        provenance: customerPortal?.isDemoMode ? ('Demo Seed' as const) : ('Real BIM / Store' as const),
      };
    })
    .filter((row) => {
      if (filters.status !== 'All' && row.status !== filters.status) return false;
      if (
        filters.teamOwner !== 'All' &&
        !row.responsibleOwner.toLowerCase().includes(filters.teamOwner.toLowerCase())
      ) {
        return false;
      }
      if (!isWithinDateFilter(row.submissionDate, filters)) return false;
      return true;
    });

  // --- 1. Project Summary & Separated Progress ---
  const phases = customerPortal?.constructionPhases || [];
  const physicalConstructionPct =
    phases.length > 0
      ? Math.round(phases.reduce((a, p) => a + p.pmVerifiedPct, 0) / phases.length)
      : null;

  const designCompletionPct =
    engineeringRows.length > 0
      ? Math.round(
          engineeringRows.reduce((a, r) => a + r.actualPct, 0) / engineeringRows.length
        )
      : 0;
  const bimModelCompletionPct = Math.round(quality.modelCompletenessPct);

  const weightedOverallPct =
    physicalConstructionPct !== null
      ? Math.round(
          physicalConstructionPct * 0.4 +
            designCompletionPct * 0.35 +
            bimModelCompletionPct * 0.25
        )
      : Math.round(designCompletionPct * 0.58 + bimModelCompletionPct * 0.42);

  const selectedFloorObj =
    filters.floor !== 'All'
      ? costPlan.byFloor.find((f) => f.floorName.includes(filters.floor))
      : undefined;
  const filteredAreaSqM = selectedFloorObj
    ? selectedFloorObj.areaSqM
    : estState.setup.builtUpAreaSqM;

  const filteredForecastCost = selectedFloorObj
    ? selectedFloorObj.totalAllocatedCost
    : filters.discipline !== 'All'
      ? costPlan.byDiscipline
          .filter((d) => normalizeDiscipline(d.discipline) === filters.discipline)
          .reduce((a, d) => a + d.totalAllocatedCost, 0)
      : costPlan.totalDevelopmentCost;

  const pendingApprovalsCount = customerApprovalRows.filter(
    (a) => a.status === 'Submitted' || a.status === 'Under Review' || a.status === 'Clarification Required'
  ).length;

  const openCrsCount = (vcState?.changeRequests || []).filter(
    (cr) => cr.status !== 'Implemented' && cr.status !== 'Rejected'
  ).length;

  const criticalClashesCount = openClashesFiltered.filter((c) => c.severity === 'Critical').length;

  const summaryMetrics = [
    {
      id: 'SUM-GFA',
      label: filters.floor === 'All' ? 'Gross Floor Area (GFA)' : `Floor Area (${filters.floor})`,
      value: `${filteredAreaSqM.toFixed(1)} m²`,
      numericValue: filteredAreaSqM,
      unit: 'm²',
      reportingDate: model.updatedAt.slice(0, 10),
      dataSource: 'Canonical Building Rooms',
      provenance: 'Real BIM / Store' as const,
    },
    {
      id: 'SUM-REV',
      label: 'Active Approved Revision',
      value: activeApprovedRev,
      reportingDate: model.updatedAt.slice(0, 10),
      dataSource: 'Version Control Ledger',
      provenance: approvedRevs.length > 0 ? ('Real BIM / Store' as const) : ('Provisional' as const),
    },
    {
      id: 'SUM-CLASH',
      label: 'Open Deduplicated Clashes',
      value: `${openClashesFiltered.length} (${criticalClashesCount} Critical)`,
      numericValue: openClashesFiltered.length,
      reportingDate: model.updatedAt.slice(0, 10),
      dataSource: '3D Clash Engine',
      provenance: 'Real BIM / Store' as const,
    },
    {
      id: 'SUM-CRS',
      label: 'Open Change Requests / Pending Approvals',
      value: `${openCrsCount} CRs · ${pendingApprovalsCount} Client`,
      reportingDate: model.updatedAt.slice(0, 10),
      dataSource: 'Version Control & Client Portal',
      provenance: 'Real BIM / Store' as const,
    },
    {
      id: 'SUM-BUDGET',
      label: 'Approved Budget Base',
      value: `${costPlan.currency} ${estState.setup.approvedBudgetBase.toLocaleString()}`,
      numericValue: estState.setup.approvedBudgetBase,
      unit: costPlan.currency,
      reportingDate: estState.setup.estimateDate,
      dataSource: 'Cost Planning Setup',
      provenance: estState.setup.isDemoMode ? ('Demo Seed' as const) : ('Real BIM / Store' as const),
    },
    {
      id: 'SUM-FORECAST',
      label: 'Forecast Cost (Filtered Scope)',
      value: `${costPlan.currency} ${Math.round(filteredForecastCost).toLocaleString()}`,
      numericValue: filteredForecastCost,
      unit: costPlan.currency,
      reportingDate: estState.setup.estimateDate,
      dataSource: 'BOQ + Cost Engine',
      provenance: costPlan.pendingRateItemsCount > 0 ? ('Provisional' as const) : ('Calculated' as const),
    },
    {
      id: 'SUM-ACTUAL',
      label: 'Actual Expenditure Paid',
      value: `${costPlan.currency} ${Math.round(actualPaidSpend).toLocaleString()}`,
      numericValue: actualPaidSpend,
      unit: costPlan.currency,
      reportingDate: estState.actualExpenses[0]?.date || estState.setup.estimateDate,
      dataSource: 'Project Expense Ledger',
      provenance: actualPaidSpend > 0 ? ('Real BIM / Store' as const) : ('Missing' as const),
    },
  ];

  const upcomingMilestones = (customerPortal?.milestones || [])
    .filter((m) => m.status !== 'Completed')
    .slice(0, 4)
    .map((m) => ({
      code: m.code,
      title: m.title,
      plannedDate: m.plannedDate,
      status: m.status,
      owner: m.responsibleParty,
    }));

  // Quality Validation
  const missingFields: string[] = [];
  if (physicalConstructionPct === null) {
    missingFields.push('PM-verified physical site construction phase records not initialized for this project.');
  }
  if (costPlan.pendingRateItemsCount > 0) {
    missingFields.push(`${costPlan.pendingRateItemsCount} BOQ item(s) have missing unit rates.`);
  }
  if (quality.unverifiedQuantitiesCount > 0) {
    missingFields.push(`${quality.unverifiedQuantitiesCount} quantity line(s) awaiting QS verification.`);
  }
  if (teamActivityRows.length === 0 && !isClientSensitiveRestricted) {
    missingFields.push('No team audit events match the active date/discipline filters.');
  }

  const availableTeamOwners = Array.from(
    new Set([
      ...mergedClashes.map((c) => c.assignee),
      ...revisions.map((r) => r.author),
      ...engineeringRows.map((e) => e.owner),
    ])
  )
    .filter(Boolean)
    .sort();

  return {
    projectId: project.id,
    projectName: project.name,
    projectCode: project.id,
    orgName,
    viewerRole,
    activeApprovedRevision: activeApprovedRev,
    latestWorkingRevision: latestWorkingRev,
    lastDataSyncAt: model.updatedAt,
    compiledAt: new Date().toISOString(),
    sourceFingerprint: computeProjectFingerprint({
      project,
      orgName,
      viewerRole,
      model,
      vcState,
      estState,
      boqItems,
      costPlan,
      quality,
      unifiedClashes,
      customerPortal,
    }),
    filters,
    availableFilters: {
      buildingBlocks,
      floors,
      disciplines: rawDisciplines,
      revisions: revisions.map((r) => ({ id: r.id, label: r.revisionLabel })),
      teamOwners: availableTeamOwners,
    },
    progressSeparation: {
      physicalConstructionPct,
      physicalBasisNote:
        physicalConstructionPct !== null
          ? `Average PM-verified progress across ${phases.length} construction phases (contractor submitted claims separated).`
          : 'No site construction tracking phases recorded.',
      designCompletionPct,
      designBasisNote: `Weighted across ${engineeringRows.length} active engineering disciplines.`,
      bimModelCompletionPct,
      bimBasisNote: `Canonical BIM readiness & property completeness score (${quality.maturityLevel}).`,
      weightedOverallPct,
      weightingFormula:
        physicalConstructionPct !== null
          ? '40% PM-Verified Physical Construction + 35% Engineering Design + 25% BIM Model Completeness'
          : '58% Engineering Design + 42% BIM Model Completeness (no site phase records)',
    },
    summaryMetrics,
    upcomingMilestones,
    engineeringRows,
    revisionRows,
    clashRows: filteredClashes,
    clashAging,
    quantityRows,
    costLayerSummary,
    costRows,
    teamActivityRows,
    customerApprovalRows,
    qualityValidation: {
      missingFields,
      provisionalItemsCount: quantityRows.filter((q) => q.basisTag === 'Provisional').length,
      unverifiedQuantitiesCount: quantityRows.filter((q) => !q.verifiedByQS).length,
      pendingRatesCount: costPlan.pendingRateItemsCount,
      demoSeededSections: [
        ...(estState.setup.isDemoMode ? ['Cost & Budget Baseline'] : []),
        ...(customerPortal?.isDemoMode ? ['Customer Approvals & Site Phases'] : []),
      ],
      hasBlockers: costPlan.pendingRateItemsCount > 0,
    },
  };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeXml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildFilteredProjectReportCsv(
  report: CompiledProjectReport,
  includedSections: ReportSectionId[]
): string {
  const rows: string[][] = [
    ['Section', 'Record ID', 'Item / Metric', 'Discipline / Category', 'Floor / Location', 'Value / Status', 'Unit / Date', 'Source / Basis', 'Provenance'],
  ];

  if (includedSections.includes('sec-summary')) {
    for (const m of report.summaryMetrics) {
      rows.push([
        '01 Summary',
        m.id,
        m.label,
        'Executive',
        report.filters.floor,
        m.value,
        m.reportingDate,
        m.dataSource,
        m.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-engineering')) {
    for (const e of report.engineeringRows) {
      rows.push([
        '02 Engineering',
        e.discipline,
        `${e.discipline} (${e.owner})`,
        e.discipline,
        'Project-Wide',
        `Actual ${e.actualPct}% vs Planned ${e.plannedPct}% (${e.statusLabel})`,
        e.lastUpdated,
        e.weightingRule,
        e.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-revisions')) {
    for (const r of report.revisionRows) {
      rows.push([
        '03 Revisions',
        r.revisionLabel,
        r.summary,
        r.affectedDisciplines.join('; '),
        'Model',
        `${r.lifecycleState} (${r.isoState})`,
        r.createdAt,
        `Author: ${r.author} / ApprovedBy: ${r.approvedBy}`,
        r.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-clashes')) {
    for (const c of report.clashRows) {
      rows.push([
        '04 Clashes',
        c.code,
        c.title,
        c.disciplines,
        `${c.floorName} (${c.location})`,
        `${c.severity} · ${c.status} (${c.agingDays}d open)`,
        c.createdDate,
        `Assignee: ${c.assignee}`,
        c.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-quantities')) {
    for (const q of report.quantityRows) {
      rows.push([
        '05 Quantities',
        q.boqCode,
        q.description,
        q.discipline,
        q.floorName,
        String(q.estimatedQty),
        `${q.unit} · ${q.measurementDate}`,
        `${q.basisTag} (${q.measurementRule})`,
        q.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-cost')) {
    for (const mc of report.costRows) {
      rows.push([
        '06 Material & Cost',
        mc.id,
        mc.boqItem,
        mc.category,
        mc.discipline,
        `${report.costLayerSummary.currency} ${mc.estimatedAmount.toLocaleString()}`,
        `${mc.quantity} ${mc.unit}`,
        mc.rateSource,
        mc.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-team')) {
    for (const t of report.teamActivityRows) {
      rows.push([
        '07 Team Activity',
        t.id,
        `${t.memberName} (${t.role})`,
        t.discipline,
        t.projectName,
        `${t.completedCount} events · ${t.modelRevisionsCount} revisions`,
        t.lastActivityAt.slice(0, 10),
        'Version Control Audit Trail',
        t.provenance,
      ]);
    }
  }
  if (includedSections.includes('sec-customer')) {
    for (const ca of report.customerApprovalRows) {
      rows.push([
        '08 Customer Approval',
        ca.requestCode,
        ca.title,
        ca.category,
        ca.relatedRevision,
        `${ca.status} (Formal Sign-Off: ${ca.isFormalSignOff ? 'Yes' : 'No'})`,
        ca.decisionDate,
        ca.customerActor,
        ca.provenance,
      ]);
    }
  }

  return '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}

function buildSpreadsheetWorksheet(name: string, headers: string[], dataRows: Array<Array<string | number>>): string {
  const cleanName = name.replace(/[\\/?*[\]:]/g, '').slice(0, 31);
  const headerXml = `<Row>${headers
    .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('')}</Row>`;
  const rowsXml = dataRows
    .map(
      (row) =>
        `<Row>${row
          .map((cell) => {
            const isNum = typeof cell === 'number' && Number.isFinite(cell);
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(cell)}</Data></Cell>`;
          })
          .join('')}</Row>`
    )
    .join('');

  return `<Worksheet ss:Name="${escapeXml(cleanName)}"><Table>${headerXml}${rowsXml}</Table></Worksheet>`;
}

export function buildMultiSheetExcelXml(
  report: CompiledProjectReport,
  includedSections: ReportSectionId[]
): string {
  const sheets: string[] = [];

  sheets.push(
    buildSpreadsheetWorksheet(
      'Summary',
      ['Metric ID', 'Metric', 'Value', 'Unit', 'Date', 'Source', 'Provenance'],
      report.summaryMetrics.map((m) => [
        m.id,
        m.label,
        m.value,
        m.unit || '-',
        m.reportingDate,
        m.dataSource,
        m.provenance,
      ])
    )
  );

  if (includedSections.includes('sec-engineering')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Engineering',
        ['Discipline', 'Owner', 'Planned %', 'Actual %', 'Variance %', 'Status', 'Pending', 'Open Issues', 'Weighting Rule'],
        report.engineeringRows.map((e) => [
          e.discipline,
          e.owner,
          e.plannedPct,
          e.actualPct,
          e.variancePct,
          e.statusLabel,
          e.pendingDeliverablesCount,
          e.openIssuesCount,
          e.weightingRule,
        ])
      )
    );
  }

  if (includedSections.includes('sec-revisions')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Revisions',
        ['Revision', 'Parent', 'Author', 'Date', 'Lifecycle', 'Approved By', 'Changes', 'Summary'],
        report.revisionRows.map((r) => [
          r.revisionLabel,
          r.parentLabel,
          r.author,
          r.createdAt,
          r.lifecycleState,
          r.approvedBy,
          r.changedComponentsCount,
          r.summary,
        ])
      )
    );
  }

  if (includedSections.includes('sec-clashes')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Clashes',
        ['Code', 'Title', 'Disciplines', 'Floor', 'Location', 'Severity', 'Status', 'Assignee', 'Aging Days', 'Overdue'],
        report.clashRows.map((c) => [
          c.code,
          c.title,
          c.disciplines,
          c.floorName,
          c.location,
          c.severity,
          c.status,
          c.assignee,
          c.agingDays,
          c.overdue ? 'Yes' : 'No',
        ])
      )
    );
  }

  if (includedSections.includes('sec-quantities')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Quantities',
        ['BOQ Code', 'Description', 'Discipline', 'Floor', 'Unit', 'Estimated Qty', 'Basis Tag', 'Rule', 'QS Verified'],
        report.quantityRows.map((q) => [
          q.boqCode,
          q.description,
          q.discipline,
          q.floorName,
          q.unit,
          q.estimatedQty,
          q.basisTag,
          q.measurementRule,
          q.verifiedByQS ? 'Yes' : 'No',
        ])
      )
    );
  }

  if (includedSections.includes('sec-cost')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Material_Cost',
        ['Category', 'BOQ Item', 'Discipline', 'Qty', 'Unit', 'Estimated Amount', 'Currency', 'Rate Source', 'Provenance'],
        report.costRows.map((c) => [
          c.category,
          c.boqItem,
          c.discipline,
          c.quantity,
          c.unit,
          c.estimatedAmount,
          report.costLayerSummary.currency,
          c.rateSource,
          c.provenance,
        ])
      )
    );
  }

  if (includedSections.includes('sec-team')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Team_Activity',
        ['Member', 'Role', 'Discipline', 'Completed Events', 'Reviews', 'Model Revisions', 'Open Assigned Clashes', 'Last Activity'],
        report.teamActivityRows.map((t) => [
          t.memberName,
          t.role,
          t.discipline,
          t.completedCount,
          t.reviewSubmissionsCount,
          t.modelRevisionsCount,
          t.openAssignedTasksCount,
          t.lastActivityAt.slice(0, 10),
        ])
      )
    );
  }

  if (includedSections.includes('sec-customer')) {
    sheets.push(
      buildSpreadsheetWorksheet(
        'Customer_Approvals',
        ['Code', 'Title', 'Category', 'Revision', 'Submitted', 'Customer', 'Status', 'Decision Date', 'Cost Impact'],
        report.customerApprovalRows.map((a) => [
          a.requestCode,
          a.title,
          a.category,
          a.relatedRevision,
          a.submissionDate,
          a.customerActor,
          a.status,
          a.decisionDate,
          a.costImpact,
        ])
      )
    );
  }

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#172A35" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 ${sheets.join('\n')}
</Workbook>`;
}

export function buildStructuredPrintableReportHtml(
  snapshot: GeneratedReportSnapshot
): string {
  const r = snapshot.compiledSnapshot;
  const inc = new Set(snapshot.includedSections);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>${escapeXml(snapshot.title)} — ${escapeXml(r.projectName)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #252B2E; line-height: 1.45; font-size: 11pt; margin: 0; padding: 24px; background: #fff; }
  .cover { border: 2px solid #172A35; padding: 28px; margin-bottom: 24px; background: #F7F6F2; page-break-after: always; }
  .eyebrow { color: #B18B60; font-size: 9pt; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 700; }
  h1 { color: #172A35; font-size: 22pt; margin: 8px 0; }
  h2 { color: #172A35; font-size: 14pt; border-bottom: 1px solid #EAE4D8; padding-bottom: 6px; margin-top: 22px; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 18px 0; font-size: 9.5pt; }
  th { background: #172A35; color: #FFFFFF; text-align: left; padding: 6px 8px; }
  td { border: 1px solid #D9D3C7; padding: 6px 8px; vertical-align: top; }
  .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 16px; }
  .meta-box { border: 1px solid #D9D3C7; padding: 8px 10px; background: #FFFFFF; }
  .warn { background: #FFF8EB; border: 1px solid #B18B60; padding: 10px; margin: 12px 0; font-size: 9.5pt; }
  .footer { margin-top: 28px; border-top: 1px solid #D9D3C7; padding-top: 8px; font-size: 8.5pt; color: #666; }
</style>
</head>
<body>
  <div class="cover">
    <div class="eyebrow">BUILDOS · AUTHORIZED PROJECT CONTROLS REPORT</div>
    <h1>${escapeXml(snapshot.title)}</h1>
    <p><strong>Organization:</strong> ${escapeXml(r.orgName)}<br/>
       <strong>Project:</strong> ${escapeXml(r.projectName)} (${escapeXml(r.projectCode)})<br/>
       <strong>Report ID:</strong> ${escapeXml(snapshot.reportId)}</p>
    <div class="meta-grid">
      <div class="meta-box"><strong>Approved Baseline Revision</strong><br/>${escapeXml(r.activeApprovedRevision)}</div>
      <div class="meta-box"><strong>Reporting Period</strong><br/>${escapeXml(snapshot.reportingPeriodLabel)}</div>
      <div class="meta-box"><strong>Generated At</strong><br/>${escapeXml(snapshot.generatedAt.slice(0, 19).replace('T', ' '))}</div>
      <div class="meta-box"><strong>Generated By / Scope</strong><br/>${escapeXml(snapshot.generatedBy)} (${escapeXml(snapshot.viewerRole)})</div>
    </div>
    ${
      snapshot.missingOrProvisionalWarnings.length > 0
        ? `<div class="warn"><strong>Data Quality &amp; Provisional Notices:</strong><ul>${snapshot.missingOrProvisionalWarnings
            .map((w) => `<li>${escapeXml(w)}</li>`)
            .join('')}</ul></div>`
        : ''
    }
    <p style="margin-top:16px"><strong>Table of Contents:</strong> ${snapshot.includedSections.join(', ')}</p>
  </div>

  ${
    inc.has('sec-summary')
      ? `<h2>01 · Project Summary</h2>
         <p><strong>Progress Breakdown (${escapeXml(r.progressSeparation.weightingFormula)}):</strong>
         Overall Weighted: <strong>${r.progressSeparation.weightedOverallPct}%</strong> ·
         Physical Construction: <strong>${r.progressSeparation.physicalConstructionPct ?? 'Not recorded'}%</strong> ·
         Engineering Design: <strong>${r.progressSeparation.designCompletionPct}%</strong> ·
         BIM Completeness: <strong>${r.progressSeparation.bimModelCompletionPct}%</strong></p>
         <table><thead><tr><th>Metric</th><th>Value</th><th>Date</th><th>Data Source</th><th>Provenance</th></tr></thead><tbody>
         ${r.summaryMetrics
           .map(
             (m) =>
               `<tr><td>${escapeXml(m.label)}</td><td>${escapeXml(m.value)}</td><td>${escapeXml(m.reportingDate)}</td><td>${escapeXml(m.dataSource)}</td><td>${escapeXml(m.provenance)}</td></tr>`
           )
           .join('')}
         </tbody></table>`
      : ''
  }

  ${
    inc.has('sec-engineering')
      ? `<h2>02 · Engineering Progress</h2>
         <table><thead><tr><th>Discipline</th><th>Lead</th><th>Planned</th><th>Actual</th><th>Variance</th><th>Status</th><th>Open Issues</th></tr></thead><tbody>
         ${r.engineeringRows
           .map(
             (e) =>
               `<tr><td>${escapeXml(e.discipline)}</td><td>${escapeXml(e.owner)}</td><td>${e.plannedPct}%</td><td>${e.actualPct}%</td><td>${e.variancePct}%</td><td>${escapeXml(e.statusLabel)}</td><td>${e.openIssuesCount}</td></tr>`
           )
           .join('')}
         </tbody></table>`
      : ''
  }

  ${
    inc.has('sec-revisions')
      ? `<h2>03 · Design Revisions</h2>
         <table><thead><tr><th>Revision</th><th>Author</th><th>Date</th><th>Lifecycle</th><th>Approved By</th><th>Summary</th></tr></thead><tbody>
         ${r.revisionRows
           .map(
             (rv) =>
               `<tr><td>${escapeXml(rv.revisionLabel)}</td><td>${escapeXml(rv.author)}</td><td>${escapeXml(rv.createdAt)}</td><td>${escapeXml(rv.lifecycleState)}</td><td>${escapeXml(rv.approvedBy)}</td><td>${escapeXml(rv.summary)}</td></tr>`
           )
           .join('')}
         </tbody></table>`
      : ''
  }

  ${
    inc.has('sec-clashes')
      ? `<h2>04 · Clash and Issue Report (Deduplicated)</h2>
         <table><thead><tr><th>Code</th><th>Issue</th><th>Disciplines</th><th>Floor / Grid</th><th>Severity</th><th>Status</th><th>Aging</th></tr></thead><tbody>
         ${r.clashRows
           .map(
             (c) =>
               `<tr><td>${escapeXml(c.code)}</td><td>${escapeXml(c.title)}</td><td>${escapeXml(c.disciplines)}</td><td>${escapeXml(c.floorName)} · ${escapeXml(c.location)}</td><td>${escapeXml(c.severity)}</td><td>${escapeXml(c.status)}</td><td>${c.agingDays}d</td></tr>`
           )
           .join('')}
         </tbody></table>`
      : ''
  }

  ${
    inc.has('sec-quantities')
      ? `<h2>05 · Quantity Estimation Report</h2>
         <table><thead><tr><th>Code</th><th>Item</th><th>Discipline</th><th>Floor</th><th>Qty</th><th>Unit</th><th>Basis</th><th>Rule</th></tr></thead><tbody>
         ${r.quantityRows
           .slice(0, 60)
           .map(
             (q) =>
               `<tr><td>${escapeXml(q.boqCode)}</td><td>${escapeXml(q.description)}</td><td>${escapeXml(q.discipline)}</td><td>${escapeXml(q.floorName)}</td><td>${q.estimatedQty}</td><td>${escapeXml(q.unit)}</td><td>${escapeXml(q.basisTag)}</td><td>${escapeXml(q.measurementRule)}</td></tr>`
           )
           .join('')}
         </tbody></table>`
      : ''
  }

  ${
    inc.has('sec-cost')
      ? `<h2>06 · Material &amp; Cost Report (${escapeXml(r.costLayerSummary.currency)})</h2>
         <p>Estimated Total: <strong>${r.costLayerSummary.currency} ${Math.round(r.costLayerSummary.totalEstimatedCost).toLocaleString()}</strong> ·
            Approved Budget: <strong>${r.costLayerSummary.currency} ${Math.round(r.costLayerSummary.approvedBudgetBase).toLocaleString()}</strong> ·
            Committed: <strong>${r.costLayerSummary.currency} ${Math.round(r.costLayerSummary.committedSpend).toLocaleString()}</strong> ·
            Actual Paid: <strong>${r.costLayerSummary.currency} ${Math.round(r.costLayerSummary.actualPaidSpend).toLocaleString()}</strong></p>`
      : ''
  }

  <div class="footer">
    Sources: ${escapeXml(snapshot.dataSources.join(' · '))}. Immutable Snapshot Fingerprint: ${escapeXml(snapshot.sourceFingerprint)}.
  </div>
</body>
</html>`;
}

export function answerProjectReportQuery(
  query: string,
  report: CompiledProjectReport,
  viewerRole: UserRole
): AIReportQueryResponse {
  const q = query.trim().toLowerCase();
  const isRestrictedRole = viewerRole === 'Customer';

  if (
    isRestrictedRole &&
    /(profit|margin|overhead|supplier quote|vendor quote|internal rate)/i.test(q)
  ) {
    return {
      answer:
        'Access Restricted: Internal supplier quotation breakdowns, contractor overheads, and profit margins are restricted for your active role and cannot be disclosed.',
      citations: [
        {
          section: '06 · Material & Cost',
          recordId: 'RBAC-COST-POLICY',
          summary: `Role "${viewerRole}" restricts confidential commercial margins.`,
        },
      ],
      restrictedNotice: 'Confidential commercial breakdown redacted per role policy.',
    };
  }

  if (/(clash|issue|overdue|critical|collision)/i.test(q)) {
    const open = report.clashRows.filter((c) => c.status !== 'Resolved');
    const crit = open.filter((c) => c.severity === 'Critical');
    const citations = crit.slice(0, 4).map((c) => ({
      section: '04 · Clash & Issue',
      recordId: c.code,
      summary: `${c.title} (${c.floorName} · ${c.agingDays}d open)`,
    }));
    return {
      answer: `Under the active filters (${report.filters.floor} / ${report.filters.discipline}), there are ${open.length} deduplicated open clashes (${crit.length} Critical) and ${report.clashAging.overdueOver14d} overdue (>14 days). Duplicate entries removed during aggregation: ${report.clashAging.deduplicatedRemovedCount}.`,
      citations,
    };
  }

  if (/(cost|budget|spend|actual|money|variance|expense)/i.test(q)) {
    const c = report.costLayerSummary;
    return {
      answer: `Approved budget base is ${c.currency} ${Math.round(c.approvedBudgetBase).toLocaleString()} vs forecast total ${c.currency} ${Math.round(c.totalEstimatedCost).toLocaleString()} (variance ${c.budgetVariance >= 0 ? '+' : ''}${c.currency} ${Math.round(c.budgetVariance).toLocaleString()}). Committed spend is ${c.currency} ${Math.round(c.committedSpend).toLocaleString()} and actual paid expenditure is ${c.currency} ${Math.round(c.actualPaidSpend).toLocaleString()}.`,
      citations: [
        {
          section: '06 · Material & Cost',
          recordId: 'COST-PLAN',
          summary: `${report.costRows.length} BOQ cost lines · ${c.pendingRateItemsCount} missing rates`,
        },
      ],
      uncertaintyNote:
        c.pendingRateItemsCount > 0
          ? `${c.pendingRateItemsCount} BOQ line(s) currently lack unit rates and are excluded from priced totals.`
          : undefined,
    };
  }

  if (/(approval|customer|client|sign)/i.test(q)) {
    const pending = report.customerApprovalRows.filter(
      (a) => a.status === 'Submitted' || a.status === 'Under Review' || a.status === 'Clarification Required'
    );
    const approved = report.customerApprovalRows.filter((a) => a.isFormalSignOff);
    return {
      answer: `Customer Approval tracking shows ${approved.length} formally signed-off item(s) and ${pending.length} pending client decision(s). Submitted notifications are never counted as approved until an explicit decision audit entry is recorded.`,
      citations: report.customerApprovalRows.slice(0, 4).map((a) => ({
        section: '08 · Customer Approval',
        recordId: a.requestCode,
        summary: `${a.title} — ${a.status}`,
      })),
    };
  }

  if (/(progress|completion|discipline|revision|summary|status)/i.test(q)) {
    const p = report.progressSeparation;
    return {
      answer: `Weighted overall completion is ${p.weightedOverallPct}% (${p.weightingFormula}). Specifically: Physical Construction (PM-verified) = ${p.physicalConstructionPct ?? 'Not recorded'}%, Engineering Design = ${p.designCompletionPct}%, BIM Model Completeness = ${p.bimModelCompletionPct}%. Active approved revision is ${report.activeApprovedRevision}.`,
      citations: [
        {
          section: '01 · Project Summary',
          recordId: report.activeApprovedRevision,
          summary: `${report.engineeringRows.length} disciplines evaluated`,
        },
        ...report.revisionRows.slice(0, 2).map((rv) => ({
          section: '03 · Design Revisions',
          recordId: rv.revisionLabel,
          summary: `${rv.lifecycleState} · ${rv.summary}`,
        })),
      ],
    };
  }

  return {
    answer: `Based on retrieved project records for ${report.projectName} (${report.activeApprovedRevision}): Weighted overall completion is ${report.progressSeparation.weightedOverallPct}%, ${report.clashRows.filter((c) => c.status !== 'Resolved').length} active clashes are open, ${report.quantityRows.length} BOQ quantity lines are measured, and forecast total is ${report.costLayerSummary.currency} ${Math.round(report.costLayerSummary.totalEstimatedCost).toLocaleString()}. Ask specifically about clashes, budget variance, quantities, revisions, or customer approvals for cited line items.`,
    citations: report.summaryMetrics.slice(0, 3).map((m) => ({
      section: '01 · Project Summary',
      recordId: m.id,
      summary: `${m.label}: ${m.value}`,
    })),
  };
}

/**
 * Clean frontend service interface prepared for future backend reporting persistence.
 */
export interface IProjectReportService {
  exportCsv(report: CompiledProjectReport, sections: ReportSectionId[]): Promise<{ ok: boolean; blob?: Blob; filename: string; error?: string }>;
  exportExcel(report: CompiledProjectReport, sections: ReportSectionId[]): Promise<{ ok: boolean; blob?: Blob; filename: string; error?: string }>;
  exportPrintablePackage(snapshot: GeneratedReportSnapshot): Promise<{ ok: boolean; html: string; filename: string; error?: string }>;
}

export const localProjectReportService: IProjectReportService = {
  async exportCsv(report, sections) {
    try {
      const csv = buildFilteredProjectReportCsv(report, sections);
      return {
        ok: true,
        blob: new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
        filename: `${report.projectCode.toLowerCase()}_project_report_${report.filters.dateRange}.csv`,
      };
    } catch (err) {
      return {
        ok: false,
        filename: 'report.csv',
        error: err instanceof Error ? err.message : 'Failed to build CSV export.',
      };
    }
  },
  async exportExcel(report, sections) {
    try {
      const xml = buildMultiSheetExcelXml(report, sections);
      return {
        ok: true,
        blob: new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' }),
        filename: `${report.projectCode.toLowerCase()}_project_report_${new Date().toISOString().slice(0, 10)}.xls`,
      };
    } catch (err) {
      return {
        ok: false,
        filename: 'report.xls',
        error: err instanceof Error ? err.message : 'Failed to build Excel workbook.',
      };
    }
  },
  async exportPrintablePackage(snapshot) {
    try {
      const html = buildStructuredPrintableReportHtml(snapshot);
      return {
        ok: true,
        html,
        filename: `${snapshot.projectId.toLowerCase()}_${snapshot.reportId.toLowerCase()}.html`,
      };
    } catch (err) {
      return {
        ok: false,
        html: '',
        filename: 'report.html',
        error: err instanceof Error ? err.message : 'Failed to build printable PDF report.',
      };
    }
  },
};

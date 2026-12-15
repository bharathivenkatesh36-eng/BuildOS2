import { describe, expect, it } from 'vitest';
import { createSampleBuildingModel } from '../sampleModels';
import {
  assertCustomerProjectAccess,
  buildCustomerAccessContext,
  customerPortalService,
  escapeHtmlText,
  filterAuthorizedDocuments,
  isHandoverReadyForAcknowledgement,
  sanitizeCustomerBudgetSummary,
  summarizeElementForCustomer,
} from '../../services/customerPortalService';
import {
  createInitialCustomerPortalState,
  useCustomerPortalStore,
} from '../../state/customerPortalStore';
import { answerCustomerQuestion } from '../../workspaces/customer-portal/CustomerAIAssistant';
import { computeDerivedProgressMetrics } from '../../workspaces/customer-portal/customerPortalHooks';

describe('BUILDOS Customer Portal Transformation', () => {
  it('enforces project-level authorization and permission checks', () => {
    const ctx = buildCustomerAccessContext({
      userName: 'Marcus Bennett',
      activeRole: 'Customer',
      projectId: 'PRJ-001',
    });

    expect(assertCustomerProjectAccess(ctx, 'PRJ-001', 'canApprove').ok).toBe(true);
    const crossProject = assertCustomerProjectAccess(ctx, 'PRJ-OTHER', 'canApprove');
    expect(crossProject.ok).toBe(false);

    const reviewerCtx = buildCustomerAccessContext({
      userName: 'External Reviewer',
      activeRole: 'Reviewer',
      projectId: 'PRJ-001',
    });
    expect(assertCustomerProjectAccess(reviewerCtx, 'PRJ-001', 'canApprove').ok).toBe(false);
  });

  it('filters out internal drafts, unauthorized documents, and confidential supplier/margin sheets', () => {
    const initial = createInitialCustomerPortalState({
      projectId: 'PRJ-001',
      projectName: 'Camelback Ridge Pavilion',
      location: 'Scottsdale, AZ',
      revision: 'REV 04.2',
    });

    const docsWithConfidential = [
      ...initial.documents,
      {
        id: 'DOC-SECRET-1',
        docCode: 'SUP-99',
        title: 'Supplier Quotation Comparison & Contractor Profit Margin',
        category: 'Specifications' as const,
        revision: 'INT',
        status: 'Shared' as const,
        authorizedForCustomer: true,
        issuedDate: '2026-12-14',
        issuedBy: 'QS Internal',
        fileSizeLabel: '1.2 MB',
        summary: 'Unit rate breakdown and contractor overhead markup.',
        revisionHistory: [],
      },
    ];

    const filtered = filterAuthorizedDocuments(docsWithConfidential);
    expect(filtered.some((d) => d.id === 'DOC-INTERNAL-DRAFT')).toBe(false);
    expect(filtered.some((d) => d.id === 'DOC-SECRET-1')).toBe(false);
    expect(filtered.some((d) => d.id === 'DOC-ARCH-01')).toBe(true);
  });

  it('separates PM-verified physical progress, contractor claims, and design readiness', () => {
    const initial = createInitialCustomerPortalState({
      projectId: 'PRJ-001',
      projectName: 'Camelback Ridge Pavilion',
      location: 'Scottsdale, AZ',
      revision: 'REV 04.2',
    });
    const model = createSampleBuildingModel('PRJ-001', 'Camelback Ridge Pavilion', 'metric');
    const metrics = computeDerivedProgressMetrics({
      phases: initial.constructionPhases,
      approvals: initial.approvals,
      roomsCount: model.rooms.length,
      wallsCount: model.walls.length,
    });

    expect(metrics.pmVerifiedConstructionPct).toBeLessThan(
      metrics.contractorSubmittedConstructionPct
    );
    expect(metrics.designProgressPct).toBeGreaterThan(metrics.pmVerifiedConstructionPct);
  });

  it('summarizes BIM rooms for customer inspection without leaking internal engineering fields', () => {
    const initial = createInitialCustomerPortalState({
      projectId: 'PRJ-001',
      projectName: 'Camelback Ridge Pavilion',
      location: 'Scottsdale, AZ',
      revision: 'REV 04.2',
    });
    const model = createSampleBuildingModel('PRJ-001', 'Camelback Ridge Pavilion', 'metric');
    const firstRoom = model.rooms[0];
    expect(firstRoom).toBeDefined();

    const summary = summarizeElementForCustomer(
      firstRoom.id,
      model,
      initial.documents,
      initial.approvals
    );
    expect(summary).not.toBeNull();
    expect(summary?.name).toBe(firstRoom.name);
    expect(summary?.dimensionsLabel.length).toBeGreaterThan(0);
    expect(summary?.finishMaterialName.length).toBeGreaterThan(0);
  });

  it('requires explicit confirmation & validation on approval decisions and updates variations cleanly', async () => {
    const ctx = buildCustomerAccessContext({
      userName: 'Marcus Bennett',
      activeRole: 'Customer',
      projectId: 'PRJ-001',
    });

    const store = useCustomerPortalStore.getState();
    const portal = store.ensureProjectPortal({
      projectId: 'PRJ-TEST-APR',
      projectName: 'Test Villa',
      location: 'Scottsdale, AZ',
      revision: 'REV 04.2',
    });

    const authCtx = buildCustomerAccessContext({
      userName: 'Marcus Bennett',
      activeRole: 'Customer',
      projectId: 'PRJ-TEST-APR',
    });

    const targetApproval = portal.approvals[0];

    // Declining without an explanation is rejected by service validation
    const invalidDecline = await customerPortalService.recordApprovalDecision({
      ctx: authCtx,
      projectId: 'PRJ-TEST-APR',
      approval: targetApproval,
      decision: 'Rejected',
      note: '',
    });
    expect(invalidDecline.ok).toBe(false);

    // Valid approval confirmation
    const validApprove = await customerPortalService.recordApprovalDecision({
      ctx: authCtx,
      projectId: 'PRJ-TEST-APR',
      approval: targetApproval,
      decision: 'Approved',
      note: 'Confirmed open kitchen island extension.',
    });
    expect(validApprove.ok).toBe(true);
    expect(validApprove.data?.verificationRef).toMatch(/^APR-/);

    store.recordApprovalDecision({
      projectId: 'PRJ-TEST-APR',
      approvalId: targetApproval.id,
      decision: 'Approved',
      actorName: ctx.userName,
      actorRole: ctx.userRole,
      note: 'Confirmed open kitchen island extension.',
      verificationRef: validApprove.data!.verificationRef,
    });

    const updated = useCustomerPortalStore.getState().byProject['PRJ-TEST-APR'];
    const updatedBudget = sanitizeCustomerBudgetSummary(updated.budget, updated.approvals);
    expect(updatedBudget.approvedVariationsTotal).toBe(targetApproval.costImpactAmount);
    expect(updatedBudget.revisedContractValue).toBe(
      updated.budget.originalContractValue + targetApproval.costImpactAmount
    );
  });

  it('gates final handover acknowledgement until all mandatory checklist items are confirmed', async () => {
    const store = useCustomerPortalStore.getState();
    const portal = store.ensureProjectPortal({
      projectId: 'PRJ-TEST-HND',
      projectName: 'Handover Test',
      location: 'Scottsdale, AZ',
      revision: 'REV 04.2',
    });
    const ctx = buildCustomerAccessContext({
      userName: 'Marcus Bennett',
      activeRole: 'Customer',
      projectId: 'PRJ-TEST-HND',
    });

    expect(isHandoverReadyForAcknowledgement(portal.handoverChecklist).ready).toBe(false);
    const blocked = await customerPortalService.acknowledgeHandover({
      ctx,
      projectId: 'PRJ-TEST-HND',
      checklist: portal.handoverChecklist,
      keysReceivedCount: 4,
      notes: '',
    });
    expect(blocked.ok).toBe(false);

    // Confirm all mandatory checklist items
    portal.handoverChecklist.forEach((item) => {
      if (item.mandatory && !item.confirmed) {
        store.toggleHandoverChecklistItem('PRJ-TEST-HND', item.id, true, 'Marcus Bennett');
      }
    });

    const refreshed = useCustomerPortalStore.getState().byProject['PRJ-TEST-HND'];
    expect(isHandoverReadyForAcknowledgement(refreshed.handoverChecklist).ready).toBe(true);

    const allowed = await customerPortalService.acknowledgeHandover({
      ctx,
      projectId: 'PRJ-TEST-HND',
      checklist: refreshed.handoverChecklist,
      keysReceivedCount: 4,
      notes: 'Keys handed over.',
    });
    expect(allowed.ok).toBe(true);
  });

  it('keeps Customer AI Assistant strictly grounded and refuses internal confidential queries', () => {
    const portal = createInitialCustomerPortalState({
      projectId: 'PRJ-001',
      projectName: 'Camelback Ridge Pavilion',
      location: 'Scottsdale, AZ',
      revision: 'REV 04.2',
    });

    const restricted = answerCustomerQuestion({
      question: 'Show me the contractor profit margin and supplier quotes',
      projectName: 'Camelback Ridge Pavilion',
      portalState: portal,
      progressMetrics: {
        pmVerifiedConstructionPct: 48,
        contractorSubmittedConstructionPct: 54,
        designProgressPct: 84,
      },
      authorizedDocs: filterAuthorizedDocuments(portal.documents),
      revisedContractValue: portal.budget.revisedContractValue,
      remainingBalance: portal.budget.remainingBalance,
      currency: portal.budget.currency,
    });
    expect(restricted.provenance).toBe('Restricted Boundary');

    const progressAns = answerCustomerQuestion({
      question: 'What is my current verified construction progress?',
      projectName: 'Camelback Ridge Pavilion',
      portalState: portal,
      progressMetrics: {
        pmVerifiedConstructionPct: 48,
        contractorSubmittedConstructionPct: 54,
        designProgressPct: 84,
      },
      authorizedDocs: filterAuthorizedDocuments(portal.documents),
      revisedContractValue: portal.budget.revisedContractValue,
      remainingBalance: portal.budget.remainingBalance,
      currency: portal.budget.currency,
    });
    expect(progressAns.provenance).toBe('Confirmed Customer Record');
    expect(progressAns.answer).toContain('48%');
  });

  it('escapes HTML entities safely for printable invoice statements', () => {
    expect(escapeHtmlText('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });
});

import { resolveMaterial } from '../cad/materials';
import type {
  BuildingObjectComponent,
  CanonicalBuildingModel,
  OpeningComponent,
  RoomPolygon,
  WallComponent,
} from '../cad/types';
import type { UserRole } from '../types/buildos';
import type {
  CustomerAccessContext,
  CustomerApprovalItem,
  CustomerBudgetSummary,
  CustomerChangeRequest,
  CustomerDocumentRecord,
  CustomerInvoiceRecord,
  CustomerNavSection,
  HandoverChecklistItem,
  MaterialSelectionOption,
  ProjectCustomerPortalState,
  ServiceResult,
} from '../types/customerPortal';

/**
 * Clean frontend service interface & security/sanitization boundary
 * between Internal BuildOS engineering/estimation records and the
 * Customer BuildOS client portal.
 */

export interface CustomerSafeElementSummary {
  id: string;
  code: string;
  name: string;
  kindLabel: string;
  floorId: string;
  floorName: string;
  dimensionsLabel: string;
  areaOrSpanLabel: string;
  finishMaterialName: string;
  finishHex: string;
  approvalState: 'Approved Baseline' | 'Pending Client Review' | 'Design Option';
  linkedDocuments: CustomerDocumentRecord[];
}

export interface CustomerSafeBudgetView {
  currency: 'USD' | 'INR' | 'CHF';
  originalContractValue: number;
  approvedVariationsTotal: number;
  revisedContractValue: number;
  invoicedToDate: number;
  paidToDate: number;
  remainingBalance: number;
  contractReference: string;
  lastVerifiedAt: string;
  confidentialNotice: string;
}

const RESTRICTED_INTERNAL_TERMS = [
  'supplier quotation',
  'contractor profit',
  'margin',
  'overhead markup',
  'internal clash',
  'unit rate breakdown',
  'rate analysis',
];

export function buildCustomerAccessContext(params: {
  userId?: string;
  userName: string;
  activeRole: UserRole;
  projectId: string;
  coOwnerOverride?: { canApprove: boolean };
}): CustomerAccessContext {
  const normalizedRole: CustomerAccessContext['userRole'] =
    params.activeRole === 'Customer'
      ? 'Customer'
      : params.activeRole === 'Project Administrator'
      ? 'Project Administrator'
      : params.activeRole === 'Architect'
      ? 'Architect'
      : 'Reviewer';

  const canWriteClientActions =
    normalizedRole === 'Customer'
      ? params.coOwnerOverride?.canApprove ?? true
      : normalizedRole === 'Project Administrator';

  return {
    userId: params.userId || 'CUST-PRIMARY-01',
    userName: params.userName,
    userRole: normalizedRole,
    authorizedProjectIds: [params.projectId],
    permissions: {
      canApprove: canWriteClientActions,
      canRequestChanges: normalizedRole === 'Customer' || normalizedRole === 'Project Administrator',
      canComment: normalizedRole !== 'Reviewer',
      canReportDefects: normalizedRole === 'Customer' || normalizedRole === 'Project Administrator',
      canAcknowledgeHandover:
        normalizedRole === 'Customer' && (params.coOwnerOverride?.canApprove ?? true),
    },
  };
}

export function assertCustomerProjectAccess(
  ctx: CustomerAccessContext,
  projectId: string,
  requiredPermission?: keyof CustomerAccessContext['permissions']
): { ok: true } | { ok: false; reason: string } {
  if (!ctx.authorizedProjectIds.includes(projectId)) {
    return {
      ok: false,
      reason: 'Access denied: your account is not authorized for the requested project.',
    };
  }
  if (requiredPermission && !ctx.permissions[requiredPermission]) {
    return {
      ok: false,
      reason: `Your current access profile (${ctx.userRole}) does not allow this client action.`,
    };
  }
  return { ok: true };
}

/**
 * Filter documents so internal drafts, unapproved engineering work-in-progress,
 * or supplier rate sheets are never exposed to the Customer Portal.
 */
export function filterAuthorizedDocuments(
  docs: CustomerDocumentRecord[],
  includeSuperseded = true
): CustomerDocumentRecord[] {
  return docs.filter((doc) => {
    if (!doc.authorizedForCustomer) return false;
    if (doc.status === 'Draft') return false;
    if (!includeSuperseded && doc.status === 'Superseded') return false;
    const lowered = `${doc.title} ${doc.summary}`.toLowerCase();
    if (RESTRICTED_INTERNAL_TERMS.some((term) => lowered.includes(term))) {
      return false;
    }
    return true;
  });
}

/**
 * Derive a strictly customer-safe budget summary from the project contract
 * and approved variations — explicitly excluding supplier quotes, internal
 * cost-plan markups, or contractor profit figures.
 */
export function sanitizeCustomerBudgetSummary(
  budget: CustomerBudgetSummary,
  approvals: CustomerApprovalItem[]
): CustomerSafeBudgetView {
  const approvedVarFromDecisions = approvals
    .filter((a) => a.status === 'Approved' && a.costImpactAmount !== 0)
    .reduce((sum, a) => sum + a.costImpactAmount, 0);

  const approvedVariationsTotal =
    approvedVarFromDecisions !== 0 ? approvedVarFromDecisions : budget.approvedVariationsTotal;
  const revisedContractValue = budget.originalContractValue + approvedVariationsTotal;
  const remainingBalance = Math.max(0, revisedContractValue - budget.paidToDate);

  return {
    currency: budget.currency,
    originalContractValue: budget.originalContractValue,
    approvedVariationsTotal,
    revisedContractValue,
    invoicedToDate: budget.invoicedToDate,
    paidToDate: budget.paidToDate,
    remainingBalance,
    contractReference: budget.contractReference,
    lastVerifiedAt: budget.lastVerifiedAt,
    confidentialNotice:
      'Displays contracted owner pricing, approved variations, and verified payments only.',
  };
}

export function formatPortalCurrency(amount: number, currency: 'USD' | 'INR' | 'CHF'): string {
  const locale = currency === 'INR' ? 'en-IN' : currency === 'CHF' ? 'de-CH' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Build a customer-safe inspection card from any BIM Room, Wall, Opening, or Object.
 * Strips structural load vectors, rebar details, MEP pressure drops, and internal notes.
 */
export function summarizeElementForCustomer(
  elementId: string,
  model: CanonicalBuildingModel,
  docs: CustomerDocumentRecord[],
  approvals: CustomerApprovalItem[]
): CustomerSafeElementSummary | null {
  const authorizedDocs = filterAuthorizedDocuments(docs);
  const floorNameFor = (floorId: string) =>
    model.floors.find((f) => f.id === floorId)?.name || floorId;

  const matchingDocs = (key: string, floorName: string) =>
    authorizedDocs.filter(
      (d) =>
        d.linkedRoomOrFloor?.toLowerCase().includes(key.toLowerCase()) ||
        d.linkedRoomOrFloor?.toLowerCase().includes(floorName.toLowerCase())
    );

  const checkApproval = (id: string, name: string): CustomerSafeElementSummary['approvalState'] => {
    const pending = approvals.find(
      (a) =>
        (a.status === 'Submitted' ||
          a.status === 'Under Review' ||
          a.status === 'Clarification Required') &&
        (a.linkedComponentId === id ||
          a.linkedRoomName?.toLowerCase() === name.toLowerCase())
    );
    return pending ? 'Pending Client Review' : 'Approved Baseline';
  };

  const room: RoomPolygon | undefined = model.rooms.find((r) => r.id === elementId);
  if (room) {
    const mat = resolveMaterial(room.materialId, {});
    const fName = floorNameFor(room.floorId);
    const wLabel =
      model.unitMode === 'imperial'
        ? `${(room.boundingWidthMm / 304.8).toFixed(1)} ft`
        : `${(room.boundingWidthMm / 1000).toFixed(2)} m`;
    const dLabel =
      model.unitMode === 'imperial'
        ? `${(room.boundingDepthMm / 304.8).toFixed(1)} ft`
        : `${(room.boundingDepthMm / 1000).toFixed(2)} m`;
    const areaLabel =
      model.unitMode === 'imperial'
        ? `${Math.round(room.areaSqM * 10.7639)} sq ft`
        : `${room.areaSqM.toFixed(1)} m²`;

    return {
      id: room.id,
      code: room.code,
      name: room.name,
      kindLabel: `Space · ${room.roomType}`,
      floorId: room.floorId,
      floorName: fName,
      dimensionsLabel: `${wLabel} × ${dLabel}`,
      areaOrSpanLabel: `${areaLabel} floor area`,
      finishMaterialName: mat.name,
      finishHex: mat.colorHex,
      approvalState: checkApproval(room.id, room.name),
      linkedDocuments: matchingDocs(room.name, fName),
    };
  }

  const wall: WallComponent | undefined = model.walls.find((w) => w.id === elementId);
  if (wall) {
    const mat = resolveMaterial(wall.materialId, {});
    const fName = floorNameFor(wall.floorId);
    const lenMm = Math.hypot(wall.endMm.x - wall.startMm.x, wall.endMm.y - wall.startMm.y);
    const lenLabel =
      model.unitMode === 'imperial'
        ? `${(lenMm / 304.8).toFixed(1)} ft span`
        : `${(lenMm / 1000).toFixed(2)} m span`;
    const hLabel =
      model.unitMode === 'imperial'
        ? `${(wall.heightMm / 304.8).toFixed(1)} ft high`
        : `${(wall.heightMm / 1000).toFixed(2)} m high`;
    return {
      id: wall.id,
      code: wall.code,
      name: wall.name,
      kindLabel: 'Architectural Wall',
      floorId: wall.floorId,
      floorName: fName,
      dimensionsLabel: `${lenLabel} · ${hLabel}`,
      areaOrSpanLabel: `${wall.thicknessMm} mm assembly`,
      finishMaterialName: mat.name,
      finishHex: mat.colorHex,
      approvalState: checkApproval(wall.id, wall.name),
      linkedDocuments: matchingDocs(wall.name, fName),
    };
  }

  const opening: OpeningComponent | undefined = model.openings.find((o) => o.id === elementId);
  if (opening) {
    const mat = resolveMaterial(opening.materialId, {});
    const fName = floorNameFor(opening.floorId);
    return {
      id: opening.id,
      code: opening.code,
      name: opening.name,
      kindLabel: opening.kind === 'door' ? 'Architectural Door' : 'Architectural Window',
      floorId: opening.floorId,
      floorName: fName,
      dimensionsLabel: `${opening.widthMm} × ${opening.heightMm} mm`,
      areaOrSpanLabel: opening.windowStyle || opening.swingDirection || 'Standard Assembly',
      finishMaterialName: mat.name,
      finishHex: mat.colorHex,
      approvalState: checkApproval(opening.id, opening.name),
      linkedDocuments: matchingDocs(opening.name, fName),
    };
  }

  const obj: BuildingObjectComponent | undefined = model.objects.find((o) => o.id === elementId);
  if (obj) {
    const mat = resolveMaterial(obj.materialId, {});
    const fName = floorNameFor(obj.floorId);
    const kindFriendly =
      obj.kind === 'furniture'
        ? 'Interior Fixture & Furniture'
        : obj.kind === 'stair'
        ? 'Vertical Circulation'
        : obj.kind === 'roof'
        ? 'Roof Canopy'
        : obj.kind === 'balcony'
        ? 'Terrace & Balcony'
        : obj.discipline === 'Interior'
        ? 'Interior Element'
        : `${obj.discipline || 'Building'} Feature`;

    return {
      id: obj.id,
      code: obj.code,
      name: obj.name,
      kindLabel: kindFriendly,
      floorId: obj.floorId,
      floorName: fName,
      dimensionsLabel: `${obj.widthMm} × ${obj.depthMm} × ${obj.heightMm} mm`,
      areaOrSpanLabel: obj.subtype || fName,
      finishMaterialName: mat.name,
      finishHex: mat.colorHex,
      approvalState: checkApproval(obj.id, obj.name),
      linkedDocuments: matchingDocs(obj.name, fName),
    };
  }

  return null;
}

export function isHandoverReadyForAcknowledgement(checklist: HandoverChecklistItem[]): {
  ready: boolean;
  missingMandatory: HandoverChecklistItem[];
} {
  const missingMandatory = checklist.filter((item) => item.mandatory && !item.confirmed);
  return {
    ready: missingMandatory.length === 0,
    missingMandatory,
  };
}

export function escapeHtmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function triggerDownloadBlob(filename: string, content: string, mimeType: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCustomerInvoiceHtml(
  invoice: CustomerInvoiceRecord,
  projectName: string,
  currency: 'USD' | 'INR' | 'CHF',
  customerName: string
) {
  const rows = invoice.lineSummary
    .map((line) => `<li>${escapeHtmlText(line)}</li>`)
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtmlText(invoice.invoiceNumber)} — ${escapeHtmlText(projectName)}</title>
<style>
  body { font-family: Georgia, serif; color: #172A35; background: #F7F6F2; padding: 36px; max-width: 760px; margin: 0 auto; }
  .card { background: #FFFFFF; border: 1px solid #C7C7C3; padding: 28px; }
  .mono { font-family: monospace; font-size: 12px; color: #785832; text-transform: uppercase; letter-spacing: 0.08em; }
  h1 { margin: 8px 0 4px; font-size: 26px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; border-top: 1px solid #EAE4D8; border-bottom: 1px solid #EAE4D8; padding: 14px 0; margin: 16px 0; }
  .total { font-size: 22px; font-family: monospace; color: #172A35; margin-top: 16px; }
</style>
</head>
<body>
  <div class="card">
    <div class="mono">BUILDOS CLIENT FINANCIAL RECORD · ${escapeHtmlText(invoice.status.toUpperCase())}</div>
    <h1>${escapeHtmlText(invoice.title)}</h1>
    <p>${escapeHtmlText(projectName)} · Prepared for ${escapeHtmlText(customerName)}</p>
    <div class="grid">
      <div><strong>Invoice / Receipt No:</strong><br/>${escapeHtmlText(invoice.invoiceNumber)}</div>
      <div><strong>Milestone Reference:</strong><br/>${escapeHtmlText(invoice.milestoneCode)}</div>
      <div><strong>Issued Date:</strong><br/>${escapeHtmlText(invoice.issuedDate)}</div>
      <div><strong>Due Date:</strong><br/>${escapeHtmlText(invoice.dueDate)}</div>
    </div>
    <h3>Scope Summary</h3>
    <ul>${rows}</ul>
    <div class="total">
      Amount Billed: ${escapeHtmlText(formatPortalCurrency(invoice.amount, currency))}<br/>
      Amount Paid: ${escapeHtmlText(formatPortalCurrency(invoice.paidAmount, currency))}<br/>
      Balance Due: ${escapeHtmlText(formatPortalCurrency(Math.max(0, invoice.amount - invoice.paidAmount), currency))}
    </div>
    ${invoice.paymentReference ? `<p class="mono">Verified Payment Ref: ${escapeHtmlText(invoice.paymentReference)} (${escapeHtmlText(invoice.paidAt || '')})</p>` : ''}
  </div>
</body>
</html>`;

  triggerDownloadBlob(`${invoice.invoiceNumber}_${projectName.replace(/\s+/g, '_')}.html`, html, 'text/html;charset=utf-8');
}

export function downloadCustomerDocumentSummary(
  doc: CustomerDocumentRecord,
  projectName: string
) {
  const lines = [
    `BUILDOS AUTHORIZED CLIENT DOCUMENT RECORD`,
    `Project: ${projectName}`,
    `Document Code: ${doc.docCode}`,
    `Title: ${doc.title}`,
    `Category: ${doc.category}`,
    `Revision: ${doc.revision}`,
    `Status: ${doc.status}`,
    `Issued: ${doc.issuedDate} by ${doc.issuedBy}`,
    doc.linkedRoomOrFloor ? `Linked Scope: ${doc.linkedRoomOrFloor}` : '',
    ``,
    `Summary:`,
    doc.summary,
    ``,
    `Revision History:`,
    ...doc.revisionHistory.map(
      (rev) => `- ${rev.revision} (${rev.date}) [${rev.status}]: ${rev.note}`
    ),
  ]
    .filter(Boolean)
    .join('\n');

  triggerDownloadBlob(`${doc.docCode}_${doc.revision.replace(/\s+/g, '_')}.txt`, lines, 'text/plain;charset=utf-8');
}

/**
 * Clean async service adapter matching future MongoDB / REST backend contracts.
 */
export const customerPortalService = {
  async recordApprovalDecision(params: {
    ctx: CustomerAccessContext;
    projectId: string;
    approval: CustomerApprovalItem;
    decision: 'Approved' | 'Rejected' | 'Clarification Required';
    note: string;
  }): Promise<ServiceResult<{ status: CustomerApprovalItem['status']; verificationRef: string }>> {
    const auth = assertCustomerProjectAccess(params.ctx, params.projectId, 'canApprove');
    const now = new Date().toISOString();
    if (!auth.ok) {
      return { ok: false, error: auth.reason, recordedAt: now };
    }
    if (params.decision !== 'Approved' && params.note.trim().length < 4) {
      return {
        ok: false,
        error: 'Please enter a brief explanation when requesting clarification or declining.',
        recordedAt: now,
      };
    }
    const verificationRef = `APR-${Date.now().toString(36).toUpperCase()}`;
    return {
      ok: true,
      data: { status: params.decision, verificationRef },
      recordedAt: now,
      verificationRef,
    };
  },

  async submitMaterialPreference(params: {
    ctx: CustomerAccessContext;
    projectId: string;
    option: MaterialSelectionOption;
    note: string;
  }): Promise<ServiceResult<{ verificationRef: string }>> {
    const auth = assertCustomerProjectAccess(params.ctx, params.projectId, 'canRequestChanges');
    const now = new Date().toISOString();
    if (!auth.ok) {
      return { ok: false, error: auth.reason, recordedAt: now };
    }
    if (params.option.isCurrentBaseline) {
      return {
        ok: false,
        error: 'This option is already the active approved baseline.',
        recordedAt: now,
      };
    }
    return {
      ok: true,
      data: { verificationRef: `SEL-${Date.now().toString(36).toUpperCase()}` },
      recordedAt: now,
    };
  },

  async submitChangeRequest(params: {
    ctx: CustomerAccessContext;
    projectId: string;
    draft: Omit<CustomerChangeRequest, 'id' | 'requestCode' | 'submittedAt' | 'submittedBy' | 'status'>;
  }): Promise<ServiceResult<{ verificationRef: string }>> {
    const auth = assertCustomerProjectAccess(params.ctx, params.projectId, 'canRequestChanges');
    const now = new Date().toISOString();
    if (!auth.ok) {
      return { ok: false, error: auth.reason, recordedAt: now };
    }
    if (!params.draft.reviewDisclaimerAccepted) {
      return {
        ok: false,
        error: 'Please acknowledge that technical, structural, cost, and schedule review is required before implementation.',
        recordedAt: now,
      };
    }
    if (params.draft.description.trim().length < 10) {
      return {
        ok: false,
        error: 'Please describe the requested modification (at least 10 characters).',
        recordedAt: now,
      };
    }
    return {
      ok: true,
      data: { verificationRef: `CCR-${Date.now().toString(36).toUpperCase()}` },
      recordedAt: now,
    };
  },

  async acknowledgeHandover(params: {
    ctx: CustomerAccessContext;
    projectId: string;
    checklist: HandoverChecklistItem[];
    keysReceivedCount: number;
    notes: string;
  }): Promise<ServiceResult<{ verificationRef: string }>> {
    const auth = assertCustomerProjectAccess(params.ctx, params.projectId, 'canAcknowledgeHandover');
    const now = new Date().toISOString();
    if (!auth.ok) {
      return { ok: false, error: auth.reason, recordedAt: now };
    }
    const readiness = isHandoverReadyForAcknowledgement(params.checklist);
    if (!readiness.ready) {
      return {
        ok: false,
        error: `Cannot acknowledge handover yet: ${readiness.missingMandatory.length} mandatory record(s) require confirmation.`,
        recordedAt: now,
      };
    }
    const verificationRef = `HND-${Date.now().toString(36).toUpperCase()}`;
    return {
      ok: true,
      data: { verificationRef },
      recordedAt: now,
      verificationRef,
    };
  },
};

export function sanitizeTextInput(raw: string, maxLen = 2000): string {
  return raw.replace(/\0/g, '').trim().slice(0, maxLen);
}

export function buildCustomerSectionLabel(section: CustomerNavSection): string {
  const labels: Record<CustomerNavSection, string> = {
    dashboard: 'My Dashboard',
    'my-building': 'My Building',
    progress: 'Construction Progress',
    'design-selections': 'Design & Material Selection',
    approvals: 'Approvals Center',
    'change-requests': 'Change Requests',
    'budget-payments': 'Budget & Payments',
    timeline: 'Project Timeline',
    documents: 'Documents',
    messages: 'Messages',
    'site-updates': 'Site Updates',
    defects: 'Support & Defects',
    handover: 'Handover Center',
    settings: 'Profile & Settings',
  };
  return labels[section];
}

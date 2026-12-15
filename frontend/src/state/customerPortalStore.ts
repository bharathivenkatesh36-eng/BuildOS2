import { create } from 'zustand';
import { PART2_IMAGES } from '../data/part2Data';
import type {
  CoOwnerMember,
  CustomerApprovalItem,
  CustomerChangeRequest,
  CustomerDocumentRecord,
  CustomerMessageThread,
  CustomerNotificationItem,
  CustomerPreferenceSettings,
  DefectStatus,
  DefectTicketRecord,
  MaterialSelectionOption,
  ProjectCustomerPortalState,
  SiteUpdateEntry,
} from '../types/customerPortal';

const STORAGE_PREFIX = 'buildos_customer_portal_v1_';

function loadPersisted(projectId: string): ProjectCustomerPortalState | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${projectId}`);
    return raw ? (JSON.parse(raw) as ProjectCustomerPortalState) : null;
  } catch {
    return null;
  }
}

function savePersisted(projectId: string, state: ProjectCustomerPortalState) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 5)
    .toUpperCase()}`;
}

export function createInitialCustomerPortalState(params: {
  projectId: string;
  projectName: string;
  location: string;
  revision: string;
  isDemoMode?: boolean;
  currency?: 'USD' | 'INR' | 'CHF';
}): ProjectCustomerPortalState {
  const isZurich = /zurich|ch/i.test(params.location);
  const currency: 'USD' | 'INR' | 'CHF' =
    params.currency || (isZurich ? 'CHF' : /india|bengaluru|mumbai/i.test(params.location) ? 'INR' : 'USD');

  const contractScale = currency === 'INR' ? 18500000 : 1850000;

  return {
    projectId: params.projectId,
    isDemoMode: params.isDemoMode ?? true,
    projectAddress: `${params.location} · Private Client Parcel`,
    projectContractStart: '2026-08-10',
    targetCompletionDate: '2027-07-15',
    currentConstructionStage: 'Structural Framing & MEP Rough-In',
    staffContacts: [
      {
        id: 'STF-PM',
        name: 'David Kim, PE',
        title: 'Assigned Project Manager',
        discipline: 'Project Delivery & Site Verification',
        email: 'david.kim@buildos.studio',
        phone: '+1 (480) 555-0142',
        avatarUrl: PART2_IMAGES.avatarDavid,
        isPrimary: true,
      },
      {
        id: 'STF-ARCH',
        name: 'Elena Vance, AIA',
        title: 'Lead Architect',
        discipline: 'Architecture & Design Sign-Off',
        email: 'elena.vance@buildos.studio',
        phone: '+1 (480) 555-0194',
        avatarUrl: PART2_IMAGES.avatarElena,
      },
      {
        id: 'STF-INT',
        name: 'Sofia Lindqvist',
        title: 'Senior Interior Designer',
        discipline: 'Finishes & Custom Millwork',
        email: 'sofia.l@buildos.studio',
        phone: '+1 (480) 555-0168',
        avatarUrl: PART2_IMAGES.avatarSofia,
      },
    ],
    coOwners: [
      {
        id: 'OWN-01',
        name: 'Marcus Bennett',
        relationship: 'Primary Owner',
        email: 'marcus.bennett@clientmail.com',
        accessLevel: 'Full Co-Owner',
        canApprove: true,
        canViewBudget: true,
        invitedAt: '2026-08-05',
        status: 'Active',
      },
      {
        id: 'OWN-02',
        name: 'Claire Bennett',
        relationship: 'Co-Owner / Spouse',
        email: 'claire.bennett@clientmail.com',
        accessLevel: 'Full Co-Owner',
        canApprove: true,
        canViewBudget: true,
        invitedAt: '2026-08-05',
        status: 'Active',
      },
    ],
    constructionPhases: [
      {
        id: 'PH-1',
        phaseName: 'Site Preparation',
        order: 1,
        plannedStart: '2026-08-10',
        plannedEnd: '2026-09-02',
        actualStart: '2026-08-10',
        actualEnd: '2026-08-30',
        contractorSubmittedPct: 100,
        pmVerifiedPct: 100,
        status: 'Completed',
        notes: 'Site grading, utility trenching, and perimeter fencing signed off.',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-08-31',
      },
      {
        id: 'PH-2',
        phaseName: 'Foundation',
        order: 2,
        plannedStart: '2026-09-03',
        plannedEnd: '2026-10-12',
        actualStart: '2026-09-03',
        actualEnd: '2026-10-14',
        contractorSubmittedPct: 100,
        pmVerifiedPct: 100,
        status: 'Completed',
        notes: 'Spread footings, slab-on-grade, and waterproofing membrane verified.',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-10-15',
      },
      {
        id: 'PH-3',
        phaseName: 'Structure',
        order: 3,
        plannedStart: '2026-10-15',
        plannedEnd: '2026-12-20',
        actualStart: '2026-10-16',
        contractorSubmittedPct: 92,
        pmVerifiedPct: 86,
        status: 'Ongoing',
        notes: 'Level 01 & Level 02 steel portal frames erected; roof canopy welds under PM inspection.',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-12',
      },
      {
        id: 'PH-4',
        phaseName: 'Walls & Roof',
        order: 4,
        plannedStart: '2026-11-25',
        plannedEnd: '2027-02-05',
        actualStart: '2026-12-01',
        contractorSubmittedPct: 58,
        pmVerifiedPct: 48,
        status: 'Ongoing',
        notes: 'Perimeter limestone wall assemblies and glazing frames advancing on Level 01.',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-12',
      },
      {
        id: 'PH-5',
        phaseName: 'Electrical & Plumbing',
        order: 5,
        plannedStart: '2026-12-10',
        plannedEnd: '2027-02-28',
        actualStart: '2026-12-14',
        contractorSubmittedPct: 34,
        pmVerifiedPct: 24,
        status: 'Delayed',
        delayReason: 'Kitchen island floor-box rough-in awaiting final client island layout confirmation.',
        notes: 'Main panel & cold/hot manifolds mounted; branch routing paused in kitchen zone.',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-13',
      },
      {
        id: 'PH-6',
        phaseName: 'HVAC',
        order: 6,
        plannedStart: '2027-01-05',
        plannedEnd: '2027-03-10',
        contractorSubmittedPct: 18,
        pmVerifiedPct: 12,
        status: 'Ongoing',
        notes: 'Primary linear slot plenum trunk hanging completed in Great Room.',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-12',
      },
      {
        id: 'PH-7',
        phaseName: 'Interior Finishes',
        order: 7,
        plannedStart: '2027-03-01',
        plannedEnd: '2027-06-15',
        contractorSubmittedPct: 0,
        pmVerifiedPct: 0,
        status: 'Upcoming',
        notes: 'Travertine paving, white oak millwork, and bespoke kitchen cabinetry.',
      },
      {
        id: 'PH-8',
        phaseName: 'Final Inspection',
        order: 8,
        plannedStart: '2027-06-16',
        plannedEnd: '2027-07-15',
        contractorSubmittedPct: 0,
        pmVerifiedPct: 0,
        status: 'Upcoming',
        notes: 'Commissioning, client snag walk, occupancy sign-off, and key handover.',
      },
    ],
    floorProgress: [
      {
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        contractorSubmittedPct: 68,
        pmVerifiedPct: 62,
        activeWork: 'Perimeter glazing jambs, plumbing rough-in, and Great Room acoustic framing',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-13',
      },
      {
        floorId: 'FL-2',
        floorName: 'Level 02 · Primary Suite & Guest Wing',
        contractorSubmittedPct: 44,
        pmVerifiedPct: 38,
        activeWork: 'Steel deck topping slab cured; interior stud layout verified',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-12',
      },
      {
        floorId: 'FL-3',
        floorName: 'Level 03 · Roof Terrace & Canopy',
        contractorSubmittedPct: 22,
        pmVerifiedPct: 18,
        activeWork: 'Cantilevered steel outriggers aligned for waterproofing',
        verifiedBy: 'David Kim, PE',
        verifiedAt: '2026-12-11',
      },
    ],
    progressPhotos: [
      {
        id: 'PHO-01',
        title: 'Great Room Structural Frame & Clerestory Alignment',
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        stage: 'Structure',
        capturedDate: '2026-12-12',
        capturedBy: 'David Kim, PE',
        verifiedByPm: true,
        imageUrl: PART2_IMAGES.bim3dCutaway,
        caption: 'Primary steel girders bolted and plumb-checked ahead of south glazing installation.',
        beforePairId: 'PHO-02',
      },
      {
        id: 'PHO-02',
        title: 'Foundation Slab & Anchor Bolt Layout',
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        stage: 'Foundation',
        capturedDate: '2026-10-14',
        capturedBy: 'David Kim, PE',
        verifiedByPm: true,
        imageUrl: PART2_IMAGES.heroResidenceTwilight,
        caption: 'Completed slab cure and structural baseplate anchor survey.',
      },
      {
        id: 'PHO-03',
        title: 'Evening Massing & Courtyard Enclosure Mockup',
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        stage: 'Walls & Roof',
        capturedDate: '2026-12-08',
        capturedBy: 'Elena Vance, AIA',
        verifiedByPm: true,
        imageUrl: PART2_IMAGES.heroVillaSunset,
        caption: 'Exterior limestone cladding sample panel reviewed under natural sunset exposure.',
      },
      {
        id: 'PHO-04',
        title: 'Interior Material Lighting Study',
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        stage: 'Interior Finishes',
        capturedDate: '2026-12-10',
        capturedBy: 'Sofia Lindqvist',
        verifiedByPm: true,
        imageUrl: PART2_IMAGES.portfolioInterior,
        caption: 'Honed travertine floor sample paired with oiled white oak millwork under 2700K wash.',
      },
    ],
    materialSelections: [
      {
        id: 'SEL-FLR-1',
        code: 'MAT-FLR-01',
        category: 'Flooring',
        name: 'Honed Roman Travertine Slab (900 × 900 mm)',
        brand: 'Antolini Studio',
        finish: 'Honed Matte Unfilled',
        dimensionsOrUnit: '900 × 900 × 20 mm · per m²',
        roomNames: ['Great Room', 'Gallery Foyer'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'In Stock',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Penetrating stone sealer every 18–24 months; pH-neutral mop.',
        performanceNotes: 'Slip resistance R10; high thermal mass suited to radiant slab.',
        scheduleImpactDays: 0,
        swatchHex: '#DDD5C7',
        imageUrl: PART2_IMAGES.mktTravertineSlab,
      },
      {
        id: 'SEL-FLR-2',
        code: 'MAT-FLR-02',
        category: 'Flooring',
        name: 'Wide-Plank Smoked European White Oak',
        brand: 'Dinesen Heritage',
        finish: 'Brushed Natural Oil',
        dimensionsOrUnit: '260 mm wide × 22 mm · per m²',
        roomNames: ['Great Room', 'Primary Suite'],
        isCurrentBaseline: false,
        approvalStatus: 'Alternative Option',
        availability: '4-6 Weeks Lead',
        priceDifferenceAmount: currency === 'INR' ? 185000 : 14500,
        currency,
        maintenanceNotes: 'Refresh natural oil coat every 3 years; avoids cold-floor feel.',
        performanceNotes: 'Acoustic warmth (-4 dB footfall reduction vs stone).',
        scheduleImpactDays: 5,
        swatchHex: '#A67C52',
      },
      {
        id: 'SEL-WALL-1',
        code: 'MAT-WLL-01',
        category: 'Wall Finishes',
        name: 'Hand-Troweled Warm Limestone Plaster',
        brand: 'Bauwerk Atelier',
        finish: 'Mineral Matte',
        dimensionsOrUnit: '3-Coat Seamless · per m²',
        roomNames: ['Great Room', 'Dining Pavilion'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'In Stock',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Breathable mineral finish; spot-touchable.',
        performanceNotes: 'Zero VOC; subtle acoustic diffusion.',
        scheduleImpactDays: 0,
        swatchHex: '#EAE4D8',
      },
      {
        id: 'SEL-PAINT-1',
        code: 'MAT-PNT-01',
        category: 'Paint Colors',
        name: 'Soft Stone Warm Chalk (#F7F6F2)',
        brand: 'Farrow & Ball Architectural',
        finish: 'Dead Flat Emulsion',
        dimensionsOrUnit: 'Washable Interior · per L',
        roomNames: ['Bedrooms', 'Upper Gallery'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'In Stock',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Wipeable dead-flat formulation.',
        performanceNotes: 'LRV 86 · Low-glare daylight balance.',
        scheduleImpactDays: 0,
        swatchHex: '#F7F6F2',
      },
      {
        id: 'SEL-KIT-1',
        code: 'MAT-KIT-01',
        category: 'Kitchen Finishes',
        name: 'Taj Mahal Quartzite Waterfall Island',
        brand: 'Boffi Cucine',
        finish: 'Leathered Silk',
        dimensionsOrUnit: '3,600 × 1,200 mm Slab',
        roomNames: ['Kitchen & Dining'],
        isCurrentBaseline: true,
        approvalStatus: 'Pending Review',
        availability: '4-6 Weeks Lead',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'High acid & heat resistance; annual wipe-on seal.',
        performanceNotes: 'Mohs hardness 7 — resists knife scoring.',
        scheduleImpactDays: 0,
        swatchHex: '#D8CEBE',
        imageUrl: PART2_IMAGES.mktKitchenIsland,
      },
      {
        id: 'SEL-CAB-1',
        code: 'MAT-CAB-01',
        category: 'Cabinets',
        name: 'Rift-Cut Smoked Walnut Millwork',
        brand: 'Poliform Custom',
        finish: 'Matte Open-Pore Lacquer',
        dimensionsOrUnit: 'Concealed Pocket Doors · Linear m',
        roomNames: ['Kitchen & Dining', 'Primary Wardrobe'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'Made to Order',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Microfiber damp wipe; soft-close concealed hardware.',
        performanceNotes: 'FSC-certified veneer over moisture-resistant core.',
        scheduleImpactDays: 0,
        swatchHex: '#5E411C',
      },
      {
        id: 'SEL-DR-1',
        code: 'MAT-DR-01',
        category: 'Doors',
        name: 'Architectural Bronze Pivot Entry Door',
        brand: 'Vitrocsa Atelier',
        finish: 'Anodized Muted Bronze',
        dimensionsOrUnit: '1,400 × 3,000 mm',
        roomNames: ['Entry Vestibule'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'Made to Order',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Annual hinge torque check and silicone gasket wipe.',
        performanceNotes: 'Multi-point concealed mortise lock; thermally broken core.',
        scheduleImpactDays: 0,
        swatchHex: '#785832',
      },
      {
        id: 'SEL-WIN-1',
        code: 'MAT-WIN-01',
        category: 'Windows',
        name: 'Minimalist Bronze Curtain Glazing',
        brand: 'Schüco Jansen',
        finish: 'Muted Bronze Powder Coat',
        dimensionsOrUnit: 'Triple Low-E Insulated · per m²',
        roomNames: ['Great Room', 'Primary Suite'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: '4-6 Weeks Lead',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Track vacuuming every 6 months.',
        performanceNotes: 'U-value 0.85 W/m²K; SHGC 0.28 desert solar control.',
        scheduleImpactDays: 0,
        swatchHex: '#364955',
        imageUrl: PART2_IMAGES.mktWindowMullion,
      },
      {
        id: 'SEL-LGT-1',
        code: 'MAT-LGT-01',
        category: 'Lighting',
        name: 'Architectural Recessed Trimless Downlights & Brass Pendants',
        brand: 'Flos / Viabizzuno',
        finish: 'Brushed Aged Brass · 2700K',
        dimensionsOrUnit: 'DALI Dimmable · CRI 97',
        roomNames: ['Kitchen & Dining', 'Great Room'],
        isCurrentBaseline: true,
        approvalStatus: 'Pending Review',
        availability: 'In Stock',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: '50,000-hour replaceable LED modules.',
        performanceNotes: 'Glare-free UGR<16 architectural optics.',
        scheduleImpactDays: 0,
        swatchHex: '#B18B60',
        imageUrl: PART2_IMAGES.mktPendantBrass,
      },
      {
        id: 'SEL-BTH-1',
        code: 'MAT-BTH-01',
        category: 'Bathroom Fixtures',
        name: 'Wall-Mounted Concealed Brass Basin & Rain System',
        brand: 'Dornbracht Vaia',
        finish: 'Dark Platinum Matte',
        dimensionsOrUnit: '1.2 GPM Flow-Regulated',
        roomNames: ['Primary Bath', 'Guest Powder Room'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'In Stock',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Non-abrasive damp cloth; laminar aerator descaling.',
        performanceNotes: 'WaterSense certified; solid brass valve body.',
        scheduleImpactDays: 0,
        swatchHex: '#252B2E',
      },
      {
        id: 'SEL-FRN-1',
        code: 'MAT-FRN-01',
        category: 'Furniture',
        name: 'Modular Bouclé & Walnut Living Ensemble',
        brand: 'Minotti Atelier',
        finish: 'Ivory Bouclé / Oiled Walnut',
        dimensionsOrUnit: '3,800 × 1,050 mm Sectional',
        roomNames: ['Great Room'],
        isCurrentBaseline: true,
        approvalStatus: 'Approved',
        availability: 'Made to Order',
        priceDifferenceAmount: 0,
        currency,
        maintenanceNotes: 'Stain-guarded performance textile; removable cushion covers.',
        performanceNotes: 'Contract-grade 80,000 Martindale rub rating.',
        scheduleImpactDays: 0,
        swatchHex: '#EAE4D8',
      },
    ],
    approvals: [
      {
        id: 'APR-101',
        requestCode: 'APR-2026-014',
        title: 'Open Kitchen Island Expansion & Partition Removal',
        category: 'Interior Layout',
        submittedDate: '2026-12-11',
        revisionNumber: params.revision,
        submittedBy: 'Elena Vance, AIA',
        description:
          'Removes the partial wing wall between Kitchen and Great Room, extending the Taj Mahal Quartzite island by 600 mm and adding concealed floor power rough-in.',
        supportingDocumentIds: ['DOC-ARCH-01', 'DOC-INT-02'],
        previousSummary: 'Enclosed 3,000 mm island with partial partition wall separating dining zone.',
        proposedSummary: 'Open 3,600 mm waterfall island with unobstructed desert courtyard sightline.',
        previousImageUrl: PART2_IMAGES.portfolioInterior,
        proposedImageUrl: PART2_IMAGES.heroVillaSunset,
        costImpactAmount: currency === 'INR' ? 240000 : 8400,
        scheduleImpactDays: 2,
        deadlineDate: '2026-12-20',
        status: 'Under Review',
        linkedRoomName: 'Kitchen & Dining',
        auditHistory: [
          {
            id: 'AUD-101-A',
            action: 'Submitted',
            actorName: 'Elena Vance, AIA',
            actorRole: 'Lead Architect',
            revisionLabel: params.revision,
            timestamp: '2026-12-11 14:20',
            note: 'Issued updated kitchen layout and island finish board for owner sign-off.',
            verificationRef: 'SUB-88412',
          },
        ],
      },
      {
        id: 'APR-102',
        requestCode: 'APR-2026-015',
        title: 'Great Room Brass Pendant & Cove Dimming Package',
        category: 'Lighting & Fixture Layout',
        submittedDate: '2026-12-12',
        revisionNumber: params.revision,
        submittedBy: 'Sofia Lindqvist',
        description:
          'Final luminaire placement over dining island and 2700K indirect limestone wall-wash coves with 4 preset scene keypads.',
        supportingDocumentIds: ['DOC-INT-02'],
        previousSummary: 'Standard recessed downlight grid with manual rotary dimmers.',
        proposedSummary: 'Architectural brass linear pendant + DALI scene-controlled perimeter wall wash.',
        costImpactAmount: currency === 'INR' ? 165000 : 4900,
        scheduleImpactDays: 0,
        deadlineDate: '2026-12-22',
        status: 'Submitted',
        linkedRoomName: 'Great Room',
        auditHistory: [
          {
            id: 'AUD-102-A',
            action: 'Submitted',
            actorName: 'Sofia Lindqvist',
            actorRole: 'Senior Interior Designer',
            revisionLabel: params.revision,
            timestamp: '2026-12-12 09:45',
            note: 'Aligned pendant drop height with 3,600 mm Great Room ceiling.',
            verificationRef: 'SUB-88439',
          },
        ],
      },
      {
        id: 'APR-103',
        requestCode: 'APR-2026-011',
        title: 'Level 01 & Level 02 Architectural Floor Plans',
        category: 'Floor Plan Layout',
        submittedDate: '2026-11-28',
        revisionNumber: 'REV 04.0',
        submittedBy: 'Elena Vance, AIA',
        description:
          'Verified spatial layout, room areas, window clearances, and primary entry sequence across all building floors.',
        supportingDocumentIds: ['DOC-ARCH-01'],
        previousSummary: 'Schematic floor plate REV 03.4.',
        proposedSummary: 'Permit-ready architectural floor plans REV 04.0.',
        costImpactAmount: 0,
        scheduleImpactDays: 0,
        deadlineDate: '2026-12-03',
        status: 'Approved',
        linkedRoomName: 'Level 01 Main Pavilion',
        auditHistory: [
          {
            id: 'AUD-103-A',
            action: 'Submitted',
            actorName: 'Elena Vance, AIA',
            actorRole: 'Lead Architect',
            revisionLabel: 'REV 04.0',
            timestamp: '2026-11-28 11:00',
            note: 'Issued for construction baseline sign-off.',
            verificationRef: 'SUB-87901',
          },
          {
            id: 'AUD-103-B',
            action: 'Approved',
            actorName: 'Marcus Bennett',
            actorRole: 'Primary Owner',
            revisionLabel: 'REV 04.0',
            timestamp: '2026-12-01 16:35',
            note: 'Approved room proportions and courtyard window spans.',
            verificationRef: 'APR-90124',
          },
        ],
      },
    ],
    changeRequests: [
      {
        id: 'CCR-201',
        requestCode: 'CCR-2026-004',
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        roomOrComponentId: 'RM-101',
        roomOrComponentName: 'Great Room',
        category: 'Electrical Point Addition',
        description:
          'Add concealed floor power & Ethernet receptacle beneath the Great Room reading lounge seating group.',
        attachments: [],
        submittedAt: '2026-12-09',
        submittedBy: 'Marcus Bennett',
        status: 'Feasibility Assessed',
        reviewDisclaimerAccepted: true,
        technicalAssessmentNote:
          'PM & MEP review confirmed core drilling can be completed prior to travertine sub-bed pour without structural impact.',
        estimatedCostDelta: currency === 'INR' ? 32000 : 950,
        estimatedScheduleDays: 1,
      },
    ],
    budget: {
      currency,
      originalContractValue: contractScale,
      approvedVariationsTotal: currency === 'INR' ? 0 : 0,
      revisedContractValue: contractScale,
      invoicedToDate: Math.round(contractScale * 0.45),
      paidToDate: Math.round(contractScale * 0.35),
      remainingBalance: Math.round(contractScale * 0.65),
      contractReference: 'AIA-A102 · GMP-2026-041',
      lastVerifiedAt: '2026-12-13',
    },
    paymentMilestones: [
      {
        id: 'PM-01',
        code: 'MS-01',
        title: 'Contract Deposit & Mobilization',
        triggerStage: 'Site Preparation',
        dueDate: '2026-08-15',
        amount: Math.round(contractScale * 0.15),
        status: 'Paid',
        invoiceId: 'INV-001',
      },
      {
        id: 'PM-02',
        code: 'MS-02',
        title: 'Foundation Completion & Slab Sign-Off',
        triggerStage: 'Foundation',
        dueDate: '2026-10-18',
        amount: Math.round(contractScale * 0.20),
        status: 'Paid',
        invoiceId: 'INV-002',
      },
      {
        id: 'PM-03',
        code: 'MS-03',
        title: 'Structural Frame & Enclosure Milestone',
        triggerStage: 'Structure & Envelope',
        dueDate: '2026-12-28',
        amount: Math.round(contractScale * 0.10),
        status: 'Due',
        invoiceId: 'INV-003',
      },
      {
        id: 'PM-04',
        code: 'MS-04',
        title: 'MEP Rough-In Inspection Milestone',
        triggerStage: 'Electrical, Plumbing & HVAC',
        dueDate: '2027-02-20',
        amount: Math.round(contractScale * 0.25),
        status: 'Upcoming',
      },
      {
        id: 'PM-05',
        code: 'MS-05',
        title: 'Interior Finishes & Millwork Delivery',
        triggerStage: 'Interior Finishes',
        dueDate: '2027-05-10',
        amount: Math.round(contractScale * 0.20),
        status: 'Upcoming',
      },
      {
        id: 'PM-06',
        code: 'MS-06',
        title: 'Final Inspection & Handover Release',
        triggerStage: 'Final Inspection',
        dueDate: '2027-07-15',
        amount: Math.round(contractScale * 0.10),
        status: 'Upcoming',
      },
    ],
    invoices: [
      {
        id: 'INV-001',
        invoiceNumber: 'INV-2026-101',
        title: 'Mobilization & Site Preparation Draw',
        milestoneCode: 'MS-01',
        issuedDate: '2026-08-10',
        dueDate: '2026-08-15',
        amount: Math.round(contractScale * 0.15),
        paidAmount: Math.round(contractScale * 0.15),
        status: 'Paid',
        paymentReference: 'WIRE-772910',
        paidAt: '2026-08-14',
        lineSummary: ['Architectural mobilization & permitting fee', 'Site grading & perimeter setup'],
      },
      {
        id: 'INV-002',
        invoiceNumber: 'INV-2026-204',
        title: 'Foundation & Slab-on-Grade Completion Draw',
        milestoneCode: 'MS-02',
        issuedDate: '2026-10-14',
        dueDate: '2026-10-21',
        amount: Math.round(contractScale * 0.20),
        paidAmount: Math.round(contractScale * 0.20),
        status: 'Paid',
        paymentReference: 'WIRE-814502',
        paidAt: '2026-10-19',
        lineSummary: ['Footing excavation & reinforced concrete slab', 'Below-grade waterproofing sign-off'],
      },
      {
        id: 'INV-003',
        invoiceNumber: 'INV-2026-318',
        title: 'Structural Steel Frame & Glazing Order Draw',
        milestoneCode: 'MS-03',
        issuedDate: '2026-12-12',
        dueDate: '2026-12-28',
        amount: Math.round(contractScale * 0.10),
        paidAmount: 0,
        status: 'Due',
        lineSummary: [
          'Level 01 & Level 02 primary steel erection (PM-verified)',
          'Bronze curtain glazing fabrication deposit',
        ],
      },
    ],
    milestones: [
      {
        id: 'MS-T-1',
        code: 'M-01',
        title: 'Project Start & Site Mobilization',
        phase: 'Site Preparation',
        plannedStart: '2026-08-10',
        plannedDate: '2026-08-15',
        actualDate: '2026-08-14',
        status: 'Completed',
        responsibleParty: 'David Kim, PE',
        description: 'Notice to proceed, survey staking, and temporary site utilities.',
        linkedDocumentIds: ['DOC-CNT-01'],
      },
      {
        id: 'MS-T-2',
        code: 'M-02',
        title: 'Foundation & Underground Sign-Off',
        phase: 'Foundation',
        plannedStart: '2026-09-03',
        plannedDate: '2026-10-12',
        actualDate: '2026-10-14',
        status: 'Completed',
        responsibleParty: 'David Kim, PE',
        description: 'Concrete cylinder strength verification and slab elevation survey.',
        linkedDocumentIds: ['DOC-STR-01', 'DOC-INSP-01'],
      },
      {
        id: 'MS-T-3',
        code: 'M-03',
        title: 'Primary Structural Frame Top-Out',
        phase: 'Structure',
        plannedStart: '2026-10-15',
        plannedDate: '2026-12-20',
        status: 'In Progress',
        responsibleParty: 'David Kim, PE',
        description: 'Level 01, Level 02, and roof canopy steel members bolted and torqued.',
        linkedDocumentIds: ['DOC-STR-01', 'DOC-PRG-01'],
      },
      {
        id: 'MS-T-4',
        code: 'M-04',
        title: 'MEP Rough-In & Kitchen Island Layout Freeze',
        phase: 'Electrical & Plumbing',
        plannedStart: '2026-12-10',
        plannedDate: '2027-02-20',
        status: 'Delayed',
        responsibleParty: 'Elena Vance, AIA & Owner Review',
        description: 'Concealed conduit, water supply, and HVAC trunk rough-in prior to drywall.',
        delayReason: 'Waiting on owner confirmation of APR-2026-014 (Open Kitchen Island Expansion).',
        linkedDocumentIds: ['DOC-MEP-01'],
      },
      {
        id: 'MS-T-5',
        code: 'M-05',
        title: 'Interior Finishes & Custom Millwork Installation',
        phase: 'Interior Finishes',
        plannedStart: '2027-03-01',
        plannedDate: '2027-06-15',
        status: 'Upcoming',
        responsibleParty: 'Sofia Lindqvist',
        description: 'Travertine flooring, smoked walnut millwork, lighting, and bath fixtures.',
        linkedDocumentIds: ['DOC-INT-02', 'DOC-SPEC-01'],
      },
      {
        id: 'MS-T-6',
        code: 'M-06',
        title: 'Final Inspection, Snagging Walk & Handover',
        phase: 'Final Inspection',
        plannedStart: '2027-06-16',
        plannedDate: '2027-07-15',
        status: 'Upcoming',
        responsibleParty: 'David Kim, PE & Client',
        description: 'Commissioning certificates, O&M manual package, and key handover.',
        linkedDocumentIds: ['DOC-HND-01'],
      },
    ],
    documents: [
      {
        id: 'DOC-ARCH-01',
        docCode: 'A-101',
        title: 'Approved Architectural Floor Plans & Elevations',
        category: 'Approved Architectural Drawings',
        revision: params.revision,
        status: 'Approved',
        authorizedForCustomer: true,
        issuedDate: '2026-12-11',
        issuedBy: 'Elena Vance, AIA',
        fileSizeLabel: '4.8 MB PDF',
        summary: 'Dimensioned Level 01, Level 02, and Roof Terrace floor plans with courtyard sightlines.',
        linkedRoomOrFloor: 'Level 01 · Main Living Pavilion',
        revisionHistory: [
          { revision: 'REV 04.0', date: '2026-11-28', note: 'Owner baseline approved.', status: 'Superseded' },
          { revision: params.revision, date: '2026-12-11', note: 'Updated Open Kitchen island clearance.', status: 'Approved' },
        ],
      },
      {
        id: 'DOC-STR-01',
        docCode: 'S-201',
        title: 'Approved Structural Framing & Foundation Package',
        category: 'Approved Structural Drawings',
        revision: 'REV 03.2',
        status: 'Published',
        authorizedForCustomer: true,
        issuedDate: '2026-10-10',
        issuedBy: 'David Kim, PE',
        fileSizeLabel: '3.2 MB PDF',
        summary: 'Certified structural foundation plan and steel frame geometry issued for site build.',
        linkedRoomOrFloor: 'All Floors',
        revisionHistory: [
          { revision: 'REV 03.2', date: '2026-10-10', note: 'Permit stamped structural release.', status: 'Published' },
        ],
      },
      {
        id: 'DOC-MEP-01',
        docCode: 'M-301',
        title: 'Client-Authorized MEP Fixture & Lighting Plan',
        category: 'Approved MEP Drawings',
        revision: 'REV 02.1',
        status: 'Shared',
        authorizedForCustomer: true,
        issuedDate: '2026-12-12',
        issuedBy: 'David Kim, PE',
        fileSizeLabel: '2.6 MB PDF',
        summary: 'Shows homeowner outlet locations, lighting switches, thermostat zones, and plumbing fixtures.',
        linkedRoomOrFloor: 'Kitchen & Dining',
        revisionHistory: [
          { revision: 'REV 02.1', date: '2026-12-12', note: 'Shared for kitchen island electrical confirmation.', status: 'Shared' },
        ],
      },
      {
        id: 'DOC-INT-02',
        docCode: 'ID-104',
        title: 'Interior Finishes, Stone & Lighting Lookbook',
        category: 'Interior Design Drawings',
        revision: 'REV 04.2',
        status: 'Shared',
        authorizedForCustomer: true,
        issuedDate: '2026-12-10',
        issuedBy: 'Sofia Lindqvist',
        fileSizeLabel: '6.4 MB PDF',
        summary: 'Curated finish schedule covering travertine, oak, quartzite island, and brass fixtures.',
        linkedRoomOrFloor: 'Great Room',
        revisionHistory: [
          { revision: 'REV 04.2', date: '2026-12-10', note: 'IncludesTaj Mahal Quartzite island elevation.', status: 'Shared' },
        ],
      },
      {
        id: 'DOC-CNT-01',
        docCode: 'CNT-001',
        title: 'Executed Construction Agreement & Owner Rider',
        category: 'Contract Documents',
        revision: 'EXEC 1.0',
        status: 'Approved',
        authorizedForCustomer: true,
        issuedDate: '2026-08-05',
        issuedBy: 'BuildOS Legal & PM',
        fileSizeLabel: '1.9 MB PDF',
        summary: 'Executed owner-builder agreement, milestone schedule, and change order governance terms.',
        revisionHistory: [
          { revision: 'EXEC 1.0', date: '2026-08-05', note: 'Countersigned by Marcus & Claire Bennett.', status: 'Approved' },
        ],
      },
      {
        id: 'DOC-SPEC-01',
        docCode: 'SP-012',
        title: 'Glazing, Stone & Timber Performance Specifications',
        category: 'Specifications',
        revision: 'REV 02.0',
        status: 'Published',
        authorizedForCustomer: true,
        issuedDate: '2026-11-15',
        issuedBy: 'Elena Vance, AIA',
        fileSizeLabel: '2.1 MB PDF',
        summary: 'Thermal U-value, acoustic STC, and finish care specifications for owner review.',
        revisionHistory: [
          { revision: 'REV 02.0', date: '2026-11-15', note: 'Published to client specification binder.', status: 'Published' },
        ],
      },
      {
        id: 'DOC-INSP-01',
        docCode: 'IR-019',
        title: 'Foundation & Structural Steel Bolt Inspection Report',
        category: 'Inspection Reports',
        revision: 'FINAL',
        status: 'Published',
        authorizedForCustomer: true,
        issuedDate: '2026-12-08',
        issuedBy: 'David Kim, PE',
        fileSizeLabel: '1.4 MB PDF',
        summary: 'Independent structural inspector verification confirming foundation cure and bolt torque compliance.',
        linkedRoomOrFloor: 'Level 01 · Main Living Pavilion',
        revisionHistory: [
          { revision: 'FINAL', date: '2026-12-08', note: 'Passed with zero structural observations.', status: 'Published' },
        ],
      },
      {
        id: 'DOC-PRG-01',
        docCode: 'PR-2026-12',
        title: 'December 2026 Verified Construction Progress Report',
        category: 'Progress Reports',
        revision: 'DEC 2026',
        status: 'Published',
        authorizedForCustomer: true,
        issuedDate: '2026-12-13',
        issuedBy: 'David Kim, PE',
        fileSizeLabel: '3.1 MB PDF',
        summary: 'PM-verified completion report across structural steel, exterior walls, and rough-in prep.',
        revisionHistory: [
          { revision: 'DEC 2026', date: '2026-12-13', note: 'Published bi-weekly owner report.', status: 'Published' },
        ],
      },
      {
        id: 'DOC-HND-01',
        docCode: 'OM-DRAFT',
        title: 'Preliminary Equipment Warranties & Glazing Care Guide',
        category: 'Handover Package',
        revision: 'PRE-01',
        status: 'Shared',
        authorizedForCustomer: true,
        issuedDate: '2026-12-01',
        issuedBy: 'BuildOS Handover Desk',
        fileSizeLabel: '1.1 MB PDF',
        summary: 'Early-issued warranty registrations for structural glazing and architectural hardware.',
        revisionHistory: [
          { revision: 'PRE-01', date: '2026-12-01', note: 'Preliminary handover binder seeded.', status: 'Shared' },
        ],
      },
      {
        id: 'DOC-INTERNAL-DRAFT',
        docCode: 'INT-WIP',
        title: 'Internal Structural Rebar Coordination Sketch (Draft)',
        category: 'Approved Structural Drawings',
        revision: 'WIP',
        status: 'Draft',
        authorizedForCustomer: false,
        issuedDate: '2026-12-14',
        issuedBy: 'Engineering Internal',
        fileSizeLabel: '0.8 MB',
        summary: 'Internal work in progress — must remain hidden from client.',
        revisionHistory: [],
      },
    ],
    threads: [
      {
        id: 'THR-01',
        subject: 'Open Kitchen Island Extension & Floor Outlet Placement',
        participantName: 'Elena Vance, AIA',
        participantRole: 'Lead Architect',
        linkedContextLabel: 'APR-2026-014 · Kitchen & Dining',
        unreadCount: 1,
        updatedAt: '2026-12-13 10:15',
        messages: [
          {
            id: 'MSG-01',
            senderName: 'Elena Vance, AIA',
            senderRole: 'Lead Architect',
            isCustomer: false,
            timestamp: '2026-12-11 14:25',
            body: 'Hello Marcus and Claire — we uploaded the revised Open Kitchen plan removing the partition wall and extending the quartzite island to 3,600 mm. Let us know if the barstool clearance feels generous enough.',
            attachments: [{ id: 'ATT-1', name: 'A-101_Open_Kitchen_Study.pdf', sizeLabel: '1.8 MB' }],
            read: true,
          },
          {
            id: 'MSG-02',
            senderName: 'Marcus Bennett',
            senderRole: 'Owner',
            isCustomer: true,
            timestamp: '2026-12-12 08:40',
            body: 'We walked the chalk outline on site — the 3,600 mm span looks ideal. Could you confirm where the pop-up outlet will sit on the island?',
            attachments: [],
            read: true,
          },
          {
            id: 'MSG-03',
            senderName: 'Elena Vance, AIA',
            senderRole: 'Lead Architect',
            isCustomer: false,
            timestamp: '2026-12-13 10:15',
            body: 'Confirmed: we placed a flush brushed-brass receptacle inside the south overhang apron so the stone surface remains uninterrupted. Ready for your sign-off in Approvals Center.',
            attachments: [],
            read: false,
          },
        ],
      },
      {
        id: 'THR-02',
        subject: 'Level 01 Glazing Frame Delivery & Inspection',
        participantName: 'David Kim, PE',
        participantRole: 'Assigned Project Manager',
        linkedContextLabel: 'Milestone M-03 · Level 01',
        unreadCount: 0,
        updatedAt: '2026-12-10 17:05',
        messages: [
          {
            id: 'MSG-04',
            senderName: 'David Kim, PE',
            senderRole: 'Project Manager',
            isCustomer: false,
            timestamp: '2026-12-10 17:05',
            body: 'Good news: the anodized bronze curtain-wall mullions passed factory inspection and arrive on site December 19. Weather seal installation begins immediately after.',
            attachments: [],
            read: true,
          },
        ],
      },
    ],
    siteUpdates: [
      {
        id: 'SU-01',
        date: '2026-12-13',
        title: 'Level 01 Structural Top-Out Verified & Limestone Sample Wall Approved',
        floorId: 'FL-1',
        floorName: 'Level 01 · Main Living Pavilion',
        stage: 'Structure & Envelope',
        verifiedByPm: true,
        authorName: 'David Kim, PE',
        authorTitle: 'Assigned Project Manager',
        observations:
          'All Level 01 steel columns and Great Room girders passed torque and plumb verification. The full-scale limestone mock-up panel cured cleanly with tight 3 mm shadow joints.',
        completedWork: [
          'Completed Level 01 structural bolt torque audit',
          'Mounted main electrical distribution backbox in utility vestibule',
          'Installed HVAC linear plenum trunk along Great Room north beam',
        ],
        upcomingWork: [
          'Receive bronze curtain-wall frames on December 19',
          'Complete kitchen island floor conduit once APR-2026-014 is approved',
          'Begin Level 02 interior partition framing',
        ],
        inspectionSummary: 'Independent structural inspection passed with zero deficiencies (Report IR-019).',
        announcement: 'Client site walkthrough window open Friday 10:00 AM – 12:00 PM with safety escort.',
        photoIds: ['PHO-01', 'PHO-03'],
        customerComments: [
          {
            id: 'SUC-01',
            authorName: 'Claire Bennett',
            timestamp: '2026-12-13 13:20',
            body: 'Thank you David — the limestone shadow joints look crisp. We plan to join Friday morning walkthrough.',
          },
        ],
      },
      {
        id: 'SU-02',
        date: '2026-12-06',
        title: 'Level 02 Deck Pour & Material Lighting Mockup',
        floorId: 'FL-2',
        floorName: 'Level 02 · Primary Suite & Guest Wing',
        stage: 'Structure',
        verifiedByPm: true,
        authorName: 'David Kim, PE',
        authorTitle: 'Assigned Project Manager',
        observations:
          'Level 02 composite topping slab placed smoothly. Interior team completed a dusk lighting test with travertine and smoked oak boards.',
        completedWork: [
          'Level 02 topping slab pour and moisture blanket curing',
          'Primary suite balcony scupper drains pressure tested',
        ],
        upcomingWork: [
          'Strip temporary shoring after 7-day cylinder break test',
          'Begin roof canopy outrigger alignment',
        ],
        photoIds: ['PHO-04', 'PHO-02'],
        customerComments: [],
      },
    ],
    defects: [
      {
        id: 'DEF-101',
        ticketCode: 'SNAG-2026-002',
        floorId: 'FL-1',
        roomIdOrName: 'Entry Vestibule',
        componentName: 'Limestone Sample Wall Panel',
        category: 'Paint / Wall Finish',
        priority: 'Standard',
        description:
          'Hairline mortar haze observed along the lower-right corner of the vestibule sample wall joint.',
        attachments: [],
        submittedAt: '2026-12-08',
        submittedBy: 'Claire Bennett',
        status: 'Resolved',
        assignedTeam: 'Masonry Finishing Crew',
        expectedResponseDate: '2026-12-14',
        resolutionNotes:
          'Stone mason acid-free poultice cleaned the joint and re-sealed the corner on Dec 11. Ready for owner confirmation.',
        timeline: [
          { status: 'Submitted', date: '2026-12-08', note: 'Logged by client after site visit.' },
          { status: 'Scheduled for Inspection', date: '2026-12-09', note: 'Assigned to masonry foreman.' },
          { status: 'Resolved', date: '2026-12-11', note: 'Joint cleaned and verified by PM.' },
        ],
      },
    ],
    handoverChecklist: [
      {
        id: 'HND-01',
        label: 'Final Approved As-Built Architectural & Structural Drawings Issued',
        category: 'Drawings',
        mandatory: true,
        confirmed: true,
        verifiedBy: 'Elena Vance, AIA',
        verifiedDate: '2026-12-11',
        linkedDocId: 'DOC-ARCH-01',
      },
      {
        id: 'HND-02',
        label: 'MEP As-Built Layouts & Circuit Directory Verified',
        category: 'Drawings',
        mandatory: true,
        confirmed: false,
        linkedDocId: 'DOC-MEP-01',
      },
      {
        id: 'HND-03',
        label: 'Equipment Manuals & Manufacturer Warranties Registered',
        category: 'Manuals & Warranties',
        mandatory: true,
        confirmed: false,
        linkedDocId: 'DOC-HND-01',
      },
      {
        id: 'HND-04',
        label: 'Occupancy & Final Building Inspection Certificates Uploaded',
        category: 'Certificates',
        mandatory: true,
        confirmed: false,
      },
      {
        id: 'HND-05',
        label: 'All Reported Defects & Snag Items Customer Confirmed',
        category: 'Snagging',
        mandatory: true,
        confirmed: false,
      },
      {
        id: 'HND-06',
        label: 'Maintenance Care Schedule (Stone, Timber, Glazing) Delivered',
        category: 'Manuals & Warranties',
        mandatory: false,
        confirmed: true,
        verifiedBy: 'Sofia Lindqvist',
        verifiedDate: '2026-12-10',
        linkedDocId: 'DOC-SPEC-01',
      },
    ],
    handoverAcknowledgement: {
      acknowledged: false,
    },
    notifications: [
      {
        id: 'CN-01',
        title: 'Approval Needed: Open Kitchen Island Expansion',
        detail: 'Elena Vance submitted REV 04.2 kitchen layout comparison (Due Dec 20).',
        category: 'Approval',
        timestamp: '2026-12-11',
        targetSection: 'approvals',
        read: false,
      },
      {
        id: 'CN-02',
        title: 'New Verified Site Update Published',
        detail: 'Level 01 Structural Top-Out verified with zero inspection defects.',
        category: 'Site Update',
        timestamp: '2026-12-13',
        targetSection: 'site-updates',
        read: false,
      },
      {
        id: 'CN-03',
        title: 'Milestone Invoice INV-2026-318 Due Dec 28',
        detail: 'Structural Steel Frame & Glazing Milestone draw issued.',
        category: 'Invoice',
        timestamp: '2026-12-12',
        targetSection: 'budget-payments',
        read: false,
      },
      {
        id: 'CN-04',
        title: 'Snag Item SNAG-2026-002 Marked Resolved',
        detail: 'Please review masonry resolution notes and confirm closure.',
        category: 'Defect',
        timestamp: '2026-12-11',
        targetSection: 'defects',
        read: true,
      },
    ],
    preferences: {
      phone: '+1 (480) 555-0118',
      preferredContactMethod: 'Portal & Email',
      notifyApprovals: true,
      notifySiteUpdates: true,
      notifyInvoices: true,
      notifyMessages: true,
      language: 'English (US)',
      largeText: false,
      highContrast: false,
      lastPasswordUpdated: '2026-11-04',
    },
  };
}

interface CustomerPortalStore {
  byProject: Record<string, ProjectCustomerPortalState>;
  ensureProjectPortal: (params: {
    projectId: string;
    projectName: string;
    location: string;
    revision: string;
    isDemoMode?: boolean;
  }) => ProjectCustomerPortalState;

  toggleDemoMode: (projectId: string, isDemoMode: boolean) => void;

  submitMaterialPreference: (
    projectId: string,
    optionId: string,
    note: string,
    actorName: string
  ) => void;

  recordApprovalDecision: (params: {
    projectId: string;
    approvalId: string;
    decision: 'Approved' | 'Rejected' | 'Clarification Required' | 'Withdrawn';
    actorName: string;
    actorRole: string;
    note: string;
    verificationRef: string;
  }) => void;

  addChangeRequest: (
    projectId: string,
    cr: Omit<CustomerChangeRequest, 'id' | 'requestCode' | 'submittedAt' | 'status'>
  ) => CustomerChangeRequest;

  addMessageReply: (
    projectId: string,
    threadId: string,
    senderName: string,
    body: string,
    attachmentName?: string
  ) => void;

  createMessageThread: (params: {
    projectId: string;
    subject: string;
    participantName: string;
    participantRole: string;
    linkedContextLabel?: string;
    senderName: string;
    body: string;
  }) => void;

  markThreadRead: (projectId: string, threadId: string) => void;

  addSiteUpdateComment: (
    projectId: string,
    siteUpdateId: string,
    authorName: string,
    body: string
  ) => void;

  createDefectTicket: (
    projectId: string,
    ticket: Omit<
      DefectTicketRecord,
      'id' | 'ticketCode' | 'submittedAt' | 'status' | 'assignedTeam' | 'expectedResponseDate' | 'timeline'
    >
  ) => DefectTicketRecord;

  updateDefectStatusByCustomer: (
    projectId: string,
    defectId: string,
    nextStatus: Extract<DefectStatus, 'Customer Confirmed' | 'Closed' | 'Work in Progress'>,
    note: string
  ) => void;

  toggleHandoverChecklistItem: (
    projectId: string,
    itemId: string,
    confirmed: boolean,
    actorName: string
  ) => void;

  acknowledgeFinalHandover: (params: {
    projectId: string;
    actorName: string;
    verificationRef: string;
    keysReceivedCount: number;
    notes: string;
  }) => void;

  inviteCoOwner: (
    projectId: string,
    member: Omit<CoOwnerMember, 'id' | 'invitedAt' | 'status'>
  ) => void;

  removeCoOwner: (projectId: string, memberId: string) => void;

  updatePreferences: (
    projectId: string,
    patch: Partial<CustomerPreferenceSettings>
  ) => void;

  markNotificationRead: (projectId: string, notifId: string) => void;
  markAllNotificationsRead: (projectId: string) => void;
}

export const useCustomerPortalStore = create<CustomerPortalStore>((set, get) => {
  const commit = (
    projectId: string,
    updater: (prev: ProjectCustomerPortalState) => ProjectCustomerPortalState
  ) => {
    const current = get().byProject[projectId];
    if (!current) return;
    const next = updater(current);
    savePersisted(projectId, next);
    set((s) => ({
      byProject: {
        ...s.byProject,
        [projectId]: next,
      },
    }));
  };

  return {
    byProject: {},

    ensureProjectPortal: (params) => {
      const existing = get().byProject[params.projectId];
      if (existing) return existing;
      const persisted = loadPersisted(params.projectId);
      const state =
        persisted ||
        createInitialCustomerPortalState({
          projectId: params.projectId,
          projectName: params.projectName,
          location: params.location,
          revision: params.revision,
          isDemoMode: params.isDemoMode ?? true,
        });
      savePersisted(params.projectId, state);
      set((s) => ({
        byProject: {
          ...s.byProject,
          [params.projectId]: state,
        },
      }));
      return state;
    },

    toggleDemoMode: (projectId, isDemoMode) => {
      commit(projectId, (prev) => ({ ...prev, isDemoMode }));
    },

    submitMaterialPreference: (projectId, optionId, note, actorName) => {
      const today = new Date().toISOString().slice(0, 10);
      const timeLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      commit(projectId, (prev) => {
        const option = prev.materialSelections.find((m) => m.id === optionId);
        if (!option) return prev;
        const newApproval: CustomerApprovalItem = {
          id: uid('APR'),
          requestCode: `SEL-${new Date().getFullYear()}-${String(prev.approvals.length + 16).padStart(3, '0')}`,
          title: `Material Preference: ${option.name}`,
          category: 'Material & Finish Selection',
          submittedDate: today,
          revisionNumber: 'CLIENT-PREF',
          submittedBy: actorName,
          description: `Client requested review to adopt ${option.name} (${option.brand}, ${option.finish}) for ${option.roomNames.join(', ')}. Requires architect & QS sign-off before updating the BIM specification.`,
          supportingDocumentIds: ['DOC-INT-02'],
          previousSummary: `Current baseline in ${option.category}`,
          proposedSummary: `${option.name} · ${option.finish}`,
          costImpactAmount: option.priceDifferenceAmount,
          scheduleImpactDays: option.scheduleImpactDays,
          deadlineDate: today,
          status: 'Submitted',
          linkedRoomName: option.roomNames[0],
          auditHistory: [
            {
              id: uid('AUD'),
              action: 'Submitted',
              actorName,
              actorRole: 'Client Preference',
              revisionLabel: 'CLIENT-PREF',
              timestamp: timeLabel,
              note: note || 'Submitted from Design & Material Selection Center.',
              verificationRef: uid('REF'),
            },
          ],
        };
        return {
          ...prev,
          materialSelections: prev.materialSelections.map((m) =>
            m.id === optionId
              ? {
                  ...m,
                  approvalStatus: 'Preference Submitted',
                  submittedPreferenceNote: note,
                  submittedAt: today,
                }
              : m
          ),
          approvals: [newApproval, ...prev.approvals],
          notifications: [
            {
              id: uid('CN'),
              title: `Preference Sent for Studio Review`,
              detail: `${option.name} queued for architectural & cost review (BIM model unchanged until approved).`,
              category: 'Approval',
              timestamp: today,
              targetSection: 'approvals',
              read: false,
            },
            ...prev.notifications,
          ],
        };
      });
    },

    recordApprovalDecision: ({
      projectId,
      approvalId,
      decision,
      actorName,
      actorRole,
      note,
      verificationRef,
    }) => {
      const timeLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const today = timeLabel.slice(0, 10);
      commit(projectId, (prev) => {
        const target = prev.approvals.find((a) => a.id === approvalId);
        if (!target) return prev;
        const actionLabel =
          decision === 'Approved'
            ? 'Approved'
            : decision === 'Rejected'
            ? 'Rejected'
            : decision === 'Withdrawn'
            ? 'Withdrawn'
            : 'Clarification Requested';

        const updatedApprovals = prev.approvals.map((a) =>
          a.id === approvalId
            ? {
                ...a,
                status: decision,
                auditHistory: [
                  ...a.auditHistory,
                  {
                    id: uid('AUD'),
                    action: actionLabel as CustomerApprovalItem['auditHistory'][number]['action'],
                    actorName,
                    actorRole,
                    revisionLabel: a.revisionNumber,
                    timestamp: timeLabel,
                    note: note || `Client marked as ${decision}.`,
                    verificationRef,
                  },
                ],
              }
            : a
        );

        const approvedVars = updatedApprovals
          .filter((a) => a.status === 'Approved')
          .reduce((sum, a) => sum + a.costImpactAmount, 0);

        return {
          ...prev,
          approvals: updatedApprovals,
          budget: {
            ...prev.budget,
            approvedVariationsTotal: approvedVars,
            revisedContractValue: prev.budget.originalContractValue + approvedVars,
            remainingBalance: Math.max(
              0,
              prev.budget.originalContractValue + approvedVars - prev.budget.paidToDate
            ),
            lastVerifiedAt: today,
          },
          notifications: [
            {
              id: uid('CN'),
              title: `${target.requestCode} ${decision}`,
              detail: `Recorded by ${actorName} (${verificationRef})`,
              category: 'Approval',
              timestamp: today,
              targetSection: 'approvals',
              read: false,
            },
            ...prev.notifications,
          ],
        };
      });
    },

    addChangeRequest: (projectId, payload) => {
      const today = new Date().toISOString().slice(0, 10);
      const current = get().byProject[projectId];
      const nextNum = (current?.changeRequests.length || 0) + 5;
      const created: CustomerChangeRequest = {
        ...payload,
        id: uid('CCR'),
        requestCode: `CCR-${new Date().getFullYear()}-${String(nextNum).padStart(3, '0')}`,
        submittedAt: today,
        status: 'Under Technical Review',
      };
      commit(projectId, (prev) => ({
        ...prev,
        changeRequests: [created, ...prev.changeRequests],
        notifications: [
          {
            id: uid('CN'),
            title: `Change Request ${created.requestCode} Logged`,
            detail: `${created.roomOrComponentName} · Submitted for technical & cost feasibility review.`,
            category: 'Approval',
            timestamp: today,
            targetSection: 'change-requests',
            read: false,
          },
          ...prev.notifications,
        ],
      }));
      return created;
    },

    addMessageReply: (projectId, threadId, senderName, body, attachmentName) => {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      commit(projectId, (prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                updatedAt: stamp,
                messages: [
                  ...t.messages,
                  {
                    id: uid('MSG'),
                    senderName,
                    senderRole: 'Owner',
                    isCustomer: true,
                    timestamp: stamp,
                    body,
                    attachments: attachmentName
                      ? [{ id: uid('ATT'), name: attachmentName, sizeLabel: 'Attached' }]
                      : [],
                    read: true,
                  },
                ],
              }
            : t
        ),
      }));
    },

    createMessageThread: ({
      projectId,
      subject,
      participantName,
      participantRole,
      linkedContextLabel,
      senderName,
      body,
    }) => {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const threadId = uid('THR');
      commit(projectId, (prev) => ({
        ...prev,
        threads: [
          {
            id: threadId,
            subject,
            participantName,
            participantRole,
            linkedContextLabel,
            unreadCount: 0,
            updatedAt: stamp,
            messages: [
              {
                id: uid('MSG'),
                senderName,
                senderRole: 'Owner',
                isCustomer: true,
                timestamp: stamp,
                body,
                attachments: [],
                read: true,
              },
            ],
          },
          ...prev.threads,
        ],
      }));
    },

    markThreadRead: (projectId, threadId) => {
      commit(projectId, (prev) => ({
        ...prev,
        threads: prev.threads.map((t) =>
          t.id === threadId
            ? {
                ...t,
                unreadCount: 0,
                messages: t.messages.map((m) => ({ ...m, read: true })),
              }
            : t
        ),
      }));
    },

    addSiteUpdateComment: (projectId, siteUpdateId, authorName, body) => {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      commit(projectId, (prev) => ({
        ...prev,
        siteUpdates: prev.siteUpdates.map((su) =>
          su.id === siteUpdateId
            ? {
                ...su,
                customerComments: [
                  ...su.customerComments,
                  {
                    id: uid('SUC'),
                    authorName,
                    timestamp: stamp,
                    body,
                  },
                ],
              }
            : su
        ),
      }));
    },

    createDefectTicket: (projectId, payload) => {
      const today = new Date().toISOString().slice(0, 10);
      const due = new Date(Date.now() + (payload.priority === 'Urgent' ? 2 : 5) * 86400000)
        .toISOString()
        .slice(0, 10);
      const current = get().byProject[projectId];
      const codeNum = (current?.defects.length || 0) + 3;
      const ticket: DefectTicketRecord = {
        ...payload,
        id: uid('DEF'),
        ticketCode: `SNAG-${new Date().getFullYear()}-${String(codeNum).padStart(3, '0')}`,
        submittedAt: today,
        status: 'Submitted',
        assignedTeam:
          payload.category.includes('Plumbing')
            ? 'MEP Plumbing Team'
            : payload.category.includes('Electrical')
            ? 'MEP Electrical Team'
            : payload.category.includes('HVAC')
            ? 'HVAC Commissioning Team'
            : 'Site Quality & Finishing Crew',
        expectedResponseDate: due,
        timeline: [
          {
            status: 'Submitted',
            date: today,
            note: `Logged by ${payload.submittedBy} (${payload.priority} priority).`,
          },
        ],
      };
      commit(projectId, (prev) => ({
        ...prev,
        defects: [ticket, ...prev.defects],
        notifications: [
          {
            id: uid('CN'),
            title: `Defect ${ticket.ticketCode} Submitted`,
            detail: `${ticket.roomIdOrName} · Assigned to ${ticket.assignedTeam}`,
            category: 'Defect',
            timestamp: today,
            targetSection: 'defects',
            read: false,
          },
          ...prev.notifications,
        ],
      }));
      return ticket;
    },

    updateDefectStatusByCustomer: (projectId, defectId, nextStatus, note) => {
      const today = new Date().toISOString().slice(0, 10);
      commit(projectId, (prev) => ({
        ...prev,
        defects: prev.defects.map((d) =>
          d.id === defectId
            ? {
                ...d,
                status: nextStatus,
                disputeNote: nextStatus === 'Work in Progress' ? note : d.disputeNote,
                timeline: [
                  ...d.timeline,
                  {
                    status: nextStatus,
                    date: today,
                    note:
                      note ||
                      (nextStatus === 'Customer Confirmed'
                        ? 'Owner confirmed resolution.'
                        : nextStatus === 'Closed'
                        ? 'Defect closed.'
                        : 'Owner requested follow-up inspection.'),
                  },
                ],
              }
            : d
        ),
      }));
    },

    toggleHandoverChecklistItem: (projectId, itemId, confirmed, actorName) => {
      const today = new Date().toISOString().slice(0, 10);
      commit(projectId, (prev) => ({
        ...prev,
        handoverChecklist: prev.handoverChecklist.map((item) =>
          item.id === itemId
            ? {
                ...item,
                confirmed,
                verifiedBy: confirmed ? actorName : undefined,
                verifiedDate: confirmed ? today : undefined,
              }
            : item
        ),
      }));
    },

    acknowledgeFinalHandover: ({
      projectId,
      actorName,
      verificationRef,
      keysReceivedCount,
      notes,
    }) => {
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const today = now.slice(0, 10);
      commit(projectId, (prev) => ({
        ...prev,
        handoverAcknowledgement: {
          acknowledged: true,
          acknowledgedBy: actorName,
          acknowledgedAt: now,
          verificationRef,
          keysReceivedCount,
          notes,
        },
        notifications: [
          {
            id: uid('CN'),
            title: 'Final Handover Acknowledged',
            detail: `Signed off by ${actorName} · Ref ${verificationRef}`,
            category: 'Handover',
            timestamp: today,
            targetSection: 'handover',
            read: false,
          },
          ...prev.notifications,
        ],
      }));
    },

    inviteCoOwner: (projectId, member) => {
      const today = new Date().toISOString().slice(0, 10);
      commit(projectId, (prev) => ({
        ...prev,
        coOwners: [
          ...prev.coOwners,
          {
            ...member,
            id: uid('OWN'),
            invitedAt: today,
            status: 'Pending Invite',
          },
        ],
      }));
    },

    removeCoOwner: (projectId, memberId) => {
      commit(projectId, (prev) => ({
        ...prev,
        coOwners: prev.coOwners.filter((m) => m.id !== memberId || m.relationship === 'Primary Owner'),
      }));
    },

    updatePreferences: (projectId, patch) => {
      commit(projectId, (prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          ...patch,
        },
      }));
    },

    markNotificationRead: (projectId, notifId) => {
      commit(projectId, (prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notifId ? { ...n, read: true } : n
        ),
      }));
    },

    markAllNotificationsRead: (projectId) => {
      commit(projectId, (prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      }));
    },
  };
});

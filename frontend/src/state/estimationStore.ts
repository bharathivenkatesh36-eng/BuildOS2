import { create } from 'zustand';
import {
  DEFAULT_COST_PLAN_CONFIG,
} from '../engines/costing/costEngine';
import { createSeedEquipmentRates } from '../engines/costing/equipmentCost';
import { createSeedLabourRates } from '../engines/costing/labourCost';
import {
  createSeedMaterialRateDatabase,
  createSeedSupplierQuotations,
  DEFAULT_MATERIAL_WASTAGE_RULES,
} from '../engines/costing/materialCost';
import { createSeedRateAnalyses, recalculateRateAnalysis } from '../engines/costing/rateAnalysis';
import {
  findRegionalProfile,
  REGIONAL_COST_PROFILES,
} from '../engines/costing/regionalAdjustment';
import { roundQty } from '../engines/quantity/measurementRules';
import type {
  ActualExpenseRecord,
  BoqLineItem,
  CostPlanConfig,
  CurrencyCode,
  DrawingMeasurementAnnotation,
  DrawingTakeoffSheet,
  EquipmentCategory,
  EquipmentRateConfig,
  EstimationWorkspaceTab,
  LabourRateConfig,
  LabourTrade,
  MaterialRateRecord,
  MaterialWastageRule,
  MeasurementRuleDefinition,
  ProjectEstimationSetup,
  RateAnalysisBreakdown,
  RateScheduleId,
  SiteLandscapeInput,
  SupplierQuotation,
} from '../types/estimation';

export interface ProjectEstimationState {
  setup: ProjectEstimationSetup;
  regionalProfileId: string;
  customRules: Partial<Record<string, Partial<MeasurementRuleDefinition>>>;
  siteInput: SiteLandscapeInput;
  drawingSheets: DrawingTakeoffSheet[];
  rateDb: MaterialRateRecord[];
  supplierQuotations: SupplierQuotation[];
  rateAnalyses: RateAnalysisBreakdown[];
  labourRates: LabourRateConfig[];
  equipmentRates: EquipmentRateConfig[];
  wastageRules: MaterialWastageRule[];
  stockByBoqId: Record<string, number>;
  costConfig: CostPlanConfig;
  customBoqItems: BoqLineItem[];
  boqRateOverrides: Record<string, { rate: number | null; notes?: string }>;
  deletedBoqIds: string[];
  verifiedQuantityIds: Record<string, boolean>;
  actualExpenses: ActualExpenseRecord[];
  proposedOptToCrId: Record<string, string>;
}

const STORAGE_PREFIX = 'buildos_estimation_state_v1_';

function loadPersistedProjectState(projectId: string): ProjectEstimationState | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${projectId}`);
    return raw ? (JSON.parse(raw) as ProjectEstimationState) : null;
  } catch {
    return null;
  }
}

function persistProjectState(projectId: string, state: ProjectEstimationState) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${projectId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function createInitialProjectEstimationState(params: {
  projectId: string;
  projectName: string;
  location: string;
  builtUpAreaSqM: number;
  floorsCount: number;
}): ProjectEstimationState {
  const isIndiaDefault = /bengaluru|bangalore|india|delhi|mumbai|karnataka/i.test(params.location);
  const isZurich = /zurich|ch/i.test(params.location);
  const regional = isZurich
    ? REGIONAL_COST_PROFILES.find((r) => r.id === 'CH-ZH-ZUR')!
    : isIndiaDefault
    ? REGIONAL_COST_PROFILES.find((r) => r.id === 'IN-KA-BLR')!
    : REGIONAL_COST_PROFILES.find((r) => r.id === 'IN-KA-BLR')!; // Default Indian QS benchmark with one-click regional switch

  const currency: CurrencyCode = isZurich ? 'CHF' : 'INR';
  const scheduleId: RateScheduleId = isZurich ? 'PROJECT-CUSTOM' : 'KPWD-SR-2024';

  const setup: ProjectEstimationSetup = {
    projectId: params.projectId,
    projectName: params.projectName,
    country: regional.country,
    state: regional.state,
    city: regional.city,
    district: regional.district,
    siteAddress: params.location || `${regional.city}, ${regional.state}`,
    projectType: 'Architectural & Structural New Build',
    buildingCategory: 'Residential',
    floorsCount: Math.max(1, params.floorsCount),
    builtUpAreaSqM: roundQty(Math.max(40, params.builtUpAreaSqM), 1),
    constructionStage: 'Detailed Engineering',
    startDate: '2026-12-20',
    expectedCompletionDate: '2027-11-30',
    currency,
    unitSystem: 'SI-Metric',
    measurementStandard: 'IS-1200',
    rateSchedule: scheduleId,
    estimateDate: '2026-12-15',
    isDemoMode: params.projectId.startsWith('PRJ-'),
    approvedBudgetBase: currency === 'INR' ? 1_45_00_000 : 485_000,
  };

  const fx = (inr: number, usd: number) =>
    currency === 'INR' ? inr : roundQty(usd * 0.88, 0);

  const initialExpenses: ActualExpenseRecord[] = [
    {
      id: 'EXP-01',
      date: '2026-12-02',
      recordType: 'Purchase Order',
      status: 'Committed',
      referenceNo: 'PO/26-27/104',
      vendorOrPayee: 'Deccan BuildMart & Infra Supplies',
      floorId: 'fl-1',
      discipline: 'Structural',
      workPackage: 'Substructure Concrete & Rebar',
      boqItemCode: 'STR-RC-01',
      committedAmount: fx(14_20_000, 38500),
      paidAmount: fx(6_80_000, 18000),
      materialPriceVariance: fx(28_000, 820),
      labourVariance: 0,
      notes: 'Includes initial Fe500D steel lot & footing RMC dispatch',
    },
    {
      id: 'EXP-02',
      date: '2026-12-09',
      recordType: 'Contractor Bill',
      status: 'Paid',
      referenceNo: 'RA-BILL-01',
      vendorOrPayee: 'Vance Civil & Frame Contractors',
      floorId: 'fl-1',
      discipline: 'Structural',
      workPackage: 'Excavation & Footing Shuttering',
      boqItemCode: 'STR-EX-01',
      committedAmount: fx(4_60_000, 14200),
      paidAmount: fx(4_60_000, 14200),
      materialPriceVariance: 0,
      labourVariance: fx(18_500, 480),
      notes: 'Certified first interim payment certificate',
    },
  ];

  const defaultDrawingSheet: DrawingTakeoffSheet = {
    id: 'DRW-SHT-A101',
    name: 'A-101 · Ground Floor Architectural & Site Plan',
    fileName: 'A101_Ground_Pavilion_Plan.pdf',
    discipline: 'Architecture',
    pageLabel: 'Sheet 1 of 4',
    canvasWidth: 800,
    canvasHeight: 500,
    calibrated: true,
    calibrationUnit: 'm',
    pixelsPerUnit: 40, // 40 px = 1 m
    calibrationDistanceDisplay: '10.00 m = 400 px',
    ocrExtractedNotes: [
      'OCR Detected Dimension: 14,800 mm × 9,600 mm main pavilion footprint (Confirmed)',
      'OCR Note: External compound wall 48.0 m along North & West boundary',
    ],
    annotations: [
      {
        id: 'ANN-DEMO-1',
        drawingId: 'DRW-SHT-A101',
        kind: 'area',
        label: 'Entrance Courtyard Granite Paving',
        pointsPx: [
          { x: 120, y: 80 },
          { x: 360, y: 80 },
          { x: 360, y: 200 },
          { x: 120, y: 200 },
        ],
        measuredValue: 18.0,
        unit: 'm²',
        linkedBoqSection: '20. External Works',
        confirmed: true,
        createdAt: '2026-12-14T10:30:00Z',
      },
    ],
  };

  return {
    setup,
    regionalProfileId: regional.id,
    customRules: {},
    siteInput: {
      siteExcavationM3: 0,
      backfillM3: 0,
      pavingAreaSqM: 42,
      drivewayAreaSqM: 28,
      boundaryWallLengthM: 36,
      boundaryWallHeightM: 2.1,
      landscapingAreaSqM: 64,
      stormDrainLengthM: 24,
      retainingWallLengthM: 0,
      externalLightingCount: 8,
      poolVolumeM3: 0,
      outdoorStructureAreaSqM: 0,
      verifiedByQS: true,
    },
    drawingSheets: [defaultDrawingSheet],
    rateDb: createSeedMaterialRateDatabase(currency, `${regional.city}, ${regional.state}`, scheduleId),
    supplierQuotations: createSeedSupplierQuotations(currency),
    rateAnalyses: createSeedRateAnalyses(currency),
    labourRates: createSeedLabourRates(currency),
    equipmentRates: createSeedEquipmentRates(currency),
    wastageRules: DEFAULT_MATERIAL_WASTAGE_RULES,
    stockByBoqId: {},
    costConfig: DEFAULT_COST_PLAN_CONFIG,
    customBoqItems: [],
    boqRateOverrides: {},
    deletedBoqIds: [],
    verifiedQuantityIds: {},
    actualExpenses: initialExpenses,
    proposedOptToCrId: {},
  };
}

interface EstimationStore {
  activeTab: EstimationWorkspaceTab;
  selectedBimElementId: string | null;
  byProject: Record<string, ProjectEstimationState>;

  setActiveTab: (tab: EstimationWorkspaceTab) => void;
  setSelectedBimElementId: (id: string | null) => void;

  ensureProjectEstimation: (params: {
    projectId: string;
    projectName: string;
    location: string;
    builtUpAreaSqM: number;
    floorsCount: number;
  }) => ProjectEstimationState;
  hydrateEstimationFromCloud: (
    projectId: string,
    cloudPatch: {
      currency?: string;
      regionalProfileId?: string;
      approvedBudgetBase?: number;
      boqRateOverrides?: Record<string, { rate: number | null; notes?: string }>;
      customBoqItems?: BoqLineItem[];
      deletedBoqIds?: string[];
      costConfig?: Partial<CostPlanConfig>;
    }
  ) => void;

  updateSetup: (projectId: string, patch: Partial<ProjectEstimationSetup>) => void;
  applyRegionalScheduleProfile: (projectId: string, profileId: string, resetRatesToSchedule?: boolean) => void;
  updateCostConfig: (projectId: string, patch: Partial<CostPlanConfig>) => void;
  updateSiteInput: (projectId: string, patch: Partial<SiteLandscapeInput>) => void;
  toggleVerifyQuantity: (projectId: string, qtyId: string, verified: boolean) => void;

  // BOQ CRUD
  addCustomBoqItem: (projectId: string, item: Omit<BoqLineItem, 'id' | 'itemNumber' | 'amount'>) => void;
  importBoqItems: (projectId: string, items: BoqLineItem[]) => void;
  updateBoqOverride: (projectId: string, boqId: string, rate: number | null, notes?: string) => void;
  updateCustomBoqItem: (projectId: string, boqId: string, patch: Partial<BoqLineItem>) => void;
  duplicateBoqItem: (projectId: string, source: BoqLineItem) => void;
  deleteBoqItem: (projectId: string, boqId: string) => void;
  reorderCustomBoqItem: (projectId: string, boqId: string, dir: 'up' | 'down') => void;

  // Material Rate Database & Quotations
  upsertMaterialRate: (projectId: string, rate: MaterialRateRecord) => void;
  addSupplierQuotation: (projectId: string, quote: SupplierQuotation) => void;
  applyQuotationRatesToDatabase: (projectId: string, quotationId: string) => number;

  // Rate Analysis
  updateRateAnalysisMode: (
    projectId: string,
    raId: string,
    mode: RateAnalysisBreakdown['mode']
  ) => void;
  updateRateAnalysisMargins: (
    projectId: string,
    raId: string,
    overheadsPct: number,
    profitPct: number
  ) => void;
  updateRateAnalysisResource: (
    projectId: string,
    raId: string,
    resourceId: string,
    patch: Partial<{ netCoefficient: number; wastagePct: number; unitRate: number }>
  ) => void;

  // Labour, Equipment & Wastage
  updateLabourConfig: (
    projectId: string,
    trade: LabourTrade,
    patch: Partial<LabourRateConfig>
  ) => void;
  updateEquipmentConfig: (
    projectId: string,
    category: EquipmentCategory,
    patch: Partial<EquipmentRateConfig>
  ) => void;
  updateWastageRule: (
    projectId: string,
    materialKey: string,
    overridePct: number | undefined
  ) => void;
  updateStockQty: (projectId: string, boqId: string, qty: number) => void;

  // Drawing Takeoff
  addDrawingSheet: (projectId: string, sheet: DrawingTakeoffSheet) => void;
  calibrateDrawingSheet: (
    projectId: string,
    sheetId: string,
    pixelsPerUnit: number,
    unit: 'm' | 'mm' | 'ft',
    displayLabel: string
  ) => void;
  addDrawingAnnotation: (
    projectId: string,
    sheetId: string,
    ann: DrawingMeasurementAnnotation
  ) => void;
  confirmDrawingAnnotation: (projectId: string, sheetId: string, annId: string, confirmed: boolean) => void;
  deleteDrawingAnnotation: (projectId: string, sheetId: string, annId: string) => void;

  // Optimization & Actuals
  markOptimizationProposed: (projectId: string, optId: string, crId: string) => void;
  addActualExpense: (projectId: string, expense: Omit<ActualExpenseRecord, 'id'>) => void;
  deleteActualExpense: (projectId: string, expenseId: string) => void;
}

export const useEstimationStore = create<EstimationStore>((set, get) => {
  const commitProject = (
    projectId: string,
    updater: (prev: ProjectEstimationState) => ProjectEstimationState
  ) => {
    const prevState = get().byProject[projectId];
    if (!prevState) return;
    const next = updater(prevState);
    set((s) => ({
      byProject: { ...s.byProject, [projectId]: next },
    }));
    persistProjectState(projectId, next);
  };

  return {
    activeTab: 'overview',
    selectedBimElementId: 'W-104',
    byProject: {},

    setActiveTab: (tab) => set({ activeTab: tab }),
    setSelectedBimElementId: (id) => set({ selectedBimElementId: id }),

    ensureProjectEstimation: (params) => {
      const existing = get().byProject[params.projectId];
      if (existing) return existing;
      const loaded = loadPersistedProjectState(params.projectId);
      const initial = loaded || createInitialProjectEstimationState(params);
      set((s) => ({
        byProject: { ...s.byProject, [params.projectId]: initial },
      }));
      persistProjectState(params.projectId, initial);
      return initial;
    },

    hydrateEstimationFromCloud: (projectId, cloudPatch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        regionalProfileId: cloudPatch.regionalProfileId || prev.regionalProfileId,
        setup: {
          ...prev.setup,
          ...(cloudPatch.currency ? { currency: cloudPatch.currency as CurrencyCode } : {}),
          ...(typeof cloudPatch.approvedBudgetBase === 'number'
            ? { approvedBudgetBase: cloudPatch.approvedBudgetBase }
            : {}),
        },
        boqRateOverrides: {
          ...prev.boqRateOverrides,
          ...(cloudPatch.boqRateOverrides || {}),
        },
        customBoqItems:
          cloudPatch.customBoqItems && cloudPatch.customBoqItems.length > 0
            ? cloudPatch.customBoqItems
            : prev.customBoqItems,
        deletedBoqIds:
          cloudPatch.deletedBoqIds && cloudPatch.deletedBoqIds.length > 0
            ? cloudPatch.deletedBoqIds
            : prev.deletedBoqIds,
        costConfig: cloudPatch.costConfig
          ? { ...prev.costConfig, ...cloudPatch.costConfig }
          : prev.costConfig,
      })),

    updateSetup: (projectId, patch) =>
      commitProject(projectId, (prev) => {
        const nextSetup = { ...prev.setup, ...patch };
        let nextRates = prev.rateDb;
        let nextAnalyses = prev.rateAnalyses;
        let nextLabour = prev.labourRates;
        let nextEquip = prev.equipmentRates;
        let nextQuotes = prev.supplierQuotations;

        // If currency changed, rescale reference rate schedules if requested or keep numeric consistent
        if (patch.currency && patch.currency !== prev.setup.currency) {
          const oldCur = prev.setup.currency;
          const newCur = patch.currency;
          const factorToUsd = (c: CurrencyCode) =>
            c === 'INR' ? 1 / 84.5 : c === 'CHF' ? 1 / 0.88 : c === 'EUR' ? 1 / 0.92 : c === 'GBP' ? 1 / 0.79 : c === 'AED' ? 1 / 3.67 : 1;
          const factorFromUsd = (c: CurrencyCode) =>
            c === 'INR' ? 84.5 : c === 'CHF' ? 0.88 : c === 'EUR' ? 0.92 : c === 'GBP' ? 0.79 : c === 'AED' ? 3.67 : 1;
          const ratio = factorToUsd(oldCur) * factorFromUsd(newCur);

          nextRates = prev.rateDb.map((r) => ({
            ...r,
            currency: newCur,
            unitRate: r.unitRate !== null ? roundQty(r.unitRate * ratio, 2) : null,
          }));
          nextAnalyses = prev.rateAnalyses.map((ra) =>
            recalculateRateAnalysis({
              ...ra,
              compositeRateValue: roundQty(ra.compositeRateValue * ratio, 2),
              resources: ra.resources.map((res) => ({
                ...res,
                unitRate: roundQty(res.unitRate * ratio, 2),
              })),
            })
          );
          nextLabour = prev.labourRates.map((l) => ({
            ...l,
            dailyWage: roundQty(l.dailyWage * ratio, 2),
          }));
          nextEquip = prev.equipmentRates.map((eq) => ({
            ...eq,
            hourlyRate: roundQty(eq.hourlyRate * ratio, 2),
          }));
          nextQuotes = prev.supplierQuotations.map((q) => ({
            ...q,
            currency: newCur,
            freightCost: roundQty(q.freightCost * ratio, 2),
            items: q.items.map((it) => ({
              ...it,
              quotedUnitRate: roundQty(it.quotedUnitRate * ratio, 2),
            })),
          }));
          nextSetup.approvedBudgetBase = roundQty(prev.setup.approvedBudgetBase * ratio, 0);
        }

        return {
          ...prev,
          setup: nextSetup,
          rateDb: nextRates,
          rateAnalyses: nextAnalyses,
          labourRates: nextLabour,
          equipmentRates: nextEquip,
          supplierQuotations: nextQuotes,
        };
      }),

    applyRegionalScheduleProfile: (projectId, profileId, resetRatesToSchedule = true) =>
      commitProject(projectId, (prev) => {
        const profile =
          REGIONAL_COST_PROFILES.find((p) => p.id === profileId) ||
          findRegionalProfile(prev.setup.country, prev.setup.state, prev.setup.city);

        const nextSetup: ProjectEstimationSetup = {
          ...prev.setup,
          country: profile.country,
          state: profile.state,
          city: profile.city,
          district: profile.district,
          currency: profile.currency,
          rateSchedule: profile.scheduleId,
          approvedBudgetBase:
            profile.currency === prev.setup.currency
              ? prev.setup.approvedBudgetBase
              : profile.currency === 'INR'
              ? 1_45_00_000
              : 485_000,
        };

        return {
          ...prev,
          regionalProfileId: profile.id,
          setup: nextSetup,
          rateDb: resetRatesToSchedule
            ? createSeedMaterialRateDatabase(
                profile.currency,
                `${profile.city}, ${profile.state}`,
                profile.scheduleId
              )
            : prev.rateDb,
          rateAnalyses: resetRatesToSchedule
            ? createSeedRateAnalyses(profile.currency)
            : prev.rateAnalyses,
          labourRates: resetRatesToSchedule
            ? createSeedLabourRates(profile.currency)
            : prev.labourRates,
          equipmentRates: resetRatesToSchedule
            ? createSeedEquipmentRates(profile.currency)
            : prev.equipmentRates,
          supplierQuotations: resetRatesToSchedule
            ? createSeedSupplierQuotations(profile.currency)
            : prev.supplierQuotations,
          boqRateOverrides: resetRatesToSchedule ? {} : prev.boqRateOverrides,
        };
      }),

    updateCostConfig: (projectId, patch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        costConfig: { ...prev.costConfig, ...patch },
      })),

    updateSiteInput: (projectId, patch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        siteInput: { ...prev.siteInput, ...patch },
      })),

    toggleVerifyQuantity: (projectId, qtyId, verified) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        verifiedQuantityIds: { ...prev.verifiedQuantityIds, [qtyId]: verified },
      })),

    addCustomBoqItem: (projectId, item) =>
      commitProject(projectId, (prev) => {
        const id = `BOQ-CUS-${Date.now().toString().slice(-5)}`;
        const safeQty = Math.max(0, item.quantity);
        const amount = item.rate !== null ? roundQty(safeQty * item.rate, 2) : 0;
        const created: BoqLineItem = {
          ...item,
          id,
          itemNumber: '999',
          quantity: safeQty,
          amount,
          isCustomItem: true,
        };
        return {
          ...prev,
          customBoqItems: [...prev.customBoqItems, created],
        };
      }),

    importBoqItems: (projectId, items) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        customBoqItems: [...prev.customBoqItems, ...items],
      })),

    updateBoqOverride: (projectId, boqId, rate, notes) =>
      commitProject(projectId, (prev) => {
        const isCustom = prev.customBoqItems.some((c) => c.id === boqId);
        if (isCustom) {
          return {
            ...prev,
            customBoqItems: prev.customBoqItems.map((c) =>
              c.id === boqId
                ? {
                    ...c,
                    rate,
                    rateSource: rate === null ? 'Missing Rate' : 'Market Entry',
                    notes: notes ?? c.notes,
                  }
                : c
            ),
          };
        }
        return {
          ...prev,
          boqRateOverrides: {
            ...prev.boqRateOverrides,
            [boqId]: {
              rate,
              notes: notes ?? prev.boqRateOverrides[boqId]?.notes,
            },
          },
        };
      }),

    updateCustomBoqItem: (projectId, boqId, patch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        customBoqItems: prev.customBoqItems.map((c) =>
          c.id === boqId ? { ...c, ...patch } : c
        ),
      })),

    duplicateBoqItem: (projectId, source) =>
      commitProject(projectId, (prev) => {
        const dup: BoqLineItem = {
          ...source,
          id: `BOQ-DUP-${Date.now().toString().slice(-5)}`,
          itemCode: `${source.itemCode}-ALT`,
          description: `${source.description} (Copy)`,
          isCustomItem: true,
        };
        return {
          ...prev,
          customBoqItems: [...prev.customBoqItems, dup],
        };
      }),

    deleteBoqItem: (projectId, boqId) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        customBoqItems: prev.customBoqItems.filter((c) => c.id !== boqId),
        deletedBoqIds: prev.deletedBoqIds.includes(boqId)
          ? prev.deletedBoqIds
          : [...prev.deletedBoqIds, boqId],
      })),

    reorderCustomBoqItem: (projectId, boqId, dir) =>
      commitProject(projectId, (prev) => {
        const idx = prev.customBoqItems.findIndex((c) => c.id === boqId);
        if (idx < 0) return prev;
        const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= prev.customBoqItems.length) return prev;
        const arr = [...prev.customBoqItems];
        const tmp = arr[idx];
        arr[idx] = arr[swapIdx];
        arr[swapIdx] = tmp;
        return { ...prev, customBoqItems: arr };
      }),

    upsertMaterialRate: (projectId, rate) =>
      commitProject(projectId, (prev) => {
        const exists = prev.rateDb.some((r) => r.id === rate.id);
        return {
          ...prev,
          rateDb: exists
            ? prev.rateDb.map((r) => (r.id === rate.id ? rate : r))
            : [rate, ...prev.rateDb],
        };
      }),

    addSupplierQuotation: (projectId, quote) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        supplierQuotations: [...prev.supplierQuotations, quote],
      })),

    applyQuotationRatesToDatabase: (projectId, quotationId) => {
      let appliedCount = 0;
      commitProject(projectId, (prev) => {
        const q = prev.supplierQuotations.find((x) => x.id === quotationId);
        if (!q) return prev;
        const nextDb = prev.rateDb.map((rec) => {
          const match = q.items.find((it) => it.materialCode === rec.materialCode);
          if (!match) return rec;
          appliedCount++;
          return {
            ...rec,
            unitRate: match.quotedUnitRate,
            brandOrGrade: match.brandOrGrade,
            supplier: q.supplierName,
            source: 'Supplier Quotation' as const,
            quotationRef: q.quoteNumber,
            validUntil: q.validUntil,
            lastUpdatedDate: q.quoteDate,
            taxIncluded: q.taxIncludedInUnitRates,
          };
        });
        return { ...prev, rateDb: nextDb };
      });
      return appliedCount;
    },

    updateRateAnalysisMode: (projectId, raId, mode) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        rateAnalyses: prev.rateAnalyses.map((ra) =>
          ra.id === raId ? recalculateRateAnalysis({ ...ra, mode }) : ra
        ),
      })),

    updateRateAnalysisMargins: (projectId, raId, overheadsPct, profitPct) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        rateAnalyses: prev.rateAnalyses.map((ra) =>
          ra.id === raId
            ? recalculateRateAnalysis({ ...ra, overheadsPct, profitPct })
            : ra
        ),
      })),

    updateRateAnalysisResource: (projectId, raId, resourceId, patch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        rateAnalyses: prev.rateAnalyses.map((ra) =>
          ra.id === raId
            ? recalculateRateAnalysis({
                ...ra,
                resources: ra.resources.map((res) =>
                  res.id === resourceId ? { ...res, ...patch } : res
                ),
              })
            : ra
        ),
      })),

    updateLabourConfig: (projectId, trade, patch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        labourRates: prev.labourRates.map((l) =>
          l.trade === trade ? { ...l, ...patch } : l
        ),
      })),

    updateEquipmentConfig: (projectId, category, patch) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        equipmentRates: prev.equipmentRates.map((eq) =>
          eq.category === category ? { ...eq, ...patch } : eq
        ),
      })),

    updateWastageRule: (projectId, materialKey, overridePct) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        wastageRules: prev.wastageRules.map((w) =>
          w.materialKey === materialKey
            ? { ...w, overrideWastagePct: overridePct }
            : w
        ),
      })),

    updateStockQty: (projectId, boqId, qty) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        stockByBoqId: { ...prev.stockByBoqId, [boqId]: Math.max(0, qty) },
      })),

    addDrawingSheet: (projectId, sheet) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        drawingSheets: [...prev.drawingSheets, sheet],
      })),

    calibrateDrawingSheet: (projectId, sheetId, pixelsPerUnit, unit, displayLabel) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        drawingSheets: prev.drawingSheets.map((s) =>
          s.id === sheetId
            ? {
                ...s,
                calibrated: true,
                pixelsPerUnit: Math.max(1, pixelsPerUnit),
                calibrationUnit: unit,
                calibrationDistanceDisplay: displayLabel,
              }
            : s
        ),
      })),

    addDrawingAnnotation: (projectId, sheetId, ann) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        drawingSheets: prev.drawingSheets.map((s) =>
          s.id === sheetId ? { ...s, annotations: [...s.annotations, ann] } : s
        ),
      })),

    confirmDrawingAnnotation: (projectId, sheetId, annId, confirmed) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        drawingSheets: prev.drawingSheets.map((s) =>
          s.id === sheetId
            ? {
                ...s,
                annotations: s.annotations.map((a) =>
                  a.id === annId ? { ...a, confirmed } : a
                ),
              }
            : s
        ),
      })),

    deleteDrawingAnnotation: (projectId, sheetId, annId) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        drawingSheets: prev.drawingSheets.map((s) =>
          s.id === sheetId
            ? { ...s, annotations: s.annotations.filter((a) => a.id !== annId) }
            : s
        ),
      })),

    markOptimizationProposed: (projectId, optId, crId) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        proposedOptToCrId: { ...prev.proposedOptToCrId, [optId]: crId },
      })),

    addActualExpense: (projectId, expense) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        actualExpenses: [
          {
            ...expense,
            id: `EXP-${Date.now().toString().slice(-5)}`,
          },
          ...prev.actualExpenses,
        ],
      })),

    deleteActualExpense: (projectId, expenseId) =>
      commitProject(projectId, (prev) => ({
        ...prev,
        actualExpenses: prev.actualExpenses.filter((e) => e.id !== expenseId),
      })),
  };
});

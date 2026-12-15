import type { DisciplineId, MaterialId } from '../cad/types';

export type MeasurementStandardId = 'IS-1200' | 'RICS-NRM2' | 'CUSTOM';
export type UnitSystemId = 'SI-Metric' | 'Imperial';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'CHF' | 'AED';

export type ProjectCategory =
  | 'Residential'
  | 'Commercial'
  | 'Industrial'
  | 'Institutional'
  | 'Healthcare'
  | 'Educational'
  | 'Hospitality'
  | 'Mixed-use'
  | 'Infrastructure';

export type ConstructionStage =
  | 'Concept Design'
  | 'Preliminary Design'
  | 'Developed Design'
  | 'Detailed Engineering'
  | 'Tender Documentation'
  | 'Under Construction';

export type RateScheduleId =
  | 'CPWD-DSR-2023'
  | 'KPWD-SR-2024'
  | 'STATE-PWD-SOR'
  | 'RSMEANS-LOCAL'
  | 'PROJECT-CUSTOM'
  | 'CONTRACTOR-QUOTES';

export interface ProjectEstimationSetup {
  projectId: string;
  projectName: string;
  country: string;
  state: string;
  city: string;
  district: string;
  siteAddress: string;
  projectType: string;
  buildingCategory: ProjectCategory;
  floorsCount: number;
  builtUpAreaSqM: number;
  constructionStage: ConstructionStage;
  startDate: string;
  expectedCompletionDate: string;
  currency: CurrencyCode;
  unitSystem: UnitSystemId;
  measurementStandard: MeasurementStandardId;
  rateSchedule: RateScheduleId;
  estimateDate: string;
  isDemoMode: boolean;
  approvedBudgetBase: number; // in project currency
}

export type QuantityConfidenceClass =
  | 'directly-measured-bim'
  | 'extracted-property'
  | 'calculated-dimensions'
  | 'drawing-takeoff'
  | 'manual-entry'
  | 'approximate-allowance'
  | 'not-measurable';

export type MeasurementBasisKind =
  | 'length'
  | 'area'
  | 'volume'
  | 'weight'
  | 'count'
  | 'composite'
  | 'item';

export interface MeasurementRuleDefinition {
  id: string;
  name: string;
  category: string;
  basis: MeasurementBasisKind;
  unit: string;
  formulaDescription: string;
  deductionRule: string;
  inclusionRule: string;
  exclusionRule: string;
  openingDeductionThresholdSqM: number; // e.g. IS 1200 Part III: 0.10 m2 for masonry, 0.50 m2 for plaster
  rebarBendDeduction90DegFactor: number; // 2d per 90-deg bend
  roundingPrecision: number;
  standard: MeasurementStandardId;
  standardReference: string;
}

export interface RebarScheduleRow {
  id: string;
  elementId: string;
  elementCode: string;
  elementName: string;
  floorId: string;
  barMark: string;
  barDiaMm: number;
  barType: 'Main Longitudinal' | 'Stirrup / Link';
  numberOfBars: number;
  memberSpanMm: number;
  bendCount90Deg: number;
  hookAllowanceMm: number;
  cuttingLengthMm: number;
  unitWeightKgPerM: number;
  totalWeightKg: number;
  confidence: QuantityConfidenceClass;
  note: string;
}

export interface QuantityItemRecord {
  id: string;
  code: string;
  boqSection: BoqWorkSection;
  discipline: DisciplineId | 'Site & External';
  category: string;
  name: string;
  floorId: string;
  floorName: string;
  location: string;
  materialId?: MaterialId;
  materialSpec: string;
  unit: string;
  grossQuantity: number;
  deductionQuantity: number;
  netQuantity: number;
  formula: string;
  ruleId: string;
  standardReference: string;
  sourceElementIds: string[];
  sourceLabel: string;
  confidence: QuantityConfidenceClass;
  verifiedByQS: boolean;
  notes?: string;
}

export interface ModelValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category:
    | 'missing-dimensions'
    | 'missing-properties'
    | 'unclassified'
    | 'missing-material'
    | 'duplicate-component'
    | 'invalid-geometry'
    | 'missing-rebar'
    | 'incomplete-mep'
    | 'missing-floor'
    | 'unconnected-mep';
  elementId: string;
  elementCode: string;
  discipline: DisciplineId | 'Site & External';
  title: string;
  detail: string;
  impactOnEstimate: string;
}

export interface ModelQualityReport {
  readinessScore: number; // 0-100
  measuredPct: number;
  calculatedOrDrawingPct: number;
  approximatePct: number;
  missingPct: number;
  totalElementsChecked: number;
  issues: ModelValidationIssue[];
}

export interface SiteLandscapeInput {
  siteExcavationM3: number;
  backfillM3: number;
  pavingAreaSqM: number;
  drivewayAreaSqM: number;
  boundaryWallLengthM: number;
  boundaryWallHeightM: number;
  landscapingAreaSqM: number;
  stormDrainLengthM: number;
  retainingWallLengthM: number;
  externalLightingCount: number;
  poolVolumeM3: number;
  outdoorStructureAreaSqM: number;
  verifiedByQS: boolean;
}

export interface DrawingMeasurementAnnotation {
  id: string;
  drawingId: string;
  kind: 'distance' | 'area' | 'volume' | 'count';
  label: string;
  pointsPx: Array<{ x: number; y: number }>;
  suppliedDepthM?: number;
  measuredValue: number;
  unit: string;
  linkedBoqSection: BoqWorkSection;
  linkedBoqItemId?: string;
  confirmed: boolean;
  createdAt: string;
}

export interface DrawingTakeoffSheet {
  id: string;
  name: string;
  fileName: string;
  discipline: DisciplineId | 'Site & External';
  pageLabel: string;
  imageDataUrl?: string;
  canvasWidth: number;
  canvasHeight: number;
  calibrated: boolean;
  calibrationUnit: 'm' | 'mm' | 'ft';
  pixelsPerUnit: number;
  calibrationDistanceDisplay: string;
  ocrExtractedNotes?: string[];
  annotations: DrawingMeasurementAnnotation[];
}

export type BoqWorkSection =
  | '01. Preliminaries'
  | '02. Site Preparation'
  | '03. Earthwork'
  | '04. Foundations'
  | '05. Concrete Works'
  | '06. Reinforcement'
  | '07. Structural Steel'
  | '08. Masonry'
  | '09. Roofing'
  | '10. Doors and Windows'
  | '11. Flooring'
  | '12. Plastering'
  | '13. Painting and Finishes'
  | '14. Waterproofing'
  | '15. Plumbing'
  | '16. Electrical'
  | '17. HVAC'
  | '18. Fire Protection'
  | '19. Interior Works'
  | '20. External Works'
  | '21. Landscaping'
  | '22. Testing and Commissioning';

export const ALL_BOQ_SECTIONS: BoqWorkSection[] = [
  '01. Preliminaries',
  '02. Site Preparation',
  '03. Earthwork',
  '04. Foundations',
  '05. Concrete Works',
  '06. Reinforcement',
  '07. Structural Steel',
  '08. Masonry',
  '09. Roofing',
  '10. Doors and Windows',
  '11. Flooring',
  '12. Plastering',
  '13. Painting and Finishes',
  '14. Waterproofing',
  '15. Plumbing',
  '16. Electrical',
  '17. HVAC',
  '18. Fire Protection',
  '19. Interior Works',
  '20. External Works',
  '21. Landscaping',
  '22. Testing and Commissioning',
];

export type MaterialCategory =
  | 'Cement'
  | 'Steel'
  | 'Sand'
  | 'Aggregate'
  | 'Concrete'
  | 'Bricks'
  | 'Blocks'
  | 'Timber'
  | 'Glass'
  | 'Aluminium'
  | 'Tiles'
  | 'Flooring'
  | 'Paint'
  | 'Waterproofing'
  | 'Electrical materials'
  | 'Plumbing materials'
  | 'HVAC materials'
  | 'Finishing materials';

export type RateSourceType =
  | 'CPWD DSR'
  | 'Karnataka PWD SR'
  | 'State PWD SOR'
  | 'Supplier Quotation'
  | 'Contractor Rate'
  | 'Market Entry'
  | 'Historical Rate'
  | 'Missing Rate';

export interface MaterialRateRecord {
  id: string;
  materialCode: string;
  name: string;
  category: MaterialCategory;
  specification: string;
  brandOrGrade: string;
  unit: string;
  unitRate: number | null; // null = missing rate, never fake!
  currency: CurrencyCode;
  supplier: string;
  location: string;
  source: RateSourceType;
  scheduleEdition?: string;
  effectiveDate: string;
  lastUpdatedDate: string;
  taxIncluded: boolean;
  deliveryIncluded: boolean;
  validUntil: string;
  quotationRef?: string;
  isCompositeRate?: boolean; // prevents double-counting labour/overhead
}

export interface SupplierQuotationItem {
  materialCode: string;
  materialName: string;
  unit: string;
  quotedUnitRate: number;
  brandOrGrade: string;
  specCompliant: boolean;
  notes?: string;
}

export interface SupplierQuotation {
  id: string;
  supplierName: string;
  quoteNumber: string;
  quoteDate: string;
  validUntil: string;
  currency: CurrencyCode;
  deliveryDays: number;
  freightCost: number;
  taxRatePct: number;
  taxIncludedInUnitRates: boolean;
  exclusions: string[];
  paymentTerms: string;
  items: SupplierQuotationItem[];
}

export interface RateAnalysisResourceLine {
  id: string;
  resourceType: 'Material' | 'Labour' | 'Equipment' | 'Transport' | 'Consumable' | 'Subcontract';
  name: string;
  unit: string;
  netCoefficient: number;
  wastagePct: number;
  grossCoefficient: number;
  unitRate: number;
  costPerBoqUnit: number;
  sourceRef: string;
}

export interface RateAnalysisBreakdown {
  id: string;
  boqCode: string;
  workItemName: string;
  boqUnit: string;
  mode: 'composite-schedule' | 'resource-buildup';
  scheduleRateSource: string;
  compositeRateValue: number;
  resources: RateAnalysisResourceLine[];
  materialCost: number;
  labourCost: number;
  equipmentCost: number;
  transportAndLoadingCost: number;
  consumablesAndSubcontractCost: number;
  directUnitCost: number;
  overheadsPct: number;
  profitPct: number;
  overheadsAmount: number;
  profitAmount: number;
  finalUnitRate: number;
  doubleCountGuardNote: string;
}

export interface BoqLineItem {
  id: string;
  itemNumber: string;
  itemCode: string;
  workSection: BoqWorkSection;
  discipline: DisciplineId | 'Site & External';
  packageName: string;
  description: string;
  specification: string;
  location: string;
  floorId: string;
  floorName: string;
  unit: string;
  quantity: number;
  rate: number | null; // null if rate missing
  amount: number;
  rateSource: RateSourceType;
  rateRecordId?: string;
  rateAnalysisId?: string;
  isCompositeRate: boolean;
  measurementReference: string;
  sourceQuantityId?: string;
  sourceElementIds: string[];
  confidence: QuantityConfidenceClass;
  isCustomItem?: boolean;
  notes: string;
}

export type LabourTrade =
  | 'Mason'
  | 'Carpenter'
  | 'Electrician'
  | 'Plumber'
  | 'Painter'
  | 'Steel Fixer'
  | 'Welder'
  | 'Concrete Worker'
  | 'General Labourer'
  | 'Equipment Operator'
  | 'Specialist Technician';

export interface LabourRateConfig {
  trade: LabourTrade;
  dailyWage: number;
  productivityPerDay: number;
  productivityUnit: string;
  defaultCrewSize: number;
  sourceNote: string;
}

export type EquipmentCategory =
  | 'Excavator'
  | 'Concrete Mixer'
  | 'Concrete Pump'
  | 'Tower / Mobile Crane'
  | 'Lifting Hoist'
  | 'Plate Compactor'
  | 'Welding Rig'
  | 'DG Set Generator'
  | 'Tipper / Transport Vehicle';

export interface EquipmentRateConfig {
  category: EquipmentCategory;
  hourlyRate: number;
  hoursPerUnitOutput: number;
  utilizationPct: number;
  sourceNote: string;
}

export interface LabourAllocationRow {
  boqItemId: string;
  boqCode: string;
  workItem: string;
  discipline: string;
  trade: LabourTrade;
  quantity: number;
  unit: string;
  productivityPerDay: number;
  personDays: number;
  crewSize: number;
  estimatedDays: number;
  dailyWage: number;
  labourCost: number;
}

export interface EquipmentAllocationRow {
  boqItemId: string;
  boqCode: string;
  workItem: string;
  equipment: EquipmentCategory;
  quantity: number;
  unit: string;
  equipmentHours: number;
  hourlyRate: number;
  utilizationPct: number;
  equipmentCost: number;
}

export interface RegionalCostProfile {
  id: string;
  country: string;
  state: string;
  city: string;
  district: string;
  scheduleId: RateScheduleId;
  scheduleEdition: string;
  effectiveDate: string;
  cpwdBuildingCostIndex: number; // Base Delhi = 100
  materialIndexFactor: number;
  labourIndexFactor: number;
  transportLeadKm: number;
  transportFactor: number;
  siteAccessibilityFactor: number;
  currency: CurrencyCode;
  exchangeRateFromUsd: number;
  sourceAttribution: string;
}

export interface CostPlanConfig {
  preliminariesPct: number;
  overheadsPct: number;
  profitPct: number;
  designConsultantFeesPct: number;
  statutoryApprovalsPct: number;
  contingencyPct: number;
  escalationPct: number;
  taxPct: number;
  taxRecoverableInputCreditPct: number; // portion recoverable under GST/VAT
  includeConsultantAndStatutoryInTotalDevCost: boolean;
}

export interface CompleteProjectCostPlan {
  currency: CurrencyCode;
  // A. Direct Construction Breakdown
  materialCost: number; // B
  labourCost: number; // C
  equipmentCost: number; // D
  subcontractCost: number; // E
  transportAndLogisticsCost: number; // F
  directConstructionCost: number; // A = B+C+D+E+F
  // Indirect & Contract Margin
  sitePreliminaries: number; // G
  contractorOverheads: number; // H
  contractorProfit: number; // I
  constructionContractCost: number; // A + G + H + I
  // Soft, Risk & Tax
  designAndConsultantFees: number; // J
  statutoryAndAuthorityCosts: number; // K
  riskAndContingency: number; // L
  priceEscalation: number; // M
  grossTaxAmount: number; // N gross
  recoverableTaxCredit: number; // ITC
  netProjectTax: number; // N net impact
  totalDevelopmentCost: number;
  pendingRateItemsCount: number;
  expiredRateItemsCount: number;
  costPerSqM: number;
  byDiscipline: Array<{
    discipline: string;
    materialCost: number;
    labourCost: number;
    equipmentCost: number;
    directCost: number;
    totalAllocatedCost: number;
  }>;
  byFloor: Array<{
    floorId: string;
    floorName: string;
    areaSqM: number;
    materialCost: number;
    labourCost: number;
    equipmentCost: number;
    directCost: number;
    totalAllocatedCost: number;
  }>;
}

export interface MaterialWastageRule {
  materialKey: string;
  label: string;
  category: MaterialCategory;
  unit: string;
  defaultWastagePct: number;
  overrideWastagePct?: number;
  packSize: number;
  packLabel: string;
  rationale: string;
}

export interface MaterialProcurementRow {
  id: string;
  materialKey: string;
  materialName: string;
  category: MaterialCategory;
  discipline: string;
  floorName: string;
  unit: string;
  netRequiredQty: number;
  wastagePct: number;
  wastageReason: string;
  grossProcurementQty: number;
  packSize: number;
  packLabel: string;
  packsRequired: number;
  availableStockQty: number;
  additionalOrderQty: number;
  unitRate: number;
  estimatedProcurementCost: number;
  requiredDeliveryDate: string;
  priority: 'Critical' | 'High' | 'Standard';
  supplierName: string;
  poReference: string;
  shortageAlert: boolean;
}

export interface CostOptimizationOption {
  id: string;
  targetCategory: string;
  title: string;
  optionLabel: 'Option A (Baseline)' | 'Option B' | 'Option C';
  affectedBoqCodes: string[];
  originalSpec: string;
  alternativeSpec: string;
  originalQuantity: number;
  alternativeQuantity: number;
  unit: string;
  originalRate: number;
  alternativeRate: number;
  costDifference: number; // negative = savings
  percentageDifference: number;
  performanceNotes: string;
  maintenanceNotes: string;
  assumptions: string;
  risks: string;
  safetyComplianceVerified: boolean; // strictly true — never compromises structural/fire/waterproofing
  proposedChangeStatus: 'Available' | 'Proposed to Version Control';
  linkedChangeRequestId?: string;
}

export interface ActualExpenseRecord {
  id: string;
  date: string;
  recordType: 'Purchase Order' | 'Supplier Invoice' | 'Contractor Bill' | 'Labour Expense' | 'Equipment Expense' | 'Subcontractor Payment';
  status: 'Committed' | 'Paid';
  referenceNo: string;
  vendorOrPayee: string;
  floorId: string;
  discipline: DisciplineId | 'Site & External';
  workPackage: string;
  boqItemCode?: string;
  committedAmount: number;
  paidAmount: number;
  materialPriceVariance: number;
  labourVariance: number;
  notes?: string;
}

export interface BudgetWarningAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  source: 'revision-impact' | 'budget-breach' | 'procurement-price' | 'missing-rates' | 'model-readiness';
  title: string;
  detail: string;
  deltaAmount?: number;
  actionTab: EstimationWorkspaceTab;
}

export type EstimateMaturityLevel =
  | 'Conceptual Estimate'
  | 'Preliminary Estimate'
  | 'Developed Design Estimate'
  | 'Detailed Quantity Estimate'
  | 'Tender-Ready BOQ';

export interface EstimateQualitySummary {
  maturityLevel: EstimateMaturityLevel;
  confidenceClass: 'High' | 'Medium' | 'Low';
  modelCompletenessPct: number;
  drawingCompletenessPct: number;
  quantityCoveragePct: number;
  rateCoveragePct: number;
  missingSpecsCount: number;
  unverifiedQuantitiesCount: number;
  expiredRatesCount: number;
  pendingRateItemsCount: number;
  measurementExceptions: string[];
  assumptions: string[];
  limitationsNote: string;
}

export interface RevisionCostImpactLine {
  boqCode: string;
  description: string;
  discipline: string;
  unit: string;
  baseQuantity: number;
  targetQuantity: number;
  quantityDiff: number;
  baseRate: number;
  targetRate: number;
  rateDiff: number;
  baseAmount: number;
  targetAmount: number;
  costDiff: number;
  pctChange: number;
  labourDiffCost: number;
  equipmentDiffCost: number;
  affectedByElementIds: string[];
}

export interface RevisionCostComparisonResult {
  baseRevisionId: string;
  baseRevisionLabel: string;
  targetRevisionId: string;
  targetRevisionLabel: string;
  addedComponentsCount: number;
  removedComponentsCount: number;
  modifiedComponentsCount: number;
  baseTotalCost: number;
  targetTotalCost: number;
  netCostDifference: number;
  percentageChange: number;
  exceedsApprovedBudget: boolean;
  lines: RevisionCostImpactLine[];
  notes: string[];
}

export interface ElementClickEstimate {
  elementId: string;
  elementCode: string;
  elementName: string;
  elementType: string;
  discipline: DisciplineId;
  floorId: string;
  floorName: string;
  dimensionsText: string;
  materialId?: MaterialId;
  materialName: string;
  measuredQuantity: number;
  unit: string;
  formula: string;
  measurementSource: QuantityConfidenceClass;
  standardReference: string;
  linkedBoqCode?: string;
  unitRate: number | null;
  rateSource: RateSourceType;
  estimatedAmount: number;
  notes?: string;
}

export type EstimationWorkspaceTab =
  | 'overview'
  | 'quantity-takeoff'
  | 'boq'
  | 'cost-estimation'
  | 'rate-analysis'
  | 'material-planning'
  | 'labour-equipment'
  | 'cost-optimization'
  | 'revision-comparison'
  | 'actual-vs-estimated'
  | 'reports-exports';

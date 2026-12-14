export type MaterialId =
  | 'travertine'
  | 'oak'
  | 'concrete'
  | 'brick'
  | 'stone'
  | 'metal'
  | 'glass'
  | 'ceramic'
  | 'marble'
  | 'plaster';

export interface MaterialDefinition {
  id: MaterialId;
  name: string;
  category: 'Stone' | 'Wood' | 'Masonry' | 'Metal' | 'Glazing' | 'Finish';
  colorHex: string;
  accentHex: string;
  roughness: number;
  metalness: number;
  opacity: number;
  textureScale: number;
}

export type LayerId =
  | 'architecture'
  | 'structure'
  | 'electrical'
  | 'plumbing'
  | 'hvac'
  | 'furniture'
  | 'dimensions'
  | 'annotations';

export type DisciplineId =
  | 'Architecture'
  | 'Structural'
  | 'Electrical'
  | 'Plumbing'
  | 'HVAC'
  | 'Interior';

export type ConstructionPhaseId =
  | 'phase-1-substructure'
  | 'phase-2-superstructure'
  | 'phase-3-enclosure'
  | 'phase-4-mep'
  | 'phase-5-finishes';

export const CONSTRUCTION_PHASES: Array<{
  id: ConstructionPhaseId;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'phase-1-substructure',
    order: 1,
    label: '01 · Substructure & Foundations',
    shortLabel: 'Substructure',
    description: 'Footings, pile caps, pedestals, grade slabs, and underground drainage.',
  },
  {
    id: 'phase-2-superstructure',
    order: 2,
    label: '02 · Superstructure Frame',
    shortLabel: 'Superstructure',
    description: 'Structural columns, girders, shear walls, bracing, and suspended decks.',
  },
  {
    id: 'phase-3-enclosure',
    order: 3,
    label: '03 · Architectural Envelope',
    shortLabel: 'Envelope',
    description: 'Exterior walls, stairs, doors, glazing, balconies, and roof canopy.',
  },
  {
    id: 'phase-4-mep',
    order: 4,
    label: '04 · MEP Rough-In & Systems',
    shortLabel: 'MEP Rough-In',
    description: 'Electrical trays & conduits, plumbing risers/branches, and HVAC ductwork.',
  },
  {
    id: 'phase-5-finishes',
    order: 5,
    label: '05 · Interior Finishes & Fixtures',
    shortLabel: 'Finishes',
    description: 'Custom room finishes, casework, furniture, luminaires, and terminals.',
  },
];

export interface CadLayer {
  id: LayerId;
  name: string;
  color: string;
  visible: boolean;
  locked: boolean;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
  floorId?: string;
}

export interface FloorLevel {
  id: string;
  levelNumber: number;
  name: string;
  shortLabel: string;
  elevationMm: number;
  floorToFloorMm: number;
  visible: boolean;
}

export type StructuralRole = 'Load-Bearing' | 'Partition' | 'Shear Core' | 'Envelope' | 'Retaining';
export type WallLineStyle = 'Solid' | 'Dashed' | 'Center';
export type PenCapStyle = 'Square' | 'Beveled' | 'Round';

export interface WallComponent {
  id: string;
  code: string;
  name: string;
  floorId: string;
  layerId: LayerId;
  discipline?: DisciplineId;
  phaseId?: ConstructionPhaseId;
  startMm: Point2D;
  endMm: Point2D;
  thicknessMm: number;
  heightMm: number;
  elevationMm: number;
  materialId: MaterialId;
  structuralRole: StructuralRole;
  lineStyle: WallLineStyle;
  capStyle: PenCapStyle;
  strokeColor: string;
  locked: boolean;
  visible: boolean;
  groupId?: string;
  notes?: string;
}

export type DoorSwingDirection = 'left-in' | 'left-out' | 'right-in' | 'right-out' | 'pivot';
export type WindowStyle = 'Curtain Glazing' | 'Casement' | 'Fixed Picture' | 'Clerestory' | 'Sliding';

export interface OpeningComponent {
  id: string;
  code: string;
  kind: 'door' | 'window';
  name: string;
  floorId: string;
  layerId: LayerId;
  discipline?: DisciplineId;
  phaseId?: ConstructionPhaseId;
  hostWallId: string;
  offsetAlongWallMm: number;
  widthMm: number;
  heightMm: number;
  sillElevationMm: number;
  swingDirection?: DoorSwingDirection;
  windowStyle?: WindowStyle;
  mullionCount?: number;
  materialId: MaterialId;
  frameMaterialId: MaterialId;
  locked: boolean;
  visible: boolean;
  groupId?: string;
  notes?: string;
}

export interface RoomPolygon {
  id: string;
  code: string;
  name: string;
  roomType: string;
  floorId: string;
  layerId: LayerId;
  polygonMm: Point2D[];
  areaSqM: number;
  perimeterMm: number;
  boundingWidthMm: number;
  boundingDepthMm: number;
  ceilingHeightMm: number;
  materialId: MaterialId;
  wallFinishMaterialId?: MaterialId;
  ceilingFinishMaterialId?: MaterialId;
  interiorLightingLevel?: number;
  hvacZone: string;
  isAutoDetected: boolean;
  visible: boolean;
  locked: boolean;
  groupId?: string;
}

export type BuildingObjectKind =
  | 'column'
  | 'beam'
  | 'slab'
  | 'stair'
  | 'roof'
  | 'furniture'
  | 'mep'
  | 'footing'
  | 'pedestal'
  | 'shear-wall'
  | 'retaining-wall'
  | 'bracing'
  | 'balcony'
  | 'electrical-panel'
  | 'electrical-device'
  | 'plumbing-fixture'
  | 'plumbing-equipment'
  | 'hvac-equipment'
  | 'hvac-terminal';

export type PlumbingNetworkId = 'Cold Water' | 'Hot Water' | 'Drainage' | 'Sewage' | 'Vent';

export type MepSystemType =
  | 'conduit'
  | 'cable-tray'
  | 'trunking'
  | 'cold-water'
  | 'hot-water'
  | 'drainage'
  | 'sewage'
  | 'vent'
  | 'supply-duct'
  | 'return-duct'
  | 'exhaust-duct'
  | 'fresh-air-duct';

export interface RebarSpec {
  mainBarDiaMm: number;
  mainBarCount: number;
  stirrupDiaMm: number;
  stirrupSpacingMm: number;
  coverMm: number;
  showRebar: boolean;
}

export interface StructuralObjectProps {
  footingType?: 'isolated' | 'combined' | 'strip' | 'raft' | 'pile';
  concreteGrade?: string;
  steelSection?: string;
  rebarSpec?: RebarSpec;
  supportCondition?: 'fixed' | 'pinned' | 'roller';
  loadKn?: number;
  axisRef?: string;
}

export interface ElectricalObjectProps {
  voltageV?: number;
  phase?: '1P' | '3P';
  ratedWatts?: number;
  circuitId?: string;
  mountingHeightMm?: number;
  ipRating?: string;
  panelRef?: string;
}

export interface PlumbingObjectProps {
  network?: PlumbingNetworkId;
  pipeDiaMm?: number;
  slopePct?: number;
  pressureKpa?: number;
  flowLpm?: number;
}

export interface HvacObjectProps {
  airflowCfm?: number;
  staticPressurePa?: number;
  coolingKw?: number;
  ductSystem?: 'supply' | 'return' | 'exhaust' | 'fresh-air';
}

export interface InteriorObjectProps {
  finishWallMatId?: MaterialId;
  finishCeilingMatId?: MaterialId;
  emitterIntensity?: number;
  fabricMatId?: MaterialId;
}

export interface BuildingObjectComponent {
  id: string;
  code: string;
  kind: BuildingObjectKind;
  name: string;
  floorId: string;
  layerId: LayerId;
  discipline?: DisciplineId;
  phaseId?: ConstructionPhaseId;
  subtype?: string;
  xMm: number;
  yMm: number;
  zMm: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  rotationDeg: number;
  materialId: MaterialId;
  secondaryMaterialId?: MaterialId;
  shape?: 'rect' | 'circle' | 'polygon';
  polygonMm?: Point2D[];
  stairRisers?: number;
  roofStyle?: 'flat' | 'cantilever' | 'gable' | 'hip';
  roofPitchDeg?: number;
  furnitureType?:
    | 'dining-table'
    | 'sofa'
    | 'bed'
    | 'desk'
    | 'island'
    | 'chair'
    | 'wardrobe'
    | 'kitchen-cabinet'
    | 'curtain'
    | 'vanity'
    | 'pendant-light';
  mepSystem?: 'HVAC' | 'Plumbing' | 'Electrical';
  structuralProps?: StructuralObjectProps;
  electricalProps?: ElectricalObjectProps;
  plumbingProps?: PlumbingObjectProps;
  hvacProps?: HvacObjectProps;
  interiorProps?: InteriorObjectProps;
  locked: boolean;
  visible: boolean;
  groupId?: string;
  notes?: string;
  specs?: [string, string][];
}

export interface MepRouteNetwork {
  id: string;
  code: string;
  name: string;
  discipline: 'Electrical' | 'Plumbing' | 'HVAC';
  systemType: MepSystemType;
  floorId: string;
  layerId: LayerId;
  profile: 'circular' | 'rectangular';
  widthMm: number;
  heightMm: number;
  slopePct: number;
  flowDirection: 'forward' | 'reverse';
  materialId: MaterialId;
  phaseId: ConstructionPhaseId;
  pointsMm: Point3D[];
  connectedSourceId?: string;
  connectedTargetId?: string;
  circuitOrZoneRef?: string;
  isProposed?: boolean;
  visible: boolean;
  locked: boolean;
  notes?: string;
}

export interface SystemConnectionEdge {
  id: string;
  discipline: 'Electrical' | 'Plumbing' | 'HVAC';
  fromId: string;
  toId: string;
  relation: string;
  cableOrLineSpec?: string;
  loadValue?: number;
  loadUnit?: string;
}

export interface StructuralGridAxis {
  id: string;
  label: string;
  orientation: 'X' | 'Y';
  coordMm: number;
}

export interface StructuralAnalysisSetup {
  deadLoadKpa: number;
  liveLoadKpa: number;
  windLoadKpa: number;
  loadCombination: '1.2D + 1.6L' | '1.4D' | '1.2D + 1.0L + 1.0W';
  seismicZone: string;
  showSupports: boolean;
  showLoadVectors: boolean;
}

export interface CeilingCoordinationConfig {
  enabled: boolean;
  plenumBaseMm: number;
  slabSoffitMm: number;
  showZones: boolean;
}

export type ClashSeverityTier = 'Critical' | 'Major' | 'Moderate' | 'Minor';

export type ClashStatus = 'Open' | 'Assigned' | 'Review' | 'Approved' | 'Resolved' | 'Reopened';

export interface ClashComment {
  id: string;
  author: string;
  role: string;
  text: string;
  createdAt: string;
}

export interface ClashHistoryEntry {
  id: string;
  action: string;
  actor: string;
  timestamp: string;
}

export interface DetectedClash {
  id: string;
  code: string;
  severity: 'Hard Clash' | 'Clearance Issue';
  severityTier?: ClashSeverityTier;
  status: ClashStatus;
  disciplineA: DisciplineId;
  disciplineB: DisciplineId;
  elementAId: string;
  elementAName: string;
  elementACategory?: string;
  elementADimsMm?: { width: number; depth: number; height: number };
  elementAMaterial?: string;
  elementBId: string;
  elementBName: string;
  elementBCategory?: string;
  elementBDimsMm?: { width: number; depth: number; height: number };
  elementBMaterial?: string;
  floorId: string;
  floorName?: string;
  floorElevationMm?: number;
  zoneName?: string;
  gridRef: string;
  penetrationMm: number;
  clearanceMm: number;
  requiredClearanceMm?: number;
  clearanceDeficitMm?: number;
  overlapVolumeCm3?: number;
  centerMm: { x: number; y: number; z: number };
  boundsMm: {
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  };
  assignee?: string;
  resolutionNote?: string;
  comments?: ClashComment[];
  attachments?: string[];
  history?: ClashHistoryEntry[];
  runId?: string;
  detectedAt: string;
}

export type ClashRulePresetId =
  | 'full-6-discipline'
  | 'mep-vs-structure'
  | 'ceiling-plenum'
  | 'arch-egress'
  | 'custom';

export interface ClashRuleConfig {
  presetId: ClashRulePresetId;
  hardClashEnabled: boolean;
  hardClashToleranceMm: number;
  clearanceEnabled: boolean;
  defaultClearanceMm: number;
  disciplinePairClearanceMm?: Record<string, number>;
  enabledPairs: Record<string, boolean>; // key e.g. 'Structural::Plumbing' (sorted or canonical)
  includeWithinDiscipline: Record<DisciplineId, boolean>;
  enabledCategories: {
    walls: boolean;
    openings: boolean;
    structure: boolean;
    electrical: boolean;
    plumbing: boolean;
    hvac: boolean;
    interior: boolean;
  };
  floorFilterIds: string[]; // empty means all visible floors
  excludedElementIds: string[];
  excludedPairs: Array<[string, string]>;
  ignoreIntentionalContacts: boolean;
}

export interface ClashRunSummary {
  runId: string;
  executedAt: string;
  durationMs: number;
  candidateCount: number;
  broadPhasePairs: number;
  narrowPhaseChecks: number;
  hardClashCount: number;
  clearanceCount: number;
  totalCount: number;
  clearanceToleranceMm: number;
  hardToleranceMm: number;
  presetId: ClashRulePresetId;
  warnings: string[];
}

export interface ProposedResolutionOption {
  id: string;
  title: string;
  strategy: 'elevation-shift' | 'auto-reroute' | 'clearance-offset';
  description: string;
  targetElementId: string;
  deltaZMm?: number;
  proposedRoute?: MepRouteNetwork;
  resultingClashCount: number;
  resultingMinClearanceMm: number;
  advisoryOnly: boolean;
}

export interface ModelRevisionSnapshot {
  id: string;
  label: string;
  revision: number;
  capturedAt: string;
  model: CanonicalBuildingModel;
}

export interface ModelComparisonResult {
  baselineLabel: string;
  currentLabel: string;
  newClashes: DetectedClash[];
  resolvedClashes: DetectedClash[];
  persistentClashes: DetectedClash[];
  modifiedClashes: Array<{ before: DetectedClash; after: DetectedClash }>;
  addedComponents: Array<{ id: string; code: string; name: string; discipline: string }>;
  removedComponents: Array<{ id: string; code: string; name: string; discipline: string }>;
  movedComponents: Array<{ id: string; code: string; name: string; shiftMm: number }>;
}

export interface AnnotationComponent {
  id: string;
  code: string;
  kind: 'text' | 'linear-dim' | 'angular-dim' | 'area-measure';
  floorId: string;
  layerId: LayerId;
  pointsMm: Point2D[];
  text?: string;
  fontSizeMm?: number;
  offsetMm?: number;
  color?: string;
  locked: boolean;
  visible: boolean;
  groupId?: string;
}

export interface CanonicalBuildingModel {
  projectId: string;
  projectName: string;
  buildingName: string;
  unitMode: 'metric' | 'imperial';
  activeFloorId: string;
  activeLayerId: LayerId;
  gridSizeMm: number;
  floors: FloorLevel[];
  layers: CadLayer[];
  gridAxes: StructuralGridAxis[];
  walls: WallComponent[];
  openings: OpeningComponent[];
  rooms: RoomPolygon[];
  objects: BuildingObjectComponent[];
  routes: MepRouteNetwork[];
  connections: SystemConnectionEdge[];
  annotations: AnnotationComponent[];
  structuralAnalysis: StructuralAnalysisSetup;
  ceilingCoordination: CeilingCoordinationConfig;
  clashes: DetectedClash[];
  clashClearanceMm: number;
  clashRules?: ClashRuleConfig;
  lastClashRun?: ClashRunSummary;
  revision: number;
  updatedAt: string;
}

export type ToolId =
  | 'select'
  | 'pan'
  | 'wall'
  | 'door'
  | 'window'
  | 'room'
  | 'column'
  | 'beam'
  | 'slab'
  | 'stair'
  | 'roof'
  | 'furniture'
  | 'mep'
  | 'footing'
  | 'bracing'
  | 'mep-device'
  | 'route-conduit'
  | 'route-tray'
  | 'route-pipe'
  | 'route-duct'
  | 'text'
  | 'linear-dim'
  | 'angular-dim'
  | 'area-measure'
  | 'split'
  | 'trim'
  | 'offset'
  | 'join';

export type LightingPresetId = 'morning' | 'afternoon' | 'sunset' | 'twilight' | 'night';

export type CameraPresetId =
  | 'perspective'
  | 'iso'
  | 'top'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'eye'
  | 'fit'
  | 'reset';

export type ViewportRenderMode = 'material' | 'wireframe' | 'xray';
export type WorkspaceViewMode = '2d' | '3d' | 'split';

export type SnapType =
  | 'endpoint'
  | 'midpoint'
  | 'intersection'
  | 'perpendicular'
  | 'parallel'
  | 'grid'
  | 'wall-host'
  | 'component-port'
  | 'none';

export interface SnapResult {
  pointMm: Point2D;
  snapType: SnapType;
  label?: string;
  guideLine?: [Point2D, Point2D];
  hostWallId?: string;
  offsetAlongWallMm?: number;
  portObjectId?: string;
}


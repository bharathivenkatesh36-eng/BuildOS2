import { create } from 'zustand';
import { createClashRulePreset } from '../engines/clash-detection/clashRules';
import { clashService } from '../services/clashService';
import { runGeometricClashDetectionWithSummary } from './clashEngine';
import {
  clampOpeningsForWall,
  computePolygonAreaSqM,
  computePolygonBoundsMm,
  computePolygonPerimeterMm,
  detectEnclosedRooms,
  distanceMm,
  joinTwoWallsAtIntersection,
  moveWallWithConnectedNodes,
  offsetWallSegment,
  pointToSegmentProjection,
  segmentIntersection,
  splitWallAtPoint,
  wallAngleDeg,
  wallLengthMm,
} from './geometry';
import { generateAutoRoutePath } from './routingEngine';
import type { BlueprintUnderlayConfig } from './importers';
import {
  createEmptyBuildingModel,
  createSampleBuildingModel,
  DEFAULT_GRID_AXES,
} from './sampleModels';
import {
  AnnotationComponent,
  BuildingObjectComponent,
  CadLayer,
  CanonicalBuildingModel,
  CeilingCoordinationConfig,
  ClashRuleConfig,
  ClashRunSummary,
  ClashStatus,
  ConstructionPhaseId,
  DetectedClash,
  DisciplineId,
  FloorLevel,
  LayerId,
  MaterialDefinition,
  MaterialId,
  MepRouteNetwork,
  MepSystemType,
  ModelRevisionSnapshot,
  OpeningComponent,
  Point2D,
  Point3D,
  RoomPolygon,
  StructuralAnalysisSetup,
  SystemConnectionEdge,
  ToolId,
  WallComponent,
  WorkspaceViewMode,
} from './types';

const CAD_STORAGE_KEY = 'buildos_canonical_cad_v2';
const UNDERLAY_STORAGE_KEY = 'buildos_blueprint_underlays_v1';

function loadPersistedUnderlays(): Record<string, BlueprintUnderlayConfig | null> {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(UNDERLAY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BlueprintUnderlayConfig | null>) : {};
  } catch {
    return {};
  }
}

function savePersistedUnderlays(underlays: Record<string, BlueprintUnderlayConfig | null>) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(UNDERLAY_STORAGE_KEY, JSON.stringify(underlays));
  } catch {
    // Ignore localStorage quota overflow on large raster underlays
  }
}

interface ProjectHistory {
  undoStack: CanonicalBuildingModel[];
  redoStack: CanonicalBuildingModel[];
}

interface ClipboardPayload {
  walls: WallComponent[];
  objects: BuildingObjectComponent[];
  annotations: AnnotationComponent[];
}

interface PersistedCadPayload {
  modelsByProject?: Record<string, CanonicalBuildingModel>;
  materialOverrides?: Partial<Record<MaterialId, Partial<MaterialDefinition>>>;
}

/**
 * Safely hydrates legacy localStorage CanonicalBuildingModel records that may
 * predate 6-discipline extensions (gridAxes, routes, connections, clashes, etc.).
 */
export function hydrateModel(raw: CanonicalBuildingModel): CanonicalBuildingModel {
  const normalized: CanonicalBuildingModel = {
    ...raw,
    gridAxes: raw.gridAxes || DEFAULT_GRID_AXES.map((a) => ({ ...a })),
    routes: raw.routes || [],
    connections: raw.connections || [],
    structuralAnalysis: raw.structuralAnalysis || {
      deadLoadKpa: 4.8,
      liveLoadKpa: 2.5,
      windLoadKpa: 1.15,
      loadCombination: '1.2D + 1.6L',
      seismicZone: 'SDC-B',
      showSupports: false,
      showLoadVectors: false,
    },
    ceilingCoordination: raw.ceilingCoordination || {
      enabled: false,
      plenumBaseMm: 2700,
      slabSoffitMm: 3400,
      showZones: true,
    },
    clashes: (() => {
      const seenIds = new Set<string>();
      const deduped: DetectedClash[] = [];
      for (const cl of raw.clashes || []) {
        if (!cl?.id || seenIds.has(cl.id)) continue;
        seenIds.add(cl.id);
        deduped.push(cl);
      }
      return deduped;
    })(),
    clashClearanceMm: raw.clashClearanceMm ?? 50,
    clashRules:
      raw.clashRules ||
      createClashRulePreset('full-6-discipline', raw.clashClearanceMm ?? 50),
    lastClashRun: raw.lastClashRun,
  };
  return normalized;
}

function safeLoadPersisted(): PersistedCadPayload {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(CAD_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PersistedCadPayload;
    if (parsed.modelsByProject) {
      const hydrated: Record<string, CanonicalBuildingModel> = {};
      for (const [k, m] of Object.entries(parsed.modelsByProject)) {
        hydrated[k] = hydrateModel(m);
      }
      parsed.modelsByProject = hydrated;
    }
    return parsed;
  } catch {
    return {};
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist(
  modelsByProject: Record<string, CanonicalBuildingModel>,
  materialOverrides: Partial<Record<MaterialId, Partial<MaterialDefinition>>>
) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      window.localStorage.setItem(
        CAD_STORAGE_KEY,
        JSON.stringify({ modelsByProject, materialOverrides })
      );
    } catch {
      // Ignore quota errors
    }
  }, 180);
}

function flushPersistNow(
  modelsByProject: Record<string, CanonicalBuildingModel>,
  materialOverrides: Partial<Record<MaterialId, Partial<MaterialDefinition>>>
) {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  try {
    window.localStorage.setItem(
      CAD_STORAGE_KEY,
      JSON.stringify({ modelsByProject, materialOverrides })
    );
  } catch {
    // Ignore quota errors
  }
}

function nextId(prefix: string, existingIds: string[]): string {
  let maxNum = 100;
  for (const id of existingIds) {
    const match = id.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

function refreshFloorRooms(
  model: CanonicalBuildingModel,
  floorId: string
): RoomPolygon[] {
  const floor = model.floors.find((f) => f.id === floorId);
  const ceil = floor ? floor.floorToFloorMm : 3400;
  const updatedFloorRooms = detectEnclosedRooms(model.walls, floorId, model.rooms, ceil);
  const otherRooms = model.rooms.filter((r) => r.floorId !== floorId);
  return [...otherRooms, ...updatedFloorRooms];
}

export interface BuildingModelStore {
  modelsByProject: Record<string, CanonicalBuildingModel>;
  activeProjectId: string;
  historyByProject: Record<string, ProjectHistory>;
  revisionSnapshotsByProject: Record<string, ModelRevisionSnapshot[]>;
  lastClashRunSummary: ClashRunSummary | null;
  selectedIds: string[];
  hoveredId: string | null;
  activeTool: ToolId;
  activeDiscipline: DisciplineId;
  activePhaseOrder: number; // 1..5, default 5 (all phases visible)
  rebarOverlayVisible: boolean;
  activeRouteSystemType: MepSystemType;
  activeRouteElevationMm: number;
  activeClashId: string | null;
  workspaceMode: WorkspaceViewMode;
  snapEnabled: boolean;
  gridSnapEnabled: boolean;
  gridVisible: boolean;
  orthoLock: boolean;
  isolatedIds: string[] | null;
  clipboard: ClipboardPayload | null;
  materialOverrides: Partial<Record<MaterialId, Partial<MaterialDefinition>>>;
  underlaysByProject: Record<string, BlueprintUnderlayConfig | null>;
  lastSavedAt: string;

  ensureProjectModel: (
    projectId: string,
    projectName: string,
    options?: { isEmptyModel?: boolean; unitMode?: 'metric' | 'imperial' }
  ) => CanonicalBuildingModel;
  getActiveModel: () => CanonicalBuildingModel;
  replaceActiveModelForBranch: (model: CanonicalBuildingModel, label?: string) => void;
  hydrateFromCloud: (projectId: string, model: CanonicalBuildingModel) => void;
  setBlueprintUnderlay: (projectId: string, underlay: BlueprintUnderlayConfig | null) => void;
  importParsedGeometry: (payload: {
    walls: Array<{
      startMm: Point2D;
      endMm: Point2D;
      thicknessMm?: number;
      name?: string;
    }>;
    openings?: Array<{
      kind: 'door' | 'window';
      xMm: number;
      yMm: number;
      widthMm?: number;
      name?: string;
    }>;
    columns?: Array<{
      centerMm: Point2D;
      diameterMm?: number;
    }>;
    roomHints?: Array<{
      name: string;
      centerMm: Point2D;
    }>;
    replaceFloorGeometry?: boolean;
  }) => { wallsCreated: number; openingsCreated: number; columnsCreated: number; roomsDetected: number };

  setWorkspaceMode: (mode: WorkspaceViewMode) => void;
  setActiveTool: (tool: ToolId) => void;
  setActiveDiscipline: (disc: DisciplineId) => void;
  setActivePhaseOrder: (order: number) => void;
  setRebarOverlayVisible: (v: boolean) => void;
  setActiveRouteSystemType: (sys: MepSystemType) => void;
  setActiveRouteElevationMm: (zMm: number) => void;
  setActiveClashId: (id: string | null) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelectId: (id: string) => void;
  setHoveredId: (id: string | null) => void;
  setSnapEnabled: (v: boolean) => void;
  setGridSnapEnabled: (v: boolean) => void;
  setGridVisible: (v: boolean) => void;
  setOrthoLock: (v: boolean) => void;
  setUnitMode: (mode: 'metric' | 'imperial') => void;
  setGridSizeMm: (sizeMm: number) => void;

  // Floor & Layer operations
  setActiveFloor: (floorId: string) => void;
  toggleFloorVisibility: (floorId: string) => void;
  isolateFloor: (floorId: string | null) => void;
  addFloor: (name?: string, floorToFloorMm?: number) => void;
  setActiveLayer: (layerId: LayerId) => void;
  toggleLayerVisibility: (layerId: LayerId) => void;
  toggleLayerLock: (layerId: LayerId) => void;

  // Undo / Redo
  canUndo: () => boolean;
  canRedo: () => boolean;
  undo: () => void;
  redo: () => void;

  // Wall mutations
  addWall: (
    startMm: Point2D,
    endMm: Point2D,
    opts?: Partial<Pick<WallComponent, 'thicknessMm' | 'heightMm' | 'materialId' | 'structuralRole' | 'name'>>
  ) => WallComponent | null;
  updateWall: (id: string, patch: Partial<WallComponent>, skipHistory?: boolean) => void;
  moveWallNodes: (id: string, newStartMm: Point2D, newEndMm: Point2D) => void;
  splitWall: (id: string, splitPointMm: Point2D) => boolean;
  offsetWall: (id: string, offsetDistMm: number) => WallComponent | null;
  joinWalls: (idA: string, idB: string) => boolean;
  trimWallToClosest: (wallId: string, clickPointMm: Point2D) => boolean;

  // Hosted openings (Doors & Windows)
  addOpening: (
    kind: 'door' | 'window',
    hostWallId: string,
    offsetAlongWallMm: number,
    opts?: Partial<OpeningComponent>
  ) => OpeningComponent | null;
  updateOpening: (id: string, patch: Partial<OpeningComponent>) => void;

  // Objects (Architectural, Structural, Electrical, Plumbing, HVAC, Interior)
  addObject: (
    partial: Omit<BuildingObjectComponent, 'id' | 'code' | 'floorId' | 'locked' | 'visible'> & {
      id?: string;
      code?: string;
      floorId?: string;
    }
  ) => BuildingObjectComponent;
  updateObject: (id: string, patch: Partial<BuildingObjectComponent>) => void;

  // 3D MEP Routes & System Graph Connections
  addRoute: (
    partial: Omit<MepRouteNetwork, 'id' | 'code' | 'locked' | 'visible'> & {
      id?: string;
      code?: string;
    }
  ) => MepRouteNetwork;
  updateRoute: (id: string, patch: Partial<MepRouteNetwork>) => void;
  deleteRoute: (id: string) => void;
  acceptProposedRoute: (id: string) => void;
  generateAutoRoute: (opts: {
    discipline: 'Electrical' | 'Plumbing' | 'HVAC';
    systemType: MepSystemType;
    name: string;
    startMm: Point3D;
    endMm: Point3D;
    widthMm?: number;
    heightMm?: number;
    slopePct?: number;
    connectedSourceId?: string;
    connectedTargetId?: string;
    isProposed?: boolean;
  }) => MepRouteNetwork;
  addConnection: (edge: Omit<SystemConnectionEdge, 'id'>) => SystemConnectionEdge;
  removeConnection: (id: string) => void;

  // Structural Analysis, Ceiling Coordination & Clash Engine
  updateStructuralAnalysis: (patch: Partial<StructuralAnalysisSetup>) => void;
  updateCeilingCoordination: (patch: Partial<CeilingCoordinationConfig>) => void;
  updateClashRules: (rules: ClashRuleConfig) => void;
  runClashCheck: (clearanceOrRules?: number | ClashRuleConfig) => DetectedClash[];
  updateClashStatus: (
    clashId: string,
    status: ClashStatus,
    resolutionNote?: string,
    actor?: string
  ) => void;
  assignClash: (clashId: string, assignee: string, actor?: string) => void;
  addClashComment: (clashId: string, text: string, author?: string, role?: string) => void;
  addClashAttachment: (clashId: string, filename: string, actor?: string) => void;
  bulkUpdateClashes: (
    clashIds: string[],
    patch: { status?: ClashStatus; assignee?: string },
    actor?: string
  ) => void;
  applyProposedResolution: (
    clashId: string,
    opts: {
      proposedRoute?: MepRouteNetwork;
      targetElementId?: string;
      deltaZMm?: number;
      summaryNote: string;
    }
  ) => DetectedClash[];
  captureRevisionSnapshot: (label?: string) => ModelRevisionSnapshot;

  // Rooms
  addManualRoom: (polygonMm: Point2D[], name?: string, roomType?: string) => RoomPolygon | null;
  updateRoom: (id: string, patch: Partial<RoomPolygon>) => void;
  detectRoomsOnActiveFloor: () => number;

  // Annotations & Dimensions
  addAnnotation: (
    partial: Omit<AnnotationComponent, 'id' | 'code' | 'floorId' | 'locked' | 'visible'>
  ) => AnnotationComponent;
  updateAnnotation: (id: string, patch: Partial<AnnotationComponent>) => void;

  // Multi-select / Modify / Clipboard / Group / Lock / Hide
  deleteIds: (ids?: string[]) => void;
  duplicateIds: (ids?: string[]) => string[];
  copySelected: () => void;
  pasteClipboard: (offsetMm?: Point2D) => string[];
  mirrorIds: (ids?: string[], axis?: 'x' | 'y') => void;
  rotateIds: (ids?: string[], deltaDeg?: number) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  toggleLockIds: (ids?: string[]) => void;
  toggleHideIds: (ids?: string[]) => void;
  unhideAll: () => void;
  isolateSelection: (ids: string[] | null) => void;

  // Material customizer & Reset
  updateMaterialPreset: (id: MaterialId, patch: Partial<MaterialDefinition>) => void;
  resetActiveProjectToSample: () => void;
  flushPersistence: () => void;
}

const persisted = safeLoadPersisted();
const DEFAULT_PROJECT_ID = 'PRJ-001';
const rawDefault = persisted.modelsByProject?.[DEFAULT_PROJECT_ID];
// Automatically upgrade old default sample if it has zero MEP routes so users immediately see 6-discipline systems
const initialDefaultModel =
  rawDefault && rawDefault.routes && rawDefault.routes.length > 0
    ? hydrateModel(rawDefault)
    : createSampleBuildingModel(DEFAULT_PROJECT_ID, 'Camelback Ridge Pavilion', 'metric');

export const useBuildingStore = create<BuildingModelStore>((set, get) => {
  const commitModel = (
    mutator: (prev: CanonicalBuildingModel) => CanonicalBuildingModel,
    opts?: { recordHistory?: boolean; recomputeRoomsFloorId?: string }
  ) => {
    const state = get();
    const pid = state.activeProjectId;
    const prev = state.modelsByProject[pid] || initialDefaultModel;
    let next = mutator(prev);
    if (opts?.recomputeRoomsFloorId) {
      next = {
        ...next,
        rooms: refreshFloorRooms(next, opts.recomputeRoomsFloorId),
      };
    }
    next = {
      ...next,
      revision: prev.revision + 1,
      updatedAt: new Date().toISOString(),
    };

    const nextModels = { ...state.modelsByProject, [pid]: next };
    const recordHistory = opts?.recordHistory !== false;
    const prevHist = state.historyByProject[pid] || { undoStack: [], redoStack: [] };
    const nextHist = recordHistory
      ? {
          undoStack: [...prevHist.undoStack.slice(-39), prev],
          redoStack: [],
        }
      : prevHist;

    set({
      modelsByProject: nextModels,
      historyByProject: { ...state.historyByProject, [pid]: nextHist },
      lastSavedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    });
    schedulePersist(nextModels, state.materialOverrides);
  };

  return {
    modelsByProject: {
      ...(persisted.modelsByProject || {}),
      [DEFAULT_PROJECT_ID]: initialDefaultModel,
    },
    activeProjectId: DEFAULT_PROJECT_ID,
    historyByProject: {},
    revisionSnapshotsByProject: {
      [DEFAULT_PROJECT_ID]: (() => {
        const loaded = clashService.loadSnapshots(DEFAULT_PROJECT_ID);
        if (loaded.length > 0) return loaded;
        const baseSnap: ModelRevisionSnapshot = {
          id: `SNAP-${DEFAULT_PROJECT_ID}-BASE`,
          label: `REV ${initialDefaultModel.revision} (Baseline)`,
          revision: initialDefaultModel.revision,
          capturedAt: initialDefaultModel.updatedAt,
          model: JSON.parse(JSON.stringify(initialDefaultModel)),
        };
        clashService.saveSnapshots(DEFAULT_PROJECT_ID, [baseSnap]);
        return [baseSnap];
      })(),
    },
    lastClashRunSummary: initialDefaultModel.lastClashRun || null,
    selectedIds: ['W-104'],
    hoveredId: null,
    activeTool: 'select',
    activeDiscipline: 'Architecture',
    activePhaseOrder: 5,
    rebarOverlayVisible: false,
    activeRouteSystemType: 'cold-water',
    activeRouteElevationMm: 2900,
    activeClashId: initialDefaultModel.clashes[0]?.id || null,
    workspaceMode: '2d',
    snapEnabled: true,
    gridSnapEnabled: true,
    gridVisible: true,
    orthoLock: false,
    isolatedIds: null,
    clipboard: null,
    materialOverrides: persisted.materialOverrides || {},
    underlaysByProject: loadPersistedUnderlays(),
    lastSavedAt: 'Saved',

    ensureProjectModel: (projectId, projectName, options) => {
      const state = get();
      let model = state.modelsByProject[projectId];
      if (!model) {
        model = options?.isEmptyModel
          ? createEmptyBuildingModel(projectId, projectName, options.unitMode || 'metric')
          : createSampleBuildingModel(projectId, projectName, options?.unitMode || 'metric');
        const nextModels = { ...state.modelsByProject, [projectId]: model };
        const existingSnaps = clashService.loadSnapshots(projectId);
        let snaps = existingSnaps;
        if (snaps.length === 0) {
          const baseSnap: ModelRevisionSnapshot = {
            id: `SNAP-${projectId}-BASE`,
            label: `REV ${model.revision} (Baseline)`,
            revision: model.revision,
            capturedAt: model.updatedAt,
            model: JSON.parse(JSON.stringify(model)),
          };
          snaps = [baseSnap];
          clashService.saveSnapshots(projectId, snaps);
        }
        set({
          activeProjectId: projectId,
          modelsByProject: nextModels,
          revisionSnapshotsByProject: {
            ...state.revisionSnapshotsByProject,
            [projectId]: snaps,
          },
          lastClashRunSummary: model.lastClashRun || null,
          selectedIds: model.walls[0] ? [model.walls[0].id] : [],
          activeClashId: model.clashes[0]?.id || null,
        });
        schedulePersist(nextModels, state.materialOverrides);
      } else if (state.activeProjectId !== projectId) {
        const hydrated = hydrateModel(model);
        const existingSnaps =
          state.revisionSnapshotsByProject[projectId] || clashService.loadSnapshots(projectId);
        let snaps = existingSnaps;
        if (snaps.length === 0) {
          const baseSnap: ModelRevisionSnapshot = {
            id: `SNAP-${projectId}-BASE`,
            label: `REV ${hydrated.revision} (Baseline)`,
            revision: hydrated.revision,
            capturedAt: hydrated.updatedAt,
            model: JSON.parse(JSON.stringify(hydrated)),
          };
          snaps = [baseSnap];
          clashService.saveSnapshots(projectId, snaps);
        }
        set({
          activeProjectId: projectId,
          modelsByProject: { ...state.modelsByProject, [projectId]: hydrated },
          revisionSnapshotsByProject: {
            ...state.revisionSnapshotsByProject,
            [projectId]: snaps,
          },
          lastClashRunSummary: hydrated.lastClashRun || null,
          selectedIds: hydrated.walls[0] ? [hydrated.walls[0].id] : [],
          activeClashId: hydrated.clashes[0]?.id || null,
          isolatedIds: null,
        });
      }
      return get().modelsByProject[projectId] || initialDefaultModel;
    },

    getActiveModel: () => {
      const state = get();
      return state.modelsByProject[state.activeProjectId] || initialDefaultModel;
    },

    replaceActiveModelForBranch: (incomingModel, label) => {
      const state = get();
      const pid = incomingModel.projectId || state.activeProjectId;
      const hydrated = hydrateModel(JSON.parse(JSON.stringify(incomingModel)) as CanonicalBuildingModel);
      const nextModels = { ...state.modelsByProject, [pid]: hydrated };
      set({
        modelsByProject: nextModels,
        historyByProject: {
          ...state.historyByProject,
          [pid]: { undoStack: [], redoStack: [] },
        },
        lastClashRunSummary: hydrated.lastClashRun || null,
        selectedIds: hydrated.walls[0] ? [hydrated.walls[0].id] : [],
        activeClashId: hydrated.clashes[0]?.id || null,
        isolatedIds: null,
        lastSavedAt: label ? `Branch · ${label}` : 'Branch Switched',
      });
      flushPersistNow(nextModels, state.materialOverrides);
    },

    hydrateFromCloud: (projectId, incomingModel) => {
      const state = get();
      const hydrated = hydrateModel({
        ...incomingModel,
        projectId,
      });
      const nextModels = { ...state.modelsByProject, [projectId]: hydrated };
      set({
        modelsByProject: nextModels,
        lastSavedAt: 'Cloud Synced',
      });
      flushPersistNow(nextModels, state.materialOverrides);
    },

    setBlueprintUnderlay: (projectId, underlay) => {
      const nextUnderlays = {
        ...get().underlaysByProject,
        [projectId]: underlay,
      };
      set({ underlaysByProject: nextUnderlays });
      savePersistedUnderlays(nextUnderlays);
    },

    importParsedGeometry: ({ walls, openings = [], columns = [], roomHints = [], replaceFloorGeometry = false }) => {
      const model = get().getActiveModel();
      const floor = model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0];
      const existingWallIds = replaceFloorGeometry
        ? model.walls.filter((w) => w.floorId !== floor.id).map((w) => w.id)
        : model.walls.map((w) => w.id);
      const existingOpeningIds = replaceFloorGeometry
        ? model.openings.filter((o) => o.floorId !== floor.id).map((o) => o.id)
        : model.openings.map((o) => o.id);
      const existingObjIds = model.objects.map((o) => o.id);

      const createdWalls: WallComponent[] = [];
      for (const w of walls) {
        if (distanceMm(w.startMm, w.endMm) < 120) continue;
        const id = nextId('W', [...existingWallIds, ...createdWalls.map((x) => x.id)]);
        createdWalls.push({
          id,
          code: id,
          name: w.name || `Imported Wall ${id}`,
          floorId: floor.id,
          layerId: 'architecture',
          discipline: 'Architecture',
          phaseId: 'phase-3-enclosure',
          startMm: { x: Math.round(w.startMm.x), y: Math.round(w.startMm.y) },
          endMm: { x: Math.round(w.endMm.x), y: Math.round(w.endMm.y) },
          thicknessMm: Math.max(90, Math.min(600, Math.round(w.thicknessMm || 220))),
          heightMm: Math.min(3400, floor.floorToFloorMm),
          elevationMm: floor.elevationMm,
          materialId: 'travertine',
          structuralRole: (w.thicknessMm || 220) >= 200 ? 'Envelope' : 'Partition',
          lineStyle: 'Solid',
          capStyle: 'Square',
          strokeColor: '#172A35',
          locked: false,
          visible: true,
        });
      }

      const targetWalls = replaceFloorGeometry
        ? [...model.walls.filter((w) => w.floorId !== floor.id), ...createdWalls]
        : [...model.walls, ...createdWalls];
      const floorWalls = targetWalls.filter((w) => w.floorId === floor.id);

      const createdOpenings: OpeningComponent[] = [];
      for (const op of openings) {
        if (floorWalls.length === 0) break;
        let bestWall = floorWalls[0];
        let bestProj = pointToSegmentProjection({ x: op.xMm, y: op.yMm }, bestWall.startMm, bestWall.endMm);
        for (let i = 1; i < floorWalls.length; i++) {
          const w = floorWalls[i];
          const proj = pointToSegmentProjection({ x: op.xMm, y: op.yMm }, w.startMm, w.endMm);
          if (proj.perpDistMm < bestProj.perpDistMm) {
            bestWall = w;
            bestProj = proj;
          }
        }
        if (bestProj.perpDistMm > 2500) continue;
        const prefix = op.kind === 'door' ? 'D' : 'WN';
        const id = nextId(prefix, [...existingOpeningIds, ...createdOpenings.map((o) => o.id)]);
        const rawOpening: OpeningComponent = {
          id,
          code: id,
          kind: op.kind,
          name: op.name || (op.kind === 'door' ? `Imported Door ${id}` : `Imported Window ${id}`),
          floorId: floor.id,
          layerId: 'architecture',
          discipline: 'Architecture',
          phaseId: 'phase-3-enclosure',
          hostWallId: bestWall.id,
          offsetAlongWallMm: Math.round(bestProj.t * wallLengthMm(bestWall)),
          widthMm: Math.max(600, Math.min(4800, Math.round(op.widthMm || (op.kind === 'door' ? 1000 : 1800)))),
          heightMm: op.kind === 'door' ? 2250 : 1600,
          sillElevationMm: op.kind === 'door' ? 0 : 850,
          swingDirection: op.kind === 'door' ? 'left-in' : undefined,
          windowStyle: op.kind === 'window' ? 'Curtain Glazing' : undefined,
          mullionCount: op.kind === 'window' ? 2 : undefined,
          materialId: op.kind === 'door' ? 'oak' : 'glass',
          frameMaterialId: 'metal',
          locked: false,
          visible: true,
        };
        const clamped = clampOpeningsForWall(bestWall, [rawOpening])[0];
        if (clamped) createdOpenings.push(clamped);
      }

      const createdColumns: BuildingObjectComponent[] = [];
      for (const col of columns) {
        const id = nextId('C', [...existingObjIds, ...createdColumns.map((c) => c.id)]);
        const size = Math.max(250, Math.min(900, Math.round(col.diameterMm || 350)));
        createdColumns.push({
          id,
          code: id,
          kind: 'column',
          name: `Imported Column ${id}`,
          floorId: floor.id,
          layerId: 'structure',
          discipline: 'Structural',
          phaseId: 'phase-2-superstructure',
          xMm: Math.round(col.centerMm.x),
          yMm: Math.round(col.centerMm.y),
          zMm: floor.elevationMm,
          widthMm: size,
          depthMm: size,
          heightMm: floor.floorToFloorMm,
          rotationDeg: 0,
          materialId: 'concrete',
          locked: false,
          visible: true,
        });
      }

      let roomsDetected = 0;
      commitModel(
        (m) => {
          const baseWalls = replaceFloorGeometry
            ? m.walls.filter((w) => w.floorId !== floor.id)
            : m.walls;
          const baseOpenings = replaceFloorGeometry
            ? m.openings.filter((o) => o.floorId !== floor.id)
            : m.openings;
          const nextWalls = [...baseWalls, ...createdWalls];
          const nextOpenings = [...baseOpenings, ...createdOpenings];
          const nextObjects = [...m.objects, ...createdColumns];
          const prelim = { ...m, walls: nextWalls, openings: nextOpenings, objects: nextObjects };
          let detected = refreshFloorRooms(prelim, floor.id);
          if (roomHints.length > 0) {
            detected = detected.map((rm) => {
              if (rm.floorId !== floor.id || rm.polygonMm.length < 3) return rm;
              const bounds = computePolygonBoundsMm(rm.polygonMm);
              const cx = (bounds.minX + bounds.maxX) / 2;
              const cy = (bounds.minY + bounds.maxY) / 2;
              let nearest: { name: string; d: number } | null = null;
              for (const h of roomHints) {
                const d = Math.hypot(h.centerMm.x - cx, h.centerMm.y - cy);
                if (d < 4000 && (!nearest || d < nearest.d)) {
                  nearest = { name: h.name, d };
                }
              }
              return nearest ? { ...rm, name: nearest.name } : rm;
            });
          }
          roomsDetected = detected.filter((r) => r.floorId === floor.id).length;
          return {
            ...prelim,
            rooms: detected,
          };
        },
        { recordHistory: true }
      );

      if (createdWalls[0]) {
        set({ selectedIds: [createdWalls[0].id] });
      }
      return {
        wallsCreated: createdWalls.length,
        openingsCreated: createdOpenings.length,
        columnsCreated: createdColumns.length,
        roomsDetected,
      };
    },

    setWorkspaceMode: (mode) => set({ workspaceMode: mode }),
    setActiveTool: (tool) => set({ activeTool: tool }),
    setActiveDiscipline: (disc) => set({ activeDiscipline: disc }),
    setActivePhaseOrder: (order) => set({ activePhaseOrder: Math.max(1, Math.min(5, order)) }),
    setRebarOverlayVisible: (v) => set({ rebarOverlayVisible: v }),
    setActiveRouteSystemType: (sys) => set({ activeRouteSystemType: sys }),
    setActiveRouteElevationMm: (zMm) => set({ activeRouteElevationMm: zMm }),
    setActiveClashId: (id) => set({ activeClashId: id }),
    setSelectedIds: (ids) => set({ selectedIds: ids }),
    toggleSelectId: (id) =>
      set((s) => ({
        selectedIds: s.selectedIds.includes(id)
          ? s.selectedIds.filter((x) => x !== id)
          : [...s.selectedIds, id],
      })),
    setHoveredId: (id) => set({ hoveredId: id }),
    setSnapEnabled: (v) => set({ snapEnabled: v }),
    setGridSnapEnabled: (v) => set({ gridSnapEnabled: v }),
    setGridVisible: (v) => set({ gridVisible: v }),
    setOrthoLock: (v) => set({ orthoLock: v }),

    setUnitMode: (mode) =>
      commitModel((m) => ({ ...m, unitMode: mode }), { recordHistory: false }),

    setGridSizeMm: (sizeMm) =>
      commitModel((m) => ({ ...m, gridSizeMm: Math.max(25, sizeMm) }), { recordHistory: false }),

    setActiveFloor: (floorId) =>
      commitModel((m) => ({ ...m, activeFloorId: floorId }), { recordHistory: false }),

    toggleFloorVisibility: (floorId) =>
      commitModel(
        (m) => ({
          ...m,
          floors: m.floors.map((f) =>
            f.id === floorId ? { ...f, visible: !f.visible } : f
          ),
        }),
        { recordHistory: false }
      ),

    isolateFloor: (floorId) =>
      commitModel(
        (m) => ({
          ...m,
          floors: m.floors.map((f) => ({
            ...f,
            visible: floorId === null ? true : f.id === floorId,
          })),
          ...(floorId ? { activeFloorId: floorId } : {}),
        }),
        { recordHistory: false }
      ),

    addFloor: (name, floorToFloorMm = 3400) =>
      commitModel((m) => {
        const nonRoof = m.floors.filter(
          (f) => f.levelNumber < 99 && !f.name.toLowerCase().includes('roof')
        );
        const maxLevel = nonRoof.reduce((acc, f) => Math.max(acc, f.levelNumber), 0);
        const topElev = m.floors.reduce(
          (acc, f) => Math.max(acc, f.elevationMm + f.floorToFloorMm),
          0
        );
        const nextNum = maxLevel + 1;
        const newFloor: FloorLevel = {
          id: `fl-${m.floors.length + 1}`,
          levelNumber: nextNum,
          name: name || `Level 0${nextNum} · Mezzanine`,
          shortLabel: `Level 0${nextNum}`,
          elevationMm: topElev,
          floorToFloorMm,
          visible: true,
        };
        return {
          ...m,
          floors: [...m.floors, newFloor],
          activeFloorId: newFloor.id,
        };
      }),

    setActiveLayer: (layerId) =>
      commitModel((m) => ({ ...m, activeLayerId: layerId }), { recordHistory: false }),

    toggleLayerVisibility: (layerId) =>
      commitModel(
        (m) => ({
          ...m,
          layers: m.layers.map((l) =>
            l.id === layerId ? { ...l, visible: !l.visible } : l
          ),
        }),
        { recordHistory: false }
      ),

    toggleLayerLock: (layerId) =>
      commitModel(
        (m) => ({
          ...m,
          layers: m.layers.map((l) =>
            l.id === layerId ? { ...l, locked: !l.locked } : l
          ),
        }),
        { recordHistory: false }
      ),

    canUndo: () => {
      const s = get();
      return (s.historyByProject[s.activeProjectId]?.undoStack.length || 0) > 0;
    },

    canRedo: () => {
      const s = get();
      return (s.historyByProject[s.activeProjectId]?.redoStack.length || 0) > 0;
    },

    undo: () => {
      const state = get();
      const pid = state.activeProjectId;
      const hist = state.historyByProject[pid];
      if (!hist || hist.undoStack.length === 0) return;
      const current = state.modelsByProject[pid];
      const previous = hist.undoStack[hist.undoStack.length - 1];
      const nextModels = { ...state.modelsByProject, [pid]: previous };
      set({
        modelsByProject: nextModels,
        historyByProject: {
          ...state.historyByProject,
          [pid]: {
            undoStack: hist.undoStack.slice(0, -1),
            redoStack: [...hist.redoStack, current],
          },
        },
        lastSavedAt: 'Undone',
      });
      schedulePersist(nextModels, state.materialOverrides);
    },

    redo: () => {
      const state = get();
      const pid = state.activeProjectId;
      const hist = state.historyByProject[pid];
      if (!hist || hist.redoStack.length === 0) return;
      const current = state.modelsByProject[pid];
      const nextModel = hist.redoStack[hist.redoStack.length - 1];
      const nextModels = { ...state.modelsByProject, [pid]: nextModel };
      set({
        modelsByProject: nextModels,
        historyByProject: {
          ...state.historyByProject,
          [pid]: {
            undoStack: [...hist.undoStack, current],
            redoStack: hist.redoStack.slice(0, -1),
          },
        },
        lastSavedAt: 'Redone',
      });
      schedulePersist(nextModels, state.materialOverrides);
    },

    addWall: (startMm, endMm, opts) => {
      if (distanceMm(startMm, endMm) < 120) return null;
      const model = get().getActiveModel();
      const floor = model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0];
      const id = nextId('W', model.walls.map((w) => w.id));
      const newWall: WallComponent = {
        id,
        code: id,
        name: opts?.name || `Architectural Wall ${id}`,
        floorId: floor.id,
        layerId:
          model.activeLayerId === 'dimensions' || model.activeLayerId === 'annotations'
            ? 'architecture'
            : model.activeLayerId,
        discipline: 'Architecture',
        phaseId: 'phase-3-enclosure',
        startMm: { x: Math.round(startMm.x), y: Math.round(startMm.y) },
        endMm: { x: Math.round(endMm.x), y: Math.round(endMm.y) },
        thicknessMm: opts?.thicknessMm ?? 220,
        heightMm: opts?.heightMm ?? Math.min(3400, floor.floorToFloorMm),
        elevationMm: floor.elevationMm,
        materialId: opts?.materialId ?? 'travertine',
        structuralRole: opts?.structuralRole ?? 'Partition',
        lineStyle: 'Solid',
        capStyle: 'Square',
        strokeColor: '#172A35',
        locked: false,
        visible: true,
      };
      commitModel(
        (m) => ({
          ...m,
          walls: [...m.walls, newWall],
        }),
        { recomputeRoomsFloorId: floor.id }
      );
      set({ selectedIds: [newWall.id] });
      return newWall;
    },

    updateWall: (id, patch, skipHistory) => {
      const current = get().getActiveModel().walls.find((w) => w.id === id);
      if (!current) return;
      commitModel(
        (m) => {
          const walls = m.walls.map((w) => (w.id === id ? { ...w, ...patch } : w));
          const updatedWall = walls.find((w) => w.id === id)!;
          const openings = clampOpeningsForWall(updatedWall, m.openings);
          return { ...m, walls, openings };
        },
        {
          recordHistory: !skipHistory,
          recomputeRoomsFloorId:
            patch.startMm || patch.endMm || patch.visible !== undefined ? current.floorId : undefined,
        }
      );
    },

    moveWallNodes: (id, newStartMm, newEndMm) => {
      const current = get().getActiveModel().walls.find((w) => w.id === id);
      if (!current || current.locked) return;
      commitModel(
        (m) => {
          const walls = moveWallWithConnectedNodes(m.walls, id, newStartMm, newEndMm, 90);
          let openings = m.openings;
          for (const w of walls) {
            if (w.floorId === current.floorId) {
              openings = clampOpeningsForWall(w, openings);
            }
          }
          return { ...m, walls, openings };
        },
        { recomputeRoomsFloorId: current.floorId }
      );
    },

    splitWall: (id, splitPointMm) => {
      const model = get().getActiveModel();
      const target = model.walls.find((w) => w.id === id);
      if (!target || target.locked) return false;
      const newId = nextId('W', model.walls.map((w) => w.id));
      const res = splitWallAtPoint(target, splitPointMm, model.openings, newId, newId);
      if (!res) return false;
      commitModel(
        (m) => ({
          ...m,
          walls: m.walls.flatMap((w) => (w.id === id ? [res.wallA, res.wallB] : [w])),
          openings: res.updatedOpenings,
        }),
        { recomputeRoomsFloorId: target.floorId }
      );
      set({ selectedIds: [res.wallA.id, res.wallB.id] });
      return true;
    },

    offsetWall: (id, offsetDistMm) => {
      const model = get().getActiveModel();
      const target = model.walls.find((w) => w.id === id);
      if (!target) return null;
      const newId = nextId('W', model.walls.map((w) => w.id));
      const created = offsetWallSegment(target, offsetDistMm, newId, newId);
      commitModel(
        (m) => ({
          ...m,
          walls: [...m.walls, created],
        }),
        { recomputeRoomsFloorId: target.floorId }
      );
      set({ selectedIds: [created.id] });
      return created;
    },

    joinWalls: (idA, idB) => {
      const model = get().getActiveModel();
      const wA = model.walls.find((w) => w.id === idA);
      const wB = model.walls.find((w) => w.id === idB);
      if (!wA || !wB || wA.floorId !== wB.floorId || wA.locked || wB.locked) return false;
      const joined = joinTwoWallsAtIntersection(wA, wB);
      if (!joined) return false;
      commitModel(
        (m) => ({
          ...m,
          walls: m.walls.map((w) => {
            if (w.id === idA) return joined[0];
            if (w.id === idB) return joined[1];
            return w;
          }),
        }),
        { recomputeRoomsFloorId: wA.floorId }
      );
      return true;
    },

    trimWallToClosest: (wallId, clickPointMm) => {
      const model = get().getActiveModel();
      const target = model.walls.find((w) => w.id === wallId);
      if (!target || target.locked) return false;
      const others = model.walls.filter((w) => w.id !== wallId && w.floorId === target.floorId);

      const hitTs: number[] = [];
      for (const other of others) {
        const hit = segmentIntersection(
          target.startMm,
          target.endMm,
          other.startMm,
          other.endMm,
          false
        );
        if (hit && hit.tA > 0.03 && hit.tA < 0.97) {
          hitTs.push(hit.tA);
        }
      }
      if (hitTs.length === 0) return false;
      const clickProj = pointToSegmentProjection(clickPointMm, target.startMm, target.endMm);
      const sorted = hitTs.sort((a, b) => a - b);

      let newStart = target.startMm;
      let newEnd = target.endMm;
      if (clickProj.t < sorted[0]) {
        const tCut = sorted[0];
        newStart = {
          x: Math.round(target.startMm.x + (target.endMm.x - target.startMm.x) * tCut),
          y: Math.round(target.startMm.y + (target.endMm.y - target.startMm.y) * tCut),
        };
      } else {
        const tCut = sorted[sorted.length - 1];
        newEnd = {
          x: Math.round(target.startMm.x + (target.endMm.x - target.startMm.x) * tCut),
          y: Math.round(target.startMm.y + (target.endMm.y - target.startMm.y) * tCut),
        };
      }

      if (distanceMm(newStart, newEnd) < 200) return false;
      commitModel(
        (m) => {
          const walls = m.walls.map((w) =>
            w.id === wallId ? { ...w, startMm: newStart, endMm: newEnd } : w
          );
          const updated = walls.find((w) => w.id === wallId)!;
          return {
            ...m,
            walls,
            openings: clampOpeningsForWall(updated, m.openings),
          };
        },
        { recomputeRoomsFloorId: target.floorId }
      );
      return true;
    },

    addOpening: (kind, hostWallId, offsetAlongWallMm, opts) => {
      const model = get().getActiveModel();
      const wall = model.walls.find((w) => w.id === hostWallId);
      if (!wall || wall.locked) return null;
      const prefix = kind === 'door' ? 'D' : 'WN';
      const id = nextId(prefix, model.openings.map((o) => o.id));
      const widthMm = opts?.widthMm ?? (kind === 'door' ? 1050 : 2200);
      const heightMm =
        opts?.heightMm ??
        (kind === 'door'
          ? Math.min(2400, wall.heightMm - 150)
          : Math.min(1800, wall.heightMm - 900));
      const sillElevationMm = opts?.sillElevationMm ?? (kind === 'door' ? 0 : 850);

      const rawOpening: OpeningComponent = {
        id,
        code: id,
        kind,
        name: opts?.name || (kind === 'door' ? `Architectural Door ${id}` : `Glazed Window ${id}`),
        floorId: wall.floorId,
        layerId: 'architecture',
        discipline: 'Architecture',
        phaseId: 'phase-3-enclosure',
        hostWallId: wall.id,
        offsetAlongWallMm,
        widthMm,
        heightMm,
        sillElevationMm,
        swingDirection: kind === 'door' ? opts?.swingDirection || 'left-in' : undefined,
        windowStyle: kind === 'window' ? opts?.windowStyle || 'Curtain Glazing' : undefined,
        mullionCount: kind === 'window' ? opts?.mullionCount ?? 2 : undefined,
        materialId: opts?.materialId ?? (kind === 'door' ? 'oak' : 'glass'),
        frameMaterialId: opts?.frameMaterialId ?? 'metal',
        locked: false,
        visible: true,
      };

      const clamped = clampOpeningsForWall(wall, [rawOpening])[0];
      commitModel((m) => ({
        ...m,
        openings: [...m.openings, clamped],
      }));
      set({ selectedIds: [clamped.id] });
      return clamped;
    },

    updateOpening: (id, patch) => {
      commitModel((m) => {
        const openings = m.openings.map((o) => (o.id === id ? { ...o, ...patch } : o));
        const target = openings.find((o) => o.id === id);
        if (!target) return m;
        const host = m.walls.find((w) => w.id === target.hostWallId);
        if (!host) return { ...m, openings };
        return {
          ...m,
          openings: clampOpeningsForWall(host, openings),
        };
      });
    },

    addObject: (partial) => {
      const model = get().getActiveModel();
      const prefixMap: Record<BuildingObjectComponent['kind'], string> = {
        column: 'C',
        beam: 'STR',
        slab: 'SLB',
        stair: 'ST',
        roof: 'RF',
        furniture: 'FN',
        mep: 'MEP',
        footing: 'FTG',
        pedestal: 'PED',
        'shear-wall': 'SW',
        'retaining-wall': 'RW',
        bracing: 'BRC',
        balcony: 'BAL',
        'electrical-panel': 'EP',
        'electrical-device': 'ED',
        'plumbing-fixture': 'PFX',
        'plumbing-equipment': 'PEQ',
        'hvac-equipment': 'HEQ',
        'hvac-terminal': 'HTM',
      };
      const prefix = prefixMap[partial.kind] || 'OBJ';
      const id = partial.id || nextId(prefix, model.objects.map((o) => o.id));
      const floorId = partial.floorId || model.activeFloorId;
      const created: BuildingObjectComponent = {
        ...partial,
        id,
        code: partial.code || id,
        floorId,
        locked: false,
        visible: true,
      };
      commitModel((m) => ({
        ...m,
        objects: [...m.objects, created],
      }));
      set({ selectedIds: [created.id] });
      return created;
    },

    updateObject: (id, patch) => {
      commitModel((m) => ({
        ...m,
        objects: m.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      }));
    },

    addRoute: (partial) => {
      const model = get().getActiveModel();
      const prefix =
        partial.discipline === 'Electrical'
          ? 'RT-ELC'
          : partial.discipline === 'Plumbing'
            ? 'RT-PLM'
            : 'RT-HVC';
      const id =
        partial.id ||
        nextId(
          prefix,
          (model.routes || []).map((r) => r.id)
        );
      const created: MepRouteNetwork = {
        ...partial,
        id,
        code: partial.code || id,
        locked: false,
        visible: true,
      };
      commitModel((m) => ({
        ...m,
        routes: [...(m.routes || []), created],
      }));
      set({ selectedIds: [created.id] });
      return created;
    },

    updateRoute: (id, patch) => {
      commitModel((m) => ({
        ...m,
        routes: (m.routes || []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
    },

    deleteRoute: (id) => {
      commitModel((m) => ({
        ...m,
        routes: (m.routes || []).filter((r) => r.id !== id),
      }));
      set((s) => ({ selectedIds: s.selectedIds.filter((x) => x !== id) }));
    },

    acceptProposedRoute: (id) => {
      commitModel((m) => ({
        ...m,
        routes: (m.routes || []).map((r) =>
          r.id === id ? { ...r, isProposed: false, notes: 'Approved engineer route' } : r
        ),
      }));
    },

    generateAutoRoute: ({
      discipline,
      systemType,
      name,
      startMm,
      endMm,
      widthMm,
      heightMm,
      slopePct = 0,
      connectedSourceId,
      connectedTargetId,
      isProposed = false,
    }) => {
      const model = get().getActiveModel();
      const floor = model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0];
      const plenumZ = (floor?.elevationMm ?? 0) + (discipline === 'HVAC' ? 2900 : discipline === 'Electrical' ? 3040 : 2800);
      const points = generateAutoRoutePath(model, startMm, endMm, {
        floorId: floor.id,
        plenumZMm: plenumZ,
        slopePct,
      });

      const isRect =
        systemType === 'cable-tray' ||
        systemType === 'trunking' ||
        systemType === 'supply-duct' ||
        systemType === 'return-duct' ||
        systemType === 'exhaust-duct' ||
        systemType === 'fresh-air-duct';

      const defW =
        widthMm ??
        (discipline === 'HVAC' ? 450 : systemType === 'cable-tray' ? 280 : discipline === 'Plumbing' ? 75 : 32);
      const defH = heightMm ?? (isRect ? (discipline === 'HVAC' ? 260 : 75) : defW);
      const layerId: LayerId =
        discipline === 'Electrical' ? 'electrical' : discipline === 'Plumbing' ? 'plumbing' : 'hvac';

      return get().addRoute({
        name,
        discipline,
        systemType,
        floorId: floor.id,
        layerId,
        profile: isRect ? 'rectangular' : 'circular',
        widthMm: defW,
        heightMm: defH,
        slopePct,
        flowDirection: 'forward',
        materialId: systemType === 'drainage' || systemType === 'sewage' ? 'stone' : 'metal',
        phaseId: 'phase-4-mep' as ConstructionPhaseId,
        pointsMm: points,
        connectedSourceId,
        connectedTargetId,
        isProposed,
      });
    },

    addConnection: (edge) => {
      const model = get().getActiveModel();
      const id = nextId(
        'CON',
        (model.connections || []).map((c) => c.id)
      );
      const created: SystemConnectionEdge = { ...edge, id };
      commitModel((m) => ({
        ...m,
        connections: [...(m.connections || []), created],
      }));
      return created;
    },

    removeConnection: (id) => {
      commitModel((m) => ({
        ...m,
        connections: (m.connections || []).filter((c) => c.id !== id),
      }));
    },

    updateStructuralAnalysis: (patch) => {
      commitModel(
        (m) => ({
          ...m,
          structuralAnalysis: { ...m.structuralAnalysis, ...patch },
        }),
        { recordHistory: false }
      );
    },

    updateCeilingCoordination: (patch) => {
      commitModel(
        (m) => ({
          ...m,
          ceilingCoordination: { ...m.ceilingCoordination, ...patch },
        }),
        { recordHistory: false }
      );
    },

    updateClashRules: (rules) => {
      const model = get().getActiveModel();
      clashService.saveRules(model.projectId, rules);
      commitModel(
        (m) => ({
          ...m,
          clashClearanceMm: rules.defaultClearanceMm,
          clashRules: rules,
        }),
        { recordHistory: false }
      );
    },

    runClashCheck: (clearanceOrRules) => {
      const model = get().getActiveModel();
      const effectiveConfig: number | ClashRuleConfig =
        clearanceOrRules !== undefined
          ? clearanceOrRules
          : model.clashRules || model.clashClearanceMm || 50;
      const { clashes: results, summary } = runGeometricClashDetectionWithSummary(
        model,
        effectiveConfig
      );
      const nextRules =
        typeof effectiveConfig === 'number'
          ? {
              ...(model.clashRules || createClashRulePreset('full-6-discipline', effectiveConfig)),
              defaultClearanceMm: effectiveConfig,
            }
          : effectiveConfig;
      const prevActive = get().activeClashId;
      const stillExists = prevActive && results.some((c) => c.id === prevActive);
      commitModel(
        (m) => ({
          ...m,
          clashClearanceMm: nextRules.defaultClearanceMm,
          clashRules: nextRules,
          clashes: results,
          lastClashRun: summary,
        }),
        { recordHistory: false }
      );
      set({
        lastClashRunSummary: summary,
        activeClashId: stillExists ? prevActive : results[0]?.id || null,
      });
      return results;
    },

    updateClashStatus: (clashId, status, resolutionNote, actor = 'BIM Coordinator') => {
      const now = new Date().toISOString();
      commitModel((m) => ({
        ...m,
        clashes: (m.clashes || []).map((c) =>
          c.id === clashId
            ? {
                ...c,
                status,
                resolutionNote: resolutionNote !== undefined ? resolutionNote : c.resolutionNote,
                history: [
                  ...(c.history || []),
                  {
                    id: `HIST-${Date.now().toString(36)}`,
                    actor,
                    action: `Status changed to ${status}${resolutionNote ? ` (${resolutionNote})` : ''}`,
                    timestamp: now,
                  },
                ],
              }
            : c
        ),
      }));
    },

    assignClash: (clashId, assignee, actor = 'BIM Coordinator') => {
      const now = new Date().toISOString();
      commitModel((m) => ({
        ...m,
        clashes: (m.clashes || []).map((c) =>
          c.id === clashId
            ? {
                ...c,
                assignee,
                status: c.status === 'Open' ? 'Assigned' : c.status,
                history: [
                  ...(c.history || []),
                  {
                    id: `HIST-${Date.now().toString(36)}`,
                    actor,
                    action: `Assigned to ${assignee}`,
                    timestamp: now,
                  },
                ],
              }
            : c
        ),
      }));
    },

    addClashComment: (clashId, text, author = 'Marcus Vance', role = 'BIM Lead') => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      commitModel((m) => ({
        ...m,
        clashes: (m.clashes || []).map((c) =>
          c.id === clashId
            ? {
                ...c,
                comments: [
                  ...(c.comments || []),
                  {
                    id: `CMT-${Date.now().toString(36)}`,
                    author,
                    role,
                    text: trimmed,
                    createdAt: now,
                  },
                ],
                history: [
                  ...(c.history || []),
                  {
                    id: `HIST-${Date.now().toString(36)}`,
                    actor: author,
                    action: 'Added coordination comment',
                    timestamp: now,
                  },
                ],
              }
            : c
        ),
      }));
    },

    addClashAttachment: (clashId, filename, actor = 'BIM Coordinator') => {
      const trimmed = filename.trim();
      if (!trimmed) return;
      const now = new Date().toISOString();
      commitModel((m) => ({
        ...m,
        clashes: (m.clashes || []).map((c) =>
          c.id === clashId
            ? {
                ...c,
                attachments: [...(c.attachments || []), trimmed],
                history: [
                  ...(c.history || []),
                  {
                    id: `HIST-${Date.now().toString(36)}`,
                    actor,
                    action: `Attached reference ${trimmed}`,
                    timestamp: now,
                  },
                ],
              }
            : c
        ),
      }));
    },

    bulkUpdateClashes: (clashIds, patch, actor = 'BIM Coordinator') => {
      if (clashIds.length === 0) return;
      const idSet = new Set(clashIds);
      const now = new Date().toISOString();
      commitModel((m) => ({
        ...m,
        clashes: (m.clashes || []).map((c) => {
          if (!idSet.has(c.id)) return c;
          const actions: string[] = [];
          if (patch.status) actions.push(`Bulk status → ${patch.status}`);
          if (patch.assignee) actions.push(`Bulk assigned → ${patch.assignee}`);
          return {
            ...c,
            status: patch.status ?? c.status,
            assignee: patch.assignee ?? c.assignee,
            history: [
              ...(c.history || []),
              {
                id: `HIST-${Date.now().toString(36)}-${c.id}`,
                actor,
                action: actions.join(' · ') || 'Bulk updated',
                timestamp: now,
              },
            ],
          };
        }),
      }));
    },

    applyProposedResolution: (clashId, opts) => {
      const now = new Date().toISOString();
      commitModel((m) => {
        const nextRoutes = opts.proposedRoute
          ? (m.routes || []).map((r) =>
              r.id === opts.proposedRoute!.id
                ? { ...opts.proposedRoute!, isProposed: false }
                : r
            )
          : m.routes;
        const nextObjects =
          opts.targetElementId && typeof opts.deltaZMm === 'number'
            ? m.objects.map((o) =>
                o.id === opts.targetElementId ? { ...o, zMm: o.zMm + opts.deltaZMm! } : o
              )
            : m.objects;
        const nextClashes = (m.clashes || []).map((c) =>
          c.id === clashId
            ? {
                ...c,
                status: 'Resolved' as ClashStatus,
                resolutionNote: opts.summaryNote,
                history: [
                  ...(c.history || []),
                  {
                    id: `HIST-${Date.now().toString(36)}`,
                    actor: 'Coordination Engine',
                    action: `Applied verified geometry fix: ${opts.summaryNote}`,
                    timestamp: now,
                  },
                ],
              }
            : c
        );
        return {
          ...m,
          routes: nextRoutes,
          objects: nextObjects,
          clashes: nextClashes,
        };
      });
      return get().runClashCheck();
    },

    captureRevisionSnapshot: (label) => {
      const state = get();
      const model = get().getActiveModel();
      const pid = model.projectId;
      const existing = state.revisionSnapshotsByProject[pid] || [];
      const snap: ModelRevisionSnapshot = {
        id: `SNAP-${pid}-${Date.now().toString(36)}`,
        label: label || `REV ${model.revision} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        revision: model.revision,
        capturedAt: new Date().toISOString(),
        model: JSON.parse(JSON.stringify(model)),
      };
      const nextSnaps = [...existing, snap];
      clashService.saveSnapshots(pid, nextSnaps);
      set({
        revisionSnapshotsByProject: {
          ...state.revisionSnapshotsByProject,
          [pid]: nextSnaps,
        },
      });
      return snap;
    },

    addManualRoom: (polygonMm, name, roomType) => {
      if (polygonMm.length < 3) return null;
      const model = get().getActiveModel();
      const id = nextId('RM', model.rooms.map((r) => r.id));
      const bounds = computePolygonBoundsMm(polygonMm);
      const areaSqM = computePolygonAreaSqM(polygonMm);
      const perimeterMm = computePolygonPerimeterMm(polygonMm);
      const floor = model.floors.find((f) => f.id === model.activeFloorId);
      const room: RoomPolygon = {
        id,
        code: id,
        name: name || `Custom Zone ${id}`,
        roomType: roomType || 'Architectural Zone',
        floorId: model.activeFloorId,
        layerId: 'architecture',
        polygonMm,
        areaSqM,
        perimeterMm,
        boundingWidthMm: bounds.widthMm,
        boundingDepthMm: bounds.depthMm,
        ceilingHeightMm: floor?.floorToFloorMm || 3400,
        materialId: 'ceramic',
        wallFinishMaterialId: 'plaster',
        ceilingFinishMaterialId: 'plaster',
        interiorLightingLevel: 1.0,
        hvacZone: 'HVAC-Z1',
        isAutoDetected: false,
        visible: true,
        locked: false,
      };
      commitModel((m) => ({
        ...m,
        rooms: [...m.rooms, room],
      }));
      set({ selectedIds: [room.id] });
      return room;
    },

    updateRoom: (id, patch) => {
      commitModel((m) => ({
        ...m,
        rooms: m.rooms.map((r) => {
          if (r.id !== id) return r;
          const updated = { ...r, ...patch };
          if (patch.polygonMm) {
            const bounds = computePolygonBoundsMm(patch.polygonMm);
            updated.areaSqM = computePolygonAreaSqM(patch.polygonMm);
            updated.perimeterMm = computePolygonPerimeterMm(patch.polygonMm);
            updated.boundingWidthMm = bounds.widthMm;
            updated.boundingDepthMm = bounds.depthMm;
            updated.isAutoDetected = false;
          }
          return updated;
        }),
      }));
    },

    detectRoomsOnActiveFloor: () => {
      const model = get().getActiveModel();
      let count = 0;
      commitModel(
        (m) => {
          const updatedRooms = refreshFloorRooms(m, m.activeFloorId);
          count = updatedRooms.filter((r) => r.floorId === m.activeFloorId && r.visible).length;
          return { ...m, rooms: updatedRooms };
        },
        { recordHistory: true }
      );
      return count;
    },

    addAnnotation: (partial) => {
      const model = get().getActiveModel();
      const prefix =
        partial.kind === 'text' ? 'TXT' : partial.kind === 'area-measure' ? 'AREA' : 'DIM';
      const id = nextId(prefix, model.annotations.map((a) => a.id));
      const ann: AnnotationComponent = {
        ...partial,
        id,
        code: id,
        floorId: model.activeFloorId,
        locked: false,
        visible: true,
      };
      commitModel((m) => ({
        ...m,
        annotations: [...m.annotations, ann],
      }));
      set({ selectedIds: [ann.id] });
      return ann;
    },

    updateAnnotation: (id, patch) => {
      commitModel((m) => ({
        ...m,
        annotations: m.annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      }));
    },

    deleteIds: (idsArg) => {
      const ids = idsArg ?? get().selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const model = get().getActiveModel();
      const affectedFloor = model.activeFloorId;
      commitModel(
        (m) => {
          const walls = m.walls.filter((w) => !idSet.has(w.id) || w.locked);
          const survivingWallIds = new Set(walls.map((w) => w.id));
          const openings = m.openings.filter(
            (o) => (!idSet.has(o.id) || o.locked) && survivingWallIds.has(o.hostWallId)
          );
          const objects = m.objects.filter((o) => !idSet.has(o.id) || o.locked);
          const routes = (m.routes || []).filter((r) => !idSet.has(r.id) || r.locked);
          const annotations = m.annotations.filter((a) => !idSet.has(a.id) || a.locked);
          const rooms = m.rooms.filter((r) => !idSet.has(r.id) || r.isAutoDetected || r.locked);
          return { ...m, walls, openings, objects, routes, annotations, rooms };
        },
        { recomputeRoomsFloorId: affectedFloor }
      );
      set({ selectedIds: [] });
    },

    duplicateIds: (idsArg) => {
      const ids = idsArg ?? get().selectedIds;
      if (ids.length === 0) return [];
      const idSet = new Set(ids);
      const model = get().getActiveModel();
      const createdIds: string[] = [];
      const offset = 600;

      commitModel(
        (m) => {
          const walls = [...m.walls];
          const objects = [...m.objects];
          const annotations = [...m.annotations];

          for (const w of m.walls) {
            if (!idSet.has(w.id)) continue;
            const nid = nextId('W', walls.map((x) => x.id));
            createdIds.push(nid);
            walls.push({
              ...w,
              id: nid,
              code: nid,
              name: `${w.name} Copy`,
              startMm: { x: w.startMm.x + offset, y: w.startMm.y + offset },
              endMm: { x: w.endMm.x + offset, y: w.endMm.y + offset },
              locked: false,
            });
          }

          for (const o of m.objects) {
            if (!idSet.has(o.id)) continue;
            const nid = nextId(o.code.split('-')[0] || 'OBJ', objects.map((x) => x.id));
            createdIds.push(nid);
            objects.push({
              ...o,
              id: nid,
              code: nid,
              name: `${o.name} Copy`,
              xMm: o.xMm + offset,
              yMm: o.yMm + offset,
              locked: false,
            });
          }

          for (const a of m.annotations) {
            if (!idSet.has(a.id)) continue;
            const nid = nextId('ANN', annotations.map((x) => x.id));
            createdIds.push(nid);
            annotations.push({
              ...a,
              id: nid,
              code: nid,
              pointsMm: a.pointsMm.map((p) => ({ x: p.x + offset, y: p.y + offset })),
              locked: false,
            });
          }

          return { ...m, walls, objects, annotations };
        },
        { recomputeRoomsFloorId: model.activeFloorId }
      );
      if (createdIds.length > 0) set({ selectedIds: createdIds });
      return createdIds;
    },

    copySelected: () => {
      const state = get();
      const idSet = new Set(state.selectedIds);
      const model = state.getActiveModel();
      set({
        clipboard: {
          walls: model.walls.filter((w) => idSet.has(w.id)),
          objects: model.objects.filter((o) => idSet.has(o.id)),
          annotations: model.annotations.filter((a) => idSet.has(a.id)),
        },
      });
    },

    pasteClipboard: (offsetMm = { x: 800, y: 800 }) => {
      const state = get();
      const clip = state.clipboard;
      if (!clip) return [];
      const createdIds: string[] = [];
      const model = state.getActiveModel();

      commitModel(
        (m) => {
          const walls = [...m.walls];
          const objects = [...m.objects];
          const annotations = [...m.annotations];

          for (const w of clip.walls) {
            const nid = nextId('W', walls.map((x) => x.id));
            createdIds.push(nid);
            walls.push({
              ...w,
              id: nid,
              code: nid,
              floorId: m.activeFloorId,
              startMm: { x: w.startMm.x + offsetMm.x, y: w.startMm.y + offsetMm.y },
              endMm: { x: w.endMm.x + offsetMm.x, y: w.endMm.y + offsetMm.y },
              locked: false,
            });
          }
          for (const o of clip.objects) {
            const nid = nextId(o.code.split('-')[0] || 'OBJ', objects.map((x) => x.id));
            createdIds.push(nid);
            objects.push({
              ...o,
              id: nid,
              code: nid,
              floorId: m.activeFloorId,
              xMm: o.xMm + offsetMm.x,
              yMm: o.yMm + offsetMm.y,
              locked: false,
            });
          }
          for (const a of clip.annotations) {
            const nid = nextId('ANN', annotations.map((x) => x.id));
            createdIds.push(nid);
            annotations.push({
              ...a,
              id: nid,
              code: nid,
              floorId: m.activeFloorId,
              pointsMm: a.pointsMm.map((p) => ({ x: p.x + offsetMm.x, y: p.y + offsetMm.y })),
              locked: false,
            });
          }
          return { ...m, walls, objects, annotations };
        },
        { recomputeRoomsFloorId: model.activeFloorId }
      );
      if (createdIds.length > 0) set({ selectedIds: createdIds });
      return createdIds;
    },

    mirrorIds: (idsArg, axis = 'x') => {
      const ids = idsArg ?? get().selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const model = get().getActiveModel();

      let sumX = 0;
      let sumY = 0;
      let count = 0;
      for (const w of model.walls) {
        if (!idSet.has(w.id)) continue;
        sumX += w.startMm.x + w.endMm.x;
        sumY += w.startMm.y + w.endMm.y;
        count += 2;
      }
      for (const o of model.objects) {
        if (!idSet.has(o.id)) continue;
        sumX += o.xMm;
        sumY += o.yMm;
        count += 1;
      }
      if (count === 0) return;
      const cx = sumX / count;
      const cy = sumY / count;

      const mirrorPt = (p: Point2D): Point2D =>
        axis === 'x'
          ? { x: Math.round(2 * cx - p.x), y: p.y }
          : { x: p.x, y: Math.round(2 * cy - p.y) };

      commitModel(
        (m) => ({
          ...m,
          walls: m.walls.map((w) =>
            idSet.has(w.id) && !w.locked
              ? { ...w, startMm: mirrorPt(w.startMm), endMm: mirrorPt(w.endMm) }
              : w
          ),
          objects: m.objects.map((o) =>
            idSet.has(o.id) && !o.locked
              ? {
                  ...o,
                  xMm: mirrorPt({ x: o.xMm, y: o.yMm }).x,
                  yMm: mirrorPt({ x: o.xMm, y: o.yMm }).y,
                  rotationDeg: (360 - o.rotationDeg) % 360,
                }
              : o
          ),
          openings: m.openings.map((op) => {
            if (!idSet.has(op.id) || op.locked || !op.swingDirection) return op;
            const flipMap: Record<string, OpeningComponent['swingDirection']> = {
              'left-in': 'right-in',
              'right-in': 'left-in',
              'left-out': 'right-out',
              'right-out': 'left-out',
              pivot: 'pivot',
            };
            return { ...op, swingDirection: flipMap[op.swingDirection] || op.swingDirection };
          }),
        }),
        { recomputeRoomsFloorId: model.activeFloorId }
      );
    },

    rotateIds: (idsArg, deltaDeg = 90) => {
      const ids = idsArg ?? get().selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const model = get().getActiveModel();
      const rad = (deltaDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      commitModel(
        (m) => ({
          ...m,
          walls: m.walls.map((w) => {
            if (!idSet.has(w.id) || w.locked) return w;
            const cx = (w.startMm.x + w.endMm.x) / 2;
            const cy = (w.startMm.y + w.endMm.y) / 2;
            const rot = (p: Point2D): Point2D => {
              const dx = p.x - cx;
              const dy = p.y - cy;
              return {
                x: Math.round(cx + dx * cos - dy * sin),
                y: Math.round(cy + dx * sin + dy * cos),
              };
            };
            return { ...w, startMm: rot(w.startMm), endMm: rot(w.endMm) };
          }),
          objects: m.objects.map((o) =>
            idSet.has(o.id) && !o.locked
              ? { ...o, rotationDeg: (((o.rotationDeg + deltaDeg) % 360) + 360) % 360 }
              : o
          ),
        }),
        { recomputeRoomsFloorId: model.activeFloorId }
      );
    },

    groupSelected: () => {
      const ids = get().selectedIds;
      if (ids.length < 2) return;
      const groupId = `GRP-${Date.now().toString().slice(-5)}`;
      const idSet = new Set(ids);
      commitModel((m) => ({
        ...m,
        walls: m.walls.map((w) => (idSet.has(w.id) ? { ...w, groupId } : w)),
        openings: m.openings.map((o) => (idSet.has(o.id) ? { ...o, groupId } : o)),
        objects: m.objects.map((o) => (idSet.has(o.id) ? { ...o, groupId } : o)),
        annotations: m.annotations.map((a) => (idSet.has(a.id) ? { ...a, groupId } : a)),
      }));
    },

    ungroupSelected: () => {
      const ids = get().selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      commitModel((m) => ({
        ...m,
        walls: m.walls.map((w) => (idSet.has(w.id) ? { ...w, groupId: undefined } : w)),
        openings: m.openings.map((o) => (idSet.has(o.id) ? { ...o, groupId: undefined } : o)),
        objects: m.objects.map((o) => (idSet.has(o.id) ? { ...o, groupId: undefined } : o)),
        annotations: m.annotations.map((a) => (idSet.has(a.id) ? { ...a, groupId: undefined } : a)),
      }));
    },

    toggleLockIds: (idsArg) => {
      const ids = idsArg ?? get().selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      commitModel((m) => ({
        ...m,
        walls: m.walls.map((w) => (idSet.has(w.id) ? { ...w, locked: !w.locked } : w)),
        openings: m.openings.map((o) => (idSet.has(o.id) ? { ...o, locked: !o.locked } : o)),
        objects: m.objects.map((o) => (idSet.has(o.id) ? { ...o, locked: !o.locked } : o)),
        routes: (m.routes || []).map((r) => (idSet.has(r.id) ? { ...r, locked: !r.locked } : r)),
        rooms: m.rooms.map((r) => (idSet.has(r.id) ? { ...r, locked: !r.locked } : r)),
        annotations: m.annotations.map((a) => (idSet.has(a.id) ? { ...a, locked: !a.locked } : a)),
      }));
    },

    toggleHideIds: (idsArg) => {
      const ids = idsArg ?? get().selectedIds;
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      commitModel((m) => ({
        ...m,
        walls: m.walls.map((w) => (idSet.has(w.id) ? { ...w, visible: !w.visible } : w)),
        openings: m.openings.map((o) => (idSet.has(o.id) ? { ...o, visible: !o.visible } : o)),
        objects: m.objects.map((o) => (idSet.has(o.id) ? { ...o, visible: !o.visible } : o)),
        routes: (m.routes || []).map((r) => (idSet.has(r.id) ? { ...r, visible: !r.visible } : r)),
        rooms: m.rooms.map((r) => (idSet.has(r.id) ? { ...r, visible: !r.visible } : r)),
        annotations: m.annotations.map((a) => (idSet.has(a.id) ? { ...a, visible: !a.visible } : a)),
      }));
    },

    unhideAll: () => {
      set({ isolatedIds: null });
      commitModel((m) => ({
        ...m,
        walls: m.walls.map((w) => ({ ...w, visible: true })),
        openings: m.openings.map((o) => ({ ...o, visible: true })),
        objects: m.objects.map((o) => ({ ...o, visible: true })),
        routes: (m.routes || []).map((r) => ({ ...r, visible: true })),
        rooms: m.rooms.map((r) => ({ ...r, visible: true })),
        annotations: m.annotations.map((a) => ({ ...a, visible: true })),
      }));
    },

    isolateSelection: (ids) => set({ isolatedIds: ids && ids.length > 0 ? ids : null }),

    updateMaterialPreset: (id, patch) => {
      const state = get();
      const nextOverrides = {
        ...state.materialOverrides,
        [id]: { ...(state.materialOverrides[id] || {}), ...patch },
      };
      set({
        materialOverrides: nextOverrides,
        lastSavedAt: 'Saved · Material',
      });
      schedulePersist(state.modelsByProject, nextOverrides);
    },

    resetActiveProjectToSample: () => {
      const state = get();
      const pid = state.activeProjectId;
      const curr = state.modelsByProject[pid];
      const fresh = createSampleBuildingModel(
        pid,
        curr?.projectName || 'Camelback Ridge Pavilion',
        curr?.unitMode || 'metric'
      );
      const nextModels = { ...state.modelsByProject, [pid]: fresh };
      set({
        modelsByProject: nextModels,
        selectedIds: ['W-104'],
        activeClashId: fresh.clashes[0]?.id || null,
        lastSavedAt: 'Reset · 6-Discipline Sample',
      });
      flushPersistNow(nextModels, state.materialOverrides);
    },

    flushPersistence: () => {
      const state = get();
      flushPersistNow(state.modelsByProject, state.materialOverrides);
      set({ lastSavedAt: 'Saved · Just now' });
    },
  };
});

export { wallAngleDeg, wallLengthMm };
export type { CadLayer };


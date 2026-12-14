import type {
  BuildingObjectComponent,
  ConstructionPhaseId,
  DetectedClash,
  DisciplineId,
  FloorLevel,
  MaterialDefinition,
  MepRouteNetwork,
  RoomPolygon,
  StructuralGridAxis,
  SystemConnectionEdge,
  WallComponent,
  OpeningComponent,
} from './types';

/**
 * MongoDB & FastAPI Reference Architecture Contracts (Design Specification)
 *
 * Split-collection architecture designed for multi-discipline BIM persistence
 * without loading monolithic JSON blobs on every edit.
 */
export interface MongoUserDocument {
  _id: string;
  email: string;
  fullName: string;
  role: 'architect' | 'structural_engineer' | 'mep_engineer' | 'interior_designer' | 'viewer';
  organizationId: string;
  createdAt: string;
}

export interface MongoProjectDocument {
  _id: string;
  code: string;
  name: string;
  location: string;
  unitMode: 'metric' | 'imperial';
  ownerId: string;
  memberIds: string[];
  activeRevision: number;
  createdAt: string;
  updatedAt: string;
}

export interface MongoBuildingDocument {
  _id: string;
  projectId: string;
  name: string;
  gridAxes: StructuralGridAxis[];
  originMm: { x: number; y: number; z: number };
}

export interface MongoFloorDocument extends FloorLevel {
  _id: string;
  projectId: string;
  buildingId: string;
}

export interface MongoComponentDocument {
  _id: string;
  projectId: string;
  buildingId: string;
  floorId: string;
  discipline: DisciplineId;
  phaseId: ConstructionPhaseId;
  entityType: 'wall' | 'opening' | 'room' | 'object';
  payload: WallComponent | OpeningComponent | RoomPolygon | BuildingObjectComponent;
  updatedAt: string;
}

export interface MongoEngineeringSystemDocument {
  _id: string;
  projectId: string;
  discipline: 'Structural' | 'Electrical' | 'Plumbing' | 'HVAC';
  systemCode: string;
  name: string;
  designBasisNotes: string;
  componentIds: string[];
}

export interface MongoConnectionDocument extends SystemConnectionEdge {
  _id: string;
  projectId: string;
}

export interface MongoRoutingNetworkDocument extends MepRouteNetwork {
  _id: string;
  projectId: string;
  buildingId: string;
}

export interface MongoMaterialDocument extends MaterialDefinition {
  _id: string;
  projectId?: string;
}

export interface MongoClashResultDocument extends DetectedClash {
  _id: string;
  projectId: string;
  revision: number;
}

export interface MongoModelRevisionDocument {
  _id: string;
  projectId: string;
  revisionNumber: number;
  authorId: string;
  summary: string;
  deltaCounts: Record<DisciplineId, number>;
  createdAt: string;
}

export interface MongoProjectDocumentRecord {
  _id: string;
  projectId: string;
  title: string;
  category: 'dwg' | 'ifc' | 'pdf' | 'schedule_csv' | 'report';
  storageKey: string;
  uploadedBy: string;
  createdAt: string;
}

export interface BuildOSMongoCollectionsMap {
  users: MongoUserDocument;
  projects: MongoProjectDocument;
  buildings: MongoBuildingDocument;
  floors: MongoFloorDocument;
  components: MongoComponentDocument;
  engineering_systems: MongoEngineeringSystemDocument;
  connections: MongoConnectionDocument;
  routing_networks: MongoRoutingNetworkDocument;
  materials: MongoMaterialDocument;
  clash_results: MongoClashResultDocument;
  model_revisions: MongoModelRevisionDocument;
  documents: MongoProjectDocumentRecord;
}

export const FASTAPI_ENDPOINTS_SPEC = [
  'GET /api/v1/projects/{project_id}/model',
  'PATCH /api/v1/projects/{project_id}/components/{component_id}',
  'POST /api/v1/projects/{project_id}/routes',
  'POST /api/v1/projects/{project_id}/clashes/run',
  'GET /api/v1/projects/{project_id}/takeoff',
  'POST /api/v1/projects/{project_id}/revisions',
] as const;

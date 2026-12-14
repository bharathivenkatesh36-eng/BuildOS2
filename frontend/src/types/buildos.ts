export type ScreenRoute =
  | 'landing'
  | 'editorial'
  | 'showcase'
  | 'contact'
  | 'signin'
  | 'create-account'
  | 'password-recovery'
  | 'onboarding'
  | 'create-project'
  | 'dashboard'
  | 'project-overview'
  | 'studio-2d'
  | 'component-library'
  | 'workspace-3d'
  | 'drawing-import'
  | 'engineering'
  | 'application-workspace'
  | 'collaboration'
  | 'clash-detection'
  | 'ai-assistant'
  | 'version-control'
  | 'cost-estimation'
  | 'project-reports'
  | 'customer-portal'
  | 'org-settings'
  | 'marketplace'
  | 'campus'
  | 'enterprise-admin';

export type UserRole =
  | 'Project Administrator'
  | 'Architect'
  | 'Structural Engineer'
  | 'MEP Engineer'
  | 'Interior Designer'
  | 'Reviewer'
  | 'Customer';

export interface ProjectRecord {
  id: string;
  name: string;
  type: string;
  location: string;
  areaSqFt: number;
  floors: number;
  revision: string;
  lastUpdated: string;
  status: 'Active' | 'In Review' | 'Approved';
  image: string;
  clashFreePct: number;
  units: 'Imperial (ft / in)' | 'Metric (mm / m)';
  isEmptyModel?: boolean;
}

export interface ClashIssue {
  id: string;
  code: string;
  title: string;
  disciplines: string;
  level: string;
  elementId: string;
  projectName: string;
  severity: 'Critical' | 'Review' | 'Resolved';
  description: string;
  recommendation: string;
}

export interface UnifiedClashIssue {
  id: string;
  title: string;
  pair: string;
  d1: string;
  d2: string;
  type: 'Hard Clash' | 'Clearance Issue';
  loc: string;
  shortLoc: string;
  sev: 'Critical' | 'Major' | 'Minor';
  status: 'Open' | 'In Review' | 'Resolved';
  assignee: string;
  comps: string[];
  desc: string;
  notes: string;
  pinTop: string;
  pinLeft: string;
}

export interface BIMElementSpec {
  id: string;
  code: string;
  name: string;
  type: string;
  discipline: 'Architecture' | 'Structural' | 'Electrical' | 'Plumbing' | 'HVAC' | 'Interior';
  floor: 1 | 2 | 3;
  material: string;
  width: string;
  height: string;
  thickness: string;
  elevation: string;
  rotation: number;
  strokeColor: string;
  fillStyle: 'Solid' | 'Crosshatch' | 'Structural Steel' | 'Glass';
  notes: string;
  x?: number;
  y?: number;
}

export interface BuildingComponentItem {
  id: string;
  code: string;
  name: string;
  discipline:
    | 'Architectural'
    | 'Structural'
    | 'Electrical'
    | 'Plumbing'
    | 'HVAC'
    | 'Furniture'
    | 'Interior elements';
  category: string;
  dimensions: string;
  material: string;
  manufacturer: string;
  fireRating: string;
  uValue?: string;
  loadCapacity?: string;
  recent?: boolean;
  favorite?: boolean;
}

export interface ImportedDrawingRecord {
  id: string;
  filename: string;
  format: string;
  uploadedAt: string;
  status: 'Parsed' | 'Review Required' | 'Converted';
  sheetsCount: number;
  confidence: number;
}

export interface UserProfile {
  name: string;
  initials: string;
  email: string;
  role: string;
  studio: string;
  unitSystem: 'metric' | 'imperial';
  defaultView: '2D' | '3D';
  photoDataUrl?: string;
}

export type DisciplineName =
  | 'Architecture'
  | 'Structural'
  | 'Electrical'
  | 'Plumbing'
  | 'HVAC'
  | 'Interior Design';

export interface DisciplineItem {
  id: string;
  cat: string;
  name: string;
  specs: [string, string][];
}

export interface DisciplineTask {
  title: string;
  meta: string;
  status: string;
}

export interface DisciplineComment {
  author: string;
  role: string;
  text: string;
}

export interface DisciplineData {
  owner: string;
  perm: string;
  review: string;
  badge: string;
  focusLabel: string;
  box: [number, number, number, number];
  items: DisciplineItem[];
  tasks: DisciplineTask[];
  comments: DisciplineComment[];
}

export interface ProposedRoutePayload {
  name: string;
  discipline: 'Electrical' | 'Plumbing' | 'HVAC';
  systemType:
    | 'conduit'
    | 'cable-tray'
    | 'cold-water'
    | 'hot-water'
    | 'drainage'
    | 'sewage'
    | 'vent'
    | 'supply-duct'
    | 'return-duct'
    | 'exhaust-duct'
    | 'fresh-air-duct';
  widthMm: number;
  heightMm: number;
  slopePct: number;
  pointsMm: { x: number; y: number; z: number }[];
  rationale: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  refs?: string[];
  uncertaintyNote?: string;
  proposedRoute?: ProposedRoutePayload;
  appliedRouteId?: string;
  isError?: boolean;
}

export interface MarketplaceProduct {
  id: string;
  cat: string;
  name: string;
  mfr: string;
  dim: string;
  mat: string;
  spec: string;
  info: string;
  img: string;
  saved: boolean;
  addedToProject?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  targetRoute: ScreenRoute;
  unread: boolean;
}

import {
  arrayUnion,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { CanonicalBuildingModel } from '../cad/types';
import { db, handleFirestoreError, OperationType, type User } from '../firebase';
import type { ProjectRecord, UserProfile, UserRole } from '../types/buildos';

const MAX_MODEL_BYTES = 900_000;

export function stripUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return input;
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `ID_${Date.now().toString(36)}`;
}

export function resolveCloudProjectId(localProjectId: string, uid: string): string {
  const safeLocal = sanitizeFirestoreId(localProjectId);
  if (/^PRJ-00[1-3]$/.test(safeLocal)) {
    return sanitizeFirestoreId(`${uid.slice(0, 10)}_${safeLocal}`);
  }
  return safeLocal;
}

function mapLocalStatusToCloud(
  status: ProjectRecord['status']
): 'In Progress' | 'Clash Review' | 'Client Review' | 'Completed' {
  switch (status) {
    case 'Approved':
      return 'Completed';
    case 'In Review':
      return 'Clash Review';
    default:
      return 'In Progress';
  }
}

function mapCloudStatusToLocal(
  status?: string
): ProjectRecord['status'] {
  switch (status) {
    case 'Completed':
      return 'Approved';
    case 'Clash Review':
    case 'Client Review':
      return 'In Review';
    default:
      return 'Active';
  }
}

export interface CloudUserProfileDoc {
  uid: string;
  email: string;
  name: string;
  title?: string;
  studioName?: string;
  activeOrg?: string;
  activeRole: UserRole;
  initials?: string;
}

export interface CloudCollabThread {
  id: string;
  projectId: string;
  authorUid: string;
  authorName: string;
  tag: string;
  text: string;
  attachment?: string;
  status: 'open' | 'resolved';
  replies?: Array<{ author: string; text: string; createdAt?: string }>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudChangeRequest {
  id: string;
  projectId: string;
  authorUid: string;
  authorName: string;
  title: string;
  assignedReviewer: string;
  status:
    | 'Draft'
    | 'Submitted'
    | 'In Review'
    | 'Clarification Needed'
    | 'Approved'
    | 'Implemented'
    | 'Rejected';
  discipline?: string;
  summary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudPortalUpdate {
  id: string;
  projectId: string;
  authorUid: string;
  authorName: string;
  kind: 'approval' | 'message' | 'request';
  title: string;
  detail?: string;
  status: 'pending' | 'approved' | 'revision_requested';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudClashNote {
  id: string;
  projectId: string;
  clashId: string;
  authorUid: string;
  authorName: string;
  status: 'Open' | 'Assigned' | 'In Review' | 'Resolved' | 'Ignored';
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudEstimationStateDoc {
  projectId: string;
  updatedByUid: string;
  currency: string;
  regionalProfileId: string;
  approvedBudgetBase: number;
  boqRateOverrides: Record<string, { rate: number | null; notes?: string }>;
  customBoqItems: unknown[];
  deletedBoqIds: string[];
  costConfig?: Record<string, unknown>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudRevisionDoc {
  id: string;
  projectId: string;
  revisionNumber: number;
  revisionLabel: string;
  name: string;
  branchId: string;
  branchName: string;
  snapshotKind: string;
  authorUid: string;
  authorName: string;
  isoState: string;
  approvalStatus: string;
  changedCount: number;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudBlueprintDoc {
  id: string;
  projectId: string;
  authorUid: string;
  filename: string;
  format: string;
  sheetsCount: number;
  status: string;
  scalePct: number;
  summary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudPresenceDoc {
  uid: string;
  projectId: string;
  name: string;
  role: string;
  route: string;
  selectedId: string;
  lastSeenMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudProjectInvite {
  id: string;
  projectId: string;
  projectName: string;
  email: string;
  role: UserRole;
  invitedByUid: string;
  invitedByName: string;
  status: 'pending' | 'accepted';
  claimedByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CloudClientShareLink {
  id: string;
  projectId: string;
  projectName: string;
  label: string;
  location: string;
  revision: string;
  statusLabel: string;
  clashFreePct: number;
  createdByUid: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export async function ensureUserProfileCloud(
  fbUser: User,
  localUser: UserProfile,
  activeOrg: string,
  activeRole: UserRole
): Promise<CloudUserProfileDoc | null> {
  const path = `users/${fbUser.uid}`;
  try {
    const ref = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as CloudUserProfileDoc;
      return data;
    }
    const displayName = (fbUser.displayName || localUser.name || 'Studio Architect').slice(0, 120);
    const parts = displayName.trim().split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : displayName.slice(0, 2).toUpperCase();

    const payload = stripUndefined({
      uid: fbUser.uid,
      email: (fbUser.email || localUser.email || 'studio@buildos.app').slice(0, 200),
      name: displayName,
      title: (localUser.role || 'Principal Architect').slice(0, 120),
      studioName: (localUser.studio || activeOrg).slice(0, 140),
      activeOrg: activeOrg.slice(0, 140),
      activeRole,
      initials,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(ref, payload);
    return {
      uid: fbUser.uid,
      email: payload.email,
      name: payload.name,
      title: payload.title,
      studioName: payload.studioName,
      activeOrg: payload.activeOrg,
      activeRole,
      initials,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileCloud(
  uid: string,
  patch: Partial<Pick<CloudUserProfileDoc, 'name' | 'title' | 'studioName' | 'activeOrg' | 'activeRole' | 'initials'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(
      ref,
      stripUndefined({
        ...(patch.name !== undefined ? { name: patch.name.slice(0, 120) } : {}),
        ...(patch.title !== undefined ? { title: patch.title.slice(0, 120) } : {}),
        ...(patch.studioName !== undefined ? { studioName: patch.studioName.slice(0, 140) } : {}),
        ...(patch.activeOrg !== undefined ? { activeOrg: patch.activeOrg.slice(0, 140) } : {}),
        ...(patch.activeRole !== undefined ? { activeRole: patch.activeRole } : {}),
        ...(patch.initials !== undefined ? { initials: patch.initials.slice(0, 8) } : {}),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserProjectsCloud(uid: string): Promise<Array<ProjectRecord & { cloudId: string; memberIds: string[]; ownerId: string }>> {
  const path = 'projects';
  try {
    const q = query(
      collection(db, 'projects'),
      where('memberIds', 'array-contains', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id || d.id),
        cloudId: d.id,
        ownerId: String(data.ownerId || uid),
        memberIds: Array.isArray(data.memberIds) ? data.memberIds : [uid],
        name: String(data.name || 'Untitled Project'),
        type: String(data.typology || 'Commercial / Residential'),
        location: String(data.location || 'Studio Workspace'),
        areaSqFt: 14500,
        floors: 2,
        revision: String(data.revision || 'REV 01'),
        lastUpdated: 'Synced from Cloud',
        status: mapCloudStatusToLocal(data.status),
        image: String(data.image || '/images/hero-architectural-pavilion.png'),
        clashFreePct: 96,
        units:
          data.units === 'Imperial (ft / in)' ? 'Imperial (ft / in)' : 'Metric (mm / m)',
        isEmptyModel: Boolean(data.isEmptyModel),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncProjectRecordCloud(
  uid: string,
  project: ProjectRecord,
  existingCloudId?: string
): Promise<string> {
  const cloudId = existingCloudId || resolveCloudProjectId(project.id, uid);
  const path = `projects/${cloudId}`;
  try {
    const ref = doc(db, 'projects', cloudId);
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(
        ref,
        stripUndefined({
          id: sanitizeFirestoreId(project.id).slice(0, 64),
          ownerId: uid,
          memberIds: [uid],
          name: project.name.slice(0, 140),
          location: (project.location || 'Studio').slice(0, 140),
          units: (project.units || 'Metric (mm / m)').slice(0, 48),
          typology: (project.type || 'Architecture').slice(0, 80),
          status: mapLocalStatusToCloud(project.status),
          revision: (project.revision || 'REV 01').slice(0, 32),
          isEmptyModel: Boolean(project.isEmptyModel),
          image: (project.image || '').slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      const existingData = existingSnap.data();
      if (existingData.ownerId === uid) {
        await updateDoc(
          ref,
          stripUndefined({
            name: project.name.slice(0, 140),
            location: (project.location || 'Studio').slice(0, 140),
            units: (project.units || 'Metric (mm / m)').slice(0, 48),
            typology: (project.type || 'Architecture').slice(0, 80),
            status: mapLocalStatusToCloud(project.status),
            revision: (project.revision || 'REV 01').slice(0, 32),
            isEmptyModel: Boolean(project.isEmptyModel),
            image: (project.image || '').slice(0, 500),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        await updateDoc(
          ref,
          stripUndefined({
            status: mapLocalStatusToCloud(project.status),
            revision: (project.revision || 'REV 01').slice(0, 32),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    return cloudId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addMemberToProjectCloud(
  cloudProjectId: string,
  memberUid: string
): Promise<string[]> {
  const cleanedUid = memberUid.trim();
  const path = `projects/${cloudProjectId}`;
  try {
    const ref = doc(db, 'projects', cloudProjectId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error('Project not synced to cloud yet.');
    }
    const existingMembers: string[] = Array.isArray(snap.data().memberIds)
      ? snap.data().memberIds
      : [];
    if (existingMembers.includes(cleanedUid)) {
      return existingMembers;
    }
    if (existingMembers.length >= 20) {
      throw new Error('Maximum 20 project collaborators reached.');
    }
    const nextMembers = [...existingMembers, cleanedUid];
    await updateDoc(ref, {
      memberIds: nextMembers,
      updatedAt: serverTimestamp(),
    });
    return nextMembers;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCanonicalModelCloud(
  cloudProjectId: string
): Promise<CanonicalBuildingModel | null> {
  const path = `projects/${cloudProjectId}/models/canonical`;
  try {
    const ref = doc(db, 'projects', cloudProjectId, 'models', 'canonical');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      projectId: String(data.projectId || cloudProjectId),
      projectName: String(data.projectName || 'Synced Project'),
      buildingName: String(data.projectName || 'Synced Building'),
      revision: Number(data.revision || 1),
      unitMode: data.unitMode === 'imperial' ? 'imperial' : 'metric',
      gridSizeMm: Number(data.gridSizeMm || 500),
      activeFloorId: String(data.activeFloorId || 'fl-1'),
      activeLayerId: (data.activeLayerId || 'architecture') as CanonicalBuildingModel['activeLayerId'],
      floors: Array.isArray(data.floors) ? data.floors : [],
      layers: Array.isArray(data.layers) ? data.layers : [],
      gridAxes: Array.isArray(data.gridAxes) ? data.gridAxes : [],
      walls: Array.isArray(data.walls) ? data.walls : [],
      openings: Array.isArray(data.openings) ? data.openings : [],
      objects: Array.isArray(data.objects) ? data.objects : [],
      rooms: Array.isArray(data.rooms) ? data.rooms : [],
      annotations: Array.isArray(data.annotations) ? data.annotations : [],
      routes: Array.isArray(data.routes) ? data.routes : [],
      connections: Array.isArray(data.connections) ? data.connections : [],
      structuralAnalysis: data.structuralAnalysis,
      ceilingCoordination: data.ceilingCoordination,
      clashes: Array.isArray(data.clashes) ? data.clashes : [],
      clashClearanceMm: Number(data.clashClearanceMm ?? 50),
      clashRules: data.clashRules,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCanonicalModelCloud(
  cloudProjectId: string,
  uid: string,
  model: CanonicalBuildingModel
): Promise<'saved' | 'too-large'> {
  const path = `projects/${cloudProjectId}/models/canonical`;
  const cleanModel = stripUndefined({
    projectId: cloudProjectId.slice(0, 64),
    projectName: model.projectName.slice(0, 140),
    revision: model.revision,
    unitMode: model.unitMode,
    gridSizeMm: Math.max(10, Math.min(5000, model.gridSizeMm || 500)),
    activeFloorId: (model.activeFloorId || 'fl-1').slice(0, 64),
    activeLayerId: (model.activeLayerId || 'architecture').slice(0, 64),
    floors: (model.floors || []).slice(0, 50),
    layers: (model.layers || []).slice(0, 50),
    gridAxes: (model.gridAxes || []).slice(0, 100),
    walls: (model.walls || []).slice(0, 1000),
    openings: (model.openings || []).slice(0, 1000),
    objects: (model.objects || []).slice(0, 1500),
    rooms: (model.rooms || []).slice(0, 500),
    annotations: (model.annotations || []).slice(0, 1000),
    routes: (model.routes || []).slice(0, 500),
    connections: (model.connections || []).slice(0, 1000),
    structuralAnalysis: model.structuralAnalysis || {},
    ceilingCoordination: model.ceilingCoordination || {},
    clashes: (model.clashes || []).slice(0, 1000),
    clashClearanceMm: Math.max(0, Math.min(5000, model.clashClearanceMm ?? 50)),
    clashRules: model.clashRules || {},
    updatedByUid: uid,
  });

  const approxBytes = new TextEncoder().encode(JSON.stringify(cleanModel)).length;
  if (approxBytes > MAX_MODEL_BYTES) {
    console.warn(`Canonical model (${approxBytes} bytes) exceeded cloud sync cap; kept locally.`);
    return 'too-large';
  }

  try {
    const ref = doc(db, 'projects', cloudProjectId, 'models', 'canonical');
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...cleanModel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...cleanModel,
        updatedAt: serverTimestamp(),
      });
    }
    return 'saved';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && 'toMillis' in (ts as Record<string, unknown>)) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  return 0;
}

export function subscribeProjectThreads(
  cloudProjectId: string,
  onData: (threads: CloudCollabThread[]) => void
): Unsubscribe {
  const path = `projects/${cloudProjectId}/threads`;
  const q = query(
    collection(db, 'projects', cloudProjectId, 'threads'),
    where('projectId', '==', cloudProjectId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({
          ...(d.data() as CloudCollabThread),
          id: d.id,
        }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCollabThreadCloud(
  cloudProjectId: string,
  uid: string,
  payload: { authorName: string; tag: string; text: string; attachment?: string }
): Promise<string> {
  const threadId = sanitizeFirestoreId(`TH-${Date.now().toString(36)}`);
  const path = `projects/${cloudProjectId}/threads/${threadId}`;
  try {
    await setDoc(
      doc(db, 'projects', cloudProjectId, 'threads', threadId),
      stripUndefined({
        id: threadId,
        projectId: cloudProjectId,
        authorUid: uid,
        authorName: payload.authorName.slice(0, 120),
        tag: payload.tag.slice(0, 48),
        text: payload.text.slice(0, 2000),
        ...(payload.attachment ? { attachment: payload.attachment.slice(0, 200) } : {}),
        status: 'open',
        replies: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return threadId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addReplyToThreadCloud(
  cloudProjectId: string,
  threadId: string,
  existingReplies: Array<{ author: string; text: string; createdAt?: string }>,
  reply: { author: string; text: string }
): Promise<void> {
  const path = `projects/${cloudProjectId}/threads/${threadId}`;
  try {
    const nextReplies = [
      ...existingReplies.slice(-49),
      {
        author: reply.author.slice(0, 120),
        text: reply.text.slice(0, 1000),
        createdAt: new Date().toISOString(),
      },
    ];
    await updateDoc(doc(db, 'projects', cloudProjectId, 'threads', threadId), {
      replies: nextReplies,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeProjectChangeRequests(
  cloudProjectId: string,
  onData: (items: CloudChangeRequest[]) => void
): Unsubscribe {
  const path = `projects/${cloudProjectId}/changeRequests`;
  const q = query(
    collection(db, 'projects', cloudProjectId, 'changeRequests'),
    where('projectId', '==', cloudProjectId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs
          .map((d) => ({
            ...(d.data() as CloudChangeRequest),
            id: d.id,
          }))
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt))
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function upsertChangeRequestCloud(
  cloudProjectId: string,
  uid: string,
  item: {
    id: string;
    authorName: string;
    title: string;
    assignedReviewer: string;
    status: CloudChangeRequest['status'];
    discipline?: string;
    summary?: string;
  }
): Promise<void> {
  const crId = sanitizeFirestoreId(item.id).slice(0, 64);
  const path = `projects/${cloudProjectId}/changeRequests/${crId}`;
  try {
    const ref = doc(db, 'projects', cloudProjectId, 'changeRequests', crId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(
        ref,
        stripUndefined({
          id: crId,
          projectId: cloudProjectId,
          authorUid: uid,
          authorName: item.authorName.slice(0, 120),
          title: item.title.slice(0, 240),
          assignedReviewer: item.assignedReviewer.slice(0, 120),
          status: item.status,
          ...(item.discipline ? { discipline: item.discipline.slice(0, 48) } : {}),
          ...(item.summary ? { summary: item.summary.slice(0, 2000) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await updateDoc(
        ref,
        stripUndefined({
          status: item.status,
          assignedReviewer: item.assignedReviewer.slice(0, 120),
          ...(item.summary ? { summary: item.summary.slice(0, 2000) } : {}),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeProjectPortalUpdates(
  cloudProjectId: string,
  onData: (items: CloudPortalUpdate[]) => void
): Unsubscribe {
  const path = `projects/${cloudProjectId}/portalUpdates`;
  const q = query(
    collection(db, 'projects', cloudProjectId, 'portalUpdates'),
    where('projectId', '==', cloudProjectId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs
          .map((d) => ({
            ...(d.data() as CloudPortalUpdate),
            id: d.id,
          }))
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt))
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createPortalUpdateCloud(
  cloudProjectId: string,
  uid: string,
  item: {
    id?: string;
    authorName: string;
    kind: CloudPortalUpdate['kind'];
    title: string;
    detail?: string;
    status: CloudPortalUpdate['status'];
  }
): Promise<string> {
  const entryId = sanitizeFirestoreId(item.id || `PU-${Date.now().toString(36)}`).slice(0, 64);
  const path = `projects/${cloudProjectId}/portalUpdates/${entryId}`;
  try {
    await setDoc(
      doc(db, 'projects', cloudProjectId, 'portalUpdates', entryId),
      stripUndefined({
        id: entryId,
        projectId: cloudProjectId,
        authorUid: uid,
        authorName: item.authorName.slice(0, 120),
        kind: item.kind,
        title: item.title.slice(0, 200),
        ...(item.detail ? { detail: item.detail.slice(0, 2000) } : {}),
        status: item.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return entryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePortalUpdateStatusCloud(
  cloudProjectId: string,
  entryId: string,
  status: CloudPortalUpdate['status'],
  detail?: string
): Promise<void> {
  const path = `projects/${cloudProjectId}/portalUpdates/${entryId}`;
  try {
    await updateDoc(
      doc(db, 'projects', cloudProjectId, 'portalUpdates', entryId),
      stripUndefined({
        status,
        ...(detail ? { detail: detail.slice(0, 2000) } : {}),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeProjectClashNotes(
  cloudProjectId: string,
  onData: (items: CloudClashNote[]) => void
): Unsubscribe {
  const path = `projects/${cloudProjectId}/clashNotes`;
  const q = query(
    collection(db, 'projects', cloudProjectId, 'clashNotes'),
    where('projectId', '==', cloudProjectId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs
          .map((d) => ({
            ...(d.data() as CloudClashNote),
            id: d.id,
          }))
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt))
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createClashNoteCloud(
  cloudProjectId: string,
  uid: string,
  item: {
    clashId: string;
    authorName: string;
    status: CloudClashNote['status'];
    note: string;
  }
): Promise<string> {
  const noteId = sanitizeFirestoreId(`CN-${Date.now().toString(36)}`).slice(0, 64);
  const path = `projects/${cloudProjectId}/clashNotes/${noteId}`;
  try {
    await setDoc(
      doc(db, 'projects', cloudProjectId, 'clashNotes', noteId),
      stripUndefined({
        id: noteId,
        projectId: cloudProjectId,
        clashId: item.clashId.slice(0, 64),
        authorUid: uid,
        authorName: item.authorName.slice(0, 120),
        status: item.status,
        note: item.note.slice(0, 1500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return noteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/* -------------------------------------------------------------------------- */
/* STEP 2: Estimation State, Revision History & Blueprint Metadata Sync       */
/* -------------------------------------------------------------------------- */

export async function loadEstimationStateCloud(
  cloudProjectId: string
): Promise<CloudEstimationStateDoc | null> {
  const path = `projects/${cloudProjectId}/estimation/state`;
  try {
    const snap = await getDoc(doc(db, 'projects', cloudProjectId, 'estimation', 'state'));
    if (!snap.exists()) return null;
    return snap.data() as CloudEstimationStateDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveEstimationStateCloud(
  cloudProjectId: string,
  uid: string,
  payload: {
    currency: string;
    regionalProfileId: string;
    approvedBudgetBase: number;
    boqRateOverrides: Record<string, { rate: number | null; notes?: string }>;
    customBoqItems: unknown[];
    deletedBoqIds: string[];
    costConfig: Record<string, unknown>;
  }
): Promise<void> {
  const path = `projects/${cloudProjectId}/estimation/state`;
  const trimmedOverrides: Record<string, { rate: number | null; notes?: string }> = {};
  Object.entries(payload.boqRateOverrides || {})
    .slice(0, 120)
    .forEach(([k, v]) => {
      trimmedOverrides[k.slice(0, 64)] = stripUndefined({
        rate: v.rate === null ? null : Number(v.rate) || 0,
        ...(v.notes ? { notes: String(v.notes).slice(0, 240) } : {}),
      });
    });

  const clean = stripUndefined({
    projectId: cloudProjectId,
    updatedByUid: uid,
    currency: String(payload.currency || 'INR').slice(0, 12),
    regionalProfileId: String(payload.regionalProfileId || 'IN-KA-BLR').slice(0, 48),
    approvedBudgetBase: Math.max(0, Number(payload.approvedBudgetBase) || 0),
    boqRateOverrides: trimmedOverrides,
    customBoqItems: (payload.customBoqItems || []).slice(0, 40),
    deletedBoqIds: (payload.deletedBoqIds || []).slice(0, 80).map((s) => String(s).slice(0, 64)),
    costConfig: payload.costConfig || {},
  });

  try {
    const ref = doc(db, 'projects', cloudProjectId, 'estimation', 'state');
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveRevisionMetaCloud(
  cloudProjectId: string,
  uid: string,
  rev: Omit<CloudRevisionDoc, 'projectId' | 'authorUid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const revId = sanitizeFirestoreId(rev.id).slice(0, 64);
  const path = `projects/${cloudProjectId}/revisions/${revId}`;
  try {
    const ref = doc(db, 'projects', cloudProjectId, 'revisions', revId);
    const snap = await getDoc(ref);
    const body = stripUndefined({
      id: revId,
      projectId: cloudProjectId,
      revisionNumber: Number(rev.revisionNumber) || 1,
      revisionLabel: String(rev.revisionLabel || 'REV 01').slice(0, 48),
      name: String(rev.name || 'Checkpoint').slice(0, 140),
      branchId: String(rev.branchId || 'BR-MAIN').slice(0, 64),
      branchName: String(rev.branchName || 'Main Design').slice(0, 80),
      snapshotKind: String(rev.snapshotKind || 'manual').slice(0, 32),
      authorUid: uid,
      authorName: String(rev.authorName || 'Studio Architect').slice(0, 120),
      isoState: String(rev.isoState || 'WIP').slice(0, 24),
      approvalStatus: String(rev.approvalStatus || 'Not Requested').slice(0, 32),
      changedCount: Math.max(0, Number(rev.changedCount) || 0),
      description: String(rev.description || '').slice(0, 600),
    });
    if (!snap.exists()) {
      await setDoc(ref, {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...body,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadRevisionsMetaCloud(
  cloudProjectId: string
): Promise<CloudRevisionDoc[]> {
  const path = `projects/${cloudProjectId}/revisions`;
  try {
    const q = query(
      collection(db, 'projects', cloudProjectId, 'revisions'),
      where('projectId', '==', cloudProjectId),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CloudRevisionDoc)
      .sort((a, b) => (b.revisionNumber || 0) - (a.revisionNumber || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBlueprintMetaCloud(
  cloudProjectId: string,
  uid: string,
  bp: Omit<CloudBlueprintDoc, 'projectId' | 'authorUid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const bpId = sanitizeFirestoreId(bp.id).slice(0, 64);
  const path = `projects/${cloudProjectId}/blueprints/${bpId}`;
  try {
    const ref = doc(db, 'projects', cloudProjectId, 'blueprints', bpId);
    const snap = await getDoc(ref);
    const body = stripUndefined({
      id: bpId,
      projectId: cloudProjectId,
      authorUid: uid,
      filename: String(bp.filename || 'drawing.pdf').slice(0, 180),
      format: String(bp.format || 'PDF').slice(0, 24),
      sheetsCount: Math.max(1, Number(bp.sheetsCount) || 1),
      status: String(bp.status || 'Review Required').slice(0, 32),
      scalePct: Math.max(10, Math.min(500, Number(bp.scalePct) || 100)),
      summary: String(bp.summary || '').slice(0, 500),
    });
    if (!snap.exists()) {
      await setDoc(ref, {
        ...body,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...body,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadBlueprintMetaCloud(
  cloudProjectId: string
): Promise<CloudBlueprintDoc[]> {
  const path = `projects/${cloudProjectId}/blueprints`;
  try {
    const q = query(
      collection(db, 'projects', cloudProjectId, 'blueprints'),
      where('projectId', '==', cloudProjectId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CloudBlueprintDoc)
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/* -------------------------------------------------------------------------- */
/* STEP 3: Live Multiplayer Presence & Canonical Model Snapshot Subscription  */
/* -------------------------------------------------------------------------- */

export function subscribeCanonicalModelCloud(
  cloudProjectId: string,
  onModel: (payload: {
    model: CanonicalBuildingModel;
    updatedByUid: string;
    revision: number;
  }) => void
): Unsubscribe {
  const path = `projects/${cloudProjectId}/models/canonical`;
  const ref = doc(db, 'projects', cloudProjectId, 'models', 'canonical');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const model: CanonicalBuildingModel = {
        projectId: String(data.projectId || cloudProjectId),
        projectName: String(data.projectName || 'Synced Project'),
        buildingName: String(data.projectName || 'Synced Building'),
        revision: Number(data.revision || 1),
        unitMode: data.unitMode === 'imperial' ? 'imperial' : 'metric',
        gridSizeMm: Number(data.gridSizeMm || 500),
        activeFloorId: String(data.activeFloorId || 'fl-1'),
        activeLayerId: (data.activeLayerId || 'architecture') as CanonicalBuildingModel['activeLayerId'],
        floors: Array.isArray(data.floors) ? data.floors : [],
        layers: Array.isArray(data.layers) ? data.layers : [],
        gridAxes: Array.isArray(data.gridAxes) ? data.gridAxes : [],
        walls: Array.isArray(data.walls) ? data.walls : [],
        openings: Array.isArray(data.openings) ? data.openings : [],
        objects: Array.isArray(data.objects) ? data.objects : [],
        rooms: Array.isArray(data.rooms) ? data.rooms : [],
        annotations: Array.isArray(data.annotations) ? data.annotations : [],
        routes: Array.isArray(data.routes) ? data.routes : [],
        connections: Array.isArray(data.connections) ? data.connections : [],
        structuralAnalysis: data.structuralAnalysis,
        ceilingCoordination: data.ceilingCoordination,
        clashes: Array.isArray(data.clashes) ? data.clashes : [],
        clashClearanceMm: Number(data.clashClearanceMm ?? 50),
        clashRules: data.clashRules,
        updatedAt: new Date().toISOString(),
      };
      onModel({
        model,
        updatedByUid: String(data.updatedByUid || ''),
        revision: model.revision,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function upsertPresenceCloud(
  cloudProjectId: string,
  uid: string,
  payload: {
    name: string;
    role: string;
    route: string;
    selectedId: string;
  }
): Promise<void> {
  const path = `projects/${cloudProjectId}/presence/${uid}`;
  try {
    const ref = doc(db, 'projects', cloudProjectId, 'presence', uid);
    const snap = await getDoc(ref);
    const clean = stripUndefined({
      uid,
      projectId: cloudProjectId,
      name: String(payload.name || 'Studio Member').slice(0, 100),
      role: String(payload.role || 'Architect').slice(0, 64),
      route: String(payload.route || 'studio-2d').slice(0, 48),
      selectedId: String(payload.selectedId || '').slice(0, 64),
      lastSeenMs: Date.now(),
    });
    if (!snap.exists()) {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeProjectPresence(
  cloudProjectId: string,
  onData: (members: CloudPresenceDoc[]) => void
): Unsubscribe {
  const path = `projects/${cloudProjectId}/presence`;
  const q = query(
    collection(db, 'projects', cloudProjectId, 'presence'),
    where('projectId', '==', cloudProjectId),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const cutoff = Date.now() - 120_000;
      const active = snapshot.docs
        .map((d) => d.data() as CloudPresenceDoc)
        .filter((m) => (m.lastSeenMs || 0) >= cutoff)
        .sort((a, b) => (b.lastSeenMs || 0) - (a.lastSeenMs || 0));
      onData(active);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/* -------------------------------------------------------------------------- */
/* STEP 6: Email Invites & Shareable Client Review Links                      */
/* -------------------------------------------------------------------------- */

export async function createEmailInviteCloud(
  cloudProjectId: string,
  uid: string,
  payload: {
    projectName: string;
    email: string;
    role: UserRole;
    invitedByName: string;
  }
): Promise<CloudProjectInvite> {
  const cleanEmail = payload.email.trim().toLowerCase().slice(0, 200);
  if (!cleanEmail.includes('@')) {
    throw new Error('Enter a valid collaborator email address.');
  }
  const inviteId = sanitizeFirestoreId(`INV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 64);
  const path = `projects/${cloudProjectId}/invites/${inviteId}`;
  try {
    const body = stripUndefined({
      id: inviteId,
      projectId: cloudProjectId,
      projectName: payload.projectName.slice(0, 140),
      email: cleanEmail,
      role: payload.role,
      invitedByUid: uid,
      invitedByName: payload.invitedByName.slice(0, 120),
      status: 'pending' as const,
    });
    await setDoc(doc(db, 'projects', cloudProjectId, 'invites', inviteId), {
      ...body,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return body;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadProjectInvitesCloud(
  cloudProjectId: string
): Promise<CloudProjectInvite[]> {
  const path = `projects/${cloudProjectId}/invites`;
  try {
    const q = query(
      collection(db, 'projects', cloudProjectId, 'invites'),
      where('projectId', '==', cloudProjectId),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CloudProjectInvite)
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function claimPendingEmailInvitesCloud(
  fbUser: User
): Promise<number> {
  const emailLower = (fbUser.email || '').trim().toLowerCase();
  if (!emailLower || !fbUser.emailVerified) return 0;
  try {
    const q = query(
      collectionGroup(db, 'invites'),
      where('email', '==', emailLower),
      where('status', '==', 'pending'),
      limit(15)
    );
    const snap = await getDocs(q);
    let claimed = 0;
    for (const inviteDoc of snap.docs) {
      const inv = inviteDoc.data() as CloudProjectInvite;
      if (!inv.projectId) continue;
      await updateDoc(inviteDoc.ref, {
        status: 'accepted',
        claimedByUid: fbUser.uid,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'projects', inv.projectId), {
        memberIds: arrayUnion(fbUser.uid),
        lastJoinedInviteId: inviteDoc.id,
        updatedAt: serverTimestamp(),
      });
      claimed++;
    }
    return claimed;
  } catch (error) {
    console.warn('Pending invite lookup skipped:', error);
    return 0;
  }
}

export async function claimSingleInviteByIdCloud(
  fbUser: User,
  cloudProjectId: string,
  inviteId: string
): Promise<boolean> {
  if (!fbUser.emailVerified) return false;
  const path = `projects/${cloudProjectId}/invites/${inviteId}`;
  try {
    const ref = doc(db, 'projects', cloudProjectId, 'invites', inviteId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return false;
    const inv = snap.data() as CloudProjectInvite;
    if (inv.email.toLowerCase() !== (fbUser.email || '').toLowerCase()) {
      return false;
    }
    if (inv.status === 'pending') {
      await updateDoc(ref, {
        status: 'accepted',
        claimedByUid: fbUser.uid,
        updatedAt: serverTimestamp(),
      });
    }
    await updateDoc(doc(db, 'projects', cloudProjectId), {
      memberIds: arrayUnion(fbUser.uid),
      lastJoinedInviteId: inviteId,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createClientShareLinkCloud(
  cloudProjectId: string,
  uid: string,
  payload: {
    projectName: string;
    label: string;
    location: string;
    revision: string;
    statusLabel: string;
    clashFreePct: number;
  }
): Promise<CloudClientShareLink> {
  const token = sanitizeFirestoreId(
    `SHR-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  ).slice(0, 64);
  const path = `projects/${cloudProjectId}/shareLinks/${token}`;
  try {
    const body = stripUndefined({
      id: token,
      projectId: cloudProjectId,
      projectName: payload.projectName.slice(0, 140),
      label: payload.label.slice(0, 120),
      location: payload.location.slice(0, 140),
      revision: payload.revision.slice(0, 32),
      statusLabel: payload.statusLabel.slice(0, 48),
      clashFreePct: Math.max(0, Math.min(100, Math.round(payload.clashFreePct))),
      createdByUid: uid,
      active: true,
    });
    await setDoc(doc(db, 'projects', cloudProjectId, 'shareLinks', token), {
      ...body,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return body;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadClientShareLinksCloud(
  cloudProjectId: string
): Promise<CloudClientShareLink[]> {
  const path = `projects/${cloudProjectId}/shareLinks`;
  try {
    const q = query(
      collection(db, 'projects', cloudProjectId, 'shareLinks'),
      where('projectId', '==', cloudProjectId),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as CloudClientShareLink)
      .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function revokeClientShareLinkCloud(
  cloudProjectId: string,
  token: string
): Promise<void> {
  const path = `projects/${cloudProjectId}/shareLinks/${token}`;
  try {
    await updateDoc(doc(db, 'projects', cloudProjectId, 'shareLinks', token), {
      active: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadClientShareLinkByTokenCloud(
  cloudProjectId: string,
  token: string
): Promise<CloudClientShareLink | null> {
  const path = `projects/${cloudProjectId}/shareLinks/${token}`;
  try {
    const snap = await getDoc(doc(db, 'projects', cloudProjectId, 'shareLinks', token));
    if (!snap.exists()) return null;
    const data = snap.data() as CloudClientShareLink;
    return data.active ? data : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}


import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AppNotification,
  BIMElementSpec,
  BuildingComponentItem,
  ClashIssue,
  ImportedDrawingRecord,
  ProjectRecord,
  ScreenRoute,
  UnifiedClashIssue,
  UserProfile,
  UserRole,
} from '../types/buildos';
import {
  COMPONENT_LIBRARY_ITEMS,
  INITIAL_BIM_ELEMENTS,
  INITIAL_CLASHES,
  INITIAL_IMPORTS,
  INITIAL_PROJECTS,
  INITIAL_USER,
} from '../data/mockData';
import {
  INITIAL_NOTIFICATIONS,
  INITIAL_UNIFIED_CLASHES,
  ORGANIZATIONS,
  ROLE_PERMISSIONS,
} from '../data/part2Data';
import { materialIdFromLegacyName } from '../cad/materials';
import { useBuildingStore } from '../cad/store';
import { useVersionControlStore } from '../engines/version-control/vcStore';
import { useEstimationStore } from '../state/estimationStore';
import {
  auth,
  onAuthStateChanged,
  signInWithGooglePopup,
  signOutFirebase,
  type User,
} from '../firebase';
import {
  addMemberToProjectCloud,
  claimPendingEmailInvitesCloud,
  claimSingleInviteByIdCloud,
  type CloudClientShareLink,
  type CloudPresenceDoc,
  type CloudProjectInvite,
  createClientShareLinkCloud,
  createEmailInviteCloud,
  ensureUserProfileCloud,
  loadBlueprintMetaCloud,
  loadCanonicalModelCloud,
  loadClientShareLinkByTokenCloud,
  loadEstimationStateCloud,
  loadRevisionsMetaCloud,
  loadUserProjectsCloud,
  resolveCloudProjectId,
  revokeClientShareLinkCloud,
  saveBlueprintMetaCloud,
  saveCanonicalModelCloud,
  saveEstimationStateCloud,
  saveRevisionMetaCloud,
  subscribeCanonicalModelCloud,
  subscribeProjectPresence,
  syncProjectRecordCloud,
  updateUserProfileCloud,
  upsertPresenceCloud,
} from '../services/cloudSyncService';

interface BuildOSContextValue {
  route: ScreenRoute;
  previousRoute: ScreenRoute | null;
  navigate: (next: ScreenRoute) => void;
  goBack: () => void;
  user: UserProfile;
  updateUser: (patch: Partial<UserProfile>) => void;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  hasAccess: (target: ScreenRoute) => boolean;
  activeOrg: string;
  setActiveOrg: (org: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  offlineMode: boolean;
  setOfflineMode: (v: boolean) => void;
  projects: ProjectRecord[];
  activeProjectId: string;
  activeProject: ProjectRecord;
  setActiveProjectId: (id: string) => void;
  addProject: (project: ProjectRecord) => void;
  clashes: ClashIssue[];
  resolveClash: (id: string) => void;
  addClash: (clash: ClashIssue) => void;
  unifiedClashes: UnifiedClashIssue[];
  updateUnifiedClash: (id: string, patch: Partial<UnifiedClashIssue>) => void;
  addUnifiedClash: (item: UnifiedClashIssue) => void;
  elements: BIMElementSpec[];
  selectedElementId: string;
  setSelectedElementId: (id: string) => void;
  updateElement: (id: string, patch: Partial<BIMElementSpec>) => void;
  addElement: (el: BIMElementSpec) => void;
  deleteElement: (id: string) => void;
  stagedComponents: BuildingComponentItem[];
  stageComponent: (item: BuildingComponentItem) => void;
  imports: ImportedDrawingRecord[];
  addImport: (rec: ImportedDrawingRecord) => void;
  markImportConverted: (id: string) => void;
  components: BuildingComponentItem[];
  toggleFavoriteComponent: (id: string) => void;
  notifications: AppNotification[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  authReady: boolean;
  firebaseUser: User | null;
  cloudSyncStatus: 'local' | 'syncing' | 'synced' | 'error';
  activeCloudProjectId: string | null;
  livePresence: CloudPresenceDoc[];
  clientReviewLink: CloudClientShareLink | null;
  clearClientReviewLink: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  inviteProjectMember: (memberUid: string) => Promise<void>;
  inviteProjectMemberByEmail: (email: string, role?: UserRole) => Promise<CloudProjectInvite>;
  createProjectShareLink: (label?: string) => Promise<CloudClientShareLink>;
  revokeProjectShareLink: (token: string) => Promise<void>;
}

const BuildOSContext = createContext<BuildOSContextValue | null>(null);

const STORAGE_KEY = 'buildos_app_state_v1';

interface PersistedState {
  route?: ScreenRoute;
  user?: UserProfile;
  activeRole?: UserRole;
  activeOrg?: string;
  sidebarCollapsed?: boolean;
  projects?: ProjectRecord[];
  activeProjectId?: string;
  clashes?: ClashIssue[];
  unifiedClashes?: UnifiedClashIssue[];
  elements?: BIMElementSpec[];
  selectedElementId?: string;
  imports?: ImportedDrawingRecord[];
}

function normalizeRoute(raw?: string): ScreenRoute {
  if (!raw) return 'landing';
  if (raw === 'application-workspace') return 'engineering';
  if (raw === 'marketplace' || raw === 'campus' || raw === 'enterprise-admin') {
    return 'dashboard';
  }
  return raw as ScreenRoute;
}

function sanitizeProjects(savedProjects?: ProjectRecord[]): ProjectRecord[] {
  if (!savedProjects || savedProjects.length === 0) return INITIAL_PROJECTS;
  return savedProjects.map((proj, index) => {
    if (
      !proj.image ||
      proj.image.includes('lh3.googleusercontent.com') ||
      proj.image.startsWith('/src/assets/images/')
    ) {
      const matched = INITIAL_PROJECTS.find((p) => p.id === proj.id);
      return {
        ...proj,
        image: matched ? matched.image : INITIAL_PROJECTS[index % INITIAL_PROJECTS.length].image,
      };
    }
    return proj;
  });
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as PersistedState;
    if (parsed.projects) {
      parsed.projects = sanitizeProjects(parsed.projects);
    }
    return parsed;
  } catch {
    return {};
  }
}

export const BuildOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const saved = loadInitialState();

  const [route, setRoute] = useState<ScreenRoute>(normalizeRoute(saved.route));
  const [previousRoute, setPreviousRoute] = useState<ScreenRoute | null>(null);
  const [user, setUser] = useState<UserProfile>(saved.user || INITIAL_USER);
  const [activeRole, setActiveRoleState] = useState<UserRole>(
    saved.activeRole || 'Project Administrator'
  );
  const [activeOrg, setActiveOrg] = useState<string>(saved.activeOrg || ORGANIZATIONS[0]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    Boolean(saved.sidebarCollapsed)
  );
  const [offlineMode, setOfflineMode] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [projects, setProjects] = useState<ProjectRecord[]>(
    sanitizeProjects(saved.projects)
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(
    saved.activeProjectId || INITIAL_PROJECTS[0].id
  );
  const [clashes, setClashes] = useState<ClashIssue[]>(saved.clashes || INITIAL_CLASHES);
  const [unifiedClashes, setUnifiedClashes] = useState<UnifiedClashIssue[]>(
    saved.unifiedClashes || INITIAL_UNIFIED_CLASHES
  );
  const [elements, setElements] = useState<BIMElementSpec[]>(
    saved.elements || INITIAL_BIM_ELEMENTS
  );
  const [selectedElementId, setSelectedElementId] = useState<string>(
    saved.selectedElementId || 'W-104'
  );
  const [stagedComponents, setStagedComponents] = useState<BuildingComponentItem[]>([]);
  const [imports, setImports] = useState<ImportedDrawingRecord[]>(
    saved.imports || INITIAL_IMPORTS
  );
  const [components, setComponents] = useState<BuildingComponentItem[]>(COMPONENT_LIBRARY_ITEMS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [cloudProjectMap, setCloudProjectMap] = useState<Record<string, string>>({});
  const [livePresence, setLivePresence] = useState<CloudPresenceDoc[]>([]);
  const [clientReviewLink, setClientReviewLink] = useState<CloudClientShareLink | null>(null);

  const isHydratingCloudRef = useRef(false);
  const isHydratingEstRef = useRef(false);
  const lastSyncedRevisionRef = useRef<Record<string, number>>({});
  const lastSyncedVcRevIdRef = useRef<Record<string, string>>({});
  const cloudSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const estSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Check URL query parameters for Shareable Client Review Links or Email Invite Links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const portalParam = params.get('portal');
    const sharedProj = params.get('project');
    const token = params.get('token');
    if (portalParam === 'client' && sharedProj && token) {
      setActiveRoleState('Customer');
      setRoute('customer-portal');
      loadClientShareLinkByTokenCloud(sharedProj, token)
        .then((linkData) => {
          if (linkData) setClientReviewLink(linkData);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (!fbUser || !fbUser.emailVerified) {
        setCloudSyncStatus('local');
        setLivePresence([]);
        return;
      }

      try {
        setCloudSyncStatus('syncing');
        const profile = await ensureUserProfileCloud(fbUser, user, activeOrg, activeRole);
        if (profile) {
          setUser((prev) => ({
            ...prev,
            name: profile.name || prev.name,
            email: profile.email || prev.email,
            initials: profile.initials || prev.initials,
            studio: profile.studioName || prev.studio,
          }));
          if (profile.activeOrg) setActiveOrg(profile.activeOrg);
          if (profile.activeRole && ROLE_PERMISSIONS[profile.activeRole]) {
            setActiveRoleState(profile.activeRole);
          }
        }

        // Claim any direct invite link in URL + any pending invites matching verified email
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const inviteProj = params.get('inviteProject');
          const inviteId = params.get('inviteId');
          if (inviteProj && inviteId) {
            await claimSingleInviteByIdCloud(fbUser, inviteProj, inviteId).catch(() => false);
          }
        }
        await claimPendingEmailInvitesCloud(fbUser);

        const cloudProjects = await loadUserProjectsCloud(fbUser.uid);
        const nextMap: Record<string, string> = {};
        if (cloudProjects.length > 0) {
          cloudProjects.forEach((cp) => {
            nextMap[cp.id] = cp.cloudId;
          });
          setCloudProjectMap(nextMap);
          setProjects((prev) => {
            const merged: ProjectRecord[] = [...cloudProjects];
            for (const localProj of prev) {
              if (!merged.some((p) => p.id === localProj.id)) {
                merged.push(localProj);
              }
            }
            return merged;
          });
          const targetLocalId = cloudProjects[0].id;
          const cloudDocId = nextMap[targetLocalId];
          const cloudModel = await loadCanonicalModelCloud(cloudDocId);
          if (cloudModel) {
            isHydratingCloudRef.current = true;
            useBuildingStore.getState().hydrateFromCloud(targetLocalId, cloudModel);
            lastSyncedRevisionRef.current[targetLocalId] = cloudModel.revision;
            setTimeout(() => {
              isHydratingCloudRef.current = false;
            }, 60);
          }
        } else {
          // Seed initial workspace projects & active canonical model for new cloud user
          for (const proj of projects.slice(0, 3)) {
            const cid = await syncProjectRecordCloud(fbUser.uid, proj);
            nextMap[proj.id] = cid;
          }
          setCloudProjectMap(nextMap);
          const activeMod = useBuildingStore.getState().getActiveModel();
          const activeCid = nextMap[activeMod.projectId] || resolveCloudProjectId(activeMod.projectId, fbUser.uid);
          await saveCanonicalModelCloud(activeCid, fbUser.uid, activeMod);
          lastSyncedRevisionRef.current[activeMod.projectId] = activeMod.revision;
        }
        setCloudSyncStatus('synced');
      } catch (err) {
        console.error('Cloud sync initialization failed:', err);
        setCloudSyncStatus('error');
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleOnline = () => setOfflineMode(false);
    const handleOffline = () => setOfflineMode(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        route,
        user,
        activeRole,
        activeOrg,
        sidebarCollapsed,
        projects,
        activeProjectId,
        clashes,
        unifiedClashes,
        elements,
        selectedElementId,
        imports,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    route,
    user,
    activeRole,
    activeOrg,
    sidebarCollapsed,
    projects,
    activeProjectId,
    clashes,
    unifiedClashes,
    elements,
    selectedElementId,
    imports,
  ]);

  const navigate = (next: ScreenRoute) => {
    const target = next === 'application-workspace' ? 'engineering' : next;
    setRoute((curr) => {
      if (curr !== target) {
        setPreviousRoute(curr);
      }
      return target;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    if (previousRoute) {
      const dest = previousRoute;
      setPreviousRoute(null);
      setRoute(dest);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      navigate(activeRole === 'Customer' ? 'customer-portal' : 'dashboard');
    }
  };

  const setActiveRole = (role: UserRole) => {
    setActiveRoleState(role);
    const allowed = ROLE_PERMISSIONS[role].allowedRoutes;
    // If switching into Customer while inside an internal workspace, bring them directly to Customer Portal
    if (role === 'Customer' && route !== 'customer-portal') {
      const publicOrAuth = [
        'landing',
        'editorial',
        'showcase',
        'contact',
        'signin',
        'create-account',
        'password-recovery',
        'onboarding',
      ].includes(route);
      if (!publicOrAuth) {
        navigate('customer-portal');
      }
    } else if (role !== 'Customer' && !allowed.includes(route)) {
      const publicOrAuth = [
        'landing',
        'editorial',
        'showcase',
        'contact',
        'signin',
        'create-account',
        'password-recovery',
        'onboarding',
      ].includes(route);
      if (!publicOrAuth) {
        navigate(ROLE_PERMISSIONS[role].defaultRoute);
      }
    }
  };

  const hasAccess = (target: ScreenRoute): boolean => {
    const publicAndAuth: ScreenRoute[] = [
      'landing',
      'editorial',
      'showcase',
      'contact',
      'signin',
      'create-account',
      'password-recovery',
      'onboarding',
    ];
    if (publicAndAuth.includes(target)) return true;
    return ROLE_PERMISSIONS[activeRole].allowedRoutes.includes(target);
  };

  const updateUser = (patch: Partial<UserProfile>) => {
    setUser((prev) => {
      const updated = { ...prev, ...patch };
      if (patch.name) {
        const parts = patch.name.trim().split(/\s+/);
        updated.initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : patch.name.slice(0, 2).toUpperCase();
      }
      return updated;
    });
  };

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];

  // Ensure canonical CAD/BIM store always reflects active project & unit mode + Live Cloud Subscriptions
  useEffect(() => {
    if (!activeProject) return;
    useBuildingStore.getState().ensureProjectModel(activeProject.id, activeProject.name, {
      isEmptyModel: activeProject.isEmptyModel,
      unitMode: activeProject.units.startsWith('Imperial') ? 'imperial' : 'metric',
    });

    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) {
      setLivePresence([]);
      return;
    }

    const cid =
      cloudProjectMap[activeProject.id] ||
      resolveCloudProjectId(activeProject.id, firebaseUser.uid);

    // Hydrate estimation overrides & custom BOQ items from cloud
    loadEstimationStateCloud(cid)
      .then((estDoc) => {
        if (!estDoc) return;
        isHydratingEstRef.current = true;
        useEstimationStore.getState().hydrateEstimationFromCloud(activeProject.id, {
          currency: estDoc.currency,
          regionalProfileId: estDoc.regionalProfileId,
          approvedBudgetBase: estDoc.approvedBudgetBase,
          boqRateOverrides: estDoc.boqRateOverrides,
          customBoqItems: estDoc.customBoqItems as never[],
          deletedBoqIds: estDoc.deletedBoqIds,
          costConfig: estDoc.costConfig as never,
        });
        setTimeout(() => {
          isHydratingEstRef.current = false;
        }, 60);
      })
      .catch(() => {});

    // Hydrate cloud blueprint import records if present
    loadBlueprintMetaCloud(cid)
      .then((bps) => {
        if (bps.length === 0) return;
        setImports((prev) => {
          const merged = [...prev];
          for (const bp of bps) {
            if (!merged.some((r) => r.id === bp.id)) {
              merged.push({
                id: bp.id,
                filename: bp.filename,
                format: bp.format,
                uploadedAt: 'Synced',
                status:
                  bp.status === 'Converted' || bp.status === 'Parsed'
                    ? bp.status
                    : 'Review Required',
                sheetsCount: bp.sheetsCount || 1,
                confidence: 96,
              });
            }
          }
          return merged;
        });
      })
      .catch(() => {});

    // Preload cloud revisions log
    loadRevisionsMetaCloud(cid).catch(() => {});

    // Step 3: Live Canonical Model Collaboration Listener (echo-guarded)
    const unsubModel = subscribeCanonicalModelCloud(cid, ({ model: remoteModel, updatedByUid }) => {
      const localRev =
        useBuildingStore.getState().modelsByProject[activeProject.id]?.revision || 0;
      if (updatedByUid === firebaseUser.uid && remoteModel.revision <= localRev) return;
      if (remoteModel.revision > localRev) {
        isHydratingCloudRef.current = true;
        useBuildingStore.getState().hydrateFromCloud(activeProject.id, remoteModel);
        lastSyncedRevisionRef.current[activeProject.id] = remoteModel.revision;
        setTimeout(() => {
          isHydratingCloudRef.current = false;
        }, 80);
      }
    });

    // Step 3: Live Multiplayer Presence Listener
    const unsubPresence = subscribeProjectPresence(cid, (members) => {
      setLivePresence(members);
    });

    return () => {
      unsubModel();
      unsubPresence();
    };
  }, [activeProject, authReady, firebaseUser, cloudProjectMap]);

  // Step 3: Presence Heartbeat on route/project/selection change + 35s interval
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !activeProject) return;
    const cid =
      cloudProjectMap[activeProject.id] ||
      resolveCloudProjectId(activeProject.id, firebaseUser.uid);

    const publishPresence = () => {
      upsertPresenceCloud(cid, firebaseUser.uid, {
        name: user.name || firebaseUser.displayName || 'Studio Member',
        role: activeRole,
        route,
        selectedId: selectedElementId || '',
      }).catch(() => {});
    };

    publishPresence();
    const interval = setInterval(publishPresence, 35_000);
    return () => clearInterval(interval);
  }, [
    authReady,
    firebaseUser,
    activeProject,
    cloudProjectMap,
    user.name,
    activeRole,
    route,
    selectedElementId,
  ]);

  // Debounced cloud sync of canonical BIM model mutations (never writes on pointer moves or keystrokes)
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const unsub = useBuildingStore.subscribe((state) => {
      if (isHydratingCloudRef.current) return;
      const pid = state.activeProjectId;
      const model = state.modelsByProject[pid];
      if (!model) return;
      if (lastSyncedRevisionRef.current[pid] === model.revision) return;

      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = setTimeout(async () => {
        if (!auth.currentUser || !auth.currentUser.emailVerified) return;
        try {
          setCloudSyncStatus('syncing');
          const cid = cloudProjectMap[pid] || resolveCloudProjectId(pid, auth.currentUser.uid);
          const proj = projects.find((p) => p.id === pid);
          if (proj) {
            await syncProjectRecordCloud(auth.currentUser.uid, proj, cid);
          }
          await saveCanonicalModelCloud(cid, auth.currentUser.uid, model);
          lastSyncedRevisionRef.current[pid] = model.revision;
          setCloudSyncStatus('synced');
        } catch {
          setCloudSyncStatus('error');
        }
      }, 1800);
    });
    return () => {
      unsub();
      if (cloudSaveTimerRef.current) clearTimeout(cloudSaveTimerRef.current);
    };
  }, [authReady, firebaseUser, cloudProjectMap, projects]);

  // Step 2: Debounced Cloud Sync for Estimation Overrides & Cost Plan
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const unsub = useEstimationStore.subscribe((estState) => {
      if (isHydratingEstRef.current) return;
      const projEst = estState.byProject[activeProjectId];
      if (!projEst) return;
      if (estSaveTimerRef.current) clearTimeout(estSaveTimerRef.current);
      estSaveTimerRef.current = setTimeout(async () => {
        if (!auth.currentUser || !auth.currentUser.emailVerified) return;
        try {
          const cid =
            cloudProjectMap[activeProjectId] ||
            resolveCloudProjectId(activeProjectId, auth.currentUser.uid);
          await saveEstimationStateCloud(cid, auth.currentUser.uid, {
            currency: projEst.setup.currency,
            regionalProfileId: projEst.regionalProfileId,
            approvedBudgetBase: projEst.setup.approvedBudgetBase,
            boqRateOverrides: projEst.boqRateOverrides,
            customBoqItems: projEst.customBoqItems,
            deletedBoqIds: projEst.deletedBoqIds,
            costConfig: projEst.costConfig as unknown as Record<string, unknown>,
          });
        } catch {
          // Handled inside cloudSyncService
        }
      }, 2000);
    });
    return () => {
      unsub();
      if (estSaveTimerRef.current) clearTimeout(estSaveTimerRef.current);
    };
  }, [authReady, firebaseUser, activeProjectId, cloudProjectMap]);

  // Step 2: Sync New Version Control Revisions Metadata to Cloud
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const unsub = useVersionControlStore.subscribe((vcStore) => {
      const projVC = vcStore.statesByProject[activeProjectId];
      if (!projVC || projVC.revisions.length === 0) return;
      const latestRev = projVC.revisions[0];
      if (!latestRev || lastSyncedVcRevIdRef.current[activeProjectId] === latestRev.id) return;
      lastSyncedVcRevIdRef.current[activeProjectId] = latestRev.id;
      const branch = projVC.branches.find((b) => b.id === latestRev.branchId);
      const cid =
        cloudProjectMap[activeProjectId] ||
        resolveCloudProjectId(activeProjectId, firebaseUser.uid);
      saveRevisionMetaCloud(cid, firebaseUser.uid, {
        id: latestRev.id,
        revisionNumber: latestRev.revisionNumber,
        revisionLabel: latestRev.revisionLabel,
        name: latestRev.name,
        branchId: latestRev.branchId,
        branchName: branch?.name || 'Main Design',
        snapshotKind: latestRev.snapshotKind,
        authorName: latestRev.author,
        isoState: latestRev.isoState,
        approvalStatus: latestRev.approvalStatus,
        changedCount: latestRev.changedComponentIds.length,
        description: latestRev.description,
      }).catch(() => {});
    });
    return () => unsub();
  }, [authReady, firebaseUser, activeProjectId, cloudProjectMap]);

  const setSyncedSelectedElementId = (id: string) => {
    setSelectedElementId(id);
    if (id) {
      useBuildingStore.getState().setSelectedIds([id]);
    }
  };

  const addProject = (project: ProjectRecord) => {
    setProjects((prev) => [project, ...prev]);
    setActiveProjectId(project.id);
    useBuildingStore.getState().ensureProjectModel(project.id, project.name, {
      isEmptyModel: project.isEmptyModel,
      unitMode: project.units.startsWith('Imperial') ? 'imperial' : 'metric',
    });
    if (firebaseUser && firebaseUser.emailVerified) {
      syncProjectRecordCloud(firebaseUser.uid, project)
        .then((cid) => {
          setCloudProjectMap((prev) => ({ ...prev, [project.id]: cid }));
          const mod = useBuildingStore.getState().modelsByProject[project.id];
          if (mod) return saveCanonicalModelCloud(cid, firebaseUser.uid, mod);
        })
        .catch(() => setCloudSyncStatus('error'));
    }
  };

  const signInWithGoogle = async () => {
    setCloudSyncStatus('syncing');
    await signInWithGooglePopup();
  };

  const signOutCloud = async () => {
    await signOutFirebase();
    setCloudSyncStatus('local');
  };

  const inviteProjectMember = async (memberUid: string) => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Sign in with Google first to invite cloud collaborators.');
    }
    const cid =
      cloudProjectMap[activeProject.id] ||
      resolveCloudProjectId(activeProject.id, firebaseUser.uid);
    await syncProjectRecordCloud(firebaseUser.uid, activeProject, cid);
    await addMemberToProjectCloud(cid, memberUid);
  };

  const inviteProjectMemberByEmail = async (
    email: string,
    role: UserRole = 'Architect'
  ): Promise<CloudProjectInvite> => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Sign in with Google first to issue cloud email invitations.');
    }
    const cid =
      cloudProjectMap[activeProject.id] ||
      resolveCloudProjectId(activeProject.id, firebaseUser.uid);
    await syncProjectRecordCloud(firebaseUser.uid, activeProject, cid);
    return createEmailInviteCloud(cid, firebaseUser.uid, {
      projectName: activeProject.name,
      email,
      role,
      invitedByName: user.name || firebaseUser.displayName || 'Studio Admin',
    });
  };

  const createProjectShareLink = async (
    label = 'Client Milestone Review'
  ): Promise<CloudClientShareLink> => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      throw new Error('Sign in with Google first to generate a shareable client review link.');
    }
    const cid =
      cloudProjectMap[activeProject.id] ||
      resolveCloudProjectId(activeProject.id, firebaseUser.uid);
    await syncProjectRecordCloud(firebaseUser.uid, activeProject, cid);
    return createClientShareLinkCloud(cid, firebaseUser.uid, {
      projectName: activeProject.name,
      label,
      location: activeProject.location,
      revision: activeProject.revision,
      statusLabel: activeProject.status,
      clashFreePct: activeProject.clashFreePct,
    });
  };

  const revokeProjectShareLink = async (token: string): Promise<void> => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    const cid =
      cloudProjectMap[activeProject.id] ||
      resolveCloudProjectId(activeProject.id, firebaseUser.uid);
    await revokeClientShareLinkCloud(cid, token);
  };

  const updateUserSynced = (patch: Partial<UserProfile>) => {
    updateUser(patch);
    if (firebaseUser && firebaseUser.emailVerified) {
      updateUserProfileCloud(firebaseUser.uid, {
        ...(patch.name ? { name: patch.name } : {}),
        ...(patch.role ? { title: patch.role } : {}),
        ...(patch.studio ? { studioName: patch.studio } : {}),
      }).catch(() => {});
    }
  };

  const resolveClash = (id: string) => {
    setClashes((prev) =>
      prev.map((c) => (c.id === id ? { ...c, severity: 'Resolved' } : c))
    );
  };

  const addClash = (clash: ClashIssue) => {
    setClashes((prev) => [clash, ...prev]);
  };

  const updateUnifiedClash = (id: string, patch: Partial<UnifiedClashIssue>) => {
    setUnifiedClashes((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const addUnifiedClash = (item: UnifiedClashIssue) => {
    setUnifiedClashes((prev) => [item, ...prev]);
  };

  const updateElement = (id: string, patch: Partial<BIMElementSpec>) => {
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...patch } : el)));
    const store = useBuildingStore.getState();
    const model = store.getActiveModel();
    const nextMat = patch.material ? materialIdFromLegacyName(patch.material) : undefined;
    if (model.walls.some((w) => w.id === id)) {
      store.updateWall(id, {
        ...(patch.name ? { name: patch.name } : {}),
        ...(nextMat ? { materialId: nextMat } : {}),
      });
    } else if (model.openings.some((o) => o.id === id)) {
      store.updateOpening(id, {
        ...(patch.name ? { name: patch.name } : {}),
        ...(nextMat ? { materialId: nextMat } : {}),
      });
    } else if (model.objects.some((o) => o.id === id)) {
      store.updateObject(id, {
        ...(patch.name ? { name: patch.name } : {}),
        ...(nextMat ? { materialId: nextMat } : {}),
      });
    }
  };

  const addElement = (el: BIMElementSpec) => {
    setElements((prev) => [...prev, el]);
    setSyncedSelectedElementId(el.id);
  };

  const deleteElement = (id: string) => {
    setElements((prev) => {
      const filtered = prev.filter((e) => e.id !== id);
      if (selectedElementId === id && filtered.length > 0) {
        setSyncedSelectedElementId(filtered[0].id);
      }
      return filtered;
    });
  };

  const stageComponent = (item: BuildingComponentItem) => {
    setStagedComponents((prev) => [item, ...prev.filter((c) => c.id !== item.id)]);
  };

  const addImport = (rec: ImportedDrawingRecord) => {
    setImports((prev) => [rec, ...prev]);
    if (firebaseUser && firebaseUser.emailVerified && activeProject) {
      const cid =
        cloudProjectMap[activeProject.id] ||
        resolveCloudProjectId(activeProject.id, firebaseUser.uid);
      saveBlueprintMetaCloud(cid, firebaseUser.uid, {
        id: rec.id,
        filename: rec.filename,
        format: rec.format,
        sheetsCount: rec.sheetsCount,
        status: rec.status,
        scalePct: 100,
        summary: `Uploaded ${rec.filename}`,
      }).catch(() => {});
    }
  };

  const markImportConverted = (id: string) => {
    setImports((prev) =>
      prev.map((rec) => {
        if (rec.id !== id) return rec;
        const nextRec = { ...rec, status: 'Converted' as const, confidence: 100 };
        if (firebaseUser && firebaseUser.emailVerified && activeProject) {
          const cid =
            cloudProjectMap[activeProject.id] ||
            resolveCloudProjectId(activeProject.id, firebaseUser.uid);
          saveBlueprintMetaCloud(cid, firebaseUser.uid, {
            id: nextRec.id,
            filename: nextRec.filename,
            format: nextRec.format,
            sheetsCount: nextRec.sheetsCount,
            status: 'Converted',
            scalePct: 100,
            summary: `Converted ${nextRec.filename} to editable BIM geometry`,
          }).catch(() => {});
        }
        return nextRec;
      })
    );
  };

  const toggleFavoriteComponent = (id: string) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === id ? { ...c, favorite: !c.favorite } : c))
    );
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  return (
    <BuildOSContext.Provider
      value={{
        route,
        previousRoute,
        navigate,
        goBack,
        user,
        updateUser: updateUserSynced,
        activeRole,
        setActiveRole,
        hasAccess,
        activeOrg,
        setActiveOrg,
        sidebarCollapsed,
        setSidebarCollapsed,
        offlineMode,
        setOfflineMode,
        projects,
        activeProjectId,
        activeProject,
        setActiveProjectId,
        addProject,
        clashes,
        resolveClash,
        addClash,
        unifiedClashes,
        updateUnifiedClash,
        addUnifiedClash,
        elements,
        selectedElementId,
        setSelectedElementId: setSyncedSelectedElementId,
        updateElement,
        addElement,
        deleteElement,
        stagedComponents,
        stageComponent,
        imports,
        addImport,
        markImportConverted,
        components,
        toggleFavoriteComponent,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        authReady,
        firebaseUser,
        cloudSyncStatus,
        activeCloudProjectId:
          firebaseUser && firebaseUser.emailVerified
            ? cloudProjectMap[activeProject.id] ||
              resolveCloudProjectId(activeProject.id, firebaseUser.uid)
            : null,
        livePresence,
        clientReviewLink,
        clearClientReviewLink: () => setClientReviewLink(null),
        signInWithGoogle,
        signOutCloud,
        inviteProjectMember,
        inviteProjectMemberByEmail,
        createProjectShareLink,
        revokeProjectShareLink,
      }}
    >
      {children}
    </BuildOSContext.Provider>
  );
};

export function useBuildOS(): BuildOSContextValue {
  const ctx = useContext(BuildOSContext);
  if (!ctx) throw new Error('useBuildOS must be used within BuildOSProvider');
  return ctx;
}

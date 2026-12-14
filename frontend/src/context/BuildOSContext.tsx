import React, { createContext, useContext, useEffect, useState } from 'react';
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

function normalizeRoute(raw?: ScreenRoute): ScreenRoute {
  if (!raw) return 'landing';
  if (raw === 'application-workspace') return 'engineering';
  return raw;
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

  // Ensure canonical CAD/BIM store always reflects active project & unit mode
  useEffect(() => {
    if (!activeProject) return;
    useBuildingStore.getState().ensureProjectModel(activeProject.id, activeProject.name, {
      isEmptyModel: activeProject.isEmptyModel,
      unitMode: activeProject.units.startsWith('Imperial') ? 'imperial' : 'metric',
    });
  }, [activeProject]);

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
  };

  const markImportConverted = (id: string) => {
    setImports((prev) =>
      prev.map((rec) =>
        rec.id === id ? { ...rec, status: 'Converted', confidence: 100 } : rec
      )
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
        updateUser,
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

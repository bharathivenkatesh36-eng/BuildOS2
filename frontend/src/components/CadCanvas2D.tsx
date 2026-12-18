import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyAngleConstraint,
  computePolygonAreaSqM,
  computePolygonBoundsMm,
  computePolygonPerimeterMm,
  distanceMm,
  findBestSnap,
  findHostWallAtPoint,
  formatLength,
  getOpeningWorldPose,
  pointToSegmentProjection,
  wallAngleDeg,
  wallCornersMm,
  wallLengthMm,
  wallUnitVectors,
} from '../cad/geometry';
import { resolveMaterial } from '../cad/materials';
import { useBuildingStore } from '../cad/store';
import { computeRouteLengthMm, getRouteSegments } from '../cad/routingEngine';
import {
  BuildingObjectComponent,
  DisciplineId,
  LayerId,
  MaterialId,
  MepRouteNetwork,
  MepSystemType,
  PlumbingNetworkId,
  Point2D,
  Point3D,
  RoomPolygon,
  SnapResult,
  WallComponent,
} from '../cad/types';

export interface MepDevicePreset {
  kind: BuildingObjectComponent['kind'];
  name: string;
  layerId: LayerId;
  discipline: DisciplineId;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  zOffsetMm: number;
  materialId: MaterialId;
  plumbingNetwork?: PlumbingNetworkId;
  hvacCfm?: number;
  ratedWatts?: number;
}

export interface CadCanvas2DProps {
  onCursorCoordsChange?: (pt: Point2D) => void;
  onInspectIn3D?: () => void;
  compact?: boolean;
  readOnly?: boolean;
  furniturePreset?: BuildingObjectComponent['furnitureType'];
  roofPreset?: BuildingObjectComponent['roofStyle'];
  mepDevicePreset?: MepDevicePreset;
}

interface ViewBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DEFAULT_VIEWBOX: ViewBoxState = {
  x: -1800,
  y: -1400,
  w: 18400,
  h: 12400,
};

type DragMode =
  | { kind: 'none' }
  | { kind: 'pan'; startScreenX: number; startScreenY: number; startVb: ViewBoxState }
  | { kind: 'marquee'; startMm: Point2D; currMm: Point2D }
  | {
      kind: 'wall-handle';
      wallId: string;
      handle: 'start' | 'end' | 'move';
      origStart: Point2D;
      origEnd: Point2D;
      dragStartMm: Point2D;
      currStart: Point2D;
      currEnd: Point2D;
    }
  | {
      kind: 'opening-slide';
      openingId: string;
      hostWallId: string;
      origOffsetMm: number;
      currOffsetMm: number;
    }
  | {
      kind: 'object-move';
      objectId: string;
      origX: number;
      origY: number;
      dragStartMm: Point2D;
      currX: number;
      currY: number;
    }
  | {
      kind: 'room-vertex';
      roomId: string;
      vertexIdx: number;
      origPoly: Point2D[];
      currPoly: Point2D[];
    }
  | {
      kind: 'route-vertex';
      routeId: string;
      vertexIdx: number;
      origPoints: Point3D[];
      currPoints: Point3D[];
    };

export const CadCanvas2D: React.FC<CadCanvas2DProps> = ({
  onCursorCoordsChange,
  onInspectIn3D,
  compact = false,
  readOnly = false,
  furniturePreset = 'dining-table',
  roofPreset = 'cantilever',
  mepDevicePreset,
}) => {
  const {
    modelsByProject,
    activeProjectId,
    selectedIds,
    setSelectedIds,
    toggleSelectId,
    hoveredId,
    setHoveredId,
    activeTool,
    activeDiscipline,
    activeRouteSystemType,
    activeRouteElevationMm,
    snapEnabled,
    setSnapEnabled,
    gridSnapEnabled,
    gridVisible,
    orthoLock,
    isolatedIds,
    materialOverrides,
    underlaysByProject,
    addWall,
    moveWallNodes,
    splitWall,
    offsetWall,
    joinWalls,
    trimWallToClosest,
    addOpening,
    updateOpening,
    addObject,
    updateObject,
    addRoute,
    updateRoute,
    addManualRoom,
    updateRoom,
    addAnnotation,
    duplicateIds,
    copySelected,
    pasteClipboard,
    mirrorIds,
    rotateIds,
    groupSelected,
    ungroupSelected,
    toggleLockIds,
    toggleHideIds,
    unhideAll,
    deleteIds,
    undo,
    redo,
  } = useBuildingStore();

  const model = modelsByProject[activeProjectId] || Object.values(modelsByProject)[0];
  const activeFloorId = model.activeFloorId;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [viewBox, setViewBox] = useState<ViewBoxState>(DEFAULT_VIEWBOX);
  const [spacePressed, setSpacePressed] = useState(false);

  // Interactive drafting state
  const [cursorMm, setCursorMm] = useState<Point2D>({ x: 7400, y: 4800 });
  const [snapResult, setSnapResult] = useState<SnapResult>({
    pointMm: { x: 7400, y: 4800 },
    snapType: 'none',
  });
  const [wallDraftStart, setWallDraftStart] = useState<Point2D | null>(null);
  const [wallChainOrigin, setWallChainOrigin] = useState<Point2D | null>(null);
  const [wallChainCount, setWallChainCount] = useState(0);
  const [alignGuides, setAlignGuides] = useState<[Point2D, Point2D][]>([]);
  const [rectDraftStart, setRectDraftStart] = useState<Point2D | null>(null);
  const [polyPoints, setPolyPoints] = useState<Point2D[]>([]);
  const [joinFirstWallId, setJoinFirstWallId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<DragMode>({ kind: 'none' });

  // Live numeric entry HUD while drawing a wall
  const [numericLengthInput, setNumericLengthInput] = useState('');
  const [numericAngleInput, setNumericAngleInput] = useState('');
  const [textModalPt, setTextModalPt] = useState<Point2D | null>(null);
  const [textInputVal, setTextInputVal] = useState('ARCHITECTURAL NOTE');

  // Context menu
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  // Layer lookup
  const layerMap = useMemo(() => {
    const map = new Map<string, { visible: boolean; locked: boolean; color: string }>();
    model.layers.forEach((l) => map.set(l.id, l));
    return map;
  }, [model.layers]);

  const isVisibleOnFloor = useCallback(
    (item: { id: string; floorId: string; layerId: string; visible: boolean }) => {
      if (item.floorId !== activeFloorId || !item.visible) return false;
      const layer = layerMap.get(item.layerId);
      if (layer && !layer.visible) return false;
      if (isolatedIds && isolatedIds.length > 0 && !isolatedIds.includes(item.id)) return false;
      return true;
    },
    [activeFloorId, layerMap, isolatedIds]
  );

  const floorWalls = useMemo(
    () => model.walls.filter(isVisibleOnFloor),
    [model.walls, isVisibleOnFloor]
  );
  const floorOpenings = useMemo(
    () => model.openings.filter(isVisibleOnFloor),
    [model.openings, isVisibleOnFloor]
  );
  const floorRooms = useMemo(
    () => model.rooms.filter(isVisibleOnFloor),
    [model.rooms, isVisibleOnFloor]
  );
  const floorObjects = useMemo(
    () => model.objects.filter(isVisibleOnFloor),
    [model.objects, isVisibleOnFloor]
  );
  const floorRoutes = useMemo(
    () => (model.routes || []).filter(isVisibleOnFloor),
    [model.routes, isVisibleOnFloor]
  );
  const floorAnnotations = useMemo(
    () => model.annotations.filter(isVisibleOnFloor),
    [model.annotations, isVisibleOnFloor]
  );

  const isRouteTool =
    activeTool === 'route-conduit' ||
    activeTool === 'route-tray' ||
    activeTool === 'route-pipe' ||
    activeTool === 'route-duct';

  const zoomPercent = Math.round((DEFAULT_VIEWBOX.w / viewBox.w) * 100);

  const snapExtraPoints = useMemo(() => {
    const pts: { pointMm: Point2D; label: string; snapType?: SnapResult['snapType'] }[] = [];
    const axes = model.gridAxes || [];
    const xAxes = axes.filter((a) => a.orientation === 'X');
    const yAxes = axes.filter((a) => a.orientation === 'Y');
    for (const ax of xAxes) {
      for (const ay of yAxes) {
        pts.push({
          pointMm: { x: ax.coordMm, y: ay.coordMm },
          label: `Grid ${ax.label}·${ay.label}`,
          snapType: 'intersection',
        });
      }
    }
    for (const obj of floorObjects) {
      if (obj.kind === 'slab' || obj.kind === 'roof') continue;
      pts.push({
        pointMm: { x: obj.xMm, y: obj.yMm },
        label: `${obj.code} Center`,
        snapType: 'component-port',
      });
    }
    return pts;
  }, [model.gridAxes, floorObjects]);

  const clientToWorldMm = useCallback(
    (clientX: number, clientY: number): Point2D => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const ctm = svg.getScreenCTM();
      if (ctm) {
        try {
          const pt = svg.createSVGPoint();
          pt.x = clientX;
          pt.y = clientY;
          const world = pt.matrixTransform(ctm.inverse());
          if (Number.isFinite(world.x) && Number.isFinite(world.y)) {
            return { x: Math.round(world.x), y: Math.round(world.y) };
          }
        } catch {
          // Fall back to aspect-aware viewport projection below
        }
      }
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
      const scale = Math.min(rect.width / viewBox.w, rect.height / viewBox.h);
      const renderedW = viewBox.w * scale;
      const renderedH = viewBox.h * scale;
      const offsetX = rect.left + (rect.width - renderedW) / 2;
      const offsetY = rect.top + (rect.height - renderedH) / 2;
      return {
        x: Math.round(viewBox.x + ((clientX - offsetX) / renderedW) * viewBox.w),
        y: Math.round(viewBox.y + ((clientY - offsetY) / renderedH) * viewBox.h),
      };
    },
    [viewBox]
  );

  const zoomAround = useCallback((factor: number, focalMm?: Point2D) => {
    setViewBox((vb) => {
      const nextW = Math.max(1800, Math.min(48000, vb.w * factor));
      const nextH = Math.max(1200, Math.min(34000, vb.h * factor));
      const fx = focalMm ? (focalMm.x - vb.x) / vb.w : 0.5;
      const fy = focalMm ? (focalMm.y - vb.y) / vb.h : 0.5;
      const focalX = vb.x + fx * vb.w;
      const focalY = vb.y + fy * vb.h;
      return {
        x: focalX - fx * nextW,
        y: focalY - fy * nextH,
        w: nextW,
        h: nextH,
      };
    });
  }, []);

  const fitExtents = useCallback(() => {
    if (floorWalls.length === 0 && floorObjects.length === 0) {
      setViewBox(DEFAULT_VIEWBOX);
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of floorWalls) {
      minX = Math.min(minX, w.startMm.x, w.endMm.x);
      minY = Math.min(minY, w.startMm.y, w.endMm.y);
      maxX = Math.max(maxX, w.startMm.x, w.endMm.x);
      maxY = Math.max(maxY, w.startMm.y, w.endMm.y);
    }
    for (const o of floorObjects) {
      minX = Math.min(minX, o.xMm - o.widthMm / 2);
      minY = Math.min(minY, o.yMm - o.depthMm / 2);
      maxX = Math.max(maxX, o.xMm + o.widthMm / 2);
      maxY = Math.max(maxY, o.yMm + o.depthMm / 2);
    }
    if (!Number.isFinite(minX)) {
      setViewBox(DEFAULT_VIEWBOX);
      return;
    }
    const pad = 2200;
    const bw = Math.max(6000, maxX - minX + pad * 2);
    const bh = Math.max(4200, maxY - minY + pad * 2);
    const aspect = 18400 / 12400;
    let finalW = bw;
    let finalH = bw / aspect;
    if (finalH < bh) {
      finalH = bh;
      finalW = bh * aspect;
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setViewBox({
      x: cx - finalW / 2,
      y: cy - finalH / 2,
      w: finalW,
      h: finalH,
    });
  }, [floorWalls, floorObjects]);

  // Listen to custom zoom/fit events from parent header buttons
  useEffect(() => {
    const onZoomEvt = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action: 'in' | 'out' | 'fit' }>).detail;
      if (detail.action === 'in') zoomAround(0.84);
      if (detail.action === 'out') zoomAround(1.18);
      if (detail.action === 'fit') fitExtents();
    };
    window.addEventListener('buildos-2d-view', onZoomEvt);
    return () => window.removeEventListener('buildos-2d-view', onZoomEvt);
  }, [zoomAround, fitExtents]);

  // Keyboard shortcuts for Space-pan, Esc cancel, Copy/Paste/Duplicate/Delete, Undo/Redo, and numeric wall length entry
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (readOnly) {
        if (e.key === 'Escape') {
          setSelectedIds([]);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteClipboard();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateIds();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!wallDraftStart && polyPoints.length === 0) {
          deleteIds();
          return;
        }
      }

      if (e.key === 'Escape') {
        setWallDraftStart(null);
        setWallChainOrigin(null);
        setWallChainCount(0);
        setAlignGuides([]);
        setRectDraftStart(null);
        setPolyPoints([]);
        setJoinFirstWallId(null);
        setNumericLengthInput('');
        setNumericAngleInput('');
        setContextMenu(null);
        setTextModalPt(null);
        return;
      }

      // Live numeric wall length/angle commit when drafting a wall
      if (activeTool === 'wall' && wallDraftStart) {
        if (/^[0-9.]$/.test(e.key)) {
          setNumericLengthInput((prev) => prev + e.key);
          return;
        }
        if (e.key === 'Backspace') {
          setNumericLengthInput((prev) => prev.slice(0, -1));
          return;
        }
        if (e.key === 'Enter' && numericLengthInput.trim().length > 0) {
          e.preventDefault();
          const len = parseFloat(numericLengthInput);
          if (!Number.isNaN(len) && len >= 120) {
            const angleRad =
              numericAngleInput.trim().length > 0 && !Number.isNaN(parseFloat(numericAngleInput))
                ? (parseFloat(numericAngleInput) * Math.PI) / 180
                : Math.atan2(
                    snapResult.pointMm.y - wallDraftStart.y,
                    snapResult.pointMm.x - wallDraftStart.x
                  );
            const endPt = {
              x: Math.round(wallDraftStart.x + Math.cos(angleRad) * len),
              y: Math.round(wallDraftStart.y + Math.sin(angleRad) * len),
            };
            addWall(wallDraftStart, endPt);
            setWallDraftStart(endPt);
            setWallChainCount((c) => c + 1);
            setNumericLengthInput('');
            setNumericAngleInput('');
          }
          return;
        }
      }

      // Commit polygon or MEP route on Enter
      if (isRouteTool && e.key === 'Enter' && polyPoints.length >= 2) {
        commitDraftRoute(polyPoints);
        return;
      }

      if ((activeTool === 'room' || activeTool === 'area-measure') && e.key === 'Enter' && polyPoints.length >= 3) {
        if (activeTool === 'room') {
          addManualRoom(polyPoints);
        } else {
          addAnnotation({
            kind: 'area-measure',
            layerId: 'dimensions',
            pointsMm: polyPoints,
          });
        }
        setPolyPoints([]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeTool,
    isRouteTool,
    wallDraftStart,
    polyPoints,
    numericLengthInput,
    numericAngleInput,
    snapResult.pointMm,
    addWall,
    addManualRoom,
    addAnnotation,
    undo,
    redo,
    copySelected,
    pasteClipboard,
    duplicateIds,
    deleteIds,
  ]);

  // Clear pending drafts when switching tools
  useEffect(() => {
    setWallDraftStart(null);
    setWallChainOrigin(null);
    setWallChainCount(0);
    setAlignGuides([]);
    setRectDraftStart(null);
    setPolyPoints([]);
    setJoinFirstWallId(null);
    setNumericLengthInput('');
    setNumericAngleInput('');
  }, [activeTool, activeFloorId]);

  const commitNumericWallFromInput = () => {
    if (!wallDraftStart) return;
    const len = parseFloat(numericLengthInput);
    if (Number.isNaN(len) || len < 120) return;
    const angleRad =
      numericAngleInput.trim().length > 0 && !Number.isNaN(parseFloat(numericAngleInput))
        ? (parseFloat(numericAngleInput) * Math.PI) / 180
        : Math.atan2(
            snapResult.pointMm.y - wallDraftStart.y,
            snapResult.pointMm.x - wallDraftStart.x
          );
    const endPt = {
      x: Math.round(wallDraftStart.x + Math.cos(angleRad) * len),
      y: Math.round(wallDraftStart.y + Math.sin(angleRad) * len),
    };
    addWall(wallDraftStart, endPt);
    setWallDraftStart(endPt);
    setWallChainCount((c) => c + 1);
    setNumericLengthInput('');
    setNumericAngleInput('');
  };

  const handleCloseWallLoop = () => {
    if (!wallDraftStart || !wallChainOrigin) return;
    if (distanceMm(wallDraftStart, wallChainOrigin) >= 120) {
      addWall(wallDraftStart, wallChainOrigin);
    }
    setWallDraftStart(null);
    setWallChainOrigin(null);
    setWallChainCount(0);
    setAlignGuides([]);
    setNumericLengthInput('');
    setNumericAngleInput('');
  };

  const commitDraftRoute = useCallback(
    (pts: Point2D[]) => {
      if (pts.length < 2) return;
      const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
      const elevMm = floor.elevationMm + activeRouteElevationMm;

      let discipline: 'Electrical' | 'Plumbing' | 'HVAC' = 'Plumbing';
      let sys: MepSystemType = activeRouteSystemType;
      let profile: 'circular' | 'rectangular' = 'circular';
      let widthMm = 50;
      let heightMm = 50;
      let slopePct = 0;
      let layerId: LayerId = 'plumbing';
      let name = 'MEP Route Run';

      if (activeTool === 'route-conduit') {
        discipline = 'Electrical';
        sys = 'conduit';
        profile = 'circular';
        widthMm = 32;
        heightMm = 32;
        layerId = 'electrical';
        name = 'EMT Power Conduit Run';
      } else if (activeTool === 'route-tray') {
        discipline = 'Electrical';
        sys = 'cable-tray';
        profile = 'rectangular';
        widthMm = 260;
        heightMm = 70;
        layerId = 'electrical';
        name = 'Perforated Cable Tray';
      } else if (activeTool === 'route-duct') {
        discipline = 'HVAC';
        sys =
          activeRouteSystemType === 'return-duct' ||
          activeRouteSystemType === 'exhaust-duct' ||
          activeRouteSystemType === 'fresh-air-duct'
            ? activeRouteSystemType
            : 'supply-duct';
        profile = 'rectangular';
        widthMm = 420;
        heightMm = 240;
        layerId = 'hvac';
        name =
          sys === 'return-duct'
            ? 'HVAC Return Trunk'
            : sys === 'exhaust-duct'
            ? 'HVAC Exhaust Duct'
            : 'HVAC Supply Trunk';
      } else {
        discipline = 'Plumbing';
        sys =
          activeRouteSystemType === 'hot-water' ||
          activeRouteSystemType === 'drainage' ||
          activeRouteSystemType === 'sewage' ||
          activeRouteSystemType === 'vent'
            ? activeRouteSystemType
            : 'cold-water';
        profile = 'circular';
        widthMm = sys === 'drainage' || sys === 'sewage' ? 110 : 40;
        heightMm = widthMm;
        slopePct = sys === 'drainage' || sys === 'sewage' ? 1.5 : 0;
        layerId = 'plumbing';
        name = `${sys.replace('-', ' ').toUpperCase()} Header`;
      }

      const pointsMm: Point3D[] = [];
      let accumDist = 0;
      pts.forEach((p, idx) => {
        if (idx > 0) accumDist += distanceMm(pts[idx - 1], p);
        const drop = slopePct > 0 ? Math.round((accumDist * slopePct) / 100) : 0;
        pointsMm.push({ x: Math.round(p.x), y: Math.round(p.y), z: Math.round(elevMm - drop), floorId: activeFloorId });
      });

      addRoute({
        name,
        discipline,
        systemType: sys,
        floorId: activeFloorId,
        layerId,
        profile,
        widthMm,
        heightMm,
        slopePct,
        flowDirection: 'forward',
        materialId: 'metal',
        phaseId: 'phase-4-mep',
        pointsMm,
      });
      setPolyPoints([]);
    },
    [model.floors, activeFloorId, activeRouteElevationMm, activeTool, activeRouteSystemType, addRoute]
  );

  const computeHostedOpeningSnap = useCallback(
    (rawMm: Point2D, maxDistMm = 550): SnapResult | null => {
      const w = activeTool === 'door' ? 1100 : 2200;
      const hosted = findHostWallAtPoint(rawMm, floorWalls, w, maxDistMm);
      if (!hosted || !hosted.hostWallId || hosted.offsetAlongWallMm === undefined) {
        return null;
      }
      if (!snapEnabled) {
        return {
          ...hosted,
          label: 'Wall Host (Free)',
        };
      }
      const hostWall = floorWalls.find((fw) => fw.id === hosted.hostWallId);
      if (!hostWall) return hosted;
      const len = wallLengthMm(hostWall);
      const centerOffset = Math.max(80, Math.round((len - w) / 2));
      const snapRadius = Math.max(160, Math.min(300, model.gridSizeMm * 0.6));
      let snappedOffset = hosted.offsetAlongWallMm;
      let snapLabel = 'Wall Host';

      if (Math.abs(hosted.offsetAlongWallMm - centerOffset) <= snapRadius) {
        snappedOffset = centerOffset;
        snapLabel = 'Wall Host · Center';
      } else if (gridSnapEnabled) {
        const step = Math.max(50, Math.min(model.gridSizeMm, 250));
        snappedOffset = Math.round(hosted.offsetAlongWallMm / step) * step;
        snappedOffset = Math.max(80, Math.min(Math.max(80, len - w - 80), snappedOffset));
        snapLabel = `Wall Host · ${step}mm`;
      }

      const { dir } = wallUnitVectors(hostWall);
      const centerAlong = snappedOffset + w / 2;
      return {
        ...hosted,
        offsetAlongWallMm: snappedOffset,
        pointMm: {
          x: Math.round(hostWall.startMm.x + dir.x * centerAlong),
          y: Math.round(hostWall.startMm.y + dir.y * centerAlong),
        },
        label: snapLabel,
      };
    },
    [activeTool, floorWalls, snapEnabled, gridSnapEnabled, model.gridSizeMm]
  );

  const computeAlignmentSnap = useCallback(
    (
      basePt: Point2D,
      allowAxisPull: boolean,
      excludeId?: string
    ): { pointMm: Point2D; guides: [Point2D, Point2D][] } => {
      if (!snapEnabled) return { pointMm: basePt, guides: [] };
      const tol = Math.max(120, Math.min(260, viewBox.w * 0.012));
      const candidates: Point2D[] = [];
      for (const w of floorWalls) {
        if (w.id === excludeId) continue;
        candidates.push(w.startMm, w.endMm);
      }
      for (const o of floorObjects) {
        if (o.id === excludeId || o.kind === 'slab' || o.kind === 'roof') continue;
        candidates.push({ x: o.xMm, y: o.yMm });
      }
      if (wallChainOrigin) candidates.push(wallChainOrigin);

      let bestX: Point2D | null = null;
      let bestXDist = tol;
      let bestY: Point2D | null = null;
      let bestYDist = tol;

      for (const c of candidates) {
        const dx = Math.abs(c.x - basePt.x);
        const dy = Math.abs(c.y - basePt.y);
        if (dx < bestXDist && dy > 40) {
          bestXDist = dx;
          bestX = c;
        }
        if (dy < bestYDist && dx > 40) {
          bestYDist = dy;
          bestY = c;
        }
      }

      const nextPt = {
        x: allowAxisPull && bestX ? bestX.x : basePt.x,
        y: allowAxisPull && bestY ? bestY.y : basePt.y,
      };
      const guides: [Point2D, Point2D][] = [];
      if (bestX) guides.push([bestX, nextPt]);
      if (bestY) guides.push([bestY, nextPt]);
      return { pointMm: nextPt, guides };
    },
    [snapEnabled, viewBox.w, floorWalls, floorObjects, wallChainOrigin]
  );

  const updateSnapForCursor = useCallback(
    (rawMm: Point2D, shiftHeld: boolean) => {
      setCursorMm(rawMm);
      onCursorCoordsChange?.(rawMm);

      if (activeTool === 'door' || activeTool === 'window') {
        const hosted = computeHostedOpeningSnap(rawMm, 550);
        if (hosted) {
          setAlignGuides([]);
          setSnapResult(hosted);
          return hosted;
        }
      }

      // Snap to MEP / structural component ports when drafting routes or connections
      if (isRouteTool && snapEnabled) {
        let nearestObj: BuildingObjectComponent | null = null;
        let nearestDist = 480;
        for (const obj of floorObjects) {
          if (obj.kind === 'slab' || obj.kind === 'roof') continue;
          const d = distanceMm(rawMm, { x: obj.xMm, y: obj.yMm });
          if (d < nearestDist) {
            nearestDist = d;
            nearestObj = obj;
          }
        }
        if (nearestObj) {
          setAlignGuides([]);
          const portSnap: SnapResult = {
            pointMm: { x: nearestObj.xMm, y: nearestObj.yMm },
            snapType: 'component-port',
            label: `Port · ${nearestObj.code}`,
            portObjectId: nearestObj.id,
          };
          setSnapResult(portSnap);
          return portSnap;
        }
      }

      const anchor = wallDraftStart || rectDraftStart || polyPoints[polyPoints.length - 1] || null;
      const snap = findBestSnap(rawMm, floorWalls, model.gridSizeMm, {
        snapEnabled,
        gridSnapEnabled,
        snapRadiusMm: Math.max(240, viewBox.w * 0.02),
        anchorMm: anchor,
        orthoLock: orthoLock || shiftHeld,
        extraPoints: snapExtraPoints,
      });
      const allowPull =
        snap.snapType === 'none' || snap.snapType === 'grid' || snap.snapType === 'parallel';
      const aligned = computeAlignmentSnap(snap.pointMm, allowPull);
      setAlignGuides(aligned.guides);
      const finalSnap =
        aligned.guides.length > 0 && allowPull
          ? {
              ...snap,
              pointMm: aligned.pointMm,
              label: snap.label ? `${snap.label} · Align` : 'Smart Align',
            }
          : snap;
      setSnapResult(finalSnap);
      return finalSnap;
    },
    [
      activeTool,
      isRouteTool,
      computeHostedOpeningSnap,
      computeAlignmentSnap,
      floorWalls,
      floorObjects,
      model.gridSizeMm,
      snapEnabled,
      gridSnapEnabled,
      orthoLock,
      viewBox.w,
      wallDraftStart,
      rectDraftStart,
      polyPoints,
      snapExtraPoints,
      onCursorCoordsChange,
    ]
  );

  // Immediately re-evaluate snap marker & readout when Snap / Grid / Ortho / Tool toggles change
  useEffect(() => {
    updateSnapForCursor(cursorMm, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapEnabled, gridSnapEnabled, orthoLock, model.gridSizeMm, activeTool]);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rawMm = clientToWorldMm(e.clientX, e.clientY);

    if (dragState.kind === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const dxScreen = e.clientX - dragState.startScreenX;
      const dyScreen = e.clientY - dragState.startScreenY;
      const dxMm = (dxScreen / rect.width) * dragState.startVb.w;
      const dyMm = (dyScreen / rect.height) * dragState.startVb.h;
      setViewBox({
        ...dragState.startVb,
        x: dragState.startVb.x - dxMm,
        y: dragState.startVb.y - dyMm,
      });
      return;
    }

    if (dragState.kind === 'marquee') {
      setDragState({ ...dragState, currMm: rawMm });
      return;
    }

    if (dragState.kind === 'wall-handle') {
      const otherWalls = floorWalls.filter((w) => w.id !== dragState.wallId);
      const snapRadius = Math.max(240, viewBox.w * 0.02);
      if (dragState.handle === 'start' || dragState.handle === 'end') {
        const snap = findBestSnap(rawMm, otherWalls, model.gridSizeMm, {
          snapEnabled,
          gridSnapEnabled,
          snapRadiusMm: snapRadius,
          anchorMm: dragState.handle === 'end' ? dragState.origStart : dragState.origEnd,
          orthoLock: orthoLock || e.shiftKey,
          extraPoints: snapExtraPoints,
        });
        setSnapResult(snap);
        if (dragState.handle === 'start') {
          setDragState({ ...dragState, currStart: snap.pointMm });
        } else {
          setDragState({ ...dragState, currEnd: snap.pointMm });
        }
      } else {
        const rawDx = rawMm.x - dragState.dragStartMm.x;
        const rawDy = rawMm.y - dragState.dragStartMm.y;
        const tentativeStart = {
          x: Math.round(dragState.origStart.x + rawDx),
          y: Math.round(dragState.origStart.y + rawDy),
        };
        const snap = findBestSnap(tentativeStart, otherWalls, model.gridSizeMm, {
          snapEnabled,
          gridSnapEnabled,
          snapRadiusMm: snapRadius,
          extraPoints: snapExtraPoints,
        });
        setSnapResult(snap);
        const dx = snap.pointMm.x - dragState.origStart.x;
        const dy = snap.pointMm.y - dragState.origStart.y;
        setDragState({
          ...dragState,
          currStart: { x: dragState.origStart.x + dx, y: dragState.origStart.y + dy },
          currEnd: { x: dragState.origEnd.x + dx, y: dragState.origEnd.y + dy },
        });
      }
      return;
    }

    if (dragState.kind === 'opening-slide') {
      const wall = floorWalls.find((w) => w.id === dragState.hostWallId);
      const opening = floorOpenings.find((o) => o.id === dragState.openingId);
      if (wall && opening) {
        const proj = pointToSegmentProjection(rawMm, wall.startMm, wall.endMm);
        const len = wallLengthMm(wall);
        let rawOff = proj.distAlongMm - opening.widthMm / 2;
        if (snapEnabled && gridSnapEnabled) {
          const step = Math.max(50, Math.min(model.gridSizeMm, 250));
          rawOff = Math.round(rawOff / step) * step;
        }
        const nextOff = Math.round(
          Math.max(40, Math.min(len - opening.widthMm - 40, rawOff))
        );
        setDragState({ ...dragState, currOffsetMm: nextOff });
      }
      return;
    }

    if (dragState.kind === 'object-move') {
      const tentativeCenter = {
        x: Math.round(dragState.origX + (rawMm.x - dragState.dragStartMm.x)),
        y: Math.round(dragState.origY + (rawMm.y - dragState.dragStartMm.y)),
      };
      const snap = findBestSnap(tentativeCenter, floorWalls, model.gridSizeMm, {
        snapEnabled,
        gridSnapEnabled,
        snapRadiusMm: Math.max(240, viewBox.w * 0.02),
        extraPoints: snapExtraPoints,
      });
      const allowPull = snap.snapType === 'none' || snap.snapType === 'grid';
      const aligned = computeAlignmentSnap(snap.pointMm, allowPull, dragState.objectId);
      setAlignGuides(aligned.guides);
      setSnapResult(
        aligned.guides.length > 0 && allowPull
          ? { ...snap, pointMm: aligned.pointMm, label: 'Smart Align' }
          : snap
      );
      setDragState({
        ...dragState,
        currX: Math.round(aligned.pointMm.x),
        currY: Math.round(aligned.pointMm.y),
      });
      return;
    }

    if (dragState.kind === 'room-vertex') {
      const snap = findBestSnap(rawMm, floorWalls, model.gridSizeMm, {
        snapEnabled,
        gridSnapEnabled,
        snapRadiusMm: Math.max(240, viewBox.w * 0.02),
        extraPoints: snapExtraPoints,
      });
      setAlignGuides([]);
      setSnapResult(snap);
      const nextPoly = dragState.currPoly.map((p, idx) =>
        idx === dragState.vertexIdx ? snap.pointMm : p
      );
      setDragState({ ...dragState, currPoly: nextPoly });
      return;
    }

    if (dragState.kind === 'route-vertex') {
      const anchorPt =
        dragState.currPoints[dragState.vertexIdx - 1] ||
        dragState.currPoints[dragState.vertexIdx + 1] ||
        null;
      const snap = findBestSnap(rawMm, floorWalls, model.gridSizeMm, {
        snapEnabled,
        gridSnapEnabled,
        snapRadiusMm: Math.max(240, viewBox.w * 0.02),
        anchorMm: anchorPt ? { x: anchorPt.x, y: anchorPt.y } : null,
        orthoLock: orthoLock || e.shiftKey,
        extraPoints: snapExtraPoints,
      });
      setAlignGuides([]);
      setSnapResult(snap);
      const nextPoints = dragState.currPoints.map((p, idx) =>
        idx === dragState.vertexIdx ? { ...p, x: snap.pointMm.x, y: snap.pointMm.y } : p
      );
      setDragState({ ...dragState, currPoints: nextPoints });
      return;
    }

    updateSnapForCursor(rawMm, e.shiftKey);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    setContextMenu(null);

    // Middle mouse, Space+left, activeTool === 'pan', or readOnly background initiates viewport pan
    if (e.button === 1 || spacePressed || activeTool === 'pan' || (readOnly && e.button === 0)) {
      e.preventDefault();
      setDragState({
        kind: 'pan',
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        startVb: { ...viewBox },
      });
      return;
    }

    if (readOnly || e.button !== 0) return;

    const rawMm = clientToWorldMm(e.clientX, e.clientY);
    const snap = updateSnapForCursor(rawMm, e.shiftKey);
    const pt = snap.pointMm;

    if (activeTool === 'select') {
      // Marquee box selection on empty background
      setDragState({ kind: 'marquee', startMm: rawMm, currMm: rawMm });
      return;
    }

    if (activeTool === 'wall') {
      if (!wallDraftStart) {
        setWallDraftStart(pt);
        setWallChainOrigin(pt);
        setWallChainCount(0);
      } else {
        if (distanceMm(wallDraftStart, pt) >= 120) {
          addWall(wallDraftStart, pt);
          if (wallChainOrigin && wallChainCount >= 1 && distanceMm(pt, wallChainOrigin) < 160) {
            setWallDraftStart(null);
            setWallChainOrigin(null);
            setWallChainCount(0);
            setAlignGuides([]);
          } else {
            setWallDraftStart(pt);
            setWallChainCount((c) => c + 1);
          }
          setNumericLengthInput('');
          setNumericAngleInput('');
        }
      }
      return;
    }

    if (activeTool === 'door' || activeTool === 'window') {
      const hosted = computeHostedOpeningSnap(rawMm, 550);
      if (hosted && hosted.hostWallId && hosted.offsetAlongWallMm !== undefined) {
        addOpening(activeTool, hosted.hostWallId, hosted.offsetAlongWallMm);
      }
      return;
    }

    if (
      activeTool === 'slab' ||
      activeTool === 'roof' ||
      activeTool === 'beam' ||
      activeTool === 'bracing' ||
      activeTool === 'mep'
    ) {
      if (!rectDraftStart) {
        setRectDraftStart(pt);
      } else {
        const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
        if (activeTool === 'beam' || activeTool === 'mep' || activeTool === 'bracing') {
          const len = distanceMm(rectDraftStart, pt);
          if (len >= 250) {
            const cx = Math.round((rectDraftStart.x + pt.x) / 2);
            const cy = Math.round((rectDraftStart.y + pt.y) / 2);
            const rot = wallAngleDeg({ startMm: rectDraftStart, endMm: pt });
            if (activeTool === 'bracing') {
              addObject({
                kind: 'bracing',
                name: 'Steel X-Bracing Bay',
                layerId: 'structure',
                discipline: 'Structural',
                phaseId: 'phase-2-superstructure',
                xMm: cx,
                yMm: cy,
                zMm: floor.elevationMm + 150,
                widthMm: Math.round(len),
                depthMm: 160,
                heightMm: Math.max(2000, floor.floorToFloorMm - 300),
                rotationDeg: rot,
                materialId: 'metal',
                structuralProps: {
                  steelSection: 'HSS 120×120×8 X-Brace',
                  supportCondition: 'pinned',
                  loadKn: 165,
                },
              });
            } else {
              addObject({
                kind: activeTool,
                name: activeTool === 'beam' ? 'RC / Steel Girder' : 'MEP Supply Trunk',
                layerId: activeTool === 'beam' ? 'structure' : 'hvac',
                discipline: activeTool === 'beam' ? 'Structural' : 'HVAC',
                phaseId: activeTool === 'beam' ? 'phase-2-superstructure' : 'phase-4-mep',
                xMm: cx,
                yMm: cy,
                zMm: floor.elevationMm + Math.max(2400, floor.floorToFloorMm - 500),
                widthMm: Math.round(len),
                depthMm: activeTool === 'beam' ? 280 : 320,
                heightMm: activeTool === 'beam' ? 450 : 280,
                rotationDeg: rot,
                materialId: activeTool === 'beam' ? 'concrete' : 'metal',
                mepSystem: activeTool === 'mep' ? 'HVAC' : undefined,
                structuralProps:
                  activeTool === 'beam'
                    ? {
                        concreteGrade: 'C35/45',
                        steelSection: 'W360×57',
                        loadKn: 210,
                        rebarSpec: {
                          mainBarDiaMm: 20,
                          mainBarCount: 6,
                          stirrupDiaMm: 10,
                          stirrupSpacingMm: 160,
                          coverMm: 35,
                          showRebar: true,
                        },
                      }
                    : undefined,
              });
            }
          }
        } else {
          const minX = Math.min(rectDraftStart.x, pt.x);
          const maxX = Math.max(rectDraftStart.x, pt.x);
          const minY = Math.min(rectDraftStart.y, pt.y);
          const maxY = Math.max(rectDraftStart.y, pt.y);
          const w = Math.max(800, maxX - minX);
          const d = Math.max(800, maxY - minY);
          addObject({
            kind: activeTool,
            name: activeTool === 'roof' ? 'Roof Canopy Deck' : 'Structural Floor Slab',
            layerId: activeTool === 'roof' ? 'architecture' : 'structure',
            discipline: activeTool === 'roof' ? 'Architecture' : 'Structural',
            phaseId: activeTool === 'roof' ? 'phase-3-enclosure' : 'phase-2-superstructure',
            xMm: Math.round(minX + w / 2),
            yMm: Math.round(minY + d / 2),
            zMm:
              activeTool === 'roof'
                ? floor.elevationMm + floor.floorToFloorMm - 280
                : floor.elevationMm - 240,
            widthMm: Math.round(w),
            depthMm: Math.round(d),
            heightMm: activeTool === 'roof' ? 320 : 240,
            rotationDeg: 0,
            materialId: activeTool === 'roof' ? 'concrete' : 'travertine',
            secondaryMaterialId: 'metal',
            roofStyle: activeTool === 'roof' ? roofPreset : undefined,
            roofPitchDeg: activeTool === 'roof' && (roofPreset === 'gable' || roofPreset === 'hip') ? 16 : 0,
          });
        }
        setRectDraftStart(null);
      }
      return;
    }

    if (activeTool === 'footing') {
      const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
      addObject({
        kind: 'footing',
        name: 'Isolated RC Pad Footing',
        layerId: 'structure',
        discipline: 'Structural',
        phaseId: 'phase-1-substructure',
        xMm: pt.x,
        yMm: pt.y,
        zMm: floor.elevationMm - 450,
        widthMm: 1450,
        depthMm: 1450,
        heightMm: 450,
        rotationDeg: 0,
        materialId: 'concrete',
        structuralProps: {
          footingType: 'isolated',
          concreteGrade: 'C35/45',
          supportCondition: 'fixed',
          loadKn: 420,
          rebarSpec: {
            mainBarDiaMm: 16,
            mainBarCount: 8,
            stirrupDiaMm: 10,
            stirrupSpacingMm: 150,
            coverMm: 50,
            showRebar: true,
          },
        },
      });
      return;
    }

    if (activeTool === 'column') {
      const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
      addObject({
        kind: 'column',
        name: 'RC / Steel Structural Column',
        layerId: 'structure',
        discipline: 'Structural',
        phaseId: 'phase-2-superstructure',
        xMm: pt.x,
        yMm: pt.y,
        zMm: floor.elevationMm,
        widthMm: 380,
        depthMm: 380,
        heightMm: floor.floorToFloorMm,
        rotationDeg: 0,
        materialId: 'concrete',
        structuralProps: {
          concreteGrade: 'C40/50',
          steelSection: 'RC 380×380',
          supportCondition: 'fixed',
          loadKn: 380,
          rebarSpec: {
            mainBarDiaMm: 20,
            mainBarCount: 8,
            stirrupDiaMm: 10,
            stirrupSpacingMm: 150,
            coverMm: 35,
            showRebar: true,
          },
        },
      });
      return;
    }

    if (activeTool === 'mep-device') {
      const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
      const fallbackPreset: MepDevicePreset =
        mepDevicePreset ||
        (activeDiscipline === 'Electrical'
          ? {
              kind: 'electrical-device',
              name: 'LED Architectural Luminaire',
              layerId: 'electrical',
              discipline: 'Electrical',
              widthMm: 420,
              depthMm: 420,
              heightMm: 90,
              zOffsetMm: Math.max(2400, floor.floorToFloorMm - 600),
              materialId: 'metal',
              ratedWatts: 48,
            }
          : activeDiscipline === 'HVAC'
          ? {
              kind: 'hvac-terminal',
              name: '4-Way Ceiling Supply Diffuser',
              layerId: 'hvac',
              discipline: 'HVAC',
              widthMm: 600,
              depthMm: 600,
              heightMm: 120,
              zOffsetMm: Math.max(2400, floor.floorToFloorMm - 620),
              materialId: 'metal',
              hvacCfm: 320,
            }
          : {
              kind: 'plumbing-fixture',
              name: 'Commercial Wash Basin',
              layerId: 'plumbing',
              discipline: 'Plumbing',
              widthMm: 650,
              depthMm: 520,
              heightMm: 850,
              zOffsetMm: 0,
              materialId: 'ceramic',
              plumbingNetwork: 'Cold Water',
            });

      addObject({
        kind: fallbackPreset.kind,
        name: fallbackPreset.name,
        layerId: fallbackPreset.layerId,
        discipline: fallbackPreset.discipline,
        phaseId: 'phase-5-finishes',
        xMm: pt.x,
        yMm: pt.y,
        zMm: floor.elevationMm + fallbackPreset.zOffsetMm,
        widthMm: fallbackPreset.widthMm,
        depthMm: fallbackPreset.depthMm,
        heightMm: fallbackPreset.heightMm,
        rotationDeg: 0,
        materialId: fallbackPreset.materialId,
        electricalProps:
          fallbackPreset.discipline === 'Electrical'
            ? { voltageV: 230, phase: '1P', ratedWatts: fallbackPreset.ratedWatts ?? 48, circuitId: 'CKT-L1' }
            : undefined,
        plumbingProps:
          fallbackPreset.discipline === 'Plumbing'
            ? { network: fallbackPreset.plumbingNetwork || 'Cold Water', pipeDiaMm: 25, flowLpm: 14 }
            : undefined,
        hvacProps:
          fallbackPreset.discipline === 'HVAC'
            ? { airflowCfm: fallbackPreset.hvacCfm ?? 320, ductSystem: 'supply', staticPressurePa: 180 }
            : undefined,
      });
      return;
    }

    if (activeTool === 'stair') {
      const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
      addObject({
        kind: 'stair',
        name: 'Floating Architectural Stair',
        layerId: 'architecture',
        discipline: 'Architecture',
        phaseId: 'phase-3-enclosure',
        xMm: pt.x,
        yMm: pt.y,
        zMm: floor.elevationMm,
        widthMm: 3400,
        depthMm: 1200,
        heightMm: floor.floorToFloorMm,
        rotationDeg: 0,
        stairRisers: 12,
        materialId: 'oak',
        secondaryMaterialId: 'metal',
      });
      return;
    }

    if (activeTool === 'furniture') {
      const floor = model.floors.find((f) => f.id === activeFloorId) || model.floors[0];
      const presetDims: Record<
        NonNullable<BuildingObjectComponent['furnitureType']>,
        { name: string; w: number; d: number; h: number; zOff?: number; mat: MaterialId }
      > = {
        'dining-table': { name: 'Travertine Dining Table', w: 2600, d: 1100, h: 760, mat: 'travertine' },
        sofa: { name: 'Architectural Lounge Sofa', w: 2800, d: 1050, h: 820, mat: 'plaster' },
        bed: { name: 'Primary King Bed', w: 2150, d: 2050, h: 680, mat: 'oak' },
        desk: { name: 'Studio Credenza Desk', w: 1900, d: 800, h: 750, mat: 'oak' },
        island: { name: 'Monolithic Kitchen Island', w: 3200, d: 1150, h: 920, mat: 'marble' },
        chair: { name: 'Lounge Accent Chair', w: 820, d: 820, h: 780, mat: 'oak' },
        wardrobe: { name: 'Floor-to-Ceiling Oak Wardrobe', w: 2400, d: 650, h: 2450, mat: 'oak' },
        'kitchen-cabinet': { name: 'Modular Kitchen Millwork', w: 3000, d: 650, h: 900, mat: 'oak' },
        curtain: { name: 'Acoustic Sheer Drapery', w: 2800, d: 180, h: 2800, mat: 'plaster' },
        vanity: { name: 'Travertine Bath Vanity', w: 1500, d: 560, h: 860, mat: 'travertine' },
        'pendant-light': { name: 'Linear Bronze Pendant', w: 1800, d: 240, h: 220, zOff: 2250, mat: 'metal' },
      };
      const spec = presetDims[furniturePreset || 'dining-table'];
      addObject({
        kind: 'furniture',
        name: spec.name,
        layerId: 'furniture',
        discipline: 'Interior',
        phaseId: 'phase-5-finishes',
        xMm: pt.x,
        yMm: pt.y,
        zMm: floor.elevationMm + (spec.zOff || 0),
        widthMm: spec.w,
        depthMm: spec.d,
        heightMm: spec.h,
        rotationDeg: 0,
        furnitureType: furniturePreset,
        materialId: spec.mat,
        secondaryMaterialId: 'metal',
      });
      return;
    }

    if (isRouteTool) {
      setPolyPoints([...polyPoints, pt]);
      return;
    }

    if (activeTool === 'text') {
      setTextModalPt(pt);
      return;
    }

    if (activeTool === 'linear-dim') {
      if (polyPoints.length === 0) {
        setPolyPoints([pt]);
      } else {
        addAnnotation({
          kind: 'linear-dim',
          layerId: 'dimensions',
          pointsMm: [polyPoints[0], pt],
          offsetMm: 550,
        });
        setPolyPoints([]);
      }
      return;
    }

    if (activeTool === 'angular-dim') {
      const next = [...polyPoints, pt];
      if (next.length >= 3) {
        addAnnotation({
          kind: 'angular-dim',
          layerId: 'dimensions',
          pointsMm: next.slice(0, 3),
        });
        setPolyPoints([]);
      } else {
        setPolyPoints(next);
      }
      return;
    }

    if (activeTool === 'room' || activeTool === 'area-measure') {
      if (polyPoints.length >= 3 && distanceMm(pt, polyPoints[0]) < 320) {
        if (activeTool === 'room') {
          addManualRoom(polyPoints);
        } else {
          addAnnotation({
            kind: 'area-measure',
            layerId: 'dimensions',
            pointsMm: polyPoints,
          });
        }
        setPolyPoints([]);
      } else {
        setPolyPoints([...polyPoints, pt]);
      }
      return;
    }
  };

  const handlePointerUp = () => {
    if (dragState.kind === 'marquee') {
      const minX = Math.min(dragState.startMm.x, dragState.currMm.x);
      const maxX = Math.max(dragState.startMm.x, dragState.currMm.x);
      const minY = Math.min(dragState.startMm.y, dragState.currMm.y);
      const maxY = Math.max(dragState.startMm.y, dragState.currMm.y);
      if (maxX - minX > 150 && maxY - minY > 150) {
        const hitIds: string[] = [];
        floorWalls.forEach((w) => {
          const mx = (w.startMm.x + w.endMm.x) / 2;
          const my = (w.startMm.y + w.endMm.y) / 2;
          if (mx >= minX && mx <= maxX && my >= minY && my <= maxY) hitIds.push(w.id);
        });
        floorObjects.forEach((o) => {
          if (o.xMm >= minX && o.xMm <= maxX && o.yMm >= minY && o.yMm <= maxY) hitIds.push(o.id);
        });
        floorRoutes.forEach((r) => {
          const hasPt = r.pointsMm.some((p) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY);
          if (hasPt) hitIds.push(r.id);
        });
        setSelectedIds(hitIds);
      } else {
        // Click on empty sheet clears selection
        setSelectedIds([]);
      }
    } else if (dragState.kind === 'wall-handle') {
      moveWallNodes(dragState.wallId, dragState.currStart, dragState.currEnd);
    } else if (dragState.kind === 'opening-slide') {
      updateOpening(dragState.openingId, { offsetAlongWallMm: dragState.currOffsetMm });
    } else if (dragState.kind === 'object-move') {
      updateObject(dragState.objectId, { xMm: dragState.currX, yMm: dragState.currY });
    } else if (dragState.kind === 'room-vertex') {
      updateRoom(dragState.roomId, { polygonMm: dragState.currPoly });
    } else if (dragState.kind === 'route-vertex') {
      updateRoute(dragState.routeId, { pointsMm: dragState.currPoints });
    }
    setAlignGuides([]);
    setDragState({ kind: 'none' });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const focal = clientToWorldMm(e.clientX, e.clientY);
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    zoomAround(factor, focal);
  };

  // Interactive handlers for walls & components
  const onSelectElement = (e: React.MouseEvent, id: string, clickMm?: Point2D) => {
    e.stopPropagation();
    setContextMenu(null);

    if (readOnly) {
      setSelectedIds([id]);
      return;
    }

    if (activeTool === 'split' && clickMm) {
      splitWall(id, clickMm);
      return;
    }
    if (activeTool === 'trim' && clickMm) {
      trimWallToClosest(id, clickMm);
      return;
    }
    if (activeTool === 'offset') {
      offsetWall(id, 600);
      return;
    }
    if (activeTool === 'join') {
      if (!joinFirstWallId) {
        setJoinFirstWallId(id);
        setSelectedIds([id]);
      } else if (joinFirstWallId !== id) {
        joinWalls(joinFirstWallId, id);
        setJoinFirstWallId(null);
      }
      return;
    }
    if (activeTool === 'door' || activeTool === 'window') {
      if (clickMm) {
        const wall = floorWalls.find((w) => w.id === id);
        if (wall) {
          const hosted = findHostWallAtPoint(clickMm, [wall], activeTool === 'door' ? 1100 : 2200, 600);
          if (hosted && hosted.offsetAlongWallMm !== undefined) {
            addOpening(activeTool, wall.id, hosted.offsetAlongWallMm);
            return;
          }
        }
      }
    }

    if (e.shiftKey) {
      toggleSelectId(id);
    } else {
      // If element belongs to a group, select whole group
      const grp =
        floorWalls.find((w) => w.id === id)?.groupId ||
        floorObjects.find((o) => o.id === id)?.groupId;
      if (grp) {
        const grouped = [
          ...floorWalls.filter((w) => w.groupId === grp).map((w) => w.id),
          ...floorObjects.filter((o) => o.groupId === grp).map((o) => o.id),
        ];
        setSelectedIds(grouped);
      } else {
        setSelectedIds([id]);
      }
    }
  };

  // Dynamic calibrated rulers
  const xTicks = useMemo(() => {
    const step = viewBox.w > 22000 ? 4000 : viewBox.w > 10000 ? 2000 : 1000;
    const start = Math.ceil(viewBox.x / step) * step;
    const ticks: number[] = [];
    for (let x = start; x <= viewBox.x + viewBox.w; x += step) ticks.push(x);
    return ticks;
  }, [viewBox.x, viewBox.w]);

  const yTicks = useMemo(() => {
    const step = viewBox.h > 15000 ? 4000 : viewBox.h > 7000 ? 2000 : 1000;
    const start = Math.ceil(viewBox.y / step) * step;
    const ticks: number[] = [];
    for (let y = start; y <= viewBox.y + viewBox.h; y += step) ticks.push(y);
    return ticks;
  }, [viewBox.y, viewBox.h]);

  const formatRulerVal = (mm: number) => {
    if (model.unitMode === 'imperial') {
      return `${Math.round(mm / 304.8)}ft`;
    }
    return `${(mm / 1000).toFixed(mm % 1000 === 0 ? 0 : 1)}m`;
  };

  // Helper to get wall effective start/end during active drag
  const getWallEffective = (w: WallComponent): WallComponent => {
    if (dragState.kind === 'wall-handle' && dragState.wallId === w.id) {
      return { ...w, startMm: dragState.currStart, endMm: dragState.currEnd };
    }
    return w;
  };

  const selectedWall =
    selectedIds.length === 1 ? floorWalls.find((w) => w.id === selectedIds[0]) : undefined;
  const selectedRoom =
    selectedIds.length === 1 ? floorRooms.find((r) => r.id === selectedIds[0]) : undefined;
  const selectedOpening =
    selectedIds.length === 1 ? floorOpenings.find((o) => o.id === selectedIds[0]) : undefined;
  const activeUnderlay = underlaysByProject[activeProjectId] || null;

  return (
    <div ref={containerRef} className="relative flex-1 flex flex-col overflow-hidden bg-light-surface-container-lowest">
      {/* Top Calibrated Ruler */}
      <div className="hidden sm:block h-6 bg-light-surface-container-low border-b border-light-outline-variant relative select-none ml-7 overflow-hidden">
        {xTicks.map((x) => {
          const pct = ((x - viewBox.x) / viewBox.w) * 100;
          return (
            <div
              key={x}
              style={{ left: `${pct}%` }}
              className="absolute top-0 bottom-0 border-l border-light-outline-variant pl-1 flex items-center font-mono text-[10px] text-light-outline tabular-nums"
            >
              {formatRulerVal(x)}
            </div>
          );
        })}
      </div>

      <div className="relative flex-1 flex overflow-hidden">
        {/* Left Calibrated Ruler */}
        <div className="hidden sm:block w-7 bg-light-surface-container-low border-r border-light-outline-variant relative select-none overflow-hidden shrink-0">
          {yTicks.map((y) => {
            const pct = ((y - viewBox.y) / viewBox.h) * 100;
            return (
              <div
                key={y}
                style={{ top: `${pct}%` }}
                className="absolute left-0 right-0 border-t border-light-outline-variant pt-0.5 text-center font-mono text-[9px] text-light-outline tabular-nums"
              >
                {formatRulerVal(y)}
              </div>
            );
          })}
        </div>

        {/* Interactive Vector SVG Viewport */}
        <div className="relative flex-1 overflow-hidden bg-white">
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
            preserveAspectRatio="xMidYMid meet"
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            onDoubleClick={() => {
              if (readOnly) return;
              if (isRouteTool && polyPoints.length >= 2) {
                commitDraftRoute(polyPoints);
                return;
              }
              if ((activeTool === 'room' || activeTool === 'area-measure') && polyPoints.length >= 3) {
                if (activeTool === 'room') addManualRoom(polyPoints);
                else addAnnotation({ kind: 'area-measure', layerId: 'dimensions', pointsMm: polyPoints });
                setPolyPoints([]);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (readOnly) return;
              const rect = containerRef.current?.getBoundingClientRect();
              if (rect) {
                setContextMenu({
                  x: Math.min(Math.max(12, e.clientX - rect.left), Math.max(12, rect.width - 210)),
                  y: Math.min(Math.max(12, e.clientY - rect.top), Math.max(12, rect.height - 260)),
                });
              }
            }}
            className={`w-full h-full select-none touch-none ${
              readOnly
                ? 'cursor-grab active:cursor-grabbing'
                : spacePressed || activeTool === 'pan' || dragState.kind === 'pan'
                ? 'cursor-grab active:cursor-grabbing'
                : activeTool === 'select'
                ? 'cursor-default'
                : 'cursor-crosshair'
            }`}
          >
            <defs>
              <pattern
                id="cad-grid-minor"
                width={model.gridSizeMm}
                height={model.gridSizeMm}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${model.gridSizeMm} 0 L 0 0 0 ${model.gridSizeMm}`}
                  fill="none"
                  stroke="#E3E2DF"
                  strokeWidth={viewBox.w * 0.0005}
                />
              </pattern>
              <pattern
                id="cad-grid-major"
                width={model.gridSizeMm * 4}
                height={model.gridSizeMm * 4}
                patternUnits="userSpaceOnUse"
              >
                <rect
                  width={model.gridSizeMm * 4}
                  height={model.gridSizeMm * 4}
                  fill="url(#cad-grid-minor)"
                />
                <path
                  d={`M ${model.gridSizeMm * 4} 0 L 0 0 0 ${model.gridSizeMm * 4}`}
                  fill="none"
                  stroke="#C7C7C3"
                  strokeWidth={viewBox.w * 0.0009}
                />
              </pattern>
              <pattern
                id="cad-wall-hatch"
                width="180"
                height="180"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <line x1="0" y1="0" x2="0" y2="180" stroke="#172A35" strokeWidth="14" strokeOpacity="0.18" />
              </pattern>
            </defs>

            {/* Infinite Grid Backing */}
            {gridVisible && (
              <rect
                x={viewBox.x - viewBox.w}
                y={viewBox.y - viewBox.h}
                width={viewBox.w * 3}
                height={viewBox.h * 3}
                fill="url(#cad-grid-major)"
              />
            )}

            {/* 0. Calibrated Blueprint Underlay Layer (for 2D tracing) */}
            {activeUnderlay?.visible && activeUnderlay.imageDataUrl && (() => {
              const scaleFactor = Math.max(0.1, (activeUnderlay.scalePct || 100) / 100);
              const uw = Math.round(14000 * scaleFactor);
              const uh = Math.round(9800 * scaleFactor);
              return (
                <g pointerEvents="none" opacity={Math.max(0.05, Math.min(1, activeUnderlay.opacity ?? 0.65))}>
                  <image
                    href={activeUnderlay.imageDataUrl}
                    x={activeUnderlay.offsetXMm || 0}
                    y={activeUnderlay.offsetYMm || 0}
                    width={uw}
                    height={uh}
                    preserveAspectRatio="xMidYMid meet"
                  />
                  <rect
                    x={activeUnderlay.offsetXMm || 0}
                    y={activeUnderlay.offsetYMm || 0}
                    width={uw}
                    height={uh}
                    fill="none"
                    stroke="#B18B60"
                    strokeWidth={24}
                    strokeOpacity={0.45}
                    strokeDasharray="160 100"
                  />
                </g>
              );
            })()}

            {/* Structural Grid Axes & Datum Bubbles */}
            {gridVisible && (
              <g pointerEvents="none">
                {(model.gridAxes || []).map((axis) =>
                  axis.orientation === 'X' ? (
                    <g key={axis.id}>
                      <line
                        x1={axis.coordMm}
                        y1={-1100}
                        x2={axis.coordMm}
                        y2={10600}
                        stroke="#B8B6B0"
                        strokeWidth={22}
                        strokeDasharray="200 120"
                      />
                      <circle
                        cx={axis.coordMm}
                        cy={-1100}
                        r={260}
                        fill="#FFFFFF"
                        stroke="#172A35"
                        strokeWidth={26}
                      />
                      <text
                        x={axis.coordMm}
                        y={-1020}
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize={220}
                        fill="#172A35"
                      >
                        {axis.label}
                      </text>
                    </g>
                  ) : (
                    <g key={axis.id}>
                      <line
                        x1={-1100}
                        y1={axis.coordMm}
                        x2={15800}
                        y2={axis.coordMm}
                        stroke="#B8B6B0"
                        strokeWidth={22}
                        strokeDasharray="200 120"
                      />
                      <circle
                        cx={-1100}
                        cy={axis.coordMm}
                        r={260}
                        fill="#FFFFFF"
                        stroke="#172A35"
                        strokeWidth={26}
                      />
                      <text
                        x={-1100}
                        y={axis.coordMm + 75}
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize={220}
                        fill="#172A35"
                      >
                        {axis.label}
                      </text>
                    </g>
                  )
                )}
              </g>
            )}

            {/* 1. Slabs & Roof Underlays */}
            {floorObjects
              .filter((o) => o.kind === 'slab' || o.kind === 'roof')
              .map((obj) => {
                const effX = dragState.kind === 'object-move' && dragState.objectId === obj.id ? dragState.currX : obj.xMm;
                const effY = dragState.kind === 'object-move' && dragState.objectId === obj.id ? dragState.currY : obj.yMm;
                const isSel = selectedIds.includes(obj.id);
                const mat = resolveMaterial(obj.materialId, materialOverrides);
                return (
                  <g
                    key={obj.id}
                    transform={`translate(${effX}, ${effY}) rotate(${obj.rotationDeg})`}
                    onClick={(e) => onSelectElement(e, obj.id)}
                    onMouseEnter={() => setHoveredId(obj.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onPointerDown={(e) => {
                      if (readOnly || activeTool !== 'select' || obj.locked) return;
                      e.stopPropagation();
                      if (!selectedIds.includes(obj.id) && !e.shiftKey) setSelectedIds([obj.id]);
                      const raw = clientToWorldMm(e.clientX, e.clientY);
                      setDragState({
                        kind: 'object-move',
                        objectId: obj.id,
                        origX: obj.xMm,
                        origY: obj.yMm,
                        dragStartMm: raw,
                        currX: obj.xMm,
                        currY: obj.yMm,
                      });
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={-obj.widthMm / 2}
                      y={-obj.depthMm / 2}
                      width={obj.widthMm}
                      height={obj.depthMm}
                      fill={mat.colorHex}
                      fillOpacity={obj.kind === 'roof' ? 0.35 : 0.25}
                      stroke={isSel ? '#B18B60' : '#5E5F5C'}
                      strokeWidth={isSel ? 55 : 22}
                      strokeDasharray={obj.kind === 'roof' ? '180 120' : undefined}
                    />
                    {obj.kind === 'roof' && (
                      <text
                        x={0}
                        y={0}
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize={220}
                        fill="#785832"
                      >
                        {obj.name.toUpperCase()} · {obj.roofStyle?.toUpperCase()}
                      </text>
                    )}
                  </g>
                );
              })}

            {/* 2. Detected & Manual Room Zones */}
            {floorRooms.map((room: RoomPolygon) => {
              const effPoly =
                dragState.kind === 'room-vertex' && dragState.roomId === room.id
                  ? dragState.currPoly
                  : room.polygonMm;
              const bounds = computePolygonBoundsMm(effPoly);
              const isSel = selectedIds.includes(room.id);
              const mat = resolveMaterial(room.materialId, materialOverrides);
              return (
                <g
                  key={room.id}
                  onClick={(e) => onSelectElement(e, room.id)}
                  onMouseEnter={() => setHoveredId(room.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="cursor-pointer"
                >
                  <polygon
                    points={effPoly.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill={mat.colorHex}
                    fillOpacity={isSel ? 0.48 : 0.24}
                    stroke={isSel ? '#B18B60' : 'none'}
                    strokeWidth={isSel ? 45 : 0}
                  />
                  <text
                    x={bounds.centroid.x}
                    y={bounds.centroid.y - 90}
                    textAnchor="middle"
                    fontFamily="Alata, sans-serif"
                    fontSize={250}
                    letterSpacing={20}
                    fill="#172A35"
                  >
                    {room.name.toUpperCase()}
                  </text>
                  <text
                    x={bounds.centroid.x}
                    y={bounds.centroid.y + 180}
                    textAnchor="middle"
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize={200}
                    fill="#785832"
                  >
                    {room.areaSqM.toFixed(1)} m² · {formatLength(room.boundingWidthMm, model.unitMode)} ×{' '}
                    {formatLength(room.boundingDepthMm, model.unitMode)}
                  </text>
                </g>
              );
            })}

            {/* 3. Architectural & Structural Walls */}
            {floorWalls.map((rawWall) => {
              const w = getWallEffective(rawWall);
              const corners = wallCornersMm(w);
              const isSel = selectedIds.includes(w.id);
              const isHover = hoveredId === w.id;
              const isJoinFirst = joinFirstWallId === w.id;
              const mat = resolveMaterial(w.materialId, materialOverrides);

              return (
                <g
                  key={w.id}
                  onClick={(e) => onSelectElement(e, w.id, clientToWorldMm(e.clientX, e.clientY))}
                  onMouseEnter={() => setHoveredId(w.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onPointerDown={(e) => {
                    if (readOnly || activeTool !== 'select' || w.locked) return;
                    e.stopPropagation();
                    if (!selectedIds.includes(w.id) && !e.shiftKey) setSelectedIds([w.id]);
                    const raw = clientToWorldMm(e.clientX, e.clientY);
                    setDragState({
                      kind: 'wall-handle',
                      wallId: w.id,
                      handle: 'move',
                      origStart: w.startMm,
                      origEnd: w.endMm,
                      dragStartMm: raw,
                      currStart: w.startMm,
                      currEnd: w.endMm,
                    });
                  }}
                  className="cursor-pointer"
                >
                  <polygon
                    points={corners.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill={mat.colorHex}
                    stroke={isJoinFirst || isSel ? '#B18B60' : isHover ? '#785832' : w.strokeColor}
                    strokeWidth={isSel || isJoinFirst ? 60 : 32}
                    strokeDasharray={
                      w.lineStyle === 'Dashed'
                        ? '160 110'
                        : w.lineStyle === 'Center'
                        ? '240 80 60 80'
                        : undefined
                    }
                    strokeLinejoin={
                      w.capStyle === 'Round' ? 'round' : w.capStyle === 'Beveled' ? 'bevel' : 'miter'
                    }
                  />
                  <polygon
                    points={corners.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="url(#cad-wall-hatch)"
                    pointerEvents="none"
                  />
                  {/* Endpoint joint nodes */}
                  <circle
                    cx={w.startMm.x}
                    cy={w.startMm.y}
                    r={65}
                    fill="#FFFFFF"
                    stroke="#B18B60"
                    strokeWidth={24}
                  />
                  <circle
                    cx={w.endMm.x}
                    cy={w.endMm.y}
                    r={65}
                    fill="#FFFFFF"
                    stroke="#B18B60"
                    strokeWidth={24}
                  />
                </g>
              );
            })}

            {/* 4. Wall-Hosted Doors & Windows */}
            {floorOpenings.map((op) => {
              const rawHost = floorWalls.find((w) => w.id === op.hostWallId);
              if (!rawHost) return null;
              const host = getWallEffective(rawHost);
              const effOffset =
                dragState.kind === 'opening-slide' && dragState.openingId === op.id
                  ? dragState.currOffsetMm
                  : op.offsetAlongWallMm;
              const effOpening = { ...op, offsetAlongWallMm: effOffset };
              const pose = getOpeningWorldPose(effOpening, host);
              const isSel = selectedIds.includes(op.id);
              const halfT = host.thicknessMm / 2 + 25;
              const swingSign =
                op.swingDirection === 'left-out' || op.swingDirection === 'right-out' ? -1 : 1;
              const pivotAtStart =
                op.swingDirection !== 'right-in' && op.swingDirection !== 'right-out';

              const hingePt = pivotAtStart ? pose.startMm : pose.endMm;
              const openTipPt = {
                x: hingePt.x + pose.normal.x * op.widthMm * swingSign,
                y: hingePt.y + pose.normal.y * op.widthMm * swingSign,
              };
              const closedLeafEnd = pivotAtStart ? pose.endMm : pose.startMm;
              const sweepFlag = pivotAtStart
                ? swingSign > 0
                  ? 1
                  : 0
                : swingSign > 0
                ? 0
                : 1;

              return (
                <g
                  key={op.id}
                  onClick={(e) => onSelectElement(e, op.id)}
                  onMouseEnter={() => setHoveredId(op.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onPointerDown={(e) => {
                    if (readOnly || activeTool !== 'select' || op.locked) return;
                    e.stopPropagation();
                    setSelectedIds([op.id]);
                    setDragState({
                      kind: 'opening-slide',
                      openingId: op.id,
                      hostWallId: host.id,
                      origOffsetMm: op.offsetAlongWallMm,
                      currOffsetMm: op.offsetAlongWallMm,
                    });
                  }}
                  className="cursor-pointer"
                >
                  {/* White mask over wall cut */}
                  <polygon
                    points={[
                      { x: pose.startMm.x + pose.normal.x * halfT, y: pose.startMm.y + pose.normal.y * halfT },
                      { x: pose.endMm.x + pose.normal.x * halfT, y: pose.endMm.y + pose.normal.y * halfT },
                      { x: pose.endMm.x - pose.normal.x * halfT, y: pose.endMm.y - pose.normal.y * halfT },
                      { x: pose.startMm.x - pose.normal.x * halfT, y: pose.startMm.y - pose.normal.y * halfT },
                    ]
                      .map((p) => `${p.x},${p.y}`)
                      .join(' ')}
                    fill="#FFFFFF"
                    stroke={isSel ? '#B18B60' : 'none'}
                    strokeWidth={isSel ? 40 : 0}
                  />

                  {op.kind === 'door' ? (
                    <g>
                      <line
                        x1={hingePt.x}
                        y1={hingePt.y}
                        x2={openTipPt.x}
                        y2={openTipPt.y}
                        stroke={isSel ? '#B18B60' : '#785832'}
                        strokeWidth={55}
                      />
                      <path
                        d={`M ${openTipPt.x} ${openTipPt.y} A ${op.widthMm} ${op.widthMm} 0 0 ${sweepFlag} ${closedLeafEnd.x} ${closedLeafEnd.y}`}
                        fill="none"
                        stroke="#B18B60"
                        strokeWidth={24}
                        strokeDasharray="90 70"
                      />
                    </g>
                  ) : (
                    <g>
                      <line
                        x1={pose.startMm.x}
                        y1={pose.startMm.y}
                        x2={pose.endMm.x}
                        y2={pose.endMm.y}
                        stroke="#3F88B8"
                        strokeWidth={45}
                      />
                      <line
                        x1={pose.startMm.x + pose.normal.x * 55}
                        y1={pose.startMm.y + pose.normal.y * 55}
                        x2={pose.endMm.x + pose.normal.x * 55}
                        y2={pose.endMm.y + pose.normal.y * 55}
                        stroke="#172A35"
                        strokeWidth={22}
                      />
                      <line
                        x1={pose.startMm.x - pose.normal.x * 55}
                        y1={pose.startMm.y - pose.normal.y * 55}
                        x2={pose.endMm.x - pose.normal.x * 55}
                        y2={pose.endMm.y - pose.normal.y * 55}
                        stroke="#172A35"
                        strokeWidth={22}
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* 5. Columns, Beams, Stairs, Furniture & MEP */}
            {floorObjects
              .filter((o) => o.kind !== 'slab' && o.kind !== 'roof')
              .map((obj) => {
                const effX =
                  dragState.kind === 'object-move' && dragState.objectId === obj.id
                    ? dragState.currX
                    : obj.xMm;
                const effY =
                  dragState.kind === 'object-move' && dragState.objectId === obj.id
                    ? dragState.currY
                    : obj.yMm;
                const isSel = selectedIds.includes(obj.id);
                const mat = resolveMaterial(obj.materialId, materialOverrides);

                return (
                  <g
                    key={obj.id}
                    transform={`translate(${effX}, ${effY}) rotate(${obj.rotationDeg})`}
                    onClick={(e) => onSelectElement(e, obj.id)}
                    onMouseEnter={() => setHoveredId(obj.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onPointerDown={(e) => {
                      if (readOnly || activeTool !== 'select' || obj.locked) return;
                      e.stopPropagation();
                      if (!selectedIds.includes(obj.id) && !e.shiftKey) setSelectedIds([obj.id]);
                      const raw = clientToWorldMm(e.clientX, e.clientY);
                      setDragState({
                        kind: 'object-move',
                        objectId: obj.id,
                        origX: obj.xMm,
                        origY: obj.yMm,
                        dragStartMm: raw,
                        currX: obj.xMm,
                        currY: obj.yMm,
                      });
                    }}
                    className="cursor-pointer"
                  >
                    {(obj.kind === 'column' || obj.kind === 'pedestal') && (
                      <>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          fill={obj.kind === 'pedestal' ? '#5E656B' : '#172A35'}
                          stroke={isSel ? '#B18B60' : '#0A1E28'}
                          strokeWidth={isSel ? 50 : 20}
                        />
                        <line
                          x1={-obj.widthMm / 2}
                          y1={-obj.depthMm / 2}
                          x2={obj.widthMm / 2}
                          y2={obj.depthMm / 2}
                          stroke="#B18B60"
                          strokeWidth={18}
                        />
                        {obj.structuralProps?.rebarSpec && (
                          <circle cx={0} cy={0} r={45} fill="#C67B5C" />
                        )}
                      </>
                    )}

                    {obj.kind === 'footing' && (
                      <g>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          fill="#68727A"
                          fillOpacity={0.14}
                          stroke={isSel ? '#B18B60' : '#364955'}
                          strokeWidth={isSel ? 46 : 26}
                          strokeDasharray="130 70"
                        />
                        <line
                          x1={-obj.widthMm / 2}
                          y1={-obj.depthMm / 2}
                          x2={obj.widthMm / 2}
                          y2={obj.depthMm / 2}
                          stroke="#364955"
                          strokeWidth={16}
                          strokeDasharray="90 60"
                        />
                        <line
                          x1={-obj.widthMm / 2}
                          y1={obj.depthMm / 2}
                          x2={obj.widthMm / 2}
                          y2={-obj.depthMm / 2}
                          stroke="#364955"
                          strokeWidth={16}
                          strokeDasharray="90 60"
                        />
                      </g>
                    )}

                    {(obj.kind === 'beam' || obj.kind === 'bracing') && (
                      <g>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          fill={obj.kind === 'bracing' ? '#364955' : 'none'}
                          fillOpacity={obj.kind === 'bracing' ? 0.12 : 0}
                          stroke={isSel ? '#B18B60' : '#364955'}
                          strokeWidth={isSel ? 48 : 28}
                          strokeDasharray={obj.kind === 'bracing' ? '220 70' : '180 90'}
                        />
                        {obj.kind === 'bracing' && (
                          <line
                            x1={-obj.widthMm / 2}
                            y1={0}
                            x2={obj.widthMm / 2}
                            y2={0}
                            stroke="#B18B60"
                            strokeWidth={24}
                          />
                        )}
                      </g>
                    )}

                    {(obj.kind === 'balcony' || obj.kind === 'shear-wall' || obj.kind === 'retaining-wall') && (
                      <rect
                        x={-obj.widthMm / 2}
                        y={-obj.depthMm / 2}
                        width={obj.widthMm}
                        height={obj.depthMm}
                        fill={obj.kind === 'balcony' ? '#EAE4D8' : '#364955'}
                        fillOpacity={obj.kind === 'balcony' ? 0.45 : 0.72}
                        stroke={isSel ? '#B18B60' : '#172A35'}
                        strokeWidth={isSel ? 50 : 28}
                      />
                    )}

                    {obj.kind === 'stair' && (
                      <g>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          fill="#FFFFFF"
                          stroke={isSel ? '#B18B60' : '#172A35'}
                          strokeWidth={isSel ? 50 : 26}
                        />
                        {Array.from({ length: (obj.stairRisers || 12) - 1 }).map((_, idx) => {
                          const x =
                            -obj.widthMm / 2 + ((idx + 1) * obj.widthMm) / (obj.stairRisers || 12);
                          return (
                            <line
                              key={idx}
                              x1={x}
                              y1={-obj.depthMm / 2}
                              x2={x}
                              y2={obj.depthMm / 2}
                              stroke="#172A35"
                              strokeWidth={18}
                            />
                          );
                        })}
                        <line
                          x1={-obj.widthMm * 0.42}
                          y1={0}
                          x2={obj.widthMm * 0.42}
                          y2={0}
                          stroke="#B18B60"
                          strokeWidth={32}
                        />
                        <polyline
                          points={`${obj.widthMm * 0.34},-150 ${obj.widthMm * 0.42},0 ${
                            obj.widthMm * 0.34
                          },150`}
                          fill="none"
                          stroke="#B18B60"
                          strokeWidth={32}
                        />
                      </g>
                    )}

                    {obj.kind === 'furniture' && (
                      <g>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          rx={obj.furnitureType === 'pendant-light' ? 90 : 40}
                          fill={mat.colorHex}
                          fillOpacity={obj.furnitureType === 'curtain' ? 0.45 : 0.78}
                          stroke={isSel ? '#B18B60' : '#172A35'}
                          strokeWidth={isSel ? 50 : 24}
                        />
                        {obj.furnitureType === 'wardrobe' && (
                          <line
                            x1={-obj.widthMm / 2}
                            y1={-obj.depthMm / 2}
                            x2={obj.widthMm / 2}
                            y2={obj.depthMm / 2}
                            stroke="#172A35"
                            strokeWidth={16}
                          />
                        )}
                        {obj.furnitureType === 'dining-table' &&
                          [-0.32, 0, 0.32].map((frac, idx) => (
                            <React.Fragment key={idx}>
                              <rect
                                x={frac * obj.widthMm - 190}
                                y={-obj.depthMm / 2 - 220}
                                width={380}
                                height={160}
                                fill="none"
                                stroke="#5E5F5C"
                                strokeWidth={20}
                              />
                              <rect
                                x={frac * obj.widthMm - 190}
                                y={obj.depthMm / 2 + 60}
                                width={380}
                                height={160}
                                fill="none"
                                stroke="#5E5F5C"
                                strokeWidth={20}
                              />
                            </React.Fragment>
                          ))}
                      </g>
                    )}

                    {(obj.kind === 'electrical-panel' || obj.kind === 'electrical-device') && (
                      <g>
                        {obj.kind === 'electrical-panel' ? (
                          <>
                            <rect
                              x={-obj.widthMm / 2}
                              y={-obj.depthMm / 2}
                              width={obj.widthMm}
                              height={obj.depthMm}
                              fill="#172A35"
                              stroke={isSel ? '#B18B60' : '#D99B26'}
                              strokeWidth={isSel ? 45 : 28}
                            />
                            <polygon
                              points={`${-obj.widthMm / 2},${-obj.depthMm / 2} ${obj.widthMm / 2},${
                                -obj.depthMm / 2
                              } ${obj.widthMm / 2},${obj.depthMm / 2}`}
                              fill="#D99B26"
                            />
                          </>
                        ) : (
                          <>
                            <circle
                              cx={0}
                              cy={0}
                              r={Math.max(170, Math.min(obj.widthMm, obj.depthMm) / 2)}
                              fill="#FFFDF6"
                              stroke={isSel ? '#172A35' : '#D99B26'}
                              strokeWidth={isSel ? 42 : 28}
                            />
                            <line x1={-130} y1={-130} x2={130} y2={130} stroke="#D99B26" strokeWidth={24} />
                            <line x1={130} y1={-130} x2={-130} y2={130} stroke="#D99B26" strokeWidth={24} />
                          </>
                        )}
                      </g>
                    )}

                    {(obj.kind === 'plumbing-equipment' || obj.kind === 'plumbing-fixture') && (
                      <g>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          rx={obj.kind === 'plumbing-fixture' ? 85 : 20}
                          fill="#F3F9FD"
                          stroke={isSel ? '#B18B60' : '#3F88B8'}
                          strokeWidth={isSel ? 45 : 26}
                        />
                        <circle
                          cx={0}
                          cy={0}
                          r={Math.min(obj.widthMm, obj.depthMm) * 0.28}
                          fill="none"
                          stroke="#3F88B8"
                          strokeWidth={22}
                        />
                      </g>
                    )}

                    {(obj.kind === 'hvac-equipment' || obj.kind === 'hvac-terminal' || obj.kind === 'mep') && (
                      <g>
                        <rect
                          x={-obj.widthMm / 2}
                          y={-obj.depthMm / 2}
                          width={obj.widthMm}
                          height={obj.depthMm}
                          fill="#EFF8F3"
                          fillOpacity={0.85}
                          stroke={isSel ? '#B18B60' : '#2D5A43'}
                          strokeWidth={isSel ? 45 : 26}
                          strokeDasharray={obj.kind === 'mep' ? '120 60' : undefined}
                        />
                        <line
                          x1={-obj.widthMm * 0.38}
                          y1={-obj.depthMm * 0.38}
                          x2={obj.widthMm * 0.38}
                          y2={obj.depthMm * 0.38}
                          stroke="#2D5A43"
                          strokeWidth={20}
                        />
                        <line
                          x1={obj.widthMm * 0.38}
                          y1={-obj.depthMm * 0.38}
                          x2={-obj.widthMm * 0.38}
                          y2={obj.depthMm * 0.38}
                          stroke="#2D5A43"
                          strokeWidth={20}
                        />
                      </g>
                    )}
                  </g>
                );
              })}

            {/* 5B. 3D MEP Routes Projected in 2D Plan */}
            {floorRoutes.map((route: MepRouteNetwork) => {
              const isSel = selectedIds.includes(route.id);
              const effPoints =
                dragState.kind === 'route-vertex' && dragState.routeId === route.id
                  ? dragState.currPoints
                  : route.pointsMm;
              const effRoute = { ...route, pointsMm: effPoints };
              const routeColor =
                route.discipline === 'Electrical'
                  ? '#D99B26'
                  : route.systemType === 'hot-water'
                  ? '#C25A3C'
                  : route.systemType === 'drainage' || route.systemType === 'sewage'
                  ? '#4E6A75'
                  : route.discipline === 'Plumbing'
                  ? '#3F88B8'
                  : route.systemType === 'return-duct'
                  ? '#5B9A7D'
                  : '#2D5A43';
              const segs = getRouteSegments(effRoute);
              const ptsStr = effPoints.map((p) => `${p.x},${p.y}`).join(' ');
              return (
                <g
                  key={route.id}
                  onClick={(e) => onSelectElement(e, route.id)}
                  onMouseEnter={() => setHoveredId(route.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  className="cursor-pointer"
                >
                  {/* Duct / Cable-tray width envelope */}
                  {route.profile === 'rectangular' && (
                    <polyline
                      points={ptsStr}
                      fill="none"
                      stroke={routeColor}
                      strokeOpacity={0.22}
                      strokeWidth={Math.max(120, route.widthMm)}
                      strokeLinejoin="round"
                    />
                  )}
                  <polyline
                    points={ptsStr}
                    fill="none"
                    stroke={isSel ? '#B18B60' : routeColor}
                    strokeWidth={isSel ? 75 : route.profile === 'circular' ? Math.max(38, route.widthMm * 0.7) : 42}
                    strokeDasharray={route.isProposed ? '140 90' : undefined}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {/* Draggable Elbow / Port Vertex Nodes */}
                  {effPoints.map((p, idx) => (
                    <circle
                      key={idx}
                      cx={p.x}
                      cy={p.y}
                      r={
                        isSel
                          ? idx === 0 || idx === effPoints.length - 1
                            ? 105
                            : 85
                          : idx === 0 || idx === effPoints.length - 1
                          ? 75
                          : 52
                      }
                      fill={isSel ? '#B18B60' : '#FFFFFF'}
                      stroke={isSel ? '#172A35' : routeColor}
                      strokeWidth={isSel ? 30 : 24}
                      className={!readOnly && activeTool === 'select' && !route.locked ? 'cursor-move' : 'cursor-pointer'}
                      onPointerDown={(e) => {
                        if (readOnly || activeTool !== 'select' || route.locked) return;
                        e.stopPropagation();
                        setSelectedIds([route.id]);
                        setDragState({
                          kind: 'route-vertex',
                          routeId: route.id,
                          vertexIdx: idx,
                          origPoints: route.pointsMm,
                          currPoints: route.pointsMm,
                        });
                      }}
                    />
                  ))}
                  {/* Flow direction indicator on longest horizontal segment */}
                  {segs
                    .filter((s) => !s.isVertical && Math.hypot(s.dx, s.dy) > 350)
                    .slice(0, 1)
                    .map((seg) => {
                      const ang = (Math.atan2(seg.dy, seg.dx) * 180) / Math.PI;
                      const dirRot = route.flowDirection === 'reverse' ? ang + 180 : ang;
                      return (
                        <g
                          key={seg.index}
                          transform={`translate(${seg.midpoint.x}, ${seg.midpoint.y}) rotate(${dirRot})`}
                        >
                          <polygon points="110,0 -70,-75 -40,0 -70,75" fill={routeColor} />
                          <text
                            x={0}
                            y={-150}
                            textAnchor="middle"
                            fontFamily="Spline Sans Mono, monospace"
                            fontSize={165}
                            fill={routeColor}
                          >
                            {route.code} · {Math.round(computeRouteLengthMm(route) / 100) / 10}m
                          </text>
                        </g>
                      );
                    })}
                </g>
              );
            })}

            {/* 6. Dimensions, Text & Area Annotations */}
            {floorAnnotations.map((ann) => {
              const isSel = selectedIds.includes(ann.id);
              if (ann.kind === 'text' && ann.pointsMm[0]) {
                return (
                  <text
                    key={ann.id}
                    x={ann.pointsMm[0].x}
                    y={ann.pointsMm[0].y}
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize={ann.fontSizeMm || 240}
                    fill={isSel ? '#B18B60' : '#172A35'}
                    onClick={(e) => onSelectElement(e, ann.id)}
                    className="cursor-pointer"
                  >
                    {ann.text}
                  </text>
                );
              }
              if (ann.kind === 'linear-dim' && ann.pointsMm.length >= 2) {
                const [a, b] = ann.pointsMm;
                const { normal } = wallUnitVectors({ startMm: a, endMm: b });
                const off = ann.offsetMm ?? 550;
                const p1 = { x: a.x + normal.x * off, y: a.y + normal.y * off };
                const p2 = { x: b.x + normal.x * off, y: b.y + normal.y * off };
                const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
                const len = distanceMm(a, b);
                return (
                  <g
                    key={ann.id}
                    onClick={(e) => onSelectElement(e, ann.id)}
                    className="cursor-pointer"
                    stroke={isSel ? '#B18B60' : '#172A35'}
                    strokeWidth={22}
                  >
                    <line x1={a.x} y1={a.y} x2={p1.x} y2={p1.y} strokeOpacity={0.35} />
                    <line x1={b.x} y1={b.y} x2={p2.x} y2={p2.y} strokeOpacity={0.35} />
                    <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} />
                    <circle cx={p1.x} cy={p1.y} r={45} fill="#B18B60" stroke="none" />
                    <circle cx={p2.x} cy={p2.y} r={45} fill="#B18B60" stroke="none" />
                    <rect
                      x={mid.x - 680}
                      y={mid.y - 160}
                      width={1360}
                      height={300}
                      fill="#FFFFFF"
                      stroke="none"
                    />
                    <text
                      x={mid.x}
                      y={mid.y + 65}
                      textAnchor="middle"
                      fontFamily="Spline Sans Mono, monospace"
                      fontSize={210}
                      fill={isSel ? '#B18B60' : '#172A35'}
                      stroke="none"
                    >
                      {formatLength(len, model.unitMode)}
                    </text>
                  </g>
                );
              }
              if (ann.kind === 'angular-dim' && ann.pointsMm.length >= 3) {
                const [v, p1, p2] = ann.pointsMm;
                const a1 = (Math.atan2(p1.y - v.y, p1.x - v.x) * 180) / Math.PI;
                const a2 = (Math.atan2(p2.y - v.y, p2.x - v.x) * 180) / Math.PI;
                let diff = Math.abs(a2 - a1);
                if (diff > 180) diff = 360 - diff;
                return (
                  <g
                    key={ann.id}
                    onClick={(e) => onSelectElement(e, ann.id)}
                    className="cursor-pointer"
                  >
                    <line x1={v.x} y1={v.y} x2={p1.x} y2={p1.y} stroke="#B18B60" strokeWidth={24} />
                    <line x1={v.x} y1={v.y} x2={p2.x} y2={p2.y} stroke="#B18B60" strokeWidth={24} />
                    <text
                      x={v.x + 320}
                      y={v.y - 220}
                      fontFamily="Spline Sans Mono, monospace"
                      fontSize={220}
                      fill="#785832"
                    >
                      {diff.toFixed(1)}°
                    </text>
                  </g>
                );
              }
              if (ann.kind === 'area-measure' && ann.pointsMm.length >= 3) {
                const bounds = computePolygonBoundsMm(ann.pointsMm);
                const area = computePolygonAreaSqM(ann.pointsMm);
                const perim = computePolygonPerimeterMm(ann.pointsMm);
                return (
                  <g
                    key={ann.id}
                    onClick={(e) => onSelectElement(e, ann.id)}
                    className="cursor-pointer"
                  >
                    <polygon
                      points={ann.pointsMm.map((p) => `${p.x},${p.y}`).join(' ')}
                      fill="#B18B60"
                      fillOpacity={0.14}
                      stroke="#B18B60"
                      strokeWidth={32}
                      strokeDasharray="140 80"
                    />
                    <text
                      x={bounds.centroid.x}
                      y={bounds.centroid.y}
                      textAnchor="middle"
                      fontFamily="Spline Sans Mono, monospace"
                      fontSize={220}
                      fill="#785832"
                    >
                      {area.toFixed(2)} m² ({formatLength(perim, model.unitMode)})
                    </text>
                  </g>
                );
              }
              return null;
            })}

            {/* 7. Selected Wall Handles (Start / End / Midpoint Drag) */}
            {!readOnly && selectedWall && !selectedWall.locked && activeTool === 'select' && (() => {
              const ew = getWallEffective(selectedWall);
              const mid = {
                x: (ew.startMm.x + ew.endMm.x) / 2,
                y: (ew.startMm.y + ew.endMm.y) / 2,
              };
              const beginHandleDrag = (
                e: React.PointerEvent,
                handle: 'start' | 'end' | 'move'
              ) => {
                e.stopPropagation();
                const raw = clientToWorldMm(e.clientX, e.clientY);
                setDragState({
                  kind: 'wall-handle',
                  wallId: selectedWall.id,
                  handle,
                  origStart: selectedWall.startMm,
                  origEnd: selectedWall.endMm,
                  dragStartMm: raw,
                  currStart: selectedWall.startMm,
                  currEnd: selectedWall.endMm,
                });
              };
              return (
                <g>
                  <circle
                    cx={ew.startMm.x}
                    cy={ew.startMm.y}
                    r={130}
                    fill="#FFFFFF"
                    stroke="#B18B60"
                    strokeWidth={45}
                    className="cursor-move"
                    onPointerDown={(e) => beginHandleDrag(e, 'start')}
                  />
                  <circle
                    cx={ew.endMm.x}
                    cy={ew.endMm.y}
                    r={130}
                    fill="#FFFFFF"
                    stroke="#B18B60"
                    strokeWidth={45}
                    className="cursor-move"
                    onPointerDown={(e) => beginHandleDrag(e, 'end')}
                  />
                  <rect
                    x={mid.x - 105}
                    y={mid.y - 105}
                    width={210}
                    height={210}
                    fill="#B18B60"
                    stroke="#FFFFFF"
                    strokeWidth={30}
                    className="cursor-move"
                    onPointerDown={(e) => beginHandleDrag(e, 'move')}
                  />
                </g>
              );
            })()}

            {/* Selected Manual Room Boundary Vertex Handles */}
            {selectedRoom && !selectedRoom.isAutoDetected && !selectedRoom.locked && (() => {
              const effPoly =
                dragState.kind === 'room-vertex' && dragState.roomId === selectedRoom.id
                  ? dragState.currPoly
                  : selectedRoom.polygonMm;
              return (
                <g>
                  {effPoly.map((pt, idx) => (
                    <rect
                      key={idx}
                      x={pt.x - 110}
                      y={pt.y - 110}
                      width={220}
                      height={220}
                      fill="#FFFFFF"
                      stroke="#B18B60"
                      strokeWidth={40}
                      className="cursor-move"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragState({
                          kind: 'room-vertex',
                          roomId: selectedRoom.id,
                          vertexIdx: idx,
                          origPoly: selectedRoom.polygonMm,
                          currPoly: selectedRoom.polygonMm,
                        });
                      }}
                    />
                  ))}
                </g>
              );
            })()}

            {/* 8. Live Drafting Previews (Rubber-band Wall, Rect, Polygon, Snap Reticle) */}
            {wallDraftStart && (
              <g pointerEvents="none">
                {(() => {
                  const previewEnd =
                    numericLengthInput.trim().length > 0 && !Number.isNaN(parseFloat(numericLengthInput))
                      ? (() => {
                          const len = parseFloat(numericLengthInput);
                          const rad =
                            numericAngleInput.trim().length > 0 &&
                            !Number.isNaN(parseFloat(numericAngleInput))
                              ? (parseFloat(numericAngleInput) * Math.PI) / 180
                              : Math.atan2(
                                  snapResult.pointMm.y - wallDraftStart.y,
                                  snapResult.pointMm.x - wallDraftStart.x
                                );
                          return {
                            x: wallDraftStart.x + Math.cos(rad) * len,
                            y: wallDraftStart.y + Math.sin(rad) * len,
                          };
                        })()
                      : snapResult.pointMm;
                  const len = distanceMm(wallDraftStart, previewEnd);
                  const ang = wallAngleDeg({ startMm: wallDraftStart, endMm: previewEnd });
                  const previewCorners = wallCornersMm({
                    startMm: wallDraftStart,
                    endMm: previewEnd,
                    thicknessMm: 220,
                  });
                  const mid = {
                    x: (wallDraftStart.x + previewEnd.x) / 2,
                    y: (wallDraftStart.y + previewEnd.y) / 2,
                  };
                  return (
                    <>
                      <polygon
                        points={previewCorners.map((p) => `${p.x},${p.y}`).join(' ')}
                        fill="#B18B60"
                        fillOpacity={0.28}
                        stroke="#B18B60"
                        strokeWidth={36}
                      />
                      <line
                        x1={wallDraftStart.x}
                        y1={wallDraftStart.y}
                        x2={previewEnd.x}
                        y2={previewEnd.y}
                        stroke="#172A35"
                        strokeWidth={24}
                        strokeDasharray="120 80"
                      />
                      <rect
                        x={mid.x - 1050}
                        y={mid.y - 460}
                        width={2100}
                        height={340}
                        rx={35}
                        fill="#172A35"
                      />
                      <text
                        x={mid.x}
                        y={mid.y - 230}
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize={200}
                        fill="#EAE4D8"
                      >
                        {formatLength(len, model.unitMode)} · {ang.toFixed(1)}°
                      </text>
                    </>
                  );
                })()}
              </g>
            )}

            {rectDraftStart && (
              <g pointerEvents="none">
                {activeTool === 'beam' || activeTool === 'mep' || activeTool === 'bracing' ? (
                  <line
                    x1={rectDraftStart.x}
                    y1={rectDraftStart.y}
                    x2={snapResult.pointMm.x}
                    y2={snapResult.pointMm.y}
                    stroke="#B18B60"
                    strokeWidth={180}
                    strokeOpacity={0.4}
                  />
                ) : (
                  <rect
                    x={Math.min(rectDraftStart.x, snapResult.pointMm.x)}
                    y={Math.min(rectDraftStart.y, snapResult.pointMm.y)}
                    width={Math.abs(snapResult.pointMm.x - rectDraftStart.x)}
                    height={Math.abs(snapResult.pointMm.y - rectDraftStart.y)}
                    fill="#B18B60"
                    fillOpacity={0.22}
                    stroke="#B18B60"
                    strokeWidth={40}
                    strokeDasharray="140 80"
                  />
                )}
              </g>
            )}

            {polyPoints.length > 0 && (
              <g pointerEvents="none">
                <polyline
                  points={[...polyPoints, snapResult.pointMm].map((p) => `${p.x},${p.y}`).join(' ')}
                  fill={activeTool === 'room' || activeTool === 'area-measure' ? '#B18B60' : 'none'}
                  fillOpacity={0.14}
                  stroke={isRouteTool ? '#3F88B8' : '#B18B60'}
                  strokeWidth={isRouteTool ? 52 : 36}
                  strokeDasharray="120 70"
                />
                {polyPoints.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={85} fill={isRouteTool ? '#3F88B8' : '#B18B60'} />
                ))}
              </g>
            )}

            {/* Smart Alignment Guides & Chain Origin */}
            {alignGuides.map(([p1, p2], idx) => (
              <line
                key={`align-${idx}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#3F88B8"
                strokeWidth={22}
                strokeDasharray="90 70"
                pointerEvents="none"
              />
            ))}
            {activeTool === 'wall' && wallChainOrigin && wallChainCount >= 1 && (
              <circle
                cx={wallChainOrigin.x}
                cy={wallChainOrigin.y}
                r={155}
                fill="#2D5A43"
                fillOpacity={0.14}
                stroke="#2D5A43"
                strokeWidth={28}
                pointerEvents="none"
              />
            )}

            {/* Snap Guide Line & Reticle */}
            {snapResult.guideLine && (
              <line
                x1={snapResult.guideLine[0].x}
                y1={snapResult.guideLine[0].y}
                x2={snapResult.guideLine[1].x}
                y2={snapResult.guideLine[1].y}
                stroke="#B18B60"
                strokeWidth={20}
                strokeDasharray="100 80"
                pointerEvents="none"
              />
            )}

            {snapEnabled &&
              snapResult.snapType !== 'none' &&
              (activeTool !== 'select' ||
                dragState.kind === 'wall-handle' ||
                dragState.kind === 'object-move' ||
                dragState.kind === 'room-vertex') &&
              (() => {
                const sz = Math.max(70, Math.min(180, viewBox.w * 0.0085));
                const sw = Math.max(18, Math.min(44, viewBox.w * 0.0022));
                const { x, y } = snapResult.pointMm;
                return (
                  <g pointerEvents="none">
                    {snapResult.snapType === 'endpoint' && (
                      <>
                        <rect
                          x={x - sz}
                          y={y - sz}
                          width={sz * 2}
                          height={sz * 2}
                          fill="#B18B60"
                          fillOpacity={0.14}
                          stroke="#B18B60"
                          strokeWidth={sw}
                        />
                        <circle cx={x} cy={y} r={sz * 0.25} fill="#B18B60" />
                      </>
                    )}
                    {snapResult.snapType === 'midpoint' && (
                      <polygon
                        points={`${x},${y - sz * 1.15} ${x - sz},${y + sz * 0.85} ${x + sz},${
                          y + sz * 0.85
                        }`}
                        fill="#2D5A43"
                        fillOpacity={0.14}
                        stroke="#2D5A43"
                        strokeWidth={sw}
                      />
                    )}
                    {(snapResult.snapType === 'intersection' ||
                      snapResult.snapType === 'perpendicular' ||
                      snapResult.snapType === 'wall-host') && (
                      <>
                        <circle
                          cx={x}
                          cy={y}
                          r={sz * 1.05}
                          fill="#B18B60"
                          fillOpacity={0.12}
                          stroke="#B18B60"
                          strokeWidth={sw}
                        />
                        <line
                          x1={x - sz * 0.65}
                          y1={y - sz * 0.65}
                          x2={x + sz * 0.65}
                          y2={y + sz * 0.65}
                          stroke="#172A35"
                          strokeWidth={sw * 0.75}
                        />
                        <line
                          x1={x + sz * 0.65}
                          y1={y - sz * 0.65}
                          x2={x - sz * 0.65}
                          y2={y + sz * 0.65}
                          stroke="#172A35"
                          strokeWidth={sw * 0.75}
                        />
                      </>
                    )}
                    {snapResult.snapType === 'parallel' && (
                      <>
                        <line
                          x1={x - sz}
                          y1={y - sz * 0.45}
                          x2={x + sz}
                          y2={y - sz * 0.45}
                          stroke="#B18B60"
                          strokeWidth={sw}
                        />
                        <line
                          x1={x - sz}
                          y1={y + sz * 0.45}
                          x2={x + sz}
                          y2={y + sz * 0.45}
                          stroke="#B18B60"
                          strokeWidth={sw}
                        />
                      </>
                    )}
                    {snapResult.snapType === 'component-port' && (
                      <polygon
                        points={`${x},${y - sz * 1.15} ${x + sz * 1.15},${y} ${x},${
                          y + sz * 1.15
                        } ${x - sz * 1.15},${y}`}
                        fill="#3F88B8"
                        fillOpacity={0.16}
                        stroke="#3F88B8"
                        strokeWidth={sw}
                      />
                    )}
                    {snapResult.snapType === 'grid' && (
                      <>
                        <line
                          x1={x - sz * 1.15}
                          y1={y}
                          x2={x + sz * 1.15}
                          y2={y}
                          stroke="#B18B60"
                          strokeWidth={sw * 0.75}
                        />
                        <line
                          x1={x}
                          y1={y - sz * 1.15}
                          x2={x}
                          y2={y + sz * 1.15}
                          stroke="#B18B60"
                          strokeWidth={sw * 0.75}
                        />
                        <circle
                          cx={x}
                          cy={y}
                          r={sz * 0.42}
                          fill="#FFFFFF"
                          stroke="#B18B60"
                          strokeWidth={sw * 0.8}
                        />
                      </>
                    )}
                  </g>
                );
              })()}

            {/* Marquee Selection Box */}
            {dragState.kind === 'marquee' && (
              <rect
                x={Math.min(dragState.startMm.x, dragState.currMm.x)}
                y={Math.min(dragState.startMm.y, dragState.currMm.y)}
                width={Math.abs(dragState.currMm.x - dragState.startMm.x)}
                height={Math.abs(dragState.currMm.y - dragState.startMm.y)}
                fill="#B18B60"
                fillOpacity={0.14}
                stroke="#B18B60"
                strokeWidth={28}
                strokeDasharray="120 60"
                pointerEvents="none"
              />
            )}
          </svg>

          {/* Floating Snap & Zoom Telemetry Badge (Top-Left) */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-2 bg-light-surface-container-lowest/95 border border-light-outline-variant rounded-xs px-2.5 py-1 z-10 shadow-xs">
            {!readOnly && (
              <button
                type="button"
                onClick={() => setSnapEnabled(!snapEnabled)}
                title="Toggle 2D Object & Grid Snap"
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs font-mono text-[9px] uppercase border cursor-pointer transition-colors ${
                  snapEnabled
                    ? 'bg-deep-navy text-bronze-80 border-muted-bronze'
                    : 'bg-light-surface-container-low text-light-outline border-light-outline-variant'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    snapEnabled ? 'bg-muted-bronze' : 'bg-light-outline/50'
                  }`}
                />
                <span>{snapEnabled ? 'Snap On' : 'Snap Off'}</span>
              </button>
            )}
            <span className="font-mono text-[10px] uppercase text-bronze-40 pointer-events-none">
              {snapEnabled && snapResult.label
                ? `${snapResult.label} (${snapResult.pointMm.x}, ${snapResult.pointMm.y})`
                : `Free ${cursorMm.x}, ${cursorMm.y} mm`}
            </span>
            <span className="font-mono text-[10px] text-light-outline tabular-nums pointer-events-none">
              · {zoomPercent}%
            </span>
          </div>

          {/* Inline Door / Window Quick-Action HUD */}
          {!readOnly && selectedOpening && !selectedOpening.locked && !wallDraftStart && (
            <div className="absolute bottom-3 left-3 bg-deep-navy text-warm-ivory border border-muted-bronze rounded-xs px-3 py-1.5 flex flex-wrap items-center gap-2 z-20 shadow-lg">
              <span className="font-mono text-[10px] uppercase text-bronze-80">
                {selectedOpening.code} · {selectedOpening.kind.toUpperCase()}
              </span>
              <span className="font-mono text-[10px] text-white tabular-nums">
                {selectedOpening.widthMm} mm
              </span>
              <div className="inline-flex items-center border border-navy-20 rounded-xs overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    updateOpening(selectedOpening.id, {
                      widthMm: Math.max(600, selectedOpening.widthMm - 100),
                    })
                  }
                  className="px-2 py-0.5 bg-navy-20 hover:bg-muted-bronze hover:text-deep-navy font-mono text-[10px] cursor-pointer"
                  title="Decrease opening width by 100 mm"
                >
                  −100mm
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateOpening(selectedOpening.id, {
                      widthMm: Math.min(4800, selectedOpening.widthMm + 100),
                    })
                  }
                  className="px-2 py-0.5 bg-navy-20 hover:bg-muted-bronze hover:text-deep-navy font-mono text-[10px] border-l border-deep-navy cursor-pointer"
                  title="Increase opening width by 100 mm"
                >
                  +100mm
                </button>
              </div>
              {selectedOpening.kind === 'door' && (
                <button
                  type="button"
                  onClick={() => {
                    const order: Array<'left-in' | 'right-in' | 'right-out' | 'left-out'> = [
                      'left-in',
                      'right-in',
                      'right-out',
                      'left-out',
                    ];
                    const currIdx = order.indexOf(
                      (selectedOpening.swingDirection as 'left-in' | 'right-in' | 'right-out' | 'left-out') ||
                        'left-in'
                    );
                    const nextSwing = order[(currIdx + 1) % order.length];
                    updateOpening(selectedOpening.id, { swingDirection: nextSwing });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-muted-bronze text-deep-navy rounded-xs font-label text-[10px] uppercase cursor-pointer hover:bg-bronze-80"
                >
                  <span className="material-symbols-outlined text-[13px]">flip</span>
                  <span>Flip Swing ({selectedOpening.swingDirection || 'left-in'})</span>
                </button>
              )}
            </div>
          )}

          {/* Floating Exact Wall Length / Angle Input HUD while drawing a wall */}
          {activeTool === 'wall' && wallDraftStart && (
            <div className="absolute bottom-3 left-3 bg-deep-navy text-warm-ivory border border-muted-bronze rounded-xs px-3 py-2 flex flex-wrap items-center gap-2 z-20 shadow-lg">
              <span className="font-mono text-[10px] uppercase text-bronze-80">
                Exact Wall Input:
              </span>
              <input
                type="number"
                placeholder="Length (mm)"
                value={numericLengthInput}
                onChange={(e) => setNumericLengthInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNumericWallFromInput();
                }}
                className="w-28 px-2 py-1 bg-navy-20 border border-navy-20 rounded-xs font-mono text-[11px] text-white focus:border-muted-bronze focus:outline-none"
              />
              <input
                type="number"
                placeholder="Angle (°)"
                value={numericAngleInput}
                onChange={(e) => setNumericAngleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNumericWallFromInput();
                }}
                className="w-20 px-2 py-1 bg-navy-20 border border-navy-20 rounded-xs font-mono text-[11px] text-white focus:border-muted-bronze focus:outline-none"
              />
              <button
                type="button"
                onClick={commitNumericWallFromInput}
                className="px-2.5 py-1 bg-muted-bronze text-deep-navy rounded-xs font-label text-[10px] uppercase cursor-pointer"
              >
                Place
              </button>
              {wallChainOrigin && wallChainCount >= 1 && (
                <button
                  type="button"
                  onClick={handleCloseWallLoop}
                  className="px-2.5 py-1 bg-emerald-700 text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                >
                  Close Loop
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setWallDraftStart(null);
                  setWallChainOrigin(null);
                  setWallChainCount(0);
                  setAlignGuides([]);
                  setNumericLengthInput('');
                  setNumericAngleInput('');
                }}
                className="px-2 py-1 bg-navy-20 text-warm-ivory rounded-xs font-mono text-[10px] cursor-pointer"
              >
                Finish (Esc)
              </button>
            </div>
          )}

          {/* Join / Polygon / MEP Route Helper Banner */}
          {(activeTool === 'join' ||
            activeTool === 'room' ||
            activeTool === 'area-measure' ||
            activeTool === 'angular-dim' ||
            isRouteTool) && (
            <div className="absolute top-2.5 right-2.5 bg-deep-navy text-warm-ivory border border-muted-bronze rounded-xs px-3 py-1.5 flex items-center gap-2 z-20">
              <span className="font-mono text-[10px] text-bronze-80">
                {activeTool === 'join' &&
                  (joinFirstWallId
                    ? `Click second wall to join with ${joinFirstWallId}`
                    : 'Click first wall to join')}
                {(activeTool === 'room' || activeTool === 'area-measure') &&
                  `${polyPoints.length} pts · Click vertices, double-click or Enter to close`}
                {activeTool === 'angular-dim' &&
                  `${polyPoints.length}/3 pts · Click Vertex → Ray 1 → Ray 2`}
                {isRouteTool &&
                  `${polyPoints.length} pts · EL +${activeRouteElevationMm}mm · Click bends, double-click or Enter to commit`}
              </span>
              {((isRouteTool && polyPoints.length >= 2) ||
                (!isRouteTool && polyPoints.length >= 3)) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isRouteTool) {
                      commitDraftRoute(polyPoints);
                      return;
                    }
                    if (activeTool === 'room') addManualRoom(polyPoints);
                    else
                      addAnnotation({
                        kind: 'area-measure',
                        layerId: 'dimensions',
                        pointsMm: polyPoints,
                      });
                    setPolyPoints([]);
                  }}
                  className="px-2 py-0.5 bg-muted-bronze text-deep-navy rounded-xs font-label text-[10px] uppercase cursor-pointer"
                >
                  {isRouteTool ? 'Commit Route' : 'Close'}
                </button>
              )}
            </div>
          )}

          {/* Quick Zoom & Fit Controls inside Canvas Bottom-Right */}
          {!compact && (
            <div className="absolute bottom-3 right-3 flex items-center bg-light-surface-container-lowest border border-light-outline-variant rounded-xs z-10 overflow-hidden">
              <button
                type="button"
                onClick={() => zoomAround(1.18)}
                title="Zoom Out"
                className="px-2 py-1 text-deep-navy hover:bg-light-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">zoom_out</span>
              </button>
              <button
                type="button"
                onClick={fitExtents}
                title="Fit Model"
                className="px-2 py-1 font-mono text-[10px] text-deep-navy border-x border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer"
              >
                FIT
              </button>
              <button
                type="button"
                onClick={() => zoomAround(0.84)}
                title="Zoom In"
                className="px-2 py-1 text-deep-navy hover:bg-light-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">zoom_in</span>
              </button>
            </div>
          )}

          {/* Text Annotation Entry Modal */}
          {textModalPt && (
            <div className="absolute inset-0 bg-deep-navy/40 z-30 flex items-center justify-center p-4">
              <div className="bg-white border border-light-outline-variant rounded-xs p-4 w-72 shadow-xl flex flex-col gap-3">
                <span className="font-label text-label-sm uppercase text-deep-navy">
                  Place Text Annotation
                </span>
                <input
                  type="text"
                  autoFocus
                  value={textInputVal}
                  onChange={(e) => setTextInputVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && textInputVal.trim()) {
                      addAnnotation({
                        kind: 'text',
                        layerId: 'annotations',
                        pointsMm: [textModalPt],
                        text: textInputVal.trim(),
                        fontSizeMm: 240,
                      });
                      setTextModalPt(null);
                    }
                  }}
                  className="px-2.5 py-1.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTextModalPt(null)}
                    className="px-3 py-1 border border-light-outline-variant rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (textInputVal.trim()) {
                        addAnnotation({
                          kind: 'text',
                          layerId: 'annotations',
                          pointsMm: [textModalPt],
                          text: textInputVal.trim(),
                          fontSizeMm: 240,
                        });
                      }
                      setTextModalPt(null);
                    }}
                    className="px-3 py-1 bg-deep-navy text-white rounded-xs font-label text-[10px] uppercase cursor-pointer"
                  >
                    Place
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Right-Click Context Menu */}
          {contextMenu && (
            <div
              style={{ left: contextMenu.x, top: contextMenu.y }}
              className="absolute bg-light-surface-container-lowest border border-light-outline-variant rounded-xs py-1 w-52 z-30 shadow-xl"
            >
              <button
                type="button"
                onClick={() => {
                  duplicateIds();
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Duplicate</span>
                <span className="font-mono text-[10px] text-light-outline">⌘D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  rotateIds(undefined, 90);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Rotate 90°</span>
                <span className="font-mono text-[10px] text-light-outline">R</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  mirrorIds(undefined, 'x');
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Mirror Horizontal</span>
                <span className="font-mono text-[10px] text-light-outline">M</span>
              </button>
              {selectedWall && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const mid = {
                        x: (selectedWall.startMm.x + selectedWall.endMm.x) / 2,
                        y: (selectedWall.startMm.y + selectedWall.endMm.y) / 2,
                      };
                      splitWall(selectedWall.id, mid);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                  >
                    <span>Split Wall at Midpoint</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      offsetWall(selectedWall.id, 600);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                  >
                    <span>Offset Wall (600 mm)</span>
                  </button>
                </>
              )}
              {selectedIds.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    groupSelected();
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                >
                  <span>Group Selection</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  ungroupSelected();
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Ungroup</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleLockIds();
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Toggle Lock</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleHideIds();
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Hide Selected</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  unhideAll();
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
              >
                <span>Unhide All</span>
              </button>
              {onInspectIn3D && (
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    onInspectIn3D();
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm flex items-center justify-between cursor-pointer"
                >
                  <span>Inspect in 3D</span>
                  <span className="font-mono text-[10px] text-light-outline">3</span>
                </button>
              )}
              <div className="my-1 border-t border-light-outline-variant" />
              <button
                type="button"
                onClick={() => {
                  deleteIds();
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-light-surface-container-low font-body text-body-sm text-error flex items-center justify-between cursor-pointer"
              >
                <span>Delete Selected</span>
                <span className="font-mono text-[10px] text-error">Del</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

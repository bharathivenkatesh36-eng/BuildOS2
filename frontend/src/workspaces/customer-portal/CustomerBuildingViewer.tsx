import React, { useMemo, useRef, useState } from 'react';
import { useBuildingStore } from '../../cad/store';
import type { CameraPresetId } from '../../cad/types';
import { CadCanvas2D } from '../../components/CadCanvas2D';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { summarizeElementForCustomer } from '../../services/customerPortalService';
import type { CustomerNavSection } from '../../types/customerPortal';
import { useCustomerPortalData } from './customerPortalHooks';

interface CustomerBuildingViewerProps {
  onNavigateSection: (section: CustomerNavSection) => void;
}

export const CustomerBuildingViewer: React.FC<CustomerBuildingViewerProps> = ({
  onNavigateSection,
}) => {
  const { model, portalState, authorizedDocuments } = useCustomerPortalData();

  const selectedIds = useBuildingStore((s) => s.selectedIds);
  const setSelectedIds = useBuildingStore((s) => s.setSelectedIds);
  const setActiveFloor = useBuildingStore((s) => s.setActiveFloor);
  const isolatedIds = useBuildingStore((s) => s.isolatedIds);
  const isolateSelection = useBuildingStore((s) => s.isolateSelection);

  const [viewMode, setViewMode] = useState<'3d' | '2d' | 'split'>('3d');
  const [isolateActiveFloor3D, setIsolateActiveFloor3D] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('perspective');
  const [cameraCommandSeq, setCameraCommandSeq] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const viewerContainerRef = useRef<HTMLDivElement | null>(null);

  const activeFloor = useMemo(
    () => model.floors.find((f) => f.id === model.activeFloorId) || model.floors[0],
    [model.floors, model.activeFloorId]
  );

  const floorRooms = useMemo(
    () => model.rooms.filter((r) => r.floorId === model.activeFloorId && r.visible),
    [model.rooms, model.activeFloorId]
  );

  const floorIsolationIds = useMemo(() => {
    if (!isolateActiveFloor3D) return null;
    const fId = model.activeFloorId;
    return [
      ...model.walls.filter((w) => w.floorId === fId).map((w) => w.id),
      ...model.openings.filter((o) => o.floorId === fId).map((o) => o.id),
      ...model.rooms.filter((r) => r.floorId === fId).map((r) => r.id),
      ...model.objects.filter((o) => o.floorId === fId).map((o) => o.id),
    ];
  }, [isolateActiveFloor3D, model]);

  const activeSelectedId = selectedIds[0] || floorRooms[0]?.id || '';

  const customerSummary = useMemo(() => {
    if (!activeSelectedId) return null;
    return summarizeElementForCustomer(
      activeSelectedId,
      model,
      authorizedDocuments,
      portalState.approvals
    );
  }, [activeSelectedId, model, authorizedDocuments, portalState.approvals]);

  const hasModelGeometry =
    model.walls.length > 0 || model.rooms.length > 0 || model.objects.length > 0;

  const handleResetCamera = () => {
    setCameraPreset('perspective');
    setCameraCommandSeq((n) => n + 1);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('buildos-2d-view', { detail: { action: 'fit' } }));
    }
  };

  const handleToggleFullscreen = () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    if (typeof document !== 'undefined') {
      if (next && viewerContainerRef.current?.requestFullscreen) {
        viewerContainerRef.current.requestFullscreen().catch(() => {});
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  const handleSelectFloor = (floorId: string) => {
    setActiveFloor(floorId);
    if (isolatedIds && isolatedIds.length > 0) {
      isolateSelection(null);
    }
    const firstRoom = model.rooms.find((r) => r.floorId === floorId && r.visible);
    if (firstRoom) {
      setSelectedIds([firstRoom.id]);
    }
  };

  return (
    <div
      ref={viewerContainerRef}
      className={`flex flex-col gap-gutter-md ${
        isFullscreen ? 'bg-soft-stone p-gutter-md h-screen overflow-y-auto' : ''
      }`}
    >
      {/* Top Toolbar */}
      <div className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <span className="font-label text-label-sm uppercase text-bronze-40 block">
            INTERACTIVE 2D &amp; 3D CLIENT VIEWER · READ-ONLY
          </span>
          <h1 className="font-headline text-headline-sm text-deep-navy">
            Explore Your Building &amp; Room Finishes
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {/* View Mode Switcher */}
          <div className="inline-flex border border-light-outline-variant rounded-xs overflow-hidden">
            {(
              [
                { id: '3d', label: '3D Model' },
                { id: '2d', label: '2D Plan' },
                { id: 'split', label: '2D + 3D' },
              ] as const
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`px-3 py-1.5 font-label text-[11px] uppercase cursor-pointer whitespace-nowrap ${
                  viewMode === mode.id
                    ? 'bg-deep-navy text-white'
                    : 'bg-white text-deep-navy hover:bg-soft-stone'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* Floor Isolation Toggle */}
          <button
            type="button"
            onClick={() => setIsolateActiveFloor3D((v) => !v)}
            className={`px-3 py-1.5 rounded-xs border font-label text-[11px] uppercase cursor-pointer whitespace-nowrap ${
              isolateActiveFloor3D
                ? 'bg-ivory-95 border-muted-bronze text-bronze-30 font-medium'
                : 'bg-white border-light-outline-variant text-deep-navy hover:border-light-secondary'
            }`}
          >
            {isolateActiveFloor3D ? 'Floor Isolated' : 'Isolate Active Floor'}
          </button>

          <button
            type="button"
            onClick={handleResetCamera}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-light-outline-variant hover:border-deep-navy rounded-xs font-label text-[11px] uppercase text-deep-navy cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">center_focus_strong</span>
            Reset Camera
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-light-outline-variant hover:border-deep-navy rounded-xs font-label text-[11px] uppercase text-deep-navy cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[15px]">
              {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
            </span>
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
        </div>
      </div>

      {/* Floor Selector Strip */}
      <div className="bg-white border border-light-outline-variant rounded-xs px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <span className="font-mono text-[10px] uppercase text-bronze-40 mr-2">
            SELECT FLOOR:
          </span>
          {model.floors.map((fl) => (
            <button
              key={fl.id}
              type="button"
              onClick={() => handleSelectFloor(fl.id)}
              className={`px-3 py-1 rounded-xs font-label text-[11px] uppercase cursor-pointer whitespace-nowrap ${
                model.activeFloorId === fl.id
                  ? 'bg-deep-navy text-white'
                  : 'bg-soft-stone border border-light-outline-variant text-deep-navy hover:border-light-secondary'
              }`}
            >
              {fl.shortLabel} · {fl.name}
            </button>
          ))}
        </div>

        <span className="font-mono text-[11px] text-light-outline tabular-nums">
          {floorRooms.length} room(s) on {activeFloor?.shortLabel || 'Level'}
        </span>
      </div>

      {/* Main Viewer + Customer-Safe Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        <div className="xl:col-span-8 bg-white border border-light-outline-variant rounded-xs overflow-hidden">
          {!hasModelGeometry ? (
            <div className="h-[460px] flex flex-col items-center justify-center p-gutter-xl text-center bg-soft-stone">
              <span className="material-symbols-outlined text-[40px] text-bronze-40 mb-2">
                architecture
              </span>
              <h2 className="font-headline text-title-lg text-deep-navy">
                Building Geometry Pending Release
              </h2>
              <p className="font-body text-body-sm text-light-outline max-w-md mt-1">
                Your project team has not yet published interactive 2D/3D model geometry for this
                building. You can inspect approved drawings in the Documents section.
              </p>
              <button
                type="button"
                onClick={() => onNavigateSection('documents')}
                className="mt-4 px-gutter-md py-gutter-xs bg-deep-navy text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
              >
                Open Authorized Documents
              </button>
            </div>
          ) : viewMode === 'split' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-light-outline-variant h-[540px]">
              <div className="relative h-full flex flex-col">
                <div className="px-3 py-1.5 bg-soft-stone border-b border-light-outline-variant font-mono text-[10px] uppercase text-bronze-40">
                  2D Architectural Plan · {activeFloor?.name}
                </div>
                <div className="flex-1 min-h-0 flex">
                  <CadCanvas2D readOnly />
                </div>
              </div>
              <div className="relative h-full flex flex-col">
                <div className="px-3 py-1.5 bg-soft-stone border-b border-light-outline-variant font-mono text-[10px] uppercase text-bronze-40">
                  Interactive 3D Building · Click any room or element
                </div>
                <div className="flex-1 min-h-0">
                  <ThreeBIMViewport
                    readOnly
                    selectedId={activeSelectedId}
                    onSelect={(id) => setSelectedIds([id])}
                    isolatedOverrideIds={floorIsolationIds}
                    cameraPreset={cameraPreset}
                    cameraCommandSeq={cameraCommandSeq}
                    lightingPreset="afternoon"
                  />
                </div>
              </div>
            </div>
          ) : viewMode === '2d' ? (
            <div className="h-[540px] flex flex-col">
              <div className="px-3 py-1.5 bg-soft-stone border-b border-light-outline-variant flex items-center justify-between font-mono text-[10px] uppercase text-bronze-40">
                <span>2D Architectural Plan · {activeFloor?.name} (Drag to pan, scroll to zoom)</span>
                <span>Click room or wall to inspect</span>
              </div>
              <div className="flex-1 min-h-0 flex">
                <CadCanvas2D readOnly />
              </div>
            </div>
          ) : (
            <div className="h-[540px] flex flex-col">
              <div className="px-3 py-1.5 bg-soft-stone border-b border-light-outline-variant flex items-center justify-between font-mono text-[10px] uppercase text-bronze-40">
                <span>Interactive 3D Building Model · Orbit, Pan &amp; Click to Inspect</span>
                <span>{isolateActiveFloor3D ? `Isolated: ${activeFloor?.shortLabel}` : 'All Floors Visible'}</span>
              </div>
              <div className="flex-1 min-h-0">
                <ThreeBIMViewport
                  readOnly
                  selectedId={activeSelectedId}
                  onSelect={(id) => setSelectedIds([id])}
                  isolatedOverrideIds={floorIsolationIds}
                  cameraPreset={cameraPreset}
                  cameraCommandSeq={cameraCommandSeq}
                  lightingPreset="afternoon"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Rooms on Active Floor + Customer-Safe Inspector */}
        <div className="xl:col-span-4 flex flex-col gap-gutter-md xl:sticky xl:top-[116px] xl:self-start">
          {/* Customer-Safe Selected Component Inspector */}
          <div className="bg-white border border-light-outline-variant border-t-2 border-t-muted-bronze rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-bronze-40 block">
              SELECTED SPACE / ELEMENT DETAILS
            </span>

            {customerSummary ? (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
                  <div>
                    <h2 className="font-headline text-title-lg text-deep-navy">
                      {customerSummary.name}
                    </h2>
                    <p className="font-mono text-[11px] text-light-outline">
                      {customerSummary.code} · {customerSummary.kindLabel}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-xs font-mono text-[10px] uppercase shrink-0 ${
                      customerSummary.approvalState === 'Approved Baseline'
                        ? 'bg-ivory-95 border border-muted-bronze text-bronze-30'
                        : 'bg-light-secondary-container border border-light-secondary text-deep-navy'
                    }`}
                  >
                    {customerSummary.approvalState}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-light-outline">Floor</dt>
                    <dd className="text-deep-navy">{customerSummary.floorName}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-light-outline">Dimensions</dt>
                    <dd className="font-mono text-deep-navy tabular-nums">
                      {customerSummary.dimensionsLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-light-outline">Area / Spec</dt>
                    <dd className="font-mono text-deep-navy tabular-nums">
                      {customerSummary.areaOrSpanLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase text-light-outline">
                      Approved Finish
                    </dt>
                    <dd className="flex items-center gap-1.5 text-deep-navy">
                      <span
                        className="w-3 h-3 rounded-xs border border-light-outline-variant shrink-0"
                        style={{ backgroundColor: customerSummary.finishHex }}
                      />
                      <span>{customerSummary.finishMaterialName}</span>
                    </dd>
                  </div>
                </dl>

                <div className="pt-gutter-xs border-t border-light-outline-variant">
                  <span className="font-mono text-[10px] uppercase text-light-outline block mb-1">
                    Linked Authorized Documents
                  </span>
                  {customerSummary.linkedDocuments.length === 0 ? (
                    <p className="font-body text-body-sm text-light-outline">
                      No room-specific sheets linked; see full package in Documents.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {customerSummary.linkedDocuments.map((doc) => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => onNavigateSection('documents')}
                          className="text-left font-body text-body-sm text-deep-navy hover:text-bronze-40 cursor-pointer flex items-center justify-between"
                        >
                          <span className="truncate">
                            {doc.docCode} · {doc.title}
                          </span>
                          <span className="font-mono text-[10px] text-bronze-40 shrink-0 ml-2">
                            {doc.revision}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-gutter-xs flex flex-wrap gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => onNavigateSection('change-requests')}
                    className="flex-1 px-3 py-1.5 bg-deep-navy text-white hover:bg-navy-20 rounded-xs font-label text-[11px] uppercase cursor-pointer text-center"
                  >
                    Request Change Here
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('design-selections')}
                    className="flex-1 px-3 py-1.5 border border-light-outline-variant hover:border-light-secondary rounded-xs font-label text-[11px] uppercase text-deep-navy cursor-pointer text-center"
                  >
                    View Finishes
                  </button>
                </div>
              </>
            ) : (
              <p className="font-body text-body-sm text-light-outline">
                Click any room, wall, door, window, or interior fixture in the 2D plan or 3D model
                to inspect customer-friendly dimensions and approved finishes.
              </p>
            )}
          </div>

          {/* Room Directory on Active Floor */}
          <div className="bg-white border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-xs">
              <h2 className="font-headline text-title-lg text-deep-navy">
                Spaces on {activeFloor?.shortLabel}
              </h2>
              <span className="font-mono text-[10px] text-light-outline tabular-nums">
                {floorRooms.length} SPACES
              </span>
            </div>

            {floorRooms.length === 0 ? (
              <p className="font-body text-body-sm text-light-outline">
                No enclosed spaces defined on this floor level yet.
              </p>
            ) : (
              <div className="divide-y divide-light-outline-variant max-h-64 overflow-y-auto">
                {floorRooms.map((room) => {
                  const isSel = activeSelectedId === room.id;
                  return (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => setSelectedIds([room.id])}
                      className={`w-full py-gutter-xs px-2 text-left flex items-center justify-between gap-2 cursor-pointer rounded-xs ${
                        isSel ? 'bg-ivory-95' : 'hover:bg-soft-stone'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-body text-body-sm font-medium text-deep-navy truncate">
                          {room.name}
                        </p>
                        <p className="font-mono text-[10px] text-light-outline">{room.roomType}</p>
                      </div>
                      <span className="font-mono text-[11px] text-bronze-40 tabular-nums shrink-0">
                        {model.unitMode === 'imperial'
                          ? `${Math.round(room.areaSqM * 10.7639)} sq ft`
                          : `${room.areaSqM.toFixed(1)} m²`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

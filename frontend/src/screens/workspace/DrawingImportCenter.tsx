import React, { useMemo, useState } from 'react';
import {
  BlueprintVisionResponse,
  parseBlueprintVision,
} from '../../api/blueprintClient';
import {
  ParsedDxfResult,
  parseDXFContent,
} from '../../cad/importers';
import { useBuildingStore } from '../../cad/store';
import { AppShell } from '../../components/AppShell';
import { ThreeBIMViewport } from '../../components/ThreeBIMViewport';
import { useBuildOS } from '../../context/BuildOSContext';
import { ImportedDrawingRecord } from '../../types/buildos';

const SHEETS = ['A-101', 'A-102', 'S-201', 'M-101'];

interface DetectedItem {
  id: string;
  tag: string;
  confidence: string;
  uncertain?: boolean;
  label: string;
  measurement: string;
  decision: 'pending' | 'accepted' | 'rejected';
  sourceType?: 'wall' | 'room' | 'opening' | 'column';
  sourceIndex?: number;
}

const INITIAL_DETECTED: DetectedItem[] = [
  {
    id: 'WN-101',
    tag: 'WN-101',
    confidence: 'Uncertain Dimension · 64%',
    uncertain: true,
    label: 'South Curtain Glazing',
    measurement: '3,800 mm',
    decision: 'pending',
  },
  {
    id: 'RM-101',
    tag: 'RM-101',
    confidence: 'Room Label · 98%',
    label: 'Great Room',
    measurement: '64.2 m²',
    decision: 'accepted',
  },
  {
    id: 'D-101',
    tag: 'D-101 / ST-101',
    confidence: 'Door & Symbol · 97%',
    label: 'Bronze Pivot Entry Door',
    measurement: '1,200 mm',
    decision: 'accepted',
  },
];

function fileToBase64(file: File): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      const mimeType =
        file.type ||
        (file.name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : file.name.toLowerCase().endsWith('.png')
            ? 'image/png'
            : file.name.toLowerCase().endsWith('.webp')
              ? 'image/webp'
              : 'image/jpeg');
      resolve({ dataUrl, base64, mimeType });
    };
    reader.onerror = () => reject(new Error('Failed to read selected file'));
    reader.readAsDataURL(file);
  });
}

export const DrawingImportCenter: React.FC = () => {
  const { navigate, imports, addImport, markImportConverted, updateElement, activeProjectId } =
    useBuildOS();
  const activeUnderlay = useBuildingStore(
    (s) => s.underlaysByProject[s.activeProjectId] || null
  );
  const setBlueprintUnderlay = useBuildingStore((s) => s.setBlueprintUnderlay);
  const importParsedGeometry = useBuildingStore((s) => s.importParsedGeometry);
  const activeModel = useBuildingStore((s) => s.modelsByProject[s.activeProjectId]);

  const [uploadFilename, setUploadFilename] = useState(
    'Sonoran_Ridge_Permit_Set.pdf · 14.2 MB'
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [bpZoom, setBpZoom] = useState(100);
  const [calScalePct, setCalScalePct] = useState(activeUnderlay?.scalePct ?? 100);
  const [underlayOpacity, setUnderlayOpacity] = useState(activeUnderlay?.opacity ?? 0.92);
  const [showGridOverlay, setShowGridOverlay] = useState(true);
  const [panMode, setPanMode] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null);
  const [detectedItems, setDetectedItems] = useState<DetectedItem[]>(INITIAL_DETECTED);
  const [conversionStatus, setConversionStatus] = useState(
    'Ready · Upload CAD DXF or Floor Plan Image to Extract BIM Geometry'
  );

  const [uploadedPayload, setUploadedPayload] = useState<{
    filename: string;
    mimeType: string;
    base64: string;
    dataUrl: string;
    ext: string;
  } | null>(null);
  const [dxfResult, setDxfResult] = useState<ParsedDxfResult | null>(null);
  const [visionResult, setVisionResult] = useState<BlueprintVisionResponse | null>(null);
  const [isAnalyzingVision, setIsAnalyzingVision] = useState(false);
  const [replaceExistingFloor, setReplaceExistingFloor] = useState(false);

  const syncUnderlayConfig = (patch: Partial<{
    scalePct: number;
    opacity: number;
    offsetXMm: number;
    offsetYMm: number;
    visible: boolean;
  }>) => {
    const pid = activeModel?.projectId || activeProjectId;
    if (!activeUnderlay && !uploadedPayload?.dataUrl.startsWith('data:image/')) return;
    const base = activeUnderlay || {
      filename: uploadedPayload?.filename || 'Floorplan_Underlay.png',
      imageDataUrl: uploadedPayload?.dataUrl || '',
      opacity: underlayOpacity,
      scalePct: calScalePct,
      offsetXMm: Math.round(panOffset.x * 20),
      offsetYMm: Math.round(panOffset.y * 20),
      visible: true,
    };
    setBlueprintUnderlay(pid, {
      ...base,
      ...patch,
    });
  };

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'png', 'jpg', 'jpeg', 'webp', 'dwg', 'dxf', 'ifc'].includes(ext)) {
      setUploadError(`Unsupported format: ${file.name} cannot be parsed directly.`);
      return;
    }
    setUploadError(null);
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    setUploadFilename(`${file.name} · ${sizeKb} KB`);
    setVisionResult(null);
    setDxfResult(null);

    const pid = activeModel?.projectId || activeProjectId;

    if (ext === 'dxf') {
      try {
        const text = await file.text();
        const parsed = parseDXFContent(text);
        setDxfResult(parsed);
        setUploadedPayload(null);

        const nextDetected: DetectedItem[] = [
          ...parsed.walls.slice(0, 4).map((w, idx) => ({
            id: `DXF-W-${idx}`,
            tag: `WALL-${idx + 1}`,
            confidence: `CAD Vector (${w.layer}) · 100%`,
            label: `DXF Wall Segment ${idx + 1}`,
            measurement: `${Math.round(
              Math.hypot(w.endMm.x - w.startMm.x, w.endMm.y - w.startMm.y)
            )} mm`,
            decision: 'accepted' as const,
            sourceType: 'wall' as const,
            sourceIndex: idx,
          })),
          ...parsed.roomLabels.slice(0, 3).map((rm, idx) => ({
            id: `DXF-RM-${idx}`,
            tag: `RM-${idx + 1}`,
            confidence: 'DXF Text Tag · 100%',
            label: rm.name,
            measurement: 'Auto-Detect Room',
            decision: 'accepted' as const,
            sourceType: 'room' as const,
            sourceIndex: idx,
          })),
          ...parsed.columns.slice(0, 2).map((col, idx) => ({
            id: `DXF-C-${idx}`,
            tag: `COL-${idx + 1}`,
            confidence: 'DXF Column Circle · 100%',
            label: `Structural Column ${idx + 1}`,
            measurement: `${col.diameterMm} mm Ø`,
            decision: 'accepted' as const,
            sourceType: 'column' as const,
            sourceIndex: idx,
          })),
        ];

        if (nextDetected.length > 0) {
          setDetectedItems(nextDetected);
        }

        const newRec: ImportedDrawingRecord = {
          id: `IMP-${Date.now().toString().slice(-4)}`,
          filename: file.name,
          format: 'DXF',
          uploadedAt: 'Just now',
          status: parsed.walls.length > 0 ? 'Review Required' : 'Converted',
          sheetsCount: 1,
          confidence: 100,
        };
        addImport(newRec);
        setConversionStatus(
          `DXF Parsed · ${parsed.walls.length} Walls, ${parsed.columns.length} Columns, ${parsed.roomLabels.length} Room Labels Ready`
        );
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Unable to read ASCII DXF file.'
        );
      }
      return;
    }

    if (['png', 'jpg', 'jpeg', 'webp', 'pdf'].includes(ext)) {
      try {
        const encoded = await fileToBase64(file);
        setUploadedPayload({
          filename: file.name,
          mimeType: encoded.mimeType,
          base64: encoded.base64,
          dataUrl: encoded.dataUrl,
          ext,
        });

        if (encoded.mimeType.startsWith('image/')) {
          setBlueprintUnderlay(pid, {
            filename: file.name,
            imageDataUrl: encoded.dataUrl,
            opacity: underlayOpacity,
            scalePct: calScalePct,
            offsetXMm: 0,
            offsetYMm: 0,
            visible: true,
          });
        }

        const newRec: ImportedDrawingRecord = {
          id: `IMP-${Date.now().toString().slice(-4)}`,
          filename: file.name,
          format: ext.toUpperCase(),
          uploadedAt: 'Just now',
          status: 'Review Required',
          sheetsCount: ext === 'pdf' ? 4 : 1,
          confidence: 95,
        };
        addImport(newRec);
        setConversionStatus(
          `Loaded ${file.name} · Click "Analyze with AI Vision" to extract editable walls & openings`
        );
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Failed to load blueprint upload.'
        );
      }
      return;
    }

    // DWG / IFC metadata import fallback
    const newRec: ImportedDrawingRecord = {
      id: `IMP-${Date.now().toString().slice(-4)}`,
      filename: file.name,
      format: ext.toUpperCase(),
      uploadedAt: 'Just now',
      status: 'Review Required',
      sheetsCount: 2,
      confidence: 92,
    };
    addImport(newRec);
    setConversionStatus(
      `Indexed ${file.name} (${ext.toUpperCase()}). For direct vector extraction upload ASCII .dxf, PDF, or raster PNG/JPG.`
    );
  };

  const handleAnalyzeWithVision = async () => {
    if (!uploadedPayload) {
      setUploadError('Upload a PNG, JPG, WebP, or PDF blueprint first to analyze with AI Vision.');
      return;
    }
    setUploadError(null);
    setIsAnalyzingVision(true);
    try {
      const result = await parseBlueprintVision({
        mimeType: uploadedPayload.mimeType,
        base64Data: uploadedPayload.base64,
        filename: uploadedPayload.filename,
      });
      setVisionResult(result);

      const mapped: DetectedItem[] = [
        ...result.rooms.slice(0, 4).map((rm, idx) => ({
          id: `VIS-RM-${idx}`,
          tag: `RM-${101 + idx}`,
          confidence: `AI Room · ${rm.confidencePct}%`,
          uncertain: rm.confidencePct < 80,
          label: rm.name,
          measurement: `${rm.areaSqM.toFixed(1)} m²`,
          decision: (rm.confidencePct < 80 ? 'pending' : 'accepted') as 'pending' | 'accepted',
          sourceType: 'room' as const,
          sourceIndex: idx,
        })),
        ...result.openings.slice(0, 4).map((op, idx) => ({
          id: `VIS-OP-${idx}`,
          tag: `${op.kind === 'door' ? 'D' : 'WN'}-${101 + idx}`,
          confidence: `AI ${op.kind === 'door' ? 'Door' : 'Window'} · ${op.confidencePct}%`,
          uncertain: op.confidencePct < 80,
          label: op.label,
          measurement: `${op.widthMm} mm`,
          decision: (op.confidencePct < 80 ? 'pending' : 'accepted') as 'pending' | 'accepted',
          sourceType: 'opening' as const,
          sourceIndex: idx,
        })),
      ];
      if (mapped.length > 0) {
        setDetectedItems(mapped);
      }
      setConversionStatus(
        `AI Vision Extracted · ${result.walls.length} Walls · ${result.openings.length} Openings · ${result.rooms.length} Rooms (${result.estimatedScaleNote})`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'AI Vision blueprint parsing failed.'
      );
    } finally {
      setIsAnalyzingVision(false);
    }
  };

  const uncertainCount = detectedItems.filter(
    (d) => d.uncertain && d.decision === 'pending'
  ).length;
  const rejectedCount = detectedItems.filter((d) => d.decision === 'rejected').length;
  const readyCount = detectedItems.filter((d) => d.decision === 'accepted').length;

  const summaryBadge =
    rejectedCount > 0
      ? `${rejectedCount} REJECTED · ${readyCount} READY`
      : `${uncertainCount} UNCERTAIN · ${readyCount} READY`;

  const updateItemField = (id: string, field: 'label' | 'measurement', val: string) => {
    setDetectedItems((prev) =>
      prev.map((d) => (d.id === id ? { ...d, [field]: val } : d))
    );
  };

  const handleDecision = (id: string, decision: 'accepted' | 'rejected') => {
    setDetectedItems((prev) =>
      prev.map((d) => (d.id === id ? { ...d, decision } : d))
    );
  };

  const handleConvertModel = () => {
    if (dxfResult && dxfResult.walls.length > 0) {
      const stats = importParsedGeometry({
        walls: dxfResult.walls.map((w, i) => ({
          startMm: w.startMm,
          endMm: w.endMm,
          thicknessMm: w.thicknessMm,
          name: `DXF Wall ${i + 1}`,
        })),
        columns: dxfResult.columns,
        roomHints: dxfResult.roomLabels.map((l) => ({
          name: l.name,
          centerMm: l.pointMm,
        })),
        replaceFloorGeometry: replaceExistingFloor,
      });
      if (imports[0]) markImportConverted(imports[0].id);
      setConversionStatus(
        `DXF Converted · ${stats.wallsCreated} Walls · ${stats.columnsCreated} Columns · ${stats.roomsDetected} Enclosed Rooms Created`
      );
      return;
    }

    if (visionResult && visionResult.walls.length > 0) {
      const scaleFactor = calScalePct / 100;
      const offX = Math.round(panOffset.x * 20);
      const offY = Math.round(panOffset.y * 20);

      const acceptedOpeningIndices = new Set(
        detectedItems
          .filter((d) => d.sourceType === 'opening' && d.decision !== 'rejected')
          .map((d) => d.sourceIndex)
      );

      const stats = importParsedGeometry({
        walls: visionResult.walls.map((w) => ({
          startMm: {
            x: Math.round(w.startXMm * scaleFactor + offX),
            y: Math.round(w.startYMm * scaleFactor + offY),
          },
          endMm: {
            x: Math.round(w.endXMm * scaleFactor + offX),
            y: Math.round(w.endYMm * scaleFactor + offY),
          },
          thicknessMm: w.thicknessMm || 220,
          name: w.label || 'AI Extracted Wall',
        })),
        openings: visionResult.openings
          .map((op, idx) => ({ op, idx }))
          .filter(({ idx }) =>
            acceptedOpeningIndices.size === 0 || acceptedOpeningIndices.has(idx)
          )
          .map(({ op, idx }) => {
            const edited = detectedItems.find(
              (d) => d.sourceType === 'opening' && d.sourceIndex === idx
            );
            const parsedNum = edited ? parseInt(edited.measurement.replace(/[^\d]/g, ''), 10) : NaN;
            return {
              kind: op.kind,
              xMm: Math.round(op.xMm * scaleFactor + offX),
              yMm: Math.round(op.yMm * scaleFactor + offY),
              widthMm: Number.isFinite(parsedNum) && parsedNum > 300 ? parsedNum : op.widthMm,
              name: edited?.label || op.label,
            };
          }),
        roomHints: visionResult.rooms.map((rm, idx) => {
          const edited = detectedItems.find(
            (d) => d.sourceType === 'room' && d.sourceIndex === idx
          );
          return {
            name: edited?.label || rm.name,
            centerMm: {
              x: Math.round(rm.centerXMm * scaleFactor + offX),
              y: Math.round(rm.centerYMm * scaleFactor + offY),
            },
          };
        }),
        replaceFloorGeometry: replaceExistingFloor,
      });

      if (imports[0]) markImportConverted(imports[0].id);
      setConversionStatus(
        `AI Vision Synced · ${stats.wallsCreated} Walls · ${stats.openingsCreated} Openings · ${stats.roomsDetected} Rooms Added to 2D & 3D`
      );
      return;
    }

    const glazing = detectedItems.find((d) => d.id === 'WN-101');
    if (glazing) {
      updateElement('WN-101', {
        name: glazing.label,
        width: glazing.measurement,
      });
    }
    if (imports[0]) {
      markImportConverted(imports[0].id);
    }
    setConversionStatus(
      'Conversion Complete · Editable BIM Elements Synced to 2D & 3D'
    );
  };

  const previewWalls = useMemo(() => {
    if (dxfResult && dxfResult.walls.length > 0) {
      return dxfResult.walls.map((w) => ({
        x1: w.startMm.x,
        y1: w.startMm.y,
        x2: w.endMm.x,
        y2: w.endMm.y,
      }));
    }
    if (visionResult && visionResult.walls.length > 0) {
      return visionResult.walls.map((w) => ({
        x1: w.startXMm,
        y1: w.startYMm,
        x2: w.endXMm,
        y2: w.endYMm,
      }));
    }
    return null;
  }, [dxfResult, visionResult]);

  const previewBounds = useMemo(() => {
    if (!previewWalls || previewWalls.length === 0) {
      return { minX: 0, minY: 0, width: 800, height: 480 };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const w of previewWalls) {
      minX = Math.min(minX, w.x1, w.x2);
      minY = Math.min(minY, w.y1, w.y2);
      maxX = Math.max(maxX, w.x1, w.x2);
      maxY = Math.max(maxY, w.y1, w.y2);
    }
    const pad = 800;
    return {
      minX: minX - pad,
      minY: minY - pad,
      width: Math.max(2000, maxX - minX + pad * 2),
      height: Math.max(1500, maxY - minY + pad * 2),
    };
  }, [previewWalls]);

  return (
    <AppShell>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface font-body">
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 uppercase">
              CAD / AI BLUEPRINT INGESTION
            </span>
            <span className="hidden sm:inline font-body text-body-sm text-warm-ivory/80">
              DXF · PNG / JPG VISION · VECTOR PDF
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('studio-2d')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                grid_view
              </span>
              <span>2D Studio</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('workspace-3d')}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-navy-20 border border-navy-20 text-warm-ivory hover:text-white rounded-xs font-label text-label-sm uppercase cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                view_in_ar
              </span>
              <span>3D Workspace</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-[1440px] w-full mx-auto p-gutter-md flex flex-col gap-gutter-lg">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    STEP 01 · INGESTION
                  </span>
                  <h1 className="font-headline text-headline-sm text-light-on-surface">
                    Upload Center
                  </h1>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-xs font-mono text-mono-sm">
                  <span className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs text-light-on-surface">
                    PDF VISION
                  </span>
                  <span className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs text-light-on-surface">
                    PNG / JPG
                  </span>
                  <span className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs text-light-on-surface">
                    ASCII DXF
                  </span>
                </div>
              </div>

              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                className="border border-dashed border-light-primary bg-light-surface-container-low hover:bg-light-surface-container rounded-xs p-gutter-lg flex flex-col items-center justify-center text-center gap-gutter-sm cursor-pointer transition-colors duration-state-change"
              >
                <span
                  className="material-symbols-outlined text-[28px] text-light-primary"
                  aria-hidden="true"
                >
                  upload_file
                </span>
                <p className="font-body text-body-md text-light-on-surface">
                  Drag and drop floor-plan PNG/JPG scans, PDF sheets, or ASCII .DXF drawings
                </p>
                <p className="font-body text-body-sm text-light-outline">
                  Raster scans also sync directly into 2D Studio as calibrated tracing underlays.
                </p>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.dwg,.dxf,.ifc"
                  onChange={(e) => void handleFileSelected(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-light-on-surface">
                    {uploadFilename}
                  </span>
                  <div className="flex items-center gap-gutter-sm">
                    {uploadedPayload && (
                      <button
                        type="button"
                        disabled={isAnalyzingVision}
                        onClick={() => void handleAnalyzeWithVision()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-bronze-40 text-white rounded-xs font-label text-label-sm uppercase hover:bg-bronze-40/90 disabled:opacity-60 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          document_scanner
                        </span>
                        <span>
                          {isAnalyzingVision ? 'Analyzing Blueprint...' : 'Analyze with AI Vision'}
                        </span>
                      </button>
                    )}
                    <span className="font-mono text-mono-sm text-success">
                      {dxfResult ? 'DXF Parsed' : visionResult ? 'Vision Parsed' : 'Ready'}
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 bg-light-surface-container rounded-none overflow-hidden">
                  <div
                    className={`h-2 transition-all duration-300 ${
                      isAnalyzingVision ? 'bg-bronze-40 w-2/3' : 'bg-light-primary w-full'
                    }`}
                  />
                </div>
              </div>

              {uploadError && (
                <div className="p-gutter-sm bg-light-surface-container-low border border-error rounded-xs flex items-start justify-between gap-gutter-sm">
                  <div className="flex items-start gap-gutter-sm">
                    <span className="material-symbols-outlined text-[18px] text-error" aria-hidden="true">
                      error
                    </span>
                    <div>
                      <p className="font-body text-body-sm text-error">{uploadError}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Use PNG, JPG, PDF (under 14 MB) for AI Vision, or ASCII .dxf for CAD vector geometry.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUploadError(null)}
                    aria-label="Dismiss error"
                    className="text-light-outline hover:text-light-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
                <div className="flex items-center gap-gutter-xs">
                  <span
                    className="material-symbols-outlined text-[18px] text-light-primary"
                    aria-hidden="true"
                  >
                    history
                  </span>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Import History
                  </h2>
                </div>
                <span className="font-mono text-mono-sm text-light-outline">
                  {imports.length} RECENT
                </span>
              </div>

              <div className="flex flex-col divide-y divide-light-outline-variant">
                {imports.slice(0, 5).map((rec) => (
                  <div
                    key={rec.id}
                    className="py-gutter-sm flex items-center justify-between gap-gutter-sm"
                  >
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface">{rec.filename}</p>
                      <span className="font-mono text-mono-sm text-light-outline">
                        {rec.sheetsCount} Sheet{rec.sheetsCount === 1 ? '' : 's'} · {rec.format} ·{' '}
                        {rec.uploadedAt}
                      </span>
                    </div>
                    <span
                      className={`px-gutter-xs py-gutter-xs rounded-xs font-mono text-mono-sm border ${
                        rec.status === 'Converted'
                          ? 'bg-light-surface-container-low border-light-outline-variant text-success'
                          : 'bg-light-surface-container border-muted-bronze text-light-on-surface'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
            <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col overflow-hidden">
              <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-md">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Drawing Preview
                  </span>
                  <span className="font-mono text-mono-sm text-light-outline">
                    {visionResult?.estimatedScaleNote ||
                      (dxfResult ? `Scale ×${dxfResult.unitScaleApplied}` : '300 DPI · Scale 1:50')}
                  </span>
                </div>

                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    onClick={() => setSheetIdx((i) => (i > 0 ? i - 1 : SHEETS.length - 1))}
                    aria-label="Previous sheet"
                    className="p-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs hover:border-light-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">chevron_left</span>
                  </button>
                  <span className="px-gutter-sm font-mono text-mono-sm text-light-on-surface tabular-nums">
                    Sheet {sheetIdx + 1} / {SHEETS.length} · {SHEETS[sheetIdx]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSheetIdx((i) => (i + 1) % SHEETS.length)}
                    aria-label="Next sheet"
                    className="p-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-xs hover:border-light-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                  </button>
                </div>

                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    aria-pressed={panMode}
                    onClick={() => {
                      setPanMode((p) => !p);
                      if (panMode) setPanOffset({ x: 0, y: 0 });
                    }}
                    className={`px-gutter-sm py-gutter-xs border rounded-xs font-label text-label-sm uppercase inline-flex items-center gap-gutter-xs cursor-pointer ${
                      panMode
                        ? 'bg-light-primary text-white border-light-primary'
                        : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      pan_tool
                    </span>
                    <span>Pan</span>
                  </button>
                  <div className="flex items-center bg-light-surface-container-lowest border border-light-outline-variant rounded-xs">
                    <button
                      type="button"
                      onClick={() => setBpZoom((z) => Math.max(70, z - 10))}
                      aria-label="Zoom out"
                      className="px-gutter-xs py-gutter-xs hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">zoom_out</span>
                    </button>
                    <span className="px-gutter-xs font-mono text-mono-sm tabular-nums">
                      {bpZoom}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setBpZoom((z) => Math.min(140, z + 10))}
                      aria-label="Zoom in"
                      className="px-gutter-xs py-gutter-xs hover:bg-light-surface-container-low cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">zoom_in</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-gutter-md py-2 bg-white border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 font-mono text-[10px] text-light-on-surface">
                    <span className="uppercase text-bronze-40">Scale Cal:</span>
                    <input
                      type="range"
                      min={50}
                      max={180}
                      step={1}
                      value={calScalePct}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCalScalePct(v);
                        syncUnderlayConfig({ scalePct: v });
                      }}
                      className="w-20 accent-[#B18B60]"
                    />
                    <span className="tabular-nums w-12">{calScalePct}%</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-mono text-[10px] text-light-on-surface">
                    <span className="uppercase text-bronze-40">Opacity:</span>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={underlayOpacity}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setUnderlayOpacity(v);
                        syncUnderlayConfig({ opacity: v });
                      }}
                      className="w-16 accent-[#172A35]"
                    />
                    <span className="tabular-nums">{Math.round(underlayOpacity * 100)}%</span>
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...panOffset, x: panOffset.x - 4 };
                      setPanOffset(next);
                      syncUnderlayConfig({ offsetXMm: Math.round(next.x * 20) });
                    }}
                    className="px-1.5 py-0.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[10px] cursor-pointer"
                  >
                    ← X
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...panOffset, x: panOffset.x + 4 };
                      setPanOffset(next);
                      syncUnderlayConfig({ offsetXMm: Math.round(next.x * 20) });
                    }}
                    className="px-1.5 py-0.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[10px] cursor-pointer"
                  >
                    X →
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGridOverlay((v) => !v)}
                    className={`px-2 py-0.5 border rounded-xs font-mono text-[10px] cursor-pointer ${
                      showGridOverlay
                        ? 'bg-deep-navy text-warm-ivory border-deep-navy'
                        : 'bg-white text-light-outline border-light-outline-variant'
                    }`}
                  >
                    CAD Grid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalScalePct(100);
                      setUnderlayOpacity(0.92);
                      setPanOffset({ x: 0, y: 0 });
                      syncUnderlayConfig({ scalePct: 100, opacity: 0.92, offsetXMm: 0, offsetYMm: 0 });
                    }}
                    className="px-2 py-0.5 bg-light-surface-container-low border border-light-outline-variant rounded-xs font-mono text-[10px] text-bronze-40 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <div
                onMouseDown={(e) => {
                  if (panMode) setDragOrigin({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
                }}
                onMouseMove={(e) => {
                  if (panMode && dragOrigin) {
                    setPanOffset({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
                  }
                }}
                onMouseUp={() => setDragOrigin(null)}
                onMouseLeave={() => setDragOrigin(null)}
                className={`blueprint-grid bg-light-surface-container-low p-gutter-md flex items-center justify-center overflow-auto min-h-[400px] relative ${
                  panMode ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {showGridOverlay && (
                  <div
                    className="pointer-events-none absolute inset-0 opacity-25"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, #B18B60 1px, transparent 1px), linear-gradient(to bottom, #B18B60 1px, transparent 1px)',
                      backgroundSize: '32px 32px',
                    }}
                  />
                )}
                <div
                  style={{
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${(bpZoom / 100) * (calScalePct / 100)})`,
                    opacity: underlayOpacity,
                  }}
                  className="w-full max-w-[720px] transition-transform duration-state-change origin-center"
                >
                  {previewWalls ? (
                    <svg
                      viewBox={`${previewBounds.minX} ${previewBounds.minY} ${previewBounds.width} ${previewBounds.height}`}
                      className="w-full h-[380px] bg-white border border-light-outline-variant"
                    >
                      {uploadedPayload?.mimeType.startsWith('image/') && (
                        <image
                          href={uploadedPayload.dataUrl}
                          x={previewBounds.minX}
                          y={previewBounds.minY}
                          width={previewBounds.width}
                          height={previewBounds.height}
                          opacity={0.32}
                          preserveAspectRatio="xMidYMid meet"
                        />
                      )}
                      {previewWalls.map((w, i) => (
                        <line
                          key={i}
                          x1={w.x1}
                          y1={w.y1}
                          x2={w.x2}
                          y2={w.y2}
                          stroke="#172A35"
                          strokeWidth={Math.max(80, previewBounds.width * 0.008)}
                          strokeLinecap="square"
                        />
                      ))}
                      {dxfResult?.columns.map((c, idx) => (
                        <circle
                          key={`col-${idx}`}
                          cx={c.centerMm.x}
                          cy={c.centerMm.y}
                          r={Math.max(120, c.diameterMm / 2)}
                          fill="#B18B60"
                          fillOpacity={0.35}
                          stroke="#785832"
                          strokeWidth={50}
                        />
                      ))}
                      {visionResult?.openings.map((op, idx) => (
                        <circle
                          key={`op-${idx}`}
                          cx={op.xMm}
                          cy={op.yMm}
                          r={260}
                          fill={op.kind === 'door' ? '#B18B60' : '#2D5A43'}
                          fillOpacity={0.35}
                          stroke={op.kind === 'door' ? '#785832' : '#2D5A43'}
                          strokeWidth={60}
                        />
                      ))}
                    </svg>
                  ) : uploadedPayload?.mimeType.startsWith('image/') ? (
                    <div className="bg-white border border-light-outline-variant p-2">
                      <img
                        src={uploadedPayload.dataUrl}
                        alt={uploadedPayload.filename}
                        className="w-full max-h-[380px] object-contain"
                      />
                    </div>
                  ) : (
                    <svg viewBox="0 0 800 480" className="w-full h-auto bg-white border border-light-outline-variant">
                      <rect x="80" y="70" width="640" height="340" fill="none" stroke="#172A35" strokeWidth="2" />
                      <line x1="340" y1="70" x2="340" y2="410" stroke="#172A35" strokeWidth="1.5" />
                      <line x1="340" y1="240" x2="720" y2="240" stroke="#172A35" strokeWidth="1.5" />

                      <rect
                        x="92"
                        y="82"
                        width="236"
                        height="316"
                        fill="#2D5A43"
                        fillOpacity="0.06"
                        stroke="#2D5A43"
                        strokeWidth="1"
                        strokeDasharray="4 3"
                      />
                      <text
                        x="210"
                        y="235"
                        textAnchor="middle"
                        fontFamily="Alata, sans-serif"
                        fontSize="12"
                        fill="#172A35"
                      >
                        {(detectedItems[1]?.label || 'GREAT ROOM').toUpperCase()} (98%)
                      </text>
                      <text
                        x="210"
                        y="253"
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize="10"
                        fill="#2D5A43"
                      >
                        {detectedItems[1]?.measurement || '64.2 m²'} · VERIFIED
                      </text>

                      <rect
                        x="352"
                        y="82"
                        width="356"
                        height="146"
                        fill="#2D5A43"
                        fillOpacity="0.06"
                        stroke="#2D5A43"
                        strokeWidth="1"
                        strokeDasharray="4 3"
                      />
                      <text
                        x="530"
                        y="152"
                        textAnchor="middle"
                        fontFamily="Alata, sans-serif"
                        fontSize="12"
                        fill="#172A35"
                      >
                        COURTYARD GALLERY · {SHEETS[sheetIdx]} (96%)
                      </text>

                      <rect
                        x="140"
                        y="396"
                        width="180"
                        height="24"
                        fill={detectedItems[0]?.decision === 'accepted' ? '#F7F6F2' : '#FFEEDF'}
                        stroke={detectedItems[0]?.decision === 'accepted' ? '#2D5A43' : '#785832'}
                        strokeWidth="1.5"
                      />
                      <text
                        x="230"
                        y="412"
                        textAnchor="middle"
                        fontFamily="Spline Sans Mono, monospace"
                        fontSize="10"
                        fill={detectedItems[0]?.decision === 'accepted' ? '#2D5A43' : '#785832'}
                      >
                        GLAZING: {detectedItems[0]?.measurement || '3,800 mm'}{' '}
                        {detectedItems[0]?.decision === 'accepted' ? '(ACCEPTED)' : '? (64%)'}
                      </text>
                    </svg>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <span className="font-label text-label-sm uppercase text-bronze-40 block">
                    STEP 02 · AI / CAD INTERPRETATION
                  </span>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    Review &amp; Correction
                  </h2>
                </div>
                <span className="font-mono text-mono-sm text-bronze-40">{summaryBadge}</span>
              </div>

              <div className="flex flex-wrap gap-gutter-xs">
                <span className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-light-on-surface">
                  Walls ({dxfResult?.walls.length ?? visionResult?.walls.length ?? 6})
                </span>
                <span className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-light-on-surface">
                  Rooms ({dxfResult?.roomLabels.length ?? visionResult?.rooms.length ?? 3})
                </span>
                <span className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-light-on-surface">
                  Openings ({visionResult?.openings.length ?? 4})
                </span>
              </div>

              <div className="flex flex-col gap-gutter-sm max-h-[340px] overflow-y-auto pr-1">
                {detectedItems.map((item) => {
                  const isUncertainPending = item.uncertain && item.decision === 'pending';
                  const isAcceptedUncertain = item.uncertain && item.decision === 'accepted';
                  const isRejected = item.decision === 'rejected';
                  return (
                    <div
                      key={item.id}
                      className={`p-gutter-sm rounded-xs flex flex-col gap-gutter-xs border transition-opacity ${
                        isUncertainPending
                          ? 'bg-bronze-95 border-warning'
                          : isAcceptedUncertain
                            ? 'bg-light-surface-container-low border-success'
                            : 'bg-light-surface-container-low border-light-outline-variant'
                      } ${isRejected ? 'opacity-45' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span
                          className={`inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase ${
                            isUncertainPending ? 'text-warning' : 'text-success'
                          }`}
                        >
                          {isUncertainPending && (
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              warning
                            </span>
                          )}
                          {isAcceptedUncertain ? 'Verified Correction · 100%' : item.confidence}
                        </span>
                        <span
                          className={`font-mono text-mono-sm ${
                            isUncertainPending ? 'text-warning' : 'text-light-outline'
                          }`}
                        >
                          {item.tag}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-gutter-xs">
                        <input
                          type="text"
                          aria-label={`Label for ${item.tag}`}
                          value={item.label}
                          onChange={(e) => updateItemField(item.id, 'label', e.target.value)}
                          className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-body text-body-sm text-light-on-surface focus:ring-0"
                        />
                        <input
                          type="text"
                          aria-label={`Measurement for ${item.tag}`}
                          value={item.measurement}
                          onChange={(e) => updateItemField(item.id, 'measurement', e.target.value)}
                          className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-mono text-mono-sm text-light-on-surface focus:ring-0"
                        />
                      </div>

                      {item.uncertain && (
                        <div className="flex items-center justify-end gap-gutter-xs pt-gutter-xs">
                          <button
                            type="button"
                            onClick={() => handleDecision(item.id, 'rejected')}
                            className="px-gutter-sm py-gutter-xs bg-white border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-error hover:border-error cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecision(item.id, 'accepted')}
                            className="px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary rounded-xs font-label text-label-sm uppercase cursor-pointer"
                          >
                            Accept
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-auto pt-gutter-sm border-t border-light-outline-variant flex flex-col gap-gutter-xs">
                <label className="inline-flex items-center gap-2 font-mono text-[11px] text-light-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExistingFloor}
                    onChange={(e) => setReplaceExistingFloor(e.target.checked)}
                    className="accent-[#172A35]"
                  />
                  <span>Replace existing active floor walls before importing</span>
                </label>
                <button
                  type="button"
                  onClick={handleConvertModel}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm bg-light-primary text-light-on-primary rounded-sm border border-light-primary hover:bg-navy-20 transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    auto_fix_high
                  </span>
                  <span className="font-label text-label-lg uppercase">Convert to Editable Model</span>
                </button>
              </div>
            </div>
          </section>

          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  STEP 03 · MODEL CONVERSION
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Resulting 2D Plan &amp; 3D Preview
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-success">{conversionStatus}</span>
            </div>

            <div className="w-full h-2 bg-light-surface-container rounded-none overflow-hidden">
              <div className="h-2 bg-success w-full" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Live Active Model Plan Summary
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('studio-2d')}
                    className="font-label text-label-sm uppercase text-bronze-40 hover:underline cursor-pointer"
                  >
                    Open in 2D Studio
                  </button>
                </div>
                <div className="bg-white border border-light-outline-variant p-gutter-sm">
                  <svg viewBox="0 0 400 180" className="w-full h-36">
                    <rect
                      x="40"
                      y="20"
                      width="320"
                      height="140"
                      fill="#F7F6F2"
                      stroke="#172A35"
                      strokeWidth="2"
                    />
                    <text
                      x="200"
                      y="82"
                      textAnchor="middle"
                      fontFamily="Alata, sans-serif"
                      fontSize="12"
                      fill="#172A35"
                    >
                      {activeModel?.walls.length || 0} WALLS · {activeModel?.openings.length || 0} OPENINGS
                    </text>
                    <text
                      x="200"
                      y="106"
                      textAnchor="middle"
                      fontFamily="Spline Sans Mono, monospace"
                      fontSize="10"
                      fill="#2D5A43"
                    >
                      {activeModel?.rooms.length || 0} ENCLOSED ROOMS · {activeModel?.objects.length || 0} OBJECTS
                    </text>
                  </svg>
                </div>
              </div>

              <div className="bg-light-surface-container-low border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md uppercase text-light-on-surface">
                    Generated 3D Building Preview
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('workspace-3d')}
                    className="font-label text-label-sm uppercase text-bronze-40 hover:underline cursor-pointer"
                  >
                    Open in 3D Workspace
                  </button>
                </div>
                <div className="h-48 relative border border-light-outline-variant overflow-hidden bg-deep-navy">
                  <ThreeBIMViewport compact renderMode="material" cameraPreset="iso" />
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </AppShell>
  );
};

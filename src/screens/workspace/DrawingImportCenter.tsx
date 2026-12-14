import React, { useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ImageWithFallback } from '../../components/ImageWithFallback';
import { useBuildOS } from '../../context/BuildOSContext';
import { IMAGES } from '../../data/mockData';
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

export const DrawingImportCenter: React.FC = () => {
  const { navigate, imports, addImport, markImportConverted, updateElement } = useBuildOS();

  const [uploadFilename, setUploadFilename] = useState(
    'Sonoran_Ridge_Permit_Set.pdf · 14.2 MB'
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [bpZoom, setBpZoom] = useState(100);
  const [panMode, setPanMode] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null);
  const [detectedItems, setDetectedItems] = useState<DetectedItem[]>(INITIAL_DETECTED);
  const [conversionStatus, setConversionStatus] = useState(
    'Conversion Complete · 15 Editable BIM Elements Created'
  );

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'png', 'jpg', 'jpeg', 'dwg', 'dxf', 'ifc'].includes(ext)) {
      setUploadError(
        `Unsupported format: ${file.name} cannot be parsed directly.`
      );
      return;
    }
    setUploadError(null);
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    setUploadFilename(`${file.name} · ${sizeKb} KB`);
    const newRec: ImportedDrawingRecord = {
      id: `IMP-${Date.now().toString().slice(-3)}`,
      filename: file.name,
      format: ext.toUpperCase(),
      uploadedAt: 'Just now',
      status: 'Review Required',
      sheetsCount: 4,
      confidence: 95,
    };
    addImport(newRec);
  };

  const uncertainCount = detectedItems.filter(
    (d) => d.uncertain && d.decision === 'pending'
  ).length;
  const rejectedCount = detectedItems.filter((d) => d.decision === 'rejected').length;
  const readyCount = detectedItems.filter((d) => d.decision === 'accepted').length + 2;

  const summaryBadge =
    rejectedCount > 0
      ? `${rejectedCount} REJECTED · ${readyCount} READY`
      : `${uncertainCount} UNCERTAIN · ${readyCount} READY`;

  const updateItemField = (
    id: string,
    field: 'label' | 'measurement',
    val: string
  ) => {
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
      'Conversion Complete · 15 Editable BIM Elements Synced to 2D & 3D'
    );
  };

  return (
    <AppShell fullBleed>
      <div className="flex-1 flex flex-col bg-light-surface text-light-on-surface font-body">
        {/* Compact Import Workspace Header */}
        <header className="bg-light-primary text-light-on-primary border-b border-navy-20 px-gutter-md py-gutter-xs flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-bronze-80 uppercase">
              CAD / BLUEPRINT INGESTION
            </span>
            <span className="hidden sm:inline font-body text-body-sm text-warm-ivory/80">
              DWG · DXF · IFC · VECTOR PDF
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

      {/* Main 3-Row Import & AI Recognition Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-gutter-md flex flex-col gap-gutter-lg">
        {/* Top Row: Upload Center + Import History & Error State */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
          {/* Upload Center */}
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
                  PDF
                </span>
                <span className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs text-light-on-surface">
                  PNG / JPG
                </span>
                <span className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs text-light-on-surface">
                  DWG / DXF / IFC
                </span>
              </div>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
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
                Drag and drop architectural PDFs, blueprint scans, or supported CAD/IFC files
              </p>
              <p className="font-body text-body-sm text-light-outline">
                Supported: .pdf, .png, .jpg, .dwg, .dxf, .ifc (max 150 MB). Proprietary .rvt / .skp
                formats are not supported in this importer.
              </p>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.ifc"
                onChange={(e) => handleFileSelected(e.target.files?.[0])}
                className="sr-only"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-mono text-mono-sm text-light-on-surface">
                  {uploadFilename}
                </span>
                <div className="flex items-center gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-success">100% · Verified</span>
                  <button
                    type="button"
                    onClick={() =>
                      setUploadError(
                        'Unsupported format: Legacy_Model.rvt cannot be parsed directly.'
                      )
                    }
                    className="font-label text-label-sm uppercase text-error hover:underline cursor-pointer"
                  >
                    Test Unsupported (.rvt)
                  </button>
                </div>
              </div>
              <div className="w-full h-2 bg-light-surface-container rounded-none overflow-hidden">
                <div className="h-2 bg-light-primary w-full" />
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
                      Export as IFC 4, DWG, or vector PDF before importing into BuildOS.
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

          {/* Import History */}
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
              {imports.slice(0, 4).map((rec) => (
                <div
                  key={rec.id}
                  className="py-gutter-sm flex items-center justify-between gap-gutter-sm"
                >
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface">{rec.filename}</p>
                    <span className="font-mono text-mono-sm text-light-outline">
                      {rec.sheetsCount} Sheets · {rec.format} · {rec.uploadedAt}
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
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <div>
                  <p className="font-body text-body-sm text-light-on-surface">
                    MEP_Coordination_Draft.rvt
                  </p>
                  <span className="font-mono text-mono-sm text-light-outline">
                    Unsupported Format · Dec 11
                  </span>
                </div>
                <span className="px-gutter-xs py-gutter-xs bg-light-surface-container-low border border-error rounded-xs font-mono text-mono-sm text-error">
                  Rejected
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Middle Row: Drawing Preview (7 cols) + AI Review & Correction (5 cols) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
          {/* Large Drawing Preview */}
          <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs flex flex-col overflow-hidden">
            <div className="px-gutter-md py-gutter-sm bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-md">
                <span className="font-label text-label-md uppercase text-light-on-surface">
                  Drawing Preview
                </span>
                <span className="font-mono text-mono-sm text-light-outline">
                  300 DPI · Scale 1:50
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

            {/* Blueprint Canvas with AI Detection Overlays */}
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
              className={`blueprint-grid bg-light-surface-container-low p-gutter-md flex items-center justify-center overflow-auto min-h-[400px] ${
                panMode ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              <div
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${bpZoom / 100})`,
                }}
                className="w-full max-w-[720px] transition-transform duration-state-change origin-center"
              >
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
                    {detectedItems[1].label.toUpperCase()} (98%)
                  </text>
                  <text
                    x="210"
                    y="253"
                    textAnchor="middle"
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize="10"
                    fill="#2D5A43"
                  >
                    {detectedItems[1].measurement} · VERIFIED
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
                    fill={detectedItems[0].decision === 'accepted' ? '#F7F6F2' : '#FFEEDF'}
                    stroke={detectedItems[0].decision === 'accepted' ? '#2D5A43' : '#785832'}
                    strokeWidth="1.5"
                  />
                  <text
                    x="230"
                    y="412"
                    textAnchor="middle"
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize="10"
                    fill={detectedItems[0].decision === 'accepted' ? '#2D5A43' : '#785832'}
                  >
                    GLAZING: {detectedItems[0].measurement}{' '}
                    {detectedItems[0].decision === 'accepted' ? '(ACCEPTED)' : '? (64%)'}
                  </text>

                  <rect
                    x="430"
                    y="398"
                    width="52"
                    height="20"
                    fill="#B18B60"
                    fillOpacity="0.2"
                    stroke="#B18B60"
                    strokeWidth="1.5"
                  />
                  <text
                    x="456"
                    y="390"
                    textAnchor="middle"
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize="10"
                    fill="#785832"
                  >
                    D-101
                  </text>

                  <rect x="610" y="90" width="94" height="52" fill="#EAE4D8" stroke="#172A35" strokeWidth="1.2" />
                  <text
                    x="657"
                    y="120"
                    textAnchor="middle"
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize="10"
                    fill="#172A35"
                  >
                    ST-101 (97%)
                  </text>

                  <line x1="80" y1="45" x2="720" y2="45" stroke="#172A35" strokeWidth="1" />
                  <rect x="360" y="36" width="80" height="16" fill="#FFFFFF" />
                  <text
                    x="400"
                    y="48"
                    textAnchor="middle"
                    fontFamily="Spline Sans Mono, monospace"
                    fontSize="11"
                    fill="#172A35"
                  >
                    14,800 mm
                  </text>
                </svg>
              </div>
            </div>
          </div>

          {/* AI-Assisted Interpretation + Review & Correction Panel */}
          <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
              <div>
                <span className="font-label text-label-sm uppercase text-bronze-40 block">
                  STEP 02 · AI INTERPRETATION
                </span>
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Review &amp; Correction
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-bronze-40">{summaryBadge}</span>
            </div>

            <div className="flex flex-wrap gap-gutter-xs">
              {['Room Labels (3)', 'Dimensions (6)', 'Doors / Windows (4)', 'Symbols (2)'].map(
                (tag) => (
                  <span
                    key={tag}
                    className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-label text-label-sm uppercase text-light-on-surface"
                  >
                    {tag}
                  </span>
                )
              )}
            </div>

            <div className="flex flex-col gap-gutter-sm">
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

        {/* Bottom Row: Conversion Progress & Resulting 2D Plan + 3D Preview */}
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
                  Resulting 2D Floor Plan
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
                  <line x1="170" y1="20" x2="170" y2="160" stroke="#172A35" strokeWidth="1.5" />
                  <line x1="170" y1="90" x2="360" y2="90" stroke="#172A35" strokeWidth="1.5" />
                  <line x1="70" y1="160" x2="150" y2="160" stroke="#B18B60" strokeWidth="3" />
                  <text
                    x="105"
                    y="95"
                    textAnchor="middle"
                    fontFamily="Alata, sans-serif"
                    fontSize="10"
                    fill="#172A35"
                  >
                    GREAT ROOM
                  </text>
                  <text
                    x="265"
                    y="60"
                    textAnchor="middle"
                    fontFamily="Alata, sans-serif"
                    fontSize="10"
                    fill="#172A35"
                  >
                    GALLERY
                  </text>
                  <text
                    x="265"
                    y="130"
                    textAnchor="middle"
                    fontFamily="Alata, sans-serif"
                    fontSize="10"
                    fill="#172A35"
                  >
                    CULINARY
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
              <div className="border border-light-outline-variant overflow-hidden bg-white">
                <ImageWithFallback
                  src={IMAGES.bim_3d_cutaway}
                  alt="Generated 3D model preview from imported blueprint"
                  className="w-full h-40 object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
      </div>
    </AppShell>
  );
};

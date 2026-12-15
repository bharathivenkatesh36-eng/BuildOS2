import React, { useMemo, useRef, useState } from 'react';
import type { DisciplineId } from '../../cad/types';
import { useEstimationStore } from '../../state/estimationStore';
import {
  ALL_BOQ_SECTIONS,
  type BoqWorkSection,
  type DrawingMeasurementAnnotation,
  type DrawingTakeoffSheet,
} from '../../types/estimation';
import { roundQty } from '../../engines/quantity/measurementRules';

interface DrawingTakeoffProps {
  projectId: string;
  sheets: DrawingTakeoffSheet[];
  isReadOnly?: boolean;
}

type ToolMode = 'calibrate' | 'distance' | 'area' | 'volume' | 'count';

function computePolyPerimeterPx(pts: Array<{ x: number; y: number }>): number {
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return d;
}

function computePolyAreaPx(pts: Array<{ x: number; y: number }>): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(sum) / 2;
}

export const DrawingTakeoff: React.FC<DrawingTakeoffProps> = ({
  projectId,
  sheets,
  isReadOnly = false,
}) => {
  const addDrawingSheet = useEstimationStore((s) => s.addDrawingSheet);
  const calibrateDrawingSheet = useEstimationStore((s) => s.calibrateDrawingSheet);
  const addDrawingAnnotation = useEstimationStore((s) => s.addDrawingAnnotation);
  const confirmDrawingAnnotation = useEstimationStore((s) => s.confirmDrawingAnnotation);
  const deleteDrawingAnnotation = useEstimationStore((s) => s.deleteDrawingAnnotation);

  const [activeSheetId, setActiveSheetId] = useState<string>(sheets[0]?.id || '');
  const [tool, setTool] = useState<ToolMode>('distance');
  const [draftPoints, setDraftPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [calRealDistance, setCalRealDistance] = useState<string>('10');
  const [calUnit, setCalUnit] = useState<'m' | 'mm' | 'ft'>('m');
  const [annLabel, setAnnLabel] = useState<string>('Measured Perimeter / Area Item');
  const [annSection, setAnnSection] = useState<BoqWorkSection>('20. External Works');
  const [volDepthM, setVolDepthM] = useState<string>('0.30');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeSheet = useMemo(
    () => sheets.find((s) => s.id === activeSheetId) || sheets[0],
    [sheets, activeSheetId]
  );

  function handleUploadDrawing(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const id = `DRW-SHT-${Date.now().toString().slice(-4)}`;
      const newSheet: DrawingTakeoffSheet = {
        id,
        name: file.name.replace(/\.[^.]+$/, ''),
        fileName: file.name,
        discipline: 'Architecture' as DisciplineId,
        pageLabel: `Sheet ${sheets.length + 1}`,
        imageDataUrl: typeof reader.result === 'string' ? reader.result : undefined,
        canvasWidth: 800,
        canvasHeight: 500,
        calibrated: false,
        calibrationUnit: 'm',
        pixelsPerUnit: 40,
        calibrationDistanceDisplay: 'Uncalibrated — calibrate 2 points before takeoff',
        ocrExtractedNotes: [
          `Uploaded ${file.name}. Complete 2-point scale calibration before confirming quantities.`,
        ],
        annotations: [],
      };
      addDrawingSheet(projectId, newSheet);
      setActiveSheetId(id);
      setTool('calibrate');
      setDraftPoints([]);
      setStatusMsg('Drawing sheet loaded. Click two reference points on a known dimension line to calibrate scale.');
    };
    reader.readAsDataURL(file);
  }

  function handleCanvasClick(e: React.MouseEvent<SVGSVGElement>) {
    if (isReadOnly || !activeSheet) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * activeSheet.canvasWidth);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * activeSheet.canvasHeight);

    if (tool === 'count') {
      if (!activeSheet.calibrated) {
        setStatusMsg('Calibrate drawing scale before logging takeoff counts.');
        return;
      }
      const ann: DrawingMeasurementAnnotation = {
        id: `ANN-${Date.now().toString().slice(-5)}`,
        drawingId: activeSheet.id,
        kind: 'count',
        label: annLabel || 'Counted Fixture / Item',
        pointsPx: [{ x, y }],
        measuredValue: 1,
        unit: 'Nos',
        linkedBoqSection: annSection,
        confirmed: false,
        createdAt: new Date().toISOString(),
      };
      addDrawingAnnotation(projectId, activeSheet.id, ann);
      setStatusMsg('Count marker placed. Confirm checkbox to push into active BOQ.');
      return;
    }

    const nextPts = [...draftPoints, { x, y }];
    setDraftPoints(nextPts);

    if (tool === 'calibrate' && nextPts.length === 2) {
      const pxDist = Math.hypot(nextPts[1].x - nextPts[0].x, nextPts[1].y - nextPts[0].y);
      const realVal = Math.max(0.01, parseFloat(calRealDistance) || 10);
      const pxPerUnit = pxDist / realVal;
      calibrateDrawingSheet(
        projectId,
        activeSheet.id,
        pxPerUnit,
        calUnit,
        `${realVal.toFixed(2)} ${calUnit} = ${Math.round(pxDist)} px`
      );
      setDraftPoints([]);
      setStatusMsg(`Scale calibrated: ${realVal.toFixed(2)} ${calUnit} = ${Math.round(pxDist)} px (${pxPerUnit.toFixed(1)} px/${calUnit}).`);
    }
  }

  function commitDraftAnnotation() {
    if (!activeSheet || isReadOnly) return;
    if (!activeSheet.calibrated) {
      setStatusMsg('Scale calibration required first: switch to Calibrate Scale and pick 2 known points.');
      return;
    }
    if ((tool === 'distance' && draftPoints.length < 2) || ((tool === 'area' || tool === 'volume') && draftPoints.length < 3)) {
      setStatusMsg('Add at least 2 points for distance or 3 points for area/volume.');
      return;
    }

    const ppu = activeSheet.pixelsPerUnit;
    let measured = 0;
    let unit: string = activeSheet.calibrationUnit;

    if (tool === 'distance') {
      measured = roundQty(computePolyPerimeterPx(draftPoints) / ppu, 2);
      unit = activeSheet.calibrationUnit;
    } else if (tool === 'area') {
      measured = roundQty(computePolyAreaPx(draftPoints) / (ppu * ppu), 2);
      unit = activeSheet.calibrationUnit === 'ft' ? 'sq ft' : 'm²';
    } else if (tool === 'volume') {
      const areaM2 = computePolyAreaPx(draftPoints) / (ppu * ppu);
      const depth = Math.max(0.01, parseFloat(volDepthM) || 0.3);
      measured = roundQty(areaM2 * depth, 2);
      unit = activeSheet.calibrationUnit === 'ft' ? 'cu ft' : 'm³';
    }

    const ann: DrawingMeasurementAnnotation = {
      id: `ANN-${Date.now().toString().slice(-5)}`,
      drawingId: activeSheet.id,
      kind: tool === 'volume' ? 'volume' : tool === 'area' ? 'area' : 'distance',
      label: annLabel || `Drawing ${tool} measurement`,
      pointsPx: draftPoints,
      suppliedDepthM: tool === 'volume' ? parseFloat(volDepthM) || 0.3 : undefined,
      measuredValue: measured,
      unit,
      linkedBoqSection: annSection,
      confirmed: false,
      createdAt: new Date().toISOString(),
    };
    addDrawingAnnotation(projectId, activeSheet.id, ann);
    setDraftPoints([]);
    setStatusMsg(`Added unconfirmed ${tool} measurement (${measured} ${unit}). Review and confirm to include in BOQ.`);
  }

  if (!activeSheet) return null;

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Header & Calibration Bar */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={activeSheet.id}
            onChange={(e) => {
              setActiveSheetId(e.target.value);
              setDraftPoints([]);
            }}
            aria-label="Drawing Sheet Selector"
            className="px-gutter-sm py-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
          >
            {sheets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.calibrated ? 'Calibrated' : 'Uncalibrated'})
              </option>
            ))}
          </select>

          <span
            className={`font-mono text-mono-sm ${
              activeSheet.calibrated ? 'text-success' : 'text-error'
            }`}
          >
            {activeSheet.calibrated
              ? `Scale Active: ${activeSheet.calibrationDistanceDisplay}`
              : 'Uncalibrated Sheet — Takeoff Blocked Until Scale Set'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.svg"
            onChange={handleUploadDrawing}
            className="hidden"
          />
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs bg-light-primary text-light-on-primary hover:bg-navy-20 disabled:opacity-50 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]">upload_file</span>
            <span>Upload Blueprint Image</span>
          </button>
        </div>
      </div>

      {/* Tools & Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md">
        <div className="xl:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'calibrate', label: 'Calibrate Scale (2-pt)' },
                  { id: 'distance', label: 'Distance' },
                  { id: 'area', label: 'Area' },
                  { id: 'volume', label: 'Volume' },
                  { id: 'count', label: 'Count' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTool(t.id);
                    setDraftPoints([]);
                  }}
                  className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer border ${
                    tool === t.id
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:border-light-secondary'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tool === 'calibrate' ? (
              <div className="flex items-center gap-1">
                <span className="font-body text-body-sm text-light-outline">Known Span:</span>
                <input
                  type="number"
                  min={0.1}
                  step="0.1"
                  value={calRealDistance}
                  onChange={(e) => setCalRealDistance(e.target.value)}
                  className="w-20 px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                />
                <select
                  value={calUnit}
                  onChange={(e) => setCalUnit(e.target.value as 'm' | 'mm' | 'ft')}
                  className="px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm"
                >
                  <option value="m">m</option>
                  <option value="mm">mm</option>
                  <option value="ft">ft</option>
                </select>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1">
                {tool === 'volume' && (
                  <label className="inline-flex items-center gap-1 font-body text-body-sm">
                    <span>Depth (m):</span>
                    <input
                      type="number"
                      min={0.05}
                      step="0.05"
                      value={volDepthM}
                      onChange={(e) => setVolDepthM(e.target.value)}
                      className="w-16 px-2 py-1 border border-light-outline-variant rounded-xs font-mono text-mono-sm tabular-nums"
                    />
                  </label>
                )}
                <button
                  type="button"
                  disabled={draftPoints.length < 2 || isReadOnly}
                  onClick={commitDraftAnnotation}
                  className="px-gutter-sm py-1 bg-light-secondary text-light-on-secondary disabled:opacity-40 rounded-xs font-label text-label-sm uppercase whitespace-nowrap cursor-pointer"
                >
                  Finish {tool} ({draftPoints.length} pts)
                </button>
                {draftPoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftPoints([])}
                    className="px-2 py-1 border border-light-outline-variant rounded-xs font-label text-label-sm uppercase cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </div>

          {statusMsg && (
            <div className="px-gutter-sm py-gutter-xs bg-ivory-95 border border-muted-bronze rounded-xs font-body text-body-sm text-light-on-surface">
              {statusMsg}
            </div>
          )}

          {/* Interactive SVG Blueprint Canvas */}
          <div className="relative border border-light-outline-variant bg-soft-stone rounded-xs overflow-hidden">
            <svg
              viewBox={`0 0 ${activeSheet.canvasWidth} ${activeSheet.canvasHeight}`}
              onClick={handleCanvasClick}
              className="w-full h-[380px] block cursor-crosshair select-none"
            >
              <defs>
                <pattern id="takeoff-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#E3E2DF" strokeWidth="1" />
                </pattern>
              </defs>
              <rect
                width={activeSheet.canvasWidth}
                height={activeSheet.canvasHeight}
                fill="url(#takeoff-grid)"
              />

              {activeSheet.imageDataUrl ? (
                <image
                  href={activeSheet.imageDataUrl}
                  x="0"
                  y="0"
                  width={activeSheet.canvasWidth}
                  height={activeSheet.canvasHeight}
                  preserveAspectRatio="xMidYMid meet"
                />
              ) : (
                /* Architectural Schematic Vector Backdrop when no custom PNG/JPG is uploaded */
                <g stroke="#172A35" strokeWidth="2" fill="none" opacity="0.72">
                  <rect x="80" y="60" width="640" height="380" strokeDasharray="6 4" stroke="#B18B60" />
                  <rect x="120" y="80" width="560" height="300" strokeWidth="4" />
                  <line x1="360" y1="80" x2="360" y2="380" strokeWidth="3" />
                  <line x1="120" y1="220" x2="680" y2="220" strokeWidth="2.5" />
                  <text x="135" y="105" fill="#172A35" stroke="none" fontSize="13" fontFamily="monospace">
                    GALLERY PAVILION PLAN · 14.0m × 7.5m (40px = 1m)
                  </text>
                  <text x="380" y="250" fill="#785832" stroke="none" fontSize="11" fontFamily="monospace">
                    TERRACE &amp; DRIVEWAY APRON
                  </text>
                </g>
              )}

              {/* Saved Annotations */}
              {activeSheet.annotations.map((ann) => {
                const ptsStr = ann.pointsPx.map((p) => `${p.x},${p.y}`).join(' ');
                const strokeColor = ann.confirmed ? '#2D5A43' : '#B18B60';
                if (ann.kind === 'count' && ann.pointsPx[0]) {
                  return (
                    <g key={ann.id}>
                      <circle
                        cx={ann.pointsPx[0].x}
                        cy={ann.pointsPx[0].y}
                        r={8}
                        fill={strokeColor}
                        fillOpacity="0.85"
                      />
                      <text
                        x={ann.pointsPx[0].x + 12}
                        y={ann.pointsPx[0].y + 4}
                        fontSize="11"
                        fill="#172A35"
                        fontFamily="monospace"
                      >
                        {ann.label}
                      </text>
                    </g>
                  );
                }
                if (ann.kind === 'area' || ann.kind === 'volume') {
                  return (
                    <g key={ann.id}>
                      <polygon
                        points={ptsStr}
                        fill={strokeColor}
                        fillOpacity="0.18"
                        stroke={strokeColor}
                        strokeWidth="2.5"
                      />
                      {ann.pointsPx[0] && (
                        <text
                          x={ann.pointsPx[0].x + 6}
                          y={ann.pointsPx[0].y + 16}
                          fontSize="11"
                          fill="#172A35"
                          fontFamily="monospace"
                        >
                          {ann.label}: {ann.measuredValue} {ann.unit}
                        </text>
                      )}
                    </g>
                  );
                }
                return (
                  <g key={ann.id}>
                    <polyline points={ptsStr} fill="none" stroke={strokeColor} strokeWidth="2.5" />
                    {ann.pointsPx[0] && (
                      <text
                        x={ann.pointsPx[0].x + 6}
                        y={ann.pointsPx[0].y - 6}
                        fontSize="11"
                        fill="#172A35"
                        fontFamily="monospace"
                      >
                        {ann.label}: {ann.measuredValue} {ann.unit}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Active Draft Polyline */}
              {draftPoints.length > 0 && (
                <g>
                  <polyline
                    points={draftPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#BA1A1A"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  {draftPoints.map((p, idx) => (
                    <circle key={idx} cx={p.x} cy={p.y} r={4} fill="#BA1A1A" />
                  ))}
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Right Side: Metadata, OCR Notes & Confirm Queue */}
        <div className="xl:col-span-4 flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-bronze-40">
              New Measurement Target
            </span>
            <label className="flex flex-col gap-1 font-body text-body-sm">
              <span className="text-light-outline">Item Label</span>
              <input
                type="text"
                value={annLabel}
                onChange={(e) => setAnnLabel(e.target.value)}
                className="px-2 py-1 border border-light-outline-variant rounded-xs"
              />
            </label>
            <label className="flex flex-col gap-1 font-body text-body-sm">
              <span className="text-light-outline">Target BOQ Work Section</span>
              <select
                value={annSection}
                onChange={(e) => setAnnSection(e.target.value as BoqWorkSection)}
                className="px-2 py-1 border border-light-outline-variant rounded-xs"
              >
                {ALL_BOQ_SECTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* OCR Extracted Notes */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-outline">
              OCR &amp; Drawing Schedule Notes
            </span>
            {(activeSheet.ocrExtractedNotes || []).map((note, idx) => (
              <div
                key={idx}
                className="p-gutter-xs bg-light-surface-container-low border border-light-outline-variant rounded-xs font-body text-body-sm"
              >
                {note}
              </div>
            ))}
          </div>

          {/* Annotation Confirmation Queue */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-xs p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-outline">
              Drawing Measurements ({activeSheet.annotations.length})
            </span>
            {activeSheet.annotations.length === 0 ? (
              <p className="font-body text-body-sm text-light-outline">
                No drawing measurements recorded on this sheet yet.
              </p>
            ) : (
              <div className="flex flex-col divide-y divide-light-outline-variant">
                {activeSheet.annotations.map((ann) => (
                  <div key={ann.id} className="py-2 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-body text-body-sm text-light-on-surface font-medium">
                        {ann.label}
                      </div>
                      <div className="font-mono text-mono-sm text-bronze-40 tabular-nums">
                        {ann.measuredValue} {ann.unit} · {ann.linkedBoqSection}
                      </div>
                      <label className="inline-flex items-center gap-1 mt-1 font-body text-body-sm cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isReadOnly || !activeSheet.calibrated}
                          checked={ann.confirmed}
                          onChange={(e) =>
                            confirmDrawingAnnotation(
                              projectId,
                              activeSheet.id,
                              ann.id,
                              e.target.checked
                            )
                          }
                        />
                        <span className={ann.confirmed ? 'text-success' : 'text-light-outline'}>
                          {ann.confirmed ? 'Confirmed in BOQ' : 'Confirm to push to BOQ'}
                        </span>
                      </label>
                    </div>
                    {!isReadOnly && (
                      <button
                        type="button"
                        onClick={() => deleteDrawingAnnotation(projectId, activeSheet.id, ann.id)}
                        className="text-light-outline hover:text-error cursor-pointer"
                        aria-label="Delete annotation"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

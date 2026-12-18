import type { Point2D } from './types';

export interface BlueprintUnderlayConfig {
  filename: string;
  imageDataUrl: string;
  opacity: number;
  scalePct: number;
  offsetXMm: number;
  offsetYMm: number;
  visible: boolean;
}

export interface ParsedDxfWall {
  startMm: Point2D;
  endMm: Point2D;
  thicknessMm: number;
  layer: string;
}

export interface ParsedDxfRoomLabel {
  name: string;
  pointMm: Point2D;
}

export interface ParsedDxfColumn {
  centerMm: Point2D;
  diameterMm: number;
}

export interface ParsedDxfResult {
  walls: ParsedDxfWall[];
  roomLabels: ParsedDxfRoomLabel[];
  columns: ParsedDxfColumn[];
  boundsMm: { minX: number; minY: number; maxX: number; maxY: number };
  unitScaleApplied: number;
}

/**
 * Lightweight, zero-dependency ASCII DXF parser supporting LINE, LWPOLYLINE,
 * CIRCLE, and TEXT/MTEXT entities. Normalizes coordinates to architectural mm
 * anchored near (1000, 1000).
 */
export function parseDXFContent(dxfText: string): ParsedDxfResult {
  const lines = dxfText.replace(/\r\n/g, '\n').split('\n');
  const pairs: Array<{ code: number; val: string }> = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    if (!Number.isNaN(code)) {
      pairs.push({ code, val: lines[i + 1].trim() });
    }
  }

  let inEntities = false;
  let currentEntity: string | null = null;
  let layer = '0';
  let x1 = 0;
  let y1 = 0;
  let x2 = 0;
  let y2 = 0;
  let radius = 150;
  let textStr = '';
  let polyFlags = 0;
  let polyPts: Point2D[] = [];
  let pendingX: number | null = null;

  const rawWalls: ParsedDxfWall[] = [];
  const rawLabels: ParsedDxfRoomLabel[] = [];
  const rawCols: ParsedDxfColumn[] = [];

  const flushEntity = () => {
    if (!currentEntity) return;
    if (currentEntity === 'LINE') {
      if (Math.hypot(x2 - x1, y2 - y1) > 1e-3) {
        rawWalls.push({
          startMm: { x: x1, y: y1 },
          endMm: { x: x2, y: y2 },
          thicknessMm: layer.toUpperCase().includes('PART') ? 140 : 220,
          layer,
        });
      }
    } else if (currentEntity === 'LWPOLYLINE' && polyPts.length >= 2) {
      const closed = (polyFlags & 1) === 1;
      for (let i = 0; i < polyPts.length - 1; i++) {
        rawWalls.push({
          startMm: { ...polyPts[i] },
          endMm: { ...polyPts[i + 1] },
          thicknessMm: 220,
          layer,
        });
      }
      if (closed && polyPts.length >= 3) {
        rawWalls.push({
          startMm: { ...polyPts[polyPts.length - 1] },
          endMm: { ...polyPts[0] },
          thicknessMm: 220,
          layer,
        });
      }
    } else if (currentEntity === 'CIRCLE') {
      rawCols.push({
        centerMm: { x: x1, y: y1 },
        diameterMm: Math.max(0.05, radius * 2),
      });
    } else if ((currentEntity === 'TEXT' || currentEntity === 'MTEXT') && textStr) {
      rawLabels.push({
        name: textStr.replace(/\\P/g, ' ').trim(),
        pointMm: { x: x1, y: y1 },
      });
    }
  };

  for (let i = 0; i < pairs.length; i++) {
    const { code, val } = pairs[i];
    if (code === 2 && val === 'ENTITIES') {
      inEntities = true;
      continue;
    }
    if (inEntities && code === 0 && val === 'ENDSEC') {
      flushEntity();
      break;
    }
    if (!inEntities) continue;

    if (code === 0) {
      flushEntity();
      currentEntity = val;
      layer = '0';
      x1 = 0;
      y1 = 0;
      x2 = 0;
      y2 = 0;
      radius = 150;
      textStr = '';
      polyFlags = 0;
      polyPts = [];
      pendingX = null;
      continue;
    }

    if (code === 8) layer = val;
    if (currentEntity === 'LINE') {
      if (code === 10) x1 = parseFloat(val) || 0;
      if (code === 20) y1 = parseFloat(val) || 0;
      if (code === 11) x2 = parseFloat(val) || 0;
      if (code === 21) y2 = parseFloat(val) || 0;
    } else if (currentEntity === 'LWPOLYLINE') {
      if (code === 70) polyFlags = parseInt(val, 10) || 0;
      if (code === 10) {
        pendingX = parseFloat(val) || 0;
      } else if (code === 20 && pendingX !== null) {
        polyPts.push({ x: pendingX, y: parseFloat(val) || 0 });
        pendingX = null;
      }
    } else if (currentEntity === 'CIRCLE') {
      if (code === 10) x1 = parseFloat(val) || 0;
      if (code === 20) y1 = parseFloat(val) || 0;
      if (code === 40) radius = parseFloat(val) || 150;
    } else if (currentEntity === 'TEXT' || currentEntity === 'MTEXT') {
      if (code === 10) x1 = parseFloat(val) || 0;
      if (code === 20) y1 = parseFloat(val) || 0;
      if (code === 1) textStr = val;
    }
  }

  // Detect unit scale: if max span < 120, assume DXF is in meters -> multiply by 1000
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const w of rawWalls) {
    minX = Math.min(minX, w.startMm.x, w.endMm.x);
    minY = Math.min(minY, w.startMm.y, w.endMm.y);
    maxX = Math.max(maxX, w.startMm.x, w.endMm.x);
    maxY = Math.max(maxY, w.startMm.y, w.endMm.y);
  }
  if (!Number.isFinite(minX)) {
    return {
      walls: [],
      roomLabels: rawLabels,
      columns: rawCols,
      boundsMm: { minX: 0, minY: 0, maxX: 14000, maxY: 9000 },
      unitScaleApplied: 1,
    };
  }

  const rawSpan = Math.max(maxX - minX, maxY - minY);
  const scale = rawSpan > 0 && rawSpan < 160 ? 1000 : 1;
  const shiftX = 1200 - minX * scale;
  const shiftY = 1200 - minY * scale;

  const walls = rawWalls.map((w) => ({
    ...w,
    startMm: {
      x: Math.round(w.startMm.x * scale + shiftX),
      y: Math.round(w.startMm.y * scale + shiftY),
    },
    endMm: {
      x: Math.round(w.endMm.x * scale + shiftX),
      y: Math.round(w.endMm.y * scale + shiftY),
    },
  }));

  const roomLabels = rawLabels.map((lbl) => ({
    ...lbl,
    pointMm: {
      x: Math.round(lbl.pointMm.x * scale + shiftX),
      y: Math.round(lbl.pointMm.y * scale + shiftY),
    },
  }));

  const columns = rawCols.map((col) => ({
    centerMm: {
      x: Math.round(col.centerMm.x * scale + shiftX),
      y: Math.round(col.centerMm.y * scale + shiftY),
    },
    diameterMm: Math.max(200, Math.round(col.diameterMm * scale)),
  }));

  return {
    walls: walls.slice(0, 120),
    roomLabels,
    columns: columns.slice(0, 60),
    boundsMm: {
      minX: 1200,
      minY: 1200,
      maxX: Math.round((maxX - minX) * scale + 1200),
      maxY: Math.round((maxY - minY) * scale + 1200),
    },
    unitScaleApplied: scale,
  };
}

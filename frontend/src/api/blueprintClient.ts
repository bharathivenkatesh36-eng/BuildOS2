export interface ParsedBlueprintWall {
  startXMm: number;
  startYMm: number;
  endXMm: number;
  endYMm: number;
  thicknessMm: number;
  label: string;
}

export interface ParsedBlueprintRoom {
  name: string;
  areaSqM: number;
  centerXMm: number;
  centerYMm: number;
  confidencePct: number;
}

export interface ParsedBlueprintOpening {
  kind: 'door' | 'window';
  label: string;
  widthMm: number;
  xMm: number;
  yMm: number;
  confidencePct: number;
}

export interface BlueprintVisionResponse {
  summary: string;
  estimatedScaleNote: string;
  walls: ParsedBlueprintWall[];
  rooms: ParsedBlueprintRoom[];
  openings: ParsedBlueprintOpening[];
}

export async function parseBlueprintVision(params: {
  mimeType: string;
  base64Data: string;
  filename: string;
}): Promise<BlueprintVisionResponse> {
  const res = await fetch('/api/parse-blueprint', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const payload = (await res.json()) as Partial<BlueprintVisionResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || `Blueprint analysis failed (${res.status})`);
  }
  return {
    summary: payload.summary || 'Blueprint analysis complete.',
    estimatedScaleNote: payload.estimatedScaleNote || '1:50 millimeter scale',
    walls: payload.walls || [],
    rooms: payload.rooms || [],
    openings: payload.openings || [],
  };
}

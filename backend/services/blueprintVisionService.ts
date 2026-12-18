import { GoogleGenAI } from '@google/genai';
import { MissingApiKeyError } from './assistantService.ts';

export type SupportedBlueprintMime =
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'application/pdf';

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

export interface BlueprintVisionResult {
  summary: string;
  estimatedScaleNote: string;
  walls: ParsedBlueprintWall[];
  rooms: ParsedBlueprintRoom[];
  openings: ParsedBlueprintOpening[];
}

export async function parseBlueprintWithGemini(params: {
  mimeType: SupportedBlueprintMime;
  base64Data: string;
  filename: string;
}): Promise<BlueprintVisionResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new MissingApiKeyError(
      'GEMINI_API_KEY is not configured. Configure GEMINI_API_KEY in Settings > Secrets to enable AI Blueprint Vision.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const blockType = params.mimeType === 'application/pdf' ? 'document' : 'image';

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    store: false,
    system_instruction:
      'You are an architectural CAD/BIM computer vision specialist. Analyze the uploaded floor plan image or PDF drawing and extract primary structural/exterior/interior walls, enclosed room zones with labels and areas, and doors/windows. Map coordinates consistently into a real-world architectural millimeter footprint roughly spanning X: 1000..15000 mm and Y: 1000..10000 mm with top-left origin. Snap orthogonal walls cleanly so corners meet.',
    input: [
      {
        type: blockType,
        mime_type: params.mimeType,
        data: params.base64Data,
      },
      {
        type: 'text',
        text: `Analyze architectural floor plan "${params.filename}". Extract walls (startXMm, startYMm, endXMm, endYMm, thicknessMm, label), rooms (name, areaSqM, centerXMm, centerYMm, confidencePct), openings (kind: door|window, label, widthMm, xMm, yMm, confidencePct), estimatedScaleNote, and a brief 1-2 sentence summary.`,
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          estimatedScaleNote: { type: 'string' },
          walls: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                startXMm: { type: 'number' },
                startYMm: { type: 'number' },
                endXMm: { type: 'number' },
                endYMm: { type: 'number' },
                thicknessMm: { type: 'number' },
                label: { type: 'string' },
              },
              required: ['startXMm', 'startYMm', 'endXMm', 'endYMm', 'thicknessMm', 'label'],
            },
          },
          rooms: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                areaSqM: { type: 'number' },
                centerXMm: { type: 'number' },
                centerYMm: { type: 'number' },
                confidencePct: { type: 'number' },
              },
              required: ['name', 'areaSqM', 'centerXMm', 'centerYMm', 'confidencePct'],
            },
          },
          openings: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['door', 'window'] },
                label: { type: 'string' },
                widthMm: { type: 'number' },
                xMm: { type: 'number' },
                yMm: { type: 'number' },
                confidencePct: { type: 'number' },
              },
              required: ['kind', 'label', 'widthMm', 'xMm', 'yMm', 'confidencePct'],
            },
          },
        },
        required: ['summary', 'estimatedScaleNote', 'walls', 'rooms', 'openings'],
      },
    },
  });

  const rawText = (interaction.output_text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as Partial<BlueprintVisionResult>;

  return {
    summary: parsed.summary || `Parsed blueprint structure from ${params.filename}.`,
    estimatedScaleNote: parsed.estimatedScaleNote || 'Normalized 1:50 architectural millimeter grid',
    walls: Array.isArray(parsed.walls) ? parsed.walls.slice(0, 60) : [],
    rooms: Array.isArray(parsed.rooms) ? parsed.rooms.slice(0, 30) : [],
    openings: Array.isArray(parsed.openings) ? parsed.openings.slice(0, 40) : [],
  };
}

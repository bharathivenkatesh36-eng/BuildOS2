import { GoogleGenAI, Type } from '@google/genai';
import { CANONICAL_MODEL_CONTEXT } from '../data/canonicalModel.ts';

export interface HistoryTurn {
  role?: string;
  text?: string;
}

export interface AssistantQueryInput {
  prompt: string;
  history: HistoryTurn[];
  projectContext: string;
}

export interface ProposedRouteOutput {
  name: string;
  discipline: 'Electrical' | 'Plumbing' | 'HVAC';
  systemType:
    | 'conduit'
    | 'cable-tray'
    | 'cold-water'
    | 'hot-water'
    | 'drainage'
    | 'sewage'
    | 'vent'
    | 'supply-duct'
    | 'return-duct'
    | 'exhaust-duct'
    | 'fresh-air-duct';
  widthMm: number;
  heightMm: number;
  slopePct: number;
  pointsMm: { x: number; y: number; z: number }[];
  rationale: string;
}

export interface AssistantQueryOutput {
  answer: string;
  refs: string[];
  uncertaintyNote: string;
  proposedRoute?: ProposedRouteOutput;
}

export class MissingApiKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MissingApiKeyError';
  }
}

export async function generateAssistantResponse({
  prompt,
  history,
  projectContext,
}: AssistantQueryInput): Promise<AssistantQueryOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new MissingApiKeyError(
      'GEMINI_API_KEY is not configured. Configure GEMINI_API_KEY in Settings > Secrets to enable live AI responses.'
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

  const conversationTranscript = history
    .slice(-6)
    .map(
      (m) =>
        `${m.role === 'user' ? 'User' : 'Assistant'}: ${typeof m.text === 'string' ? m.text.slice(0, 1200) : ''}`
    )
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `${conversationTranscript ? `Prior conversation:\n${conversationTranscript}\n\n` : ''}User query: ${prompt}`,
    config: {
      systemInstruction: `You are the BUILDOS AI Building Assistant analyzing the canonical BIM model. Answer concisely, accurately, and strictly grounded in the provided live BIM model context. Include relevant model element/sheet references in 'refs' (2 to 4 short tags) and a practical advisory note in 'uncertaintyNote'. Keep 'answer' to 2-4 crisp sentences.
If the user asks to propose, route, connect, or reroute an Electrical, Plumbing, or HVAC line/duct/pipe/conduit (or asks how to fix a clash by rerouting), also populate 'proposedRoute' with realistic millimeter coordinates inside the building envelope (X: 600..14200, Y: 600..9000, ceiling plenum Z: 2750..3100 on Level 01) avoiding structural column coordinates listed in the context. Otherwise omit 'proposedRoute'.\n\n${projectContext ? `Live Project & Canonical BIM Digest:\n${projectContext}\n\n` : ''}Reference Baseline Context:\n${CANONICAL_MODEL_CONTEXT}`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description:
              'Concise engineering answer grounded in the live canonical BIM model.',
          },
          refs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 4 relevant BIM sheet, room, clash, or component IDs.',
          },
          uncertaintyNote: {
            type: Type.STRING,
            description: 'Advisory verification or uncertainty note for the engineer.',
          },
          proposedRoute: {
            type: Type.OBJECT,
            description: 'Optional 3D MEP route suggestion when the user asks to route or reroute services.',
            properties: {
              name: { type: Type.STRING },
              discipline: { type: Type.STRING, enum: ['Electrical', 'Plumbing', 'HVAC'] },
              systemType: {
                type: Type.STRING,
                enum: [
                  'conduit',
                  'cable-tray',
                  'cold-water',
                  'hot-water',
                  'drainage',
                  'sewage',
                  'vent',
                  'supply-duct',
                  'return-duct',
                  'exhaust-duct',
                  'fresh-air-duct',
                ],
              },
              widthMm: { type: Type.NUMBER },
              heightMm: { type: Type.NUMBER },
              slopePct: { type: Type.NUMBER },
              rationale: { type: Type.STRING },
              pointsMm: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    z: { type: Type.NUMBER },
                  },
                  required: ['x', 'y', 'z'],
                },
              },
            },
            required: ['name', 'discipline', 'systemType', 'widthMm', 'heightMm', 'slopePct', 'pointsMm', 'rationale'],
          },
        },
        required: ['answer', 'refs', 'uncertaintyNote'],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as {
    answer?: string;
    refs?: string[];
    uncertaintyNote?: string;
    proposedRoute?: ProposedRouteOutput;
  };

  return {
    answer: parsed.answer || 'No response generated.',
    refs:
      Array.isArray(parsed.refs) && parsed.refs.length > 0
        ? parsed.refs
        : ['REV 04.2 · Model Index'],
    uncertaintyNote:
      parsed.uncertaintyNote ||
      'Advisory model analysis only — verify against stamped engineering drawings.',
    proposedRoute:
      parsed.proposedRoute &&
      Array.isArray(parsed.proposedRoute.pointsMm) &&
      parsed.proposedRoute.pointsMm.length >= 2
        ? parsed.proposedRoute
        : undefined,
  };
}

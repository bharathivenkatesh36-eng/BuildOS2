import type { ProposedRoutePayload } from '../types/buildos';

export interface AssistantChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantQueryRequest {
  prompt: string;
  history: AssistantChatTurn[];
  projectContext: string;
}

export interface AssistantQueryResponse {
  answer: string;
  refs: string[];
  uncertaintyNote?: string;
  proposedRoute?: ProposedRoutePayload;
}

export async function queryBuildingAssistant(
  body: AssistantQueryRequest
): Promise<AssistantQueryResponse> {
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = (await res.json()) as Partial<AssistantQueryResponse> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }

  return {
    answer: payload.answer || 'No answer returned.',
    refs: payload.refs || [],
    uncertaintyNote: payload.uncertaintyNote,
    proposedRoute: payload.proposedRoute,
  };
}

import { Router } from 'express';
import {
  generateAssistantResponse,
  MissingApiKeyError,
} from '../services/assistantService.ts';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'buildos-backend',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.post('/assistant', async (req, res) => {
  const prompt =
    typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 4000) : '';
  const history = Array.isArray(req.body?.history) ? req.body.history : [];
  const projectContext =
    typeof req.body?.projectContext === 'string'
      ? req.body.projectContext.trim().slice(0, 8000)
      : '';

  if (!prompt) {
    res.status(400).json({ error: 'Prompt is required.' });
    return;
  }

  try {
    const result = await generateAssistantResponse({
      prompt,
      history,
      projectContext,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof MissingApiKeyError) {
      res.status(503).json({ error: err.message });
      return;
    }
    const message =
      err instanceof Error ? err.message : 'Failed to query AI Building Assistant.';
    console.error('Gemini API error:', err);
    res.status(502).json({ error: message });
  }
});

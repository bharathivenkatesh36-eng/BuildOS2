import { Router } from 'express';
import {
  generateAssistantResponse,
  MissingApiKeyError,
} from '../services/assistantService.ts';
import {
  parseBlueprintWithGemini,
  type SupportedBlueprintMime,
} from '../services/blueprintVisionService.ts';

const ALLOWED_BLUEPRINT_MIMES = new Set<SupportedBlueprintMime>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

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

apiRouter.post('/parse-blueprint', async (req, res) => {
  const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
  const rawBase64 = typeof req.body?.base64Data === 'string' ? req.body.base64Data.trim() : '';
  const filename =
    typeof req.body?.filename === 'string'
      ? req.body.filename.trim().slice(0, 140)
      : 'blueprint-upload';

  if (!ALLOWED_BLUEPRINT_MIMES.has(rawMime as SupportedBlueprintMime)) {
    res.status(400).json({
      error: 'Unsupported blueprint MIME type. Upload PNG, JPEG, WebP, or PDF.',
    });
    return;
  }

  const cleanedBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
  if (!cleanedBase64 || cleanedBase64.length > 14 * 1024 * 1024) {
    res.status(400).json({
      error: 'Blueprint file payload is empty or exceeds 10 MB upload limit.',
    });
    return;
  }

  try {
    const result = await parseBlueprintWithGemini({
      mimeType: rawMime as SupportedBlueprintMime,
      base64Data: cleanedBase64,
      filename,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof MissingApiKeyError) {
      res.status(503).json({ error: err.message });
      return;
    }
    const message =
      err instanceof Error ? err.message : 'Failed to analyze blueprint drawing.';
    console.error('Gemini blueprint vision error:', err);
    res.status(502).json({ error: message });
  }
});

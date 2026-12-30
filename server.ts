import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = [
  'Water Leakage',
  'Waste Overflow',
  'Pathway Damage',
  'Blocked Emergency Exit',
  'Infrastructure Damage',
  'Electrical Fixture Damage',
  'Other',
] as const;

const ALLOWED_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

// Maximum base64 payload (~5MB raw image ≈ 6.7MB base64)
const MAX_BASE64_BYTES = 7_500_000;

interface AnalysisResult {
  detectedIssue: string;
  category: (typeof ALLOWED_CATEGORIES)[number];
  description: string;
  confidence: number;
  uncertaintyLevel: 'Low' | 'Moderate' | 'High';
  suggestedPriority: (typeof ALLOWED_PRIORITIES)[number];
  priorityReasoning: string;
  suggestedSeverity: number;
  suggestedExposure: number;
  humanReviewRequired: boolean;
  visibilityNote?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function clampScore(value: unknown, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function sanitizeAnalysis(raw: Record<string, unknown>): AnalysisResult {
  const rawCategory = String(raw.category ?? 'Other').trim();
  const category = ALLOWED_CATEGORIES.includes(
    rawCategory as (typeof ALLOWED_CATEGORIES)[number],
  )
    ? (rawCategory as (typeof ALLOWED_CATEGORIES)[number])
    : 'Other';

  const rawPriority = String(raw.suggestedPriority ?? 'Medium').trim();
  const suggestedPriority = ALLOWED_PRIORITIES.includes(
    rawPriority as (typeof ALLOWED_PRIORITIES)[number],
  )
    ? (rawPriority as (typeof ALLOWED_PRIORITIES)[number])
    : 'Medium';

  const rawConf =
    typeof raw.confidence === 'number' && Number.isFinite(raw.confidence)
      ? raw.confidence
      : 0.5;
  const confidence = Math.max(0, Math.min(1, Number(rawConf.toFixed(2))));

  const uncertaintyLevel: 'Low' | 'Moderate' | 'High' =
    confidence >= 0.8 ? 'Low' : confidence >= 0.55 ? 'Moderate' : 'High';

  const detectedIssue = String(raw.detectedIssue ?? 'Unverified campus condition')
    .trim()
    .slice(0, 120);
  const description = String(
    raw.description ??
      'Image received. Please verify the visible condition manually before dispatch.',
  )
    .trim()
    .slice(0, 400);

  const priorityReasoning = String(
    raw.priorityReasoning ??
      `Suggested ${suggestedPriority} priority based on visible condition and potential campus foot traffic impact.`,
  )
    .trim()
    .slice(0, 220);

  const visibilityNote =
    typeof raw.visibilityNote === 'string' && raw.visibilityNote.trim().length > 0
      ? raw.visibilityNote.trim().slice(0, 220)
      : undefined;

  return {
    detectedIssue,
    category,
    description,
    confidence,
    uncertaintyLevel,
    suggestedPriority,
    priorityReasoning,
    suggestedSeverity: clampScore(raw.suggestedSeverity, 50),
    suggestedExposure: clampScore(raw.suggestedExposure, 50),
    // Prototype safety policy: always require human verification of AI suggestions.
    humanReviewRequired: true,
    visibilityNote,
  };
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
    );
    res.json({
      status: 'ok',
      geminiConfigured: hasGeminiKey,
    });
  });

  app.post('/api/analyze-issue', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        building?: unknown;
        locationName?: unknown;
        userDescription?: unknown;
      };

      if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim().length === 0) {
        res.status(400).json({ error: 'An image payload is required for analysis.' });
        return;
      }

      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
      if (!ALLOWED_MIME_TYPES.has(rawMime)) {
        res.status(400).json({
          error: 'Unsupported image format. Please upload JPG, JPEG, PNG, or WEBP.',
        });
        return;
      }

      const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      const base64Data = body.imageBase64.includes(',')
        ? body.imageBase64.split(',')[1] ?? ''
        : body.imageBase64;

      if (!base64Data || base64Data.length > MAX_BASE64_BYTES) {
        res.status(400).json({
          error: 'Image size exceeds the 5 MB limit. Please upload a smaller photograph.',
        });
        return;
      }

      if (!/^[A-Za-z0-9+/=\s]+$/.test(base64Data)) {
        res.status(400).json({ error: 'Invalid base64 image encoding.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini AI service is not configured yet. Please ensure GEMINI_API_KEY is set in Settings > Secrets.',
          code: 'GEMINI_KEY_MISSING',
        });
        return;
      }

      const buildingContext =
        typeof body.building === 'string' ? body.building.trim().slice(0, 100) : '';
      const locationContext =
        typeof body.locationName === 'string' ? body.locationName.trim().slice(0, 120) : '';
      const userNotes =
        typeof body.userDescription === 'string'
          ? body.userDescription.trim().slice(0, 300)
          : '';

      const contextLines = [
        buildingContext ? `Building: ${buildingContext}` : '',
        locationContext ? `Location: ${locationContext}` : '',
        userNotes ? `Reporter note: ${userNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const prompt = [
        'Inspect this campus infrastructure photograph objectively.',
        'Do NOT invent details that are not visibly present in the image.',
        'If the image is blurry, dark, ambiguous, or unrelated to campus maintenance, classify it as "Other", lower confidence below 0.45, and explain what is unclear in visibilityNote.',
        'Choose category strictly from: Water Leakage, Waste Overflow, Pathway Damage, Blocked Emergency Exit, Infrastructure Damage, Electrical Fixture Damage, Other.',
        'Choose suggestedPriority strictly from: Low, Medium, High, Critical.',
        'Provide a concise 1-sentence priorityReasoning explaining why the visible hazard warrants that priority.',
        'Estimate suggestedSeverity (0-100) for physical damage/safety hazard and suggestedExposure (0-100) for pedestrian/student impact based only on visible evidence.',
        contextLines ? `\nOptional reporter context (verify against image):\n${contextLines}` : '',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'You are a careful campus facilities vision assistant. Return concise, grounded JSON describing only visible infrastructure conditions. Always set humanReviewRequired to true because an authorized administrator must verify every report.',
        input: [
          {
            type: 'image',
            mime_type: normalizedMime,
            data: base64Data.replace(/\s+/g, ''),
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              detectedIssue: {
                type: 'string',
                description: 'Short label for the visible infrastructure issue (under 8 words).',
              },
              category: {
                type: 'string',
                enum: [...ALLOWED_CATEGORIES],
                description: 'Best matching campus issue category.',
              },
              description: {
                type: 'string',
                description: 'Concise 1-2 sentence objective description of visible evidence only.',
              },
              confidence: {
                type: 'number',
                description: 'Estimated visual confidence between 0 and 1.',
              },
              suggestedPriority: {
                type: 'string',
                enum: [...ALLOWED_PRIORITIES],
                description: 'Suggested triage priority level.',
              },
              priorityReasoning: {
                type: 'string',
                description: 'Concise 1 sentence explaining the suggested priority based only on visible hazard.',
              },
              suggestedSeverity: {
                type: 'number',
                description: 'Estimated visible severity score between 0 and 100.',
              },
              suggestedExposure: {
                type: 'number',
                description: 'Estimated foot-traffic/safety exposure score between 0 and 100.',
              },
              humanReviewRequired: {
                type: 'boolean',
                description: 'Must always be true.',
              },
              visibilityNote: {
                type: 'string',
                description: 'Optional caveat if lighting, blur, or framing limits inspection.',
              },
            },
            required: [
              'detectedIssue',
              'category',
              'description',
              'confidence',
              'suggestedPriority',
              'priorityReasoning',
              'suggestedSeverity',
              'suggestedExposure',
              'humanReviewRequired',
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returned an empty response. Please try again with a clearer image.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const analysis = sanitizeAnalysis(parsed);

      res.json({
        analysis,
        model: 'gemini-helium',
        analyzedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      const errObj = error as { status?: number; message?: string };
      const status = errObj?.status;
      const msg = errObj?.message || 'Unable to analyze image right now.';
      console.error('[analyze-issue] error:', msg);

      if (status === 401 || status === 403 || msg.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API authentication failed. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Gemini API quota limit reached. Please wait a moment and try again.',
        });
        return;
      }
      res.status(502).json({
        error: 'Image analysis failed. You can still select a category manually and submit.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Campus Sentinel AI listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_NAME = 'gemini-helium';

const ALLOWED_CATEGORIES = [
  'Exam',
  'Assignment',
  'Schedule',
  'Placement',
  'Event',
  'Scholarship',
  'Admin',
  'Newsletter',
];

const ALLOWED_URGENCIES = ['High', 'Normal', 'Low'];

interface IncomingEmail {
  id: string;
  subject: string;
  from: string;
  date: string;
  bodyText: string;
  attachments?: Array<{ filename: string; size?: number }>;
}

function sanitizeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function extractGeminiError(err: unknown): { status: number; message: string; code: string } {
  const e = err as { status?: number; message?: string; code?: string };
  const rawMessage = e?.message || 'Summarization service failed. Please try again.';
  const status = typeof e?.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;

  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Please check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Rate limit reached while summarizing emails. Wait a moment and retry.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      code: 'MISSING_API_KEY',
      message: 'Gemini API key is not configured in Settings > Secrets.',
    };
  }
  return { status, code: 'UPSTREAM_ERROR', message: rawMessage };
}

function extractJsonText(outputText: string | undefined): string {
  const raw = (outputText ?? '').trim();
  if (!raw) return '';
  if (raw.startsWith('```')) {
    return raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return raw;
}

const batchSummarySchema = {
  type: 'object',
  properties: {
    summaries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          tldr: { type: 'string', description: 'Single crisp line, under 20 words, capturing the core news.' },
          summary: { type: 'string', description: 'Concise 2 to 4 sentence summary for a busy college student.' },
          category: {
            type: 'string',
            enum: ALLOWED_CATEGORIES,
          },
          urgency: {
            type: 'string',
            enum: ALLOWED_URGENCIES,
          },
          urgencyReason: { type: 'string', description: 'Short 3-8 word explanation of why this priority was assigned.' },
          isNoise: {
            type: 'boolean',
            description: 'True only for promotional newsletters, marketing blasts, or non-essential generic flyers.',
          },
          keyPoints: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 4 concise factual bullet points (room numbers, eligibility, rules, times).',
          },
          actionItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string', description: 'Concrete student action (no reply drafts needed).' },
                dueDate: { type: ['string', 'null'], description: 'Human-readable due date if stated, else null.' },
              },
              required: ['text', 'dueDate'],
            },
          },
          deadlines: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'Short deadline/event title.' },
                isoDate: {
                  type: ['string', 'null'],
                  description: 'ISO 8601 date YYYY-MM-DD (or YYYY-MM-DDTHH:mm) if determinable from email and todayDate, else null.',
                },
                displayDate: { type: 'string', description: 'Readable date string e.g. Fri, Dec 22 · 5:00 PM.' },
                location: { type: ['string', 'null'], description: 'Venue, room number, or portal name if stated.' },
              },
              required: ['title', 'isoDate', 'displayDate', 'location'],
            },
          },
          links: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string', description: 'Short descriptive label for the link.' },
                url: { type: 'string', description: 'Exact http/https URL present in the email body.' },
              },
              required: ['label', 'url'],
            },
          },
        },
        required: [
          'id',
          'tldr',
          'summary',
          'category',
          'urgency',
          'urgencyReason',
          'isNoise',
          'keyPoints',
          'actionItems',
          'deadlines',
          'links',
        ],
      },
    },
  },
  required: ['summaries'],
};

const dailyDigestSchema = {
  type: 'object',
  properties: {
    headline: { type: 'string', description: 'A crisp 5-10 word morning headline summarizing the batch.' },
    overview: { type: 'string', description: 'A clear 2-3 sentence student briefing highlighting what matters most today.' },
    topPriorities: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 4 urgent items the student must not miss.',
    },
    scheduleChanges: {
      type: 'array',
      items: { type: 'string' },
      description: 'Any class cancellations, room changes, timing shifts, or exam updates.',
    },
  },
  required: ['headline', 'overview', 'topPriorities', 'scheduleChanges'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/summarize/batch', async (req: Request, res: Response) => {
    try {
      const { emails, priorityKeywords, todayDate } = req.body ?? {};
      if (!Array.isArray(emails) || emails.length === 0) {
        res.status(400).json({ error: 'Provide at least one email to summarize.', code: 'BAD_REQUEST' });
        return;
      }

      const safeEmails: IncomingEmail[] = emails.slice(0, 12).map((item: IncomingEmail) => ({
        id: String(item?.id ?? '').slice(0, 128),
        subject: String(item?.subject ?? '(No subject)').slice(0, 260),
        from: String(item?.from ?? 'Unknown sender').slice(0, 200),
        date: String(item?.date ?? '').slice(0, 80),
        bodyText: String(item?.bodyText ?? '').slice(0, 4500),
        attachments: Array.isArray(item?.attachments)
          ? item.attachments.slice(0, 10).map((a) => ({
              filename: String(a?.filename ?? 'attachment').slice(0, 140),
              size: typeof a?.size === 'number' ? a.size : 0,
            }))
          : [],
      })).filter((e) => e.id.length > 0);

      if (safeEmails.length === 0) {
        res.status(400).json({ error: 'No valid email IDs provided.', code: 'BAD_REQUEST' });
        return;
      }

      const keywords = Array.isArray(priorityKeywords)
        ? priorityKeywords
            .map((k) => String(k).trim().slice(0, 40))
            .filter(Boolean)
            .slice(0, 20)
        : [];

      const referenceDate = typeof todayDate === 'string' && todayDate.trim()
        ? todayDate.trim().slice(0, 40)
        : new Date().toISOString().slice(0, 10);

      const prompt = [
        `Reference today date: ${referenceDate}`,
        keywords.length > 0
          ? `Student custom priority keywords (boost urgency if relevant): ${keywords.join(', ')}`
          : 'No custom priority keywords configured.',
        'Summarize each college email below independently and return the exact matching id.',
        JSON.stringify(safeEmails),
      ].join('\n\n');

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You are a concise college inbox summarizer for a student who receives many campus emails per day and does NOT need reply drafts. ' +
          'Extract only verifiable facts from each email. Never fabricate dates, links, room numbers, or deadlines. ' +
          'Mark exams, urgent schedule changes, attendance warnings, fee deadlines, and matching priority keywords as High urgency. ' +
          'Mark general newsletters, marketing emails, and optional bulk club promos as isNoise: true and Low urgency. ' +
          'For links, include only exact http/https URLs that literally appear in the email text. Keep language direct, crisp, and scannable.',
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: batchSummarySchema,
        },
      });

      const jsonText = extractJsonText(interaction.output_text);
      const parsed = JSON.parse(jsonText || '{"summaries":[]}');
      const rawSummaries = Array.isArray(parsed?.summaries) ? parsed.summaries : [];
      const now = Date.now();

      const sanitized = rawSummaries
        .filter((s: Record<string, unknown>) => s && typeof s.id === 'string')
        .map((s: Record<string, unknown>) => ({
          id: String(s.id),
          tldr: String(s.tldr ?? '').slice(0, 220),
          summary: String(s.summary ?? '').slice(0, 1200),
          category: ALLOWED_CATEGORIES.includes(String(s.category)) ? String(s.category) : 'Admin',
          urgency: ALLOWED_URGENCIES.includes(String(s.urgency)) ? String(s.urgency) : 'Normal',
          urgencyReason: String(s.urgencyReason ?? '').slice(0, 120),
          isNoise: Boolean(s.isNoise),
          keyPoints: Array.isArray(s.keyPoints)
            ? s.keyPoints.slice(0, 5).map((p) => String(p).slice(0, 240))
            : [],
          actionItems: Array.isArray(s.actionItems)
            ? s.actionItems.slice(0, 5).map((a: Record<string, unknown>) => ({
                text: String(a?.text ?? '').slice(0, 220),
                dueDate: a?.dueDate ? String(a.dueDate).slice(0, 80) : null,
              })).filter((a) => a.text.length > 0)
            : [],
          deadlines: Array.isArray(s.deadlines)
            ? s.deadlines.slice(0, 5).map((d: Record<string, unknown>) => ({
                title: String(d?.title ?? '').slice(0, 180),
                isoDate: d?.isoDate ? String(d.isoDate).slice(0, 32) : null,
                displayDate: String(d?.displayDate ?? '').slice(0, 90),
                location: d?.location ? String(d.location).slice(0, 140) : null,
              })).filter((d) => d.title.length > 0)
            : [],
          links: Array.isArray(s.links)
            ? s.links
                .slice(0, 5)
                .map((l: Record<string, unknown>) => {
                  const safeUrl = sanitizeUrl(l?.url);
                  if (!safeUrl) return null;
                  return {
                    label: String(l?.label ?? 'Open link').slice(0, 80),
                    url: safeUrl,
                  };
                })
                .filter((l): l is { label: string; url: string } => l !== null)
            : [],
          summarizedAt: now,
        }));

      res.json({ summaries: sanitized });
    } catch (err) {
      const info = extractGeminiError(err);
      console.error('Batch summarize error:', info.message);
      res.status(info.status).json({ error: info.message, code: info.code });
    }
  });

  app.post('/api/summarize/digest', async (req: Request, res: Response) => {
    try {
      const { items, windowLabel } = req.body ?? {};
      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Summarize some emails first to generate a briefing.', code: 'BAD_REQUEST' });
        return;
      }

      const compact = items.slice(0, 40).map((item: Record<string, unknown>) => ({
        subject: String(item?.subject ?? '').slice(0, 160),
        sender: String(item?.senderName ?? '').slice(0, 80),
        category: String(item?.category ?? 'Admin'),
        urgency: String(item?.urgency ?? 'Normal'),
        isNoise: Boolean(item?.isNoise),
        tldr: String(item?.tldr ?? '').slice(0, 200),
        deadlines: Array.isArray(item?.deadlines)
          ? item.deadlines.slice(0, 3).map((d: Record<string, unknown>) => `${d?.title ?? ''} (${d?.displayDate ?? ''})`)
          : [],
      }));

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You create a calm, crisp daily campus mail briefing for a college student. ' +
          'No fluff, no reply suggestions, no exclamation-heavy hype. Highlight only true priorities, exams, deadlines, and schedule/room changes. ' +
          'If there are no schedule changes, return an empty array for scheduleChanges.',
        input: `Time window: ${String(windowLabel ?? 'Recent mail').slice(0, 40)}\n\nEmail summaries:\n${JSON.stringify(compact)}`,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: dailyDigestSchema,
        },
      });

      const jsonText = extractJsonText(interaction.output_text);
      const parsed = JSON.parse(jsonText || '{}');

      res.json({
        digest: {
          headline: String(parsed?.headline ?? 'Your campus mail briefing').slice(0, 140),
          overview: String(parsed?.overview ?? '').slice(0, 600),
          topPriorities: Array.isArray(parsed?.topPriorities)
            ? parsed.topPriorities.slice(0, 4).map((p: unknown) => String(p).slice(0, 180))
            : [],
          scheduleChanges: Array.isArray(parsed?.scheduleChanges)
            ? parsed.scheduleChanges.slice(0, 4).map((c: unknown) => String(c).slice(0, 180))
            : [],
          generatedAt: Date.now(),
          emailCount: compact.length,
        },
      });
    } catch (err) {
      const info = extractGeminiError(err);
      console.error('Digest error:', info.message);
      res.status(info.status).json({ error: info.message, code: info.code });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });
    // Vite 8's dev client invokes transport.connect even when hmr/ws are false;
    // skip that unused socket handshake while keeping style helpers intact.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.setHeader('Cache-Control', 'no-store');
        res.type('application/javascript').send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusBrief server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

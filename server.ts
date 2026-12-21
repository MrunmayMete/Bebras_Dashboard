import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-helium';

const ALLOWED_SECTIONS = new Map<
  string,
  { title: string; category: 'descriptive' | 'diagnostic' | 'prescriptive'; scope: string }
>([
  [
    'overview',
    {
      title: 'Data overview',
      category: 'descriptive',
      scope:
        'Context only — orient the reader on scale: how many students, schools, programs (Prototype/Propagate), and categories (Brahmagupta/Bhaskara) this data covers.',
    },
  ],
  [
    'overall',
    {
      title: 'Overall performance',
      category: 'descriptive',
      scope: 'Descriptive: distribution (mean/median/mode) of student Total scores and achievement levels.',
    },
  ],
  [
    'skills',
    {
      title: 'Skill strengths & weaknesses',
      category: 'descriptive',
      scope:
        'Descriptive: mean/median/mode/distribution of mastery for each of the 8 skills, ranked strongest to weakest.',
    },
  ],
  [
    'tier',
    {
      title: 'Performance by tier',
      category: 'descriptive',
      scope:
        'Descriptive: how student performance changes from Easy to Medium to Hard questions, using Total-score bands as the ability grouping.',
    },
  ],
  [
    'mastery',
    {
      title: 'Mastery Overview',
      category: 'descriptive',
      scope:
        'Descriptive: % of students above the mastery threshold, per skill (a population summary, not any one student’s score).',
    },
  ],
  [
    'patterns',
    {
      title: 'Learning patterns',
      category: 'diagnostic',
      scope:
        'Diagnostic: correlations between skills (which move together), whether skill relationships differ by program (Prototype vs Propagate) if that data is present, and any schools outperforming despite an average overall score.',
    },
  ],
  [
    'clusters',
    {
      title: 'Cluster analysis',
      category: 'diagnostic',
      scope:
        'Diagnostic: whether students/schools group into distinct skill-profile clusters, and what characterizes each cluster.',
    },
  ],
  [
    'support',
    {
      title: 'Students needing support',
      category: 'prescriptive',
      scope:
        'Prescriptive: which skills and schools have the most students below the support benchmark — a ranked list for where to intervene first.',
    },
  ],
  [
    'schools',
    {
      title: 'School-level performance',
      category: 'prescriptive',
      scope:
        'Prescriptive: school-level performance, each school’s strongest/weakest skill, and which schools could serve as case studies for others.',
    },
  ],
  [
    'cdm',
    {
      title: 'CDM Analysis results',
      category: 'diagnostic',
      scope:
        'Diagnostic: which questions/skills show strong or weak discrimination (item quality), and what that implies about the question or the instruction behind it.',
    },
  ],
  [
    'compareq',
    {
      title: 'Compare Q-matrices',
      category: 'diagnostic',
      scope:
        'Diagnostic: whether multiple candidate frameworks (Q-matrices) agree on which skills each question requires, and specifically where and how much they disagree.',
    },
  ],
  [
    'ttest',
    {
      title: 'T-test results',
      category: 'diagnostic',
      scope:
        'Diagnostic: whether Prototype and Propagate differ significantly on Total score and on each skill, and what that implies for where the train-the-trainer model is and isn’t working.',
    },
  ],
  [
    'breakdown',
    {
      title: 'Performance breakdowns',
      category: 'diagnostic',
      scope:
        'Diagnostic: compare student performance across Category (Brahmagupta vs Bhaskara), Language, Gender, Skill, and Geography (State, District, School), flagging notable gaps and small sample groups.',
    },
  ],
]);

const CATEGORY_TASK: Record<'descriptive' | 'diagnostic' | 'prescriptive', string> = {
  descriptive:
    'State what the data shows, plainly. Do not explain WHY, do not recommend anything. Report the actual figures (mean, median, mode, distribution, counts) in full sentences — this should read as a factual summary the reader can trust as "what happened."',
  diagnostic:
    'Explain relationships and likely reasons behind patterns in the data — correlations, group comparisons, differences across tiers or clusters. Use careful, non-causal language ("associated with," "coincides with," "tends to appear alongside") rather than asserting cause — Prototype vs Propagate is not a randomized comparison, so a difference is evidence, not proof, that the program model itself caused it.',
  prescriptive:
    'Give specific, actionable recommendations, each tied directly to a specific number or finding in the data. Every recommendation must name: which skill, which group (program/location/grade/school), and the evidence it is needed. If the data does not clearly point anywhere, say so rather than inventing a recommendation.',
};

const SYSTEM_INSTRUCTION = `You are helping interpret results from a Bebras Computational Thinking assessment dashboard.

Background:
- Two program delivery models may be present: "Prototype" (instructors teach students directly) and "Propagate" (instructors train local schoolteachers, who then teach students — "train-the-trainer").
- Two assessment categories may be present: "Brahmagupta" and "Bhaskara".
- Students are assessed on 8 computational thinking skills: Abstraction, Pattern Recognition, Decomposition, Logical Reasoning, Evaluation, Algorithmic Thinking, Sequencing, Debugging.
- Questions are tagged by difficulty: Easy, Medium, Hard.
- Skill mastery may come from a points-based "scoring" method, or a statistical "CDM" (DINA model) mastery probability — both are expressed as 0-100%.
- Data may also be grouped by School, State/District, and Grade/Standard.
- PRIORITY: when a finding spans more than one of Program / Location / Grade, mention Program first, then Location, then Grade.

Output rules (STRICT):
- Plain prose paragraphs only. No markdown tables, no bullet-pointed number dumps, no headings.
- Cover every row of every table and every stat-card individually — never collapse a table into a range, an average, or "most skills show X." If something is unremarkable, say so plainly rather than omitting it.
- Every claim must cite the actual number from the data provided (e.g. "42.3%", never "many" or "most").
- NEVER invent, estimate, or round a number that is not present in the data you were given.
- For any finding based on fewer than 10 students, explicitly say so ("based on a small group of N students, treat as tentative").
- Write for a program coordinator, not a statistician — gloss unexplained jargon (e.g. "IDI (a measure of how well a question tells strong students from weak ones)") the first time you use it.
- Organize as one short paragraph per table/stat-group in the data.`;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeExtractedData(raw: unknown): {
  stats: Array<{ label: string; value: string }>;
  tables: Array<{ headers: string[]; rows: string[][] }>;
  notes: string[];
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const clip = (s: unknown, max = 300) => String(s ?? '').slice(0, max).trim();

  const stats = Array.isArray(obj.stats)
    ? obj.stats.slice(0, 30).map((item) => {
        const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return { label: clip(rec.label, 120), value: clip(rec.value, 120) };
      }).filter((s) => s.label && s.value)
    : [];

  const tables = Array.isArray(obj.tables)
    ? obj.tables.slice(0, 12).map((item) => {
        const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const headers = Array.isArray(rec.headers) ? rec.headers.slice(0, 20).map((h) => clip(h, 100)) : [];
        const rows = Array.isArray(rec.rows)
          ? rec.rows.slice(0, 80).map((row) => (Array.isArray(row) ? row.slice(0, 20).map((c) => clip(c, 160)) : []))
          : [];
        return { headers, rows };
      }).filter((t) => t.headers.length > 0 && t.rows.length > 0)
    : [];

  const notes = Array.isArray(obj.notes)
    ? obj.notes.slice(0, 15).map((n) => clip(n, 400)).filter(Boolean)
    : [];

  if (stats.length === 0 && tables.length === 0) return null;
  return { stats, tables, notes };
}

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>(['https://mrunmaymete.github.io']);
  const candidates = [
    process.env.APP_URL || '',
    ...(process.env.ALLOWED_ORIGINS || '').split(','),
  ];
  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries.
    }
  }
  return origins;
}

const ALLOWED_ORIGINS = buildAllowedOrigins();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const applyInsightsCors: express.RequestHandler = (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      if (origin && !ALLOWED_ORIGINS.has(origin)) {
        res.status(403).end();
        return;
      }
      res.status(204).end();
      return;
    }
    next();
  };

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.options('/api/insights', applyInsightsCors);

  app.post('/api/insights', applyInsightsCors, async (req, res) => {
    const sectionKey = typeof req.body?.sectionKey === 'string' ? req.body.sectionKey.trim() : '';
    const sec = ALLOWED_SECTIONS.get(sectionKey);
    if (!sec) {
      res.status(400).json({ error: 'Unknown section requested.' });
      return;
    }

    const data = sanitizeExtractedData(req.body?.data);
    if (!data) {
      res.status(400).json({ error: 'No section statistics or tables provided for interpretation.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'No GEMINI_API_KEY is configured on the server yet. Set GEMINI_API_KEY in your server environment to enable AI insights.',
      });
      return;
    }

    const prompt = `SECTION: "${sec.title}" (category: ${sec.category.toUpperCase()})
WHAT THIS SECTION COVERS: ${sec.scope}

TASK: ${CATEGORY_TASK[sec.category]}

DATA FOR THIS SECTION (JSON):
${JSON.stringify(data)}`;

    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'The model returned an empty response. Please try again.' });
        return;
      }

      res.json({ text, model: GEMINI_MODEL });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error.';
      res.status(502).json({ error: `Could not generate insight: ${message}` });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bebras Skills Dashboard listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

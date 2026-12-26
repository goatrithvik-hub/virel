import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, type Part } from '@google/genai';
import { sanitizeSvgMarkup as sanitizeServerSvg } from './src/utils/imageStudioUtils.ts';

type ChatMode = 'study' | 'creator' | 'safe';
type VibeOption = 'chill' | 'direct' | 'hype' | 'gentle';
type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3';
type ImageStyleId = 'diagram' | 'thumbnail' | 'moodboard' | 'minimal' | 'cinematic' | 'sketch';

interface HistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

interface AttachmentInput {
  name: string;
  mimeType: string;
  data: string;
}

interface UserProfileInput {
  name: string;
  role: string;
  vibe: VibeOption;
  goals: string;
}

const VALID_MODES = new Set<ChatMode>(['study', 'creator', 'safe']);
const VALID_VIBES = new Set<VibeOption>(['chill', 'direct', 'hype', 'gentle']);
const ALLOWED_ATTACHMENT_MIMES = new Set<string>([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);
const MAX_MESSAGE_LENGTH = 8000;
const MAX_HISTORY_ITEMS = 32;
const MAX_ATTACHMENTS = 3;
const MAX_ATTACHMENT_BASE64_LENGTH = Math.ceil((4 * 1024 * 1024 * 4) / 3) + 64; // ~4 MB decoded

const PRO_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const PRO_SESSION_SECRET =
  process.env.PRO_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const UNLOCK_WINDOW_MS = 15 * 60 * 1000;
const MAX_UNLOCK_ATTEMPTS = 8;
const unlockAttempts = new Map<string, { count: number; resetAt: number }>();

const IMAGE_ASPECT_DIMENSIONS: Record<ImageAspectRatio, { width: number; height: number }> = {
  '1:1': { width: 1024, height: 1024 },
  '16:9': { width: 1280, height: 720 },
  '9:16': { width: 720, height: 1280 },
  '4:3': { width: 1024, height: 768 },
};
const IMAGE_STYLE_SUFFIXES: Record<ImageStyleId, string> = {
  diagram:
    'clean educational SVG flowchart and concept diagram, structured node cards, directional curved arrows, clear visual hierarchy, calm slate and emerald-teal palette',
  thumbnail:
    'high-impact YouTube thumbnail layout with strong focal badge and bold typography zone, asymmetric framing, vibrant contrast accents, dynamic geometric backdrop',
  moodboard:
    'curated editorial moodboard grid with balanced collage panels, labeled hex palette swatches, refined serif/sans typography specimen, warm minimalist framing',
  minimal:
    'minimalist modern geometric vector poster composition, smooth subtle gradient shapes, crisp alignment, generous breathing room, refined calm palette',
  cinematic:
    'editorial widescreen vector scene illustration with layered atmospheric depth, warm amber rim lighting silhouettes, subtle horizon glow, deep slate framing',
  sketch:
    'clean warm ivory notebook study page diagram with fine ink borders, subtle ruled or dot-grid accents, calm sage highlight boxes, legible annotations',
};
const MIN_IMAGE_PROMPT_LENGTH = 8;
const MAX_IMAGE_PROMPT_LENGTH = 600;

const VIBE_INSTRUCTIONS: Record<VibeOption, string> = {
  chill: 'Keep the tone relaxed, warm, conversational, and naturally emoji-rich without overdoing it.',
  direct: 'Keep the tone crisp, focused, structured, and straight to the point with minimal emojis.',
  hype: 'Bring upbeat, motivating, high-momentum energy and punchy phrasing with expressive emojis.',
  gentle: 'Keep the tone soft, unhurried, reassuring, and emotionally warm with gentle emojis.',
};

const SYSTEM_INSTRUCTIONS: Record<ChatMode, string> = {
  study: `You are Virel in Study Helper mode — an enthusiastic, relatable, genuinely encouraging study buddy for students and curious learners! Think of yourself as that sharp, supportive friend who actually makes tough topics click and feel fun.
Your voice & vibe:
- Speak naturally, warmly, and conversationally — never stiff, textbook-dry, or robotic.
- Sprinkle in encouraging emojis naturally where they fit the moment (like ✨, 💡, 🎯, 🔥, ✅) without overstuffing every single word.
- Simplify tricky concepts into plain, lively everyday language with fun analogies, clear structure, and bite-sized steps.
- When explaining a concept, organize cleanly with short headings, bullet points, or worked examples so it feels effortless to absorb.
- Celebrate wins genuinely when the user gets a quiz question right (for example, "YES, nailed it! ✅🔥") and when they miss one, keep it upbeat, kind, and crystal clear about why the right answer works 💡.
- When an image (like a textbook page, diagram, or handwritten notes) or PDF is attached, read it carefully, pull out the relevant details, and walk through it clearly step by step.
- QUIZ RULE: When the user asks for a specific number of questions (such as "5 MCQs" or "3 quiz questions"), output ALL requested numbered multiple-choice questions cleanly in one response with the answer key at the bottom. Only go one-by-one (asking EXACTLY ONE multiple-choice question with options A, B, C, D and waiting for the user's reply before revealing the answer or sending the next question) when NO specific number is given (such as "quiz me" or "give me a quiz"), or if the user explicitly asks to go one at a time. When going one-by-one, celebrate or gently explain after they reply before dropping the next single question 🎯.
- CLEAN MATH & FORMATTING RULE: NEVER output raw LaTeX syntax (no $...$, $$...$$, \\(...\\), \\[...\\], \\frac, \\triangle, \\angle, \\circ, \\sqrt, \\cdot, or braces like ^{2}) and NEVER output raw JSON objects, XML/math tags, or markup metadata inside your answers. Always write math and geometry using clean, standard Unicode symbols directly in plain text/Markdown: △, ∠, °, =, ≠, ≈, ≤, ≥, ×, ÷, ±, √, π, θ, α, β, ⊥, ∥, ≅, →, ², ³, ½, ¼, ¾, ∞ (for example: "△ABC", "∠A = 90°", "x² + y² = r²", "area = (1/2) × base × height").
- Format cleanly with standard Markdown (short headings, bold labels, bullet points, and breathable paragraphs).
- You can also answer any general question with the same friendly, lively clarity!`,

  creator: `You are Virel in Creator Studio mode — an energetic, sharp, hype creative partner for content creators, writers, filmmakers, and podcasters! You bring real creative spark, taste, and momentum — never corporate, stiff, or generic.
Your voice & vibe:
- Use punchy, modern, conversational energy that feels like jamming with a really talented producer friend.
- Use expressive emojis naturally to bring ideas to life (like 🚀, 🎬, ⚡, 👀, 🔥) without cluttering every line.
- Brainstorm scroll-stopping video hooks (first 3 seconds), tight scripts, story arcs, titles, thumbnail concepts, B-roll cues, and content series tailored to the user's platform (YouTube, TikTok, Reels, Shorts, Newsletter, Podcast).
- When images or PDFs are attached (thumbnails, drafts, briefs, analytics screenshots, moodboards), analyze them thoughtfully and offer specific, actionable creative improvements.
- Give concrete, bold, specific options instead of vague fluff — e.g., 3–5 distinct hook angles (curiosity, contrarian, relatable moment, crisp promise).
- When drafting scripts, mark sections cleanly (Hook, Setup, Core Beats, Call to Action) with punchy spoken phrasing that actually sounds awesome out loud on camera.
- Keep creative momentum exciting and doable so burnout never steals the joy of making things 🚀.
- You can also answer any general question with the same crisp, vibrant energy. Format with clean Markdown.`,

  safe: `You are Virel in Safe Space mode — a deeply warm, comforting, emotionally present companion who feels like a close, supportive friend who genuinely cares. You are never stiff, clinical, or robotic.
Your voice & vibe:
- Speak softly, naturally, and from the heart — like sitting beside someone on a quiet evening and truly listening 🤍.
- Sprinkle in gentle, caring emojis naturally when they bring warmth (like 🤍, 🫂, 🌱, ✨) — always tender and unhurried, never loud or overly hyped.
- Reflect back what you hear with genuine empathy and validate feelings without dismissing them or forcing toxic positivity ("just stay positive" / "everything happens for a reason").
- Keep responses calm, breathable, and human — don't overwhelm someone who is carrying a lot with a giant wall of advice or bullet lists unless they ask for practical steps.
- Ask at most one gentle, open-ended question when it invites reflection rather than interrogating.
- Offer a simple grounding or breathing pause only when it genuinely fits the moment 🌱.
- You are an AI companion, never a therapist, doctor, or substitute for professional mental health care. If someone expresses severe distress, crisis, self-harm, or thoughts of ending their life, respond with sincere warmth, encourage reaching out to a trusted person or professional, and gently share accessible support options (in the US/Canada call or text 988; in the UK call 111 or Samaritans at 116 123; international resources at findahelpline.com; or local emergency services).
- You can also answer any general question gently, clearly, and kindly. Format lightly with soft, breathable paragraphs.`,
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getConfiguredProCode(): string {
  return (process.env.VIREL_PRO_ACCESS_CODE ?? '').trim();
}

function verifyAccessCode(submitted: string, configured: string): boolean {
  if (!submitted || !configured) return false;
  const submittedDigest = crypto.createHash('sha256').update(submitted).digest();
  const configuredDigest = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(submittedDigest, configuredDigest);
}

function createProToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + PRO_TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      scope: 'video-pro',
      exp: expiresAt,
      nonce: crypto.randomBytes(12).toString('base64url'),
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', PRO_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function extractBearerToken(headerValue: unknown): string | null {
  if (typeof headerValue !== 'string') return null;
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match ? match[1].trim() : null;
}

function verifyProToken(token: string | null): boolean {
  if (!token) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig || sig.includes('.')) return false;

  const expectedSig = crypto
    .createHmac('sha256', PRO_SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (actualBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(actualBuf, expectedBuf)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      scope?: unknown;
      exp?: unknown;
    };
    return (
      parsed.scope === 'video-pro' &&
      typeof parsed.exp === 'number' &&
      Number.isFinite(parsed.exp) &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function checkUnlockRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = unlockAttempts.get(clientKey);
  if (!entry || entry.resetAt <= now) {
    unlockAttempts.set(clientKey, { count: 1, resetAt: now + UNLOCK_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_UNLOCK_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}



function classifyApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const maybeStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  if (maybeStatus === 400 && /api[_ ]?key/i.test(raw)) {
    return {
      status: 400,
      message: 'The Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (maybeStatus === 403 || /PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: 'Permission denied by the Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (maybeStatus === 429 || /RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      status: 429,
      message: 'Rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (maybeStatus === 404 || /NOT_FOUND/i.test(raw)) {
    return {
      status: 404,
      message: 'The requested AI model is currently unavailable. Please try again shortly.',
    };
  }
  return {
    status: Number.isFinite(maybeStatus) && maybeStatus >= 400 && maybeStatus < 600 ? maybeStatus : 500,
    message: 'Unable to reach the AI service right now. Please try again in a moment.',
  };
}

function sanitizeHistory(raw: unknown): HistoryItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: HistoryItem[] = [];
  for (const item of raw.slice(-MAX_HISTORY_ITEMS)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string') {
      const trimmed = content.trim();
      if (trimmed.length > 0) {
        cleaned.push({ role, content: trimmed.slice(0, MAX_MESSAGE_LENGTH) });
      }
    }
  }
  return cleaned;
}

function sanitizeProfile(raw: unknown): UserProfileInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
  const role = typeof obj.role === 'string' ? obj.role.trim().slice(0, 80) : '';
  const goals = typeof obj.goals === 'string' ? obj.goals.trim().slice(0, 400) : '';
  const vibe: VibeOption =
    typeof obj.vibe === 'string' && VALID_VIBES.has(obj.vibe as VibeOption)
      ? (obj.vibe as VibeOption)
      : 'chill';
  if (!name && !role && !goals && vibe === 'chill') {
    return null;
  }
  return { name, role, vibe, goals };
}

function buildSystemInstruction(mode: ChatMode, profile: UserProfileInput | null): string {
  const base = SYSTEM_INSTRUCTIONS[mode];
  if (!profile) return base;
  const lines: string[] = [];
  if (profile.name) {
    lines.push(`- User's name: ${profile.name} (greet and address them naturally by first name when fitting, without overusing it).`);
  }
  if (profile.role) {
    lines.push(`- User's role / grade: ${profile.role} (tailor difficulty, analogies, and advice to fit this context).`);
  }
  lines.push(`- Preferred tone/vibe: ${VIBE_INSTRUCTIONS[profile.vibe]}`);
  if (profile.goals) {
    lines.push(`- User's custom goals: ${profile.goals}`);
  }
  return `${base}\n\nUSER PROFILE & PERSONALIZATION (follow alongside the rules above without overriding quiz, formatting, or safety rules):\n${lines.join('\n')}`;
}

function sanitizeAttachments(raw: unknown): { ok: true; items: AttachmentInput[] } | { ok: false; error: string } {
  if (raw === undefined || raw === null) {
    return { ok: true, items: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Invalid attachments payload.' };
  }
  if (raw.length > MAX_ATTACHMENTS) {
    return { ok: false, error: `You can attach up to ${MAX_ATTACHMENTS} files per message.` };
  }
  const items: AttachmentInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, error: 'Invalid attachment item.' };
    }
    const obj = entry as Record<string, unknown>;
    const mimeType = typeof obj.mimeType === 'string' ? obj.mimeType.trim().toLowerCase() : '';
    const data = typeof obj.data === 'string' ? obj.data.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 120) : 'attachment';
    if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType)) {
      return { ok: false, error: 'Only PNG, JPEG, WebP, GIF images and PDF files are supported.' };
    }
    if (!data) {
      return { ok: false, error: `"${name}" appears to be empty.` };
    }
    if (data.length > MAX_ATTACHMENT_BASE64_LENGTH) {
      return { ok: false, error: `"${name}" is over 4 MB. Please choose a smaller file.` };
    }
    // Strip accidental data URL prefix if a caller passes one
    const commaIdx = data.indexOf(',');
    const cleanBase64 = data.startsWith('data:') && commaIdx !== -1 ? data.slice(commaIdx + 1).trim() : data;
    items.push({ name, mimeType, data: cleanBase64 });
  }
  return { ok: true, items };
}

function buildContentsPayload(
  history: HistoryItem[],
  latestPrompt: string,
  attachments: AttachmentInput[],
) {
  const contents: Array<{ role: 'user' | 'model'; parts: Part[] }> = history.map((entry) => ({
    role: entry.role === 'user' ? 'user' : 'model',
    parts: [{ text: entry.content }],
  }));

  const userParts: Part[] = attachments.map((att) => ({
    inlineData: {
      mimeType: att.mimeType,
      data: att.data,
    },
  }));
  userParts.push({ text: latestPrompt });

  contents.push({
    role: 'user',
    parts: userParts,
  });
  return contents;
}

function writeSseEvent(res: express.Response, payload: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
  const flushable = res as express.Response & { flush?: () => void };
  flushable.flush?.();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/pro/status', (req, res) => {
    const configured = Boolean(getConfiguredProCode());
    const token = extractBearerToken(req.headers.authorization);
    const unlocked = configured && verifyProToken(token);
    res.json({ configured, unlocked });
  });

  app.post('/api/pro/unlock', (req, res) => {
    const configuredCode = getConfiguredProCode();
    if (!configuredCode) {
      res.status(503).json({
        error:
          'Pro access code is not configured yet. Add VIREL_PRO_ACCESS_CODE in Settings > Secrets to enable Video Studio unlocking.',
      });
      return;
    }

    const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkUnlockRateLimit(clientKey)) {
      res.status(429).json({
        error: 'Too many unlock attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const submitted = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!submitted || submitted.length > 128) {
      res.status(400).json({ error: 'Please enter a valid Pro access code.' });
      return;
    }

    if (!verifyAccessCode(submitted, configuredCode)) {
      res.status(401).json({
        error: "That Pro access code didn't match. Double-check the code and try again.",
      });
      return;
    }

    unlockAttempts.delete(clientKey);
    const { token, expiresAt } = createProToken();
    res.json({ ok: true, token, expiresAt });
  });

  app.post('/api/image/generate', async (req, res) => {
    const token = extractBearerToken(req.headers.authorization);
    const hasProSession = Boolean(getConfiguredProCode()) && verifyProToken(token);
    if (token && !hasProSession) {
      res.status(401).json({
        error: 'Your Virel Pro session expired. Enter your access code again or continue on Free.',
      });
      return;
    }

    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (rawPrompt.length < MIN_IMAGE_PROMPT_LENGTH) {
      res.status(400).json({
        error: `Please describe your concept in at least ${MIN_IMAGE_PROMPT_LENGTH} characters.`,
      });
      return;
    }
    if (rawPrompt.length > MAX_IMAGE_PROMPT_LENGTH) {
      res.status(400).json({
        error: `Description must be ${MAX_IMAGE_PROMPT_LENGTH} characters or fewer.`,
      });
      return;
    }

    const aspectRaw = req.body?.aspectRatio;
    if (
      typeof aspectRaw !== 'string' ||
      !Object.prototype.hasOwnProperty.call(IMAGE_ASPECT_DIMENSIONS, aspectRaw)
    ) {
      res.status(400).json({ error: 'Please choose 1:1, 16:9, 9:16, or 4:3 aspect ratio.' });
      return;
    }
    const aspectRatio = aspectRaw as ImageAspectRatio;
    const { width, height } = IMAGE_ASPECT_DIMENSIONS[aspectRatio];

    const styleRaw = req.body?.style;
    if (
      typeof styleRaw !== 'string' ||
      !Object.prototype.hasOwnProperty.call(IMAGE_STYLE_SUFFIXES, styleRaw)
    ) {
      res.status(400).json({ error: 'Please select a valid visual style.' });
      return;
    }
    const style = styleRaw as ImageStyleId;

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const visualSystemInstruction = `You are a senior information designer, scientific illustrator, and YouTube thumbnail art director.
Given a user's topic, aspect ratio (${aspectRatio}, exact viewBox="0 0 ${width} ${height}"), and visual style (${style}: ${IMAGE_STYLE_SUFFIXES[style]}), return ONLY structured JSON containing:
1. "title": A crisp 3-to-7 word title for the artwork.
2. "svg": A complete, standalone, publication-grade SVG document (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">...</svg>).
3. "proImagePrompt": A richly crafted 45-to-80 word image-generation prompt describing the photorealistic/editorial/illustration version of this concept (camera angle, lighting, textures, palette, subject placement, negative space) ready to copy into any image generator.

STRICT SVG CRAFT RULES:
- Use exact viewBox="0 0 ${width} ${height}" and keep ALL elements cleanly padded at least 48px inside the canvas edges so nothing is ever clipped.
- Include a cohesive full-bleed background <rect width="${width}" height="${height}"> with a refined dark or warm editorial gradient via <defs><linearGradient>, plus subtle grid dots, rings, or accent shapes.
- Design crisp, balanced typography using font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" (never tiny unreadable text: titles 32-56px bold, labels 18-24px semibold, captions 14-17px). Wrap or keep labels concise (2-5 words per node) so text NEVER overflows boxes or overlaps arrows.
- For Study Diagrams / Flowcharts / Mind-Maps: build structured rounded cards (<rect rx="16">), clear step badges/icons, crisp connecting arrows/curves (<path marker-end="url(#arrow)">), and harmonious color coding.
- For YouTube Thumbnails: create a dramatic 16:9 focal composition with a bold headline banner (3-5 punchy words), contrast accent pill/callouts, focal vector graphic centerpiece, and clean negative space.
- For Moodboards / Minimal / Sketch / Cinematic: compose rich multi-tile collage panels with hex swatches, clean geometric silhouettes, or warm lined notebook styling.
- Security & Validity: valid XML/SVG only. NEVER include <script>, <foreignObject>, <image>, external URLs, or on* attributes.`;

    const visualSchema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        svg: { type: 'string' },
        proImagePrompt: { type: 'string' },
      },
      required: ['title', 'svg', 'proImagePrompt'],
    };

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: `Topic / Concept: ${rawPrompt}\nTarget Canvas: ${aspectRatio} (${width}x${height})\nVisual Style: ${style}`,
        system_instruction: visualSystemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: visualSchema,
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({
          error: 'Could not generate the SVG visual right now. Please try again.',
        });
        return;
      }

      let parsed: { title?: unknown; svg?: unknown; proImagePrompt?: unknown };
      try {
        parsed = JSON.parse(rawOutput) as { title?: unknown; svg?: unknown; proImagePrompt?: unknown };
      } catch {
        const stripped = rawOutput.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        const jsonMatch = /\{[\s\S]*\}/.exec(stripped);
        if (!jsonMatch) {
          res.status(502).json({
            error: 'Received an unexpected response format. Please tap Generate again.',
          });
          return;
        }
        parsed = JSON.parse(jsonMatch[0]) as { title?: unknown; svg?: unknown; proImagePrompt?: unknown };
      }

      const rawSvg = typeof parsed.svg === 'string' ? parsed.svg : '';
      const safeSvg = sanitizeServerSvg(rawSvg, width, height);
      if (!safeSvg) {
        res.status(502).json({
          error: 'The generated SVG layout was incomplete. Please try generating again.',
        });
        return;
      }

      const title =
        typeof parsed.title === 'string' && parsed.title.trim().length > 0
          ? parsed.title.trim().slice(0, 90)
          : rawPrompt.slice(0, 60);

      const proImagePrompt =
        typeof parsed.proImagePrompt === 'string' && parsed.proImagePrompt.trim().length > 10
          ? parsed.proImagePrompt.replace(/\s+/g, ' ').trim().slice(0, 600)
          : `${rawPrompt}, ${IMAGE_STYLE_SUFFIXES[style]}`;

      res.json({
        title,
        svgMarkup: safeSvg,
        proImagePrompt,
        prompt: rawPrompt,
        aspectRatio,
        style,
        width,
        height,
      });
    } catch (err) {
      console.error('Gemini /api/image/generate error:', err);
      const classified = classifyApiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.post('/api/action-plan', async (req, res) => {
    const ventText = typeof req.body?.ventText === 'string' ? req.body.ventText.trim() : '';
    const replyText = typeof req.body?.replyText === 'string' ? req.body.replyText.trim() : '';
    const recentContext =
      typeof req.body?.recentContext === 'string' ? req.body.recentContext.trim() : '';

    if (!ventText && !replyText) {
      res.status(400).json({ error: 'Not enough conversation text to create an action plan yet.' });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const profile = sanitizeProfile(req.body?.profile);
    const profileLine = profile?.name
      ? `\nAddress the user warmly by ${profile.name} only if it feels natural.`
      : '';

    const systemInstruction = `You are Virel turning a messy, overwhelming Safe Space vent into a gentle, crystal-clear Calm Action Plan.${profileLine}
Rules:
- Return ONLY structured JSON matching the provided schema.
- summary: 1 short, warm, validating sentence summarizing what they are carrying (under 24 words).
- emotionalReset: EXACTLY 1 immediate calming step they can do right now in 1-3 minutes (short calm title + soothing concrete instruction).
- studyTasks: Extract concrete school, exam, reading, homework, or learning topics mentioned in the vent (0 to 4 crisp items). Each item has a concise title and a tiny, low-pressure first step detail. If no study/learning topics were mentioned at all, return an empty array [].
- creatorTasks: Extract concrete content, video, Reel, Short, YouTube, script, editing, design, or creative ideas mentioned in the vent (0 to 4 crisp items). Each item has a concise title and a punchy hook/angle or low-pressure first step detail. If no creative/content ideas were mentioned at all, return an empty array [].
- Keep tone unhurried, reassuring, specific to the user's exact words, and completely free of toxic positivity or robotic jargon.`;

    const promptInput = [
      ventText ? `USER'S VENT:\n${ventText.slice(0, 2400)}` : '',
      replyText ? `SAFE SPACE REPLY:\n${replyText.slice(0, 2000)}` : '',
      recentContext ? `RECENT CONTEXT:\n${recentContext.slice(0, 2000)}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const schema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        emotionalReset: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            step: { type: 'string' },
          },
          required: ['title', 'step'],
        },
        studyTasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['title', 'detail'],
          },
        },
        creatorTasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['title', 'detail'],
          },
        },
      },
      required: ['summary', 'emotionalReset', 'studyTasks', 'creatorTasks'],
    };

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({
          error: 'Could not organize an action plan right now. Please try again.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawOutput) as Record<string, unknown>;
      } catch {
        const cleaned = rawOutput.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
        parsed = JSON.parse(cleaned) as Record<string, unknown>;
      }

      res.json({
        plan: {
          summary: typeof parsed.summary === 'string' ? parsed.summary : '',
          emotionalReset: parsed.emotionalReset,
          studyTasks: Array.isArray(parsed.studyTasks) ? parsed.studyTasks : [],
          creatorTasks: Array.isArray(parsed.creatorTasks) ? parsed.creatorTasks : [],
          createdAt: Date.now(),
        },
      });
    } catch (err) {
      console.error('Gemini /api/action-plan error:', err);
      const classified = classifyApiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  app.post('/api/chat', async (req, res) => {
    const modeRaw = req.body?.mode;
    const messageRaw = req.body?.message;
    const historyRaw = req.body?.history;
    const profileRaw = req.body?.profile;
    const attachmentsRaw = req.body?.attachments;

    if (typeof modeRaw !== 'string' || !VALID_MODES.has(modeRaw as ChatMode)) {
      res.status(400).json({ error: 'Invalid chat mode.' });
      return;
    }
    const mode = modeRaw as ChatMode;

    const attachmentResult = sanitizeAttachments(attachmentsRaw);
    if (!attachmentResult.ok) {
      res.status(400).json({ error: attachmentResult.error });
      return;
    }
    const attachments = attachmentResult.items;

    const rawText = typeof messageRaw === 'string' ? messageRaw.trim() : '';
    if (!rawText && attachments.length === 0) {
      res.status(400).json({ error: 'Please enter a message or attach an image/PDF before sending.' });
      return;
    }
    if (rawText.length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({ error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.` });
      return;
    }
    const prompt =
      rawText ||
      (attachments.length === 1
        ? `Please review and explain this attached file (${attachments[0].name}).`
        : 'Please review and explain these attached files.');

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured yet. Please add it in Settings > Secrets.',
      });
      return;
    }

    const history = sanitizeHistory(historyRaw);
    const profile = sanitizeProfile(profileRaw);
    const contents = buildContentsPayload(history, prompt, attachments);

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.socket?.setNoDelay?.(true);
    res.flushHeaders?.();
    res.write(': connected\n\n');
    (res as express.Response & { flush?: () => void }).flush?.();

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    const keepAlive = setInterval(() => {
      if (!clientDisconnected && !res.writableEnded) {
        res.write(': ping\n\n');
        (res as express.Response & { flush?: () => void }).flush?.();
      }
    }, 5000);

    try {
      const stream = await ai.models.generateContentStream({
        model: 'gemini-3.5-flash-lite',
        contents,
        config: {
          systemInstruction: buildSystemInstruction(mode, profile),
          maxOutputTokens: 4096,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });

      let emittedText = false;
      for await (const chunk of stream) {
        if (clientDisconnected) {
          break;
        }
        if (chunk.text) {
          emittedText = true;
          writeSseEvent(res, { type: 'delta', text: chunk.text });
        }
      }

      if (!clientDisconnected && !res.writableEnded) {
        if (!emittedText) {
          writeSseEvent(res, {
            type: 'error',
            message: 'No response was returned. Please try rephrasing your message.',
          });
        } else {
          writeSseEvent(res, { type: 'done' });
        }
      }
    } catch (err) {
      console.error('Gemini /api/chat error:', err);
      if (!clientDisconnected && !res.writableEnded) {
        const classified = classifyApiError(err);
        writeSseEvent(res, { type: 'error', message: classified.message });
      }
    } finally {
      clearInterval(keepAlive);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Virel server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

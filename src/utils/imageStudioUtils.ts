export type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3';

export type ImageStyleId =
  | 'diagram'
  | 'thumbnail'
  | 'moodboard'
  | 'minimal'
  | 'cinematic'
  | 'sketch';

export interface ImageAspectOption {
  id: ImageAspectRatio;
  label: string;
  subtitle: string;
  width: number;
  height: number;
}

export interface ImageStyleOption {
  id: ImageStyleId;
  label: string;
  shortDesc: string;
  promptSuffix: string;
}

export interface GeneratedVisualItem {
  id: string;
  title: string;
  svgMarkup: string;
  proImagePrompt: string;
  prompt: string;
  aspectRatio: ImageAspectRatio;
  style: ImageStyleId;
  width: number;
  height: number;
  createdAt: number;
}

export const MIN_IMAGE_PROMPT_LENGTH = 8;
export const MAX_IMAGE_PROMPT_LENGTH = 600;

export const IMAGE_ASPECT_RATIOS: ImageAspectOption[] = [
  {
    id: '1:1',
    label: '1:1 Square',
    subtitle: 'Mind-Maps & Moodboards',
    width: 1024,
    height: 1024,
  },
  {
    id: '16:9',
    label: '16:9 Wide',
    subtitle: 'YouTube Thumbnails',
    width: 1280,
    height: 720,
  },
  {
    id: '9:16',
    label: '9:16 Vertical',
    subtitle: 'Reels & Story Layouts',
    width: 720,
    height: 1280,
  },
  {
    id: '4:3',
    label: '4:3 Classic',
    subtitle: 'Flowcharts & Study Slides',
    width: 1024,
    height: 768,
  },
];

export const IMAGE_STYLES: ImageStyleOption[] = [
  {
    id: 'diagram',
    label: 'Study Diagram',
    shortDesc: 'Flowcharts, mind-maps & clear labeled nodes',
    promptSuffix:
      'clean educational SVG flowchart and concept diagram, structured node cards, directional curved arrows, clear visual hierarchy, calm slate and emerald-teal palette',
  },
  {
    id: 'thumbnail',
    label: 'YT Thumbnail',
    shortDesc: 'High-contrast focal layout & bold hook framing',
    promptSuffix:
      'high-impact YouTube thumbnail layout with strong focal badge/typography zone, asymmetric framing, vibrant contrast accents, dynamic geometric backdrop',
  },
  {
    id: 'moodboard',
    label: 'Moodboard',
    shortDesc: 'Curated collage tiles & harmonious palette swatches',
    promptSuffix:
      'curated editorial moodboard grid with balanced collage panels, labeled color palette swatches, refined serif/sans typographic specimen, warm minimalist framing',
  },
  {
    id: 'minimal',
    label: 'Minimal Vector',
    shortDesc: 'Crisp geometric shapes, airy editorial balance',
    promptSuffix:
      'minimalist modern geometric vector poster composition, smooth gradient shapes, crisp alignment, generous breathing room, gallery-grade calm palette',
  },
  {
    id: 'cinematic',
    label: 'Cinematic Frame',
    shortDesc: 'Layered depth, dramatic lighting silhouettes',
    promptSuffix:
      'editorial widescreen architectural/scene vector illustration with layered atmospheric depth, warm amber rim lighting, subtle horizon glow, deep slate framing',
  },
  {
    id: 'sketch',
    label: 'Notebook Sketch',
    shortDesc: 'Warm cream study card & hand-crafted ink lines',
    promptSuffix:
      'clean warm ivory notebook study page diagram with fine ink borders, subtle ruled/dot accents, calm sage highlight boxes, clear visual annotations',
  },
];

export const SAMPLE_IMAGE_PROMPTS: Array<{
  label: string;
  aspectRatio: ImageAspectRatio;
  style: ImageStyleId;
  prompt: string;
}> = [
  {
    label: 'Photosynthesis Flowchart',
    aspectRatio: '4:3',
    style: 'diagram',
    prompt:
      'Clear science flowchart showing how sunlight, water, and CO2 enter a leaf chloroplast to produce glucose and oxygen across Light Reactions and the Calvin Cycle.',
  },
  {
    label: 'Deep Focus Thumbnail',
    aspectRatio: '16:9',
    style: 'thumbnail',
    prompt:
      'Bold YouTube thumbnail layout titled "HOW TO STUDY 4 HOURS IN DEEP FOCUS" with a dramatic desk clock illustration on the right and glowing time-block badge.',
  },
  {
    label: 'Memory Mind-Map',
    aspectRatio: '1:1',
    style: 'diagram',
    prompt:
      'Study mind-map centered on Active Recall branching into 4 methods: Flashcards, Feynman Technique, Spaced Repetition, and Practice Testing.',
  },
  {
    label: 'Habit Loop Sketch',
    aspectRatio: '1:1',
    style: 'sketch',
    prompt:
      'Circular 4-stage Habit Loop study diagram showing Cue, Craving, Response, and Reward connected by smooth curved arrows with brief examples.',
  },
];

const STYLE_MAP = new Map<ImageStyleId, ImageStyleOption>(
  IMAGE_STYLES.map((style) => [style.id, style]),
);

const ASPECT_MAP = new Map<ImageAspectRatio, ImageAspectOption>(
  IMAGE_ASPECT_RATIOS.map((ratio) => [ratio.id, ratio]),
);

export function isValidImageAspectRatio(value: unknown): value is ImageAspectRatio {
  return typeof value === 'string' && ASPECT_MAP.has(value as ImageAspectRatio);
}

export function isValidImageStyle(value: unknown): value is ImageStyleId {
  return typeof value === 'string' && STYLE_MAP.has(value as ImageStyleId);
}

export function getImageAspectOption(ratio: ImageAspectRatio): ImageAspectOption {
  return ASPECT_MAP.get(ratio) ?? IMAGE_ASPECT_RATIOS[0];
}

export function getImageStyleOption(id: ImageStyleId): ImageStyleOption {
  return STYLE_MAP.get(id) ?? IMAGE_STYLES[0];
}

export function validateImagePrompt(raw: string): { valid: boolean; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Describe the diagram or thumbnail concept first.' };
  }
  if (trimmed.length < MIN_IMAGE_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `Add a bit more detail (at least ${MIN_IMAGE_PROMPT_LENGTH} characters).`,
    };
  }
  if (trimmed.length > MAX_IMAGE_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `Keep your description under ${MAX_IMAGE_PROMPT_LENGTH} characters.`,
    };
  }
  return { valid: true };
}

export function buildStyledImagePrompt(prompt: string, styleId: ImageStyleId): string {
  const cleaned = prompt.trim();
  const style = getImageStyleOption(styleId);
  if (!cleaned) return '';
  return `${cleaned}. Visual style: ${style.promptSuffix}.`;
}

/**
 * Sanitizes model-generated SVG markup so it is safe for inline DOM rendering
 * and PNG/SVG export, removing scripts, event handlers, foreignObject, and external URLs.
 */
export function sanitizeSvgMarkup(
  rawSvg: string,
  width: number = 1024,
  height: number = 1024,
): string | null {
  if (typeof rawSvg !== 'string') return null;
  let cleaned = rawSvg
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  const svgMatch = /<svg\b[^>]*>[\s\S]*<\/svg>/i.exec(cleaned);
  if (!svgMatch) return null;
  cleaned = svgMatch[0];

  // Strip dangerous or external-loading elements
  cleaned = cleaned
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject\b[^>]*\/>/gi, '')
    .replace(/<(iframe|object|embed|audio|video|link|meta|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|audio|video|link|meta|base)\b[^>]*\/>/gi, '')
    .replace(/<image\b[^>]*>/gi, '')
    .replace(/<\/image>/gi, '');

  // Strip inline event handlers (on*="...", on*='...') and javascript:/data:/external hrefs
  cleaned = cleaned
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /\s+(?:xlink:)?href\s*=\s*(?:"(?!(?:#))[^"]*"|'(?!(?:#))[^']*')/gi,
      '',
    )
    .replace(/\s+src\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/url\(\s*['"]?\s*(?:https?:|javascript:|data:)[^)]*\)/gi, 'none')
    .replace(/@import\b[^;]+;?/gi, '');

  // Normalize root <svg> attributes for clean scaling & standalone export
  const openTagMatch = /^<svg\b([^>]*)>/i.exec(cleaned);
  if (!openTagMatch) return null;

  let attrs = openTagMatch[1]
    .replace(/\s+width\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/\s+height\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/\s+preserveAspectRatio\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');

  if (!/\bxmlns\s*=/i.test(attrs)) {
    attrs += ' xmlns="http://www.w3.org/2000/svg"';
  }
  if (!/\bviewBox\s*=/i.test(attrs)) {
    attrs += ` viewBox="0 0 ${width} ${height}"`;
  }
  attrs += ' preserveAspectRatio="xMidYMid meet"';

  return `<svg${attrs}>${cleaned.slice(openTagMatch[0].length)}`;
}

export function prepareSvgWithDimensions(
  svgMarkup: string,
  width: number,
  height: number,
): string {
  return svgMarkup.replace(
    /^<svg\b([^>]*)>/i,
    (_m, attrs: string) => {
      const stripped = attrs
        .replace(/\s+width\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
        .replace(/\s+height\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
      return `<svg${stripped} width="${width}" height="${height}">`;
    },
  );
}

export function buildDownloadSlug(titleOrPrompt: string): string {
  return (
    titleOrPrompt
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42) || 'virel-visual'
  );
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

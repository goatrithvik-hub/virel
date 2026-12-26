import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  Download,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Palette,
  RotateCcw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  IMAGE_ASPECT_RATIOS,
  IMAGE_STYLES,
  MAX_IMAGE_PROMPT_LENGTH,
  SAMPLE_IMAGE_PROMPTS,
  buildDownloadSlug,
  formatElapsedSeconds,
  getImageAspectOption,
  getImageStyleOption,
  prepareSvgWithDimensions,
  sanitizeSvgMarkup,
  validateImagePrompt,
  type GeneratedVisualItem,
  type ImageAspectRatio,
  type ImageStyleId,
} from '../utils/imageStudioUtils';
import { getModeCssVars } from '../utils/themeUtils';
import { DAILY_FREE_LIMIT, formatFreeLimitLabel } from '../utils/usageLimitUtils';

interface ImageStudioViewProps {
  proToken: string | null;
  proConfigured: boolean | null;
  freeRemaining: number;
  onConsumeDailyQuota: () => boolean;
  onUnlocked: (token: string) => void;
  onLock: () => void;
  onOpenUpgradeModal: () => void;
}

const PREVIEW_ASPECT_CLASSES: Record<ImageAspectRatio, string> = {
  '1:1': 'aspect-square max-w-[400px]',
  '16:9': 'aspect-video w-full',
  '9:16': 'aspect-[9/16] max-w-[270px]',
  '4:3': 'aspect-[4/3] max-w-[460px]',
};

export function ImageStudioView({
  proToken,
  proConfigured,
  freeRemaining,
  onConsumeDailyQuota,
  onUnlocked,
  onLock,
  onOpenUpgradeModal,
}: ImageStudioViewProps) {
  const proVars = getModeCssVars('image');
  const isUnlocked = Boolean(proToken);
  const isLimitReached = !isUnlocked && freeRemaining <= 0;

  const [accessCode, setAccessCode] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('4:3');
  const [styleId, setStyleId] = useState<ImageStyleId>('diagram');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [activeVisual, setActiveVisual] = useState<GeneratedVisualItem | null>(null);
  const [sessionVisuals, setSessionVisuals] = useState<GeneratedVisualItem[]>([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const codeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setUnlockError('Enter your Virel Pro access code to unlock generation.');
      return;
    }

    setIsUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch('/api/pro/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setUnlockError(
          data.error || "That Pro access code didn't match. Please try again.",
        );
        return;
      }
      setAccessCode('');
      setGenerateError(null);
      onUnlocked(data.token);
    } catch {
      setUnlockError('Could not reach the server to verify your code. Please try again.');
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleGenerate = async () => {
    if (isLimitReached) {
      onOpenUpgradeModal();
      return;
    }

    const check = validateImagePrompt(prompt);
    if (!check.valid) {
      setGenerateError(check.error || 'Please describe the diagram or thumbnail concept first.');
      return;
    }

    if (!onConsumeDailyQuota()) {
      onOpenUpgradeModal();
      return;
    }

    setGenerateError(null);
    setIsGenerating(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (proToken) {
        headers.Authorization = `Bearer ${proToken}`;
      }

      const res = await fetch('/api/image/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: prompt.trim(),
          aspectRatio,
          style: styleId,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        title?: string;
        svgMarkup?: string;
        proImagePrompt?: string;
        prompt?: string;
        aspectRatio?: ImageAspectRatio;
        style?: ImageStyleId;
        width?: number;
        height?: number;
        error?: string;
      };

      if (res.status === 401) {
        onLock();
        setUnlockError(data.error || 'Your Pro session expired. Enter the code again.');
        return;
      }

      if (!res.ok || !data.svgMarkup) {
        setGenerateError(
          data.error || 'Could not generate the SVG layout right now. Please try again.',
        );
        return;
      }

      const resolvedRatio = data.aspectRatio || aspectRatio;
      const ratioDims = getImageAspectOption(resolvedRatio);
      const width = data.width || ratioDims.width;
      const height = data.height || ratioDims.height;
      const cleanSvg = sanitizeSvgMarkup(data.svgMarkup, width, height);

      if (!cleanSvg) {
        setGenerateError('The generated SVG layout could not be parsed cleanly. Please try again.');
        return;
      }

      const item: GeneratedVisualItem = {
        id: `visual-${Date.now()}`,
        title: (data.title || prompt.trim()).slice(0, 80),
        svgMarkup: cleanSvg,
        proImagePrompt: data.proImagePrompt || prompt.trim(),
        prompt: data.prompt || prompt.trim(),
        aspectRatio: resolvedRatio,
        style: data.style || styleId,
        width,
        height,
        createdAt: Date.now(),
      };

      setActiveVisual(item);
      setSessionVisuals((prev) => [item, ...prev].slice(0, 8));
    } catch {
      setGenerateError(
        'Connection interrupted while generating your SVG visual. Please try again.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  };

  const handleDownloadSvg = (item: GeneratedVisualItem) => {
    const slug = buildDownloadSlug(item.title || item.prompt);
    const svgWithDims = prepareSvgWithDimensions(item.svgMarkup, item.width, item.height);
    const blob = new Blob([svgWithDims], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${slug}.svg`);
  };

  const handleDownloadPng = async (item: GeneratedVisualItem) => {
    if (isDownloadingPng) return;
    setIsDownloadingPng(true);
    setGenerateError(null);

    const slug = buildDownloadSlug(item.title || item.prompt);
    const svgWithDims = prepareSvgWithDimensions(item.svgMarkup, item.width, item.height);
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgWithDims)}`;

    try {
      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = item.width;
            canvas.height = item.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas context unavailable'));
              return;
            }
            ctx.drawImage(img, 0, 0, item.width, item.height);
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  resolve(blob);
                } else {
                  reject(new Error('PNG conversion failed'));
                }
              },
              'image/png',
            );
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error('Could not rasterize SVG'));
        img.src = svgDataUrl;
      });

      triggerBlobDownload(pngBlob, `${slug}.png`);
    } catch {
      setGenerateError('Could not export PNG in this browser — use Download SVG right beside it.');
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleCopyPrompt = async (text: string) => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        copied = document.execCommand('copy');
        helper.remove();
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    }
  };

  const selectedStyle = getImageStyleOption(styleId);
  const currentRatio = activeVisual ? activeVisual.aspectRatio : aspectRatio;
  const previewAspectClass = PREVIEW_ASPECT_CLASSES[currentRatio];

  return (
    <div className="flex-1 overflow-y-auto calm-scroll">
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 animate-soft-rise">
        {/* Studio Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-ink inline-flex items-center gap-2">
                <Palette
                  className="w-6 h-6 shrink-0"
                  style={{ color: proVars.accent }}
                  aria-hidden="true"
                />
                <span>Visual Studio</span>
              </h1>
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-[0.08em] uppercase border"
                style={{
                  backgroundColor: proVars.tintBg,
                  borderColor: proVars.tintBorder,
                  color: proVars.accent,
                }}
              >
                Pro
              </span>
            </div>
            <p className="text-[15px] text-ink-muted max-w-2xl leading-relaxed">
              Create crisp, responsive SVG science flowcharts, study mind-maps, and YouTube
              thumbnail layouts powered by Gemini—plus a tailored Pro Image Prompt underneath.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {isUnlocked ? (
              <div
                className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border text-[13px] font-medium"
                style={{
                  backgroundColor: proVars.tintBg,
                  borderColor: proVars.tintBorder,
                  color: proVars.accent,
                }}
              >
                <Unlock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pro unlocked</span>
                <button
                  type="button"
                  onClick={() => {
                    onLock();
                    setUnlockError(null);
                    setGenerateError(null);
                  }}
                  className="ml-1 pl-2.5 border-l border-current/25 text-ink-secondary hover:text-ink transition-colors"
                >
                  Lock
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenUpgradeModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-[13px] font-medium bg-surface border-line text-ink-secondary hover:text-ink hover:border-line-strong hover:bg-hover transition-colors whitespace-nowrap"
              >
                <Sparkles
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: proVars.accent }}
                  aria-hidden="true"
                />
                <span>Compare Free vs. Pro</span>
              </button>
            )}
          </div>
        </div>

        {/* Virel Pro Upgrade Gate / Banner */}
        {!isUnlocked ? (
          <section
            aria-label="Virel Pro access gate"
            className="rounded-2xl border p-5 sm:p-6 theme-surface"
            style={{
              backgroundColor: proVars.tintBg,
              borderColor: proVars.tintBorder,
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5 max-w-xl">
                <div className="flex items-center gap-2">
                  <KeyRound
                    className="w-4 h-4 shrink-0"
                    style={{ color: proVars.accent }}
                    aria-hidden="true"
                  />
                  <h2 className="text-[16px] font-semibold text-ink">
                    {isLimitReached
                      ? `Daily free limit reached (${DAILY_FREE_LIMIT} / ${DAILY_FREE_LIMIT} used)`
                      : 'Free Plan Active · Unlock ✨ PRO Unlimited'}
                  </h2>
                </div>
                <p className="text-[14px] text-ink-secondary leading-relaxed">
                  {isLimitReached
                    ? `You've used all ${DAILY_FREE_LIMIT} free messages & SVG visuals for today. Wait for midnight reset or enter your Pro Access Code for unlimited generations.`
                    : `Generate crisp SVG diagrams & thumbnail layouts using your shared daily allowance (${formatFreeLimitLabel(freeRemaining)}), or enter your Pro Access Code to remove daily caps.`}
                </p>
                {proConfigured === false ? (
                  <p className="text-[13px] text-ink-muted pt-0.5">
                    Owner note: set{' '}
                    <code className="font-mono text-[12px] px-1 py-0.5 rounded bg-surface border border-line">
                      VIREL_PRO_ACCESS_CODE
                    </code>{' '}
                    in <span className="font-medium text-ink">Settings &gt; Secrets</span>{' '}
                    to enable unlocking.
                  </p>
                ) : (
                  <p className="text-[12.5px] text-ink-muted pt-0.5">
                    Need an access code? Click{' '}
                    <button
                      type="button"
                      onClick={onOpenUpgradeModal}
                      className="font-medium underline underline-offset-2 hover:opacity-80"
                      style={{ color: proVars.accent }}
                    >
                      Compare Free vs. Pro
                    </button>{' '}
                    to unlock via UPI (₹99/month).
                  </p>
                )}
              </div>

              <form
                onSubmit={handleUnlockSubmit}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:min-w-[330px]"
              >
                <label htmlFor="image-studio-pro-code" className="sr-only">
                  Pro Access Code
                </label>
                <input
                  ref={codeInputRef}
                  id="image-studio-pro-code"
                  type="password"
                  value={accessCode}
                  onChange={(e) => {
                    setAccessCode(e.target.value);
                    if (unlockError) setUnlockError(null);
                  }}
                  placeholder="Enter Pro Access Code"
                  autoComplete="off"
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-surface border border-line text-[14px] text-ink placeholder:text-ink-subtle focus:border-line-strong transition-colors"
                />
                <button
                  type="submit"
                  disabled={isUnlocking}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: proVars.button }}
                >
                  <Unlock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isUnlocking ? 'Checking…' : 'Unlock'}</span>
                </button>
              </form>
            </div>

            {unlockError ? (
              <p
                role="alert"
                className="mt-3.5 flex items-start gap-2 text-[13.5px] px-3 py-2 rounded-lg border bg-error-bg border-error-border text-error-ink"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{unlockError}</span>
              </p>
            ) : null}
          </section>
        ) : null}

        {/* Main Studio Two-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-6 space-y-6 rounded-2xl bg-surface border border-line p-5 sm:p-6 theme-surface">
            {/* Prompt Input */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="image-prompt-input"
                  className="text-[14px] font-semibold text-ink"
                >
                  Diagram or Thumbnail Concept
                </label>
                <span className="text-[12px] text-ink-subtle tabular-nums">
                  {prompt.length}/{MAX_IMAGE_PROMPT_LENGTH}
                </span>
              </div>
              <textarea
                id="image-prompt-input"
                rows={4}
                maxLength={MAX_IMAGE_PROMPT_LENGTH}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (generateError) setGenerateError(null);
                }}
                placeholder="Describe a science flowchart, study mind-map, or YouTube thumbnail layout — e.g., Krebs cycle flowchart with 4 clean phases, or a high-contrast 'Stop Procrastinating' thumbnail..."
                className="w-full min-h-[130px] rounded-xl bg-canvas border border-line px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-subtle resize-y focus:border-line-strong transition-colors"
              />

              {/* Sample prompt quick-fills */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[12px] text-ink-muted mr-0.5">Try:</span>
                {SAMPLE_IMAGE_PROMPTS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setPrompt(sample.prompt);
                      setAspectRatio(sample.aspectRatio);
                      setStyleId(sample.style);
                      if (generateError) setGenerateError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-surface-soft border border-line text-[12.5px] font-medium text-ink-secondary hover:text-ink hover:bg-hover transition-colors"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio Selector */}
            <div className="space-y-2.5">
              <div className="text-[14px] font-semibold text-ink">Canvas Ratio</div>
              <div className="grid grid-cols-2 gap-2.5">
                {IMAGE_ASPECT_RATIOS.map((option) => {
                  const selected = aspectRatio === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setAspectRatio(option.id)}
                      aria-pressed={selected}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? 'shadow-xs'
                          : 'bg-canvas border-line hover:border-line-strong hover:bg-hover'
                      }`}
                      style={
                        selected
                          ? {
                              backgroundColor: proVars.tintBg,
                              borderColor: proVars.tintBorder,
                            }
                          : undefined
                      }
                    >
                      <span
                        className="shrink-0 flex items-center justify-center w-8 h-8"
                        aria-hidden="true"
                      >
                        <span
                          className={`block rounded-[3px] border-2 ${
                            option.id === '9:16'
                              ? 'w-4 h-7'
                              : option.id === '16:9'
                                ? 'w-7 h-4'
                                : option.id === '4:3'
                                  ? 'w-6.5 h-5'
                                  : 'w-5.5 h-5.5'
                          }`}
                          style={{
                            borderColor: selected ? proVars.accent : 'var(--v-ink-muted)',
                          }}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink">
                          {option.label}
                        </span>
                        <span className="block text-[12px] text-ink-muted truncate">
                          {option.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Style Selector */}
            <div className="space-y-2.5">
              <div className="text-[14px] font-semibold text-ink">Layout Style</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {IMAGE_STYLES.map((style) => {
                  const selected = styleId === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setStyleId(style.id)}
                      aria-pressed={selected}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? ''
                          : 'bg-canvas border-line hover:border-line-strong hover:bg-hover'
                      }`}
                      style={
                        selected
                          ? {
                              backgroundColor: proVars.tintBg,
                              borderColor: proVars.tintBorder,
                            }
                          : undefined
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-ink">
                          {style.label}
                        </span>
                        {selected ? (
                          <Check
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: proVars.accent }}
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>
                      <p className="text-[12px] text-ink-muted mt-0.5 leading-snug">
                        {style.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Bar */}
            {isLimitReached ? (
              <div
                role="status"
                className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{
                  backgroundColor: proVars.tintBg,
                  borderColor: proVars.tintBorder,
                }}
              >
                <p className="text-[13px] text-ink leading-snug">
                  You&apos;ve reached your {DAILY_FREE_LIMIT} daily free limit across all modes.
                  Resets at midnight!
                </p>
                <button
                  type="button"
                  onClick={onOpenUpgradeModal}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold text-white hover:opacity-92 transition-opacity whitespace-nowrap shrink-0"
                  style={{ backgroundColor: proVars.button }}
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Upgrade to Virel Pro</span>
                </button>
              </div>
            ) : null}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line-subtle">
              <div className="flex items-center flex-wrap gap-2 text-[12.5px] text-ink-muted">
                <span>
                  Style: <span className="text-ink font-medium">{selectedStyle.label}</span> ·{' '}
                  <span className="tabular-nums">{aspectRatio}</span>
                </span>
                {isUnlocked ? (
                  <span
                    data-testid="visual-studio-quota-badge"
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11.5px] font-semibold border whitespace-nowrap"
                    style={{
                      backgroundColor: proVars.tintBg,
                      borderColor: proVars.tintBorder,
                      color: proVars.accent,
                    }}
                  >
                    ✨ PRO Unlimited
                  </span>
                ) : (
                  <button
                    type="button"
                    data-testid="visual-studio-quota-badge"
                    onClick={onOpenUpgradeModal}
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11.5px] font-medium tabular-nums border whitespace-nowrap ${
                      isLimitReached
                        ? 'bg-error-bg border-error-border text-error-ink'
                        : 'bg-surface-soft border-line text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {formatFreeLimitLabel(freeRemaining)}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-[14.5px] font-semibold text-white transition-all hover:opacity-92 disabled:opacity-60 shadow-xs whitespace-nowrap"
                style={{
                  backgroundColor: isLimitReached ? 'var(--v-ink-muted)' : proVars.button,
                }}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Designing SVG {formatElapsedSeconds(elapsedSec)}…</span>
                  </>
                ) : isLimitReached ? (
                  <>
                    <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Upgrade to Virel Pro</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Generate SVG Layout</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Preview / Output Column */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl bg-surface border border-line p-5 sm:p-6 theme-surface space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[14.5px] font-semibold text-ink truncate">
                  {activeVisual ? activeVisual.title : 'SVG Layout Preview'}
                </h2>
                <span className="text-[12px] text-ink-muted tabular-nums shrink-0">
                  {currentRatio} · {getImageAspectOption(currentRatio).width}×
                  {getImageAspectOption(currentRatio).height}
                </span>
              </div>

              {/* Sleek Preview Frame */}
              <div className="flex justify-center">
                {isGenerating ? (
                  <div
                    className={`${previewAspectClass} w-full rounded-xl border flex flex-col items-center justify-center gap-3 p-6 text-center`}
                    style={{
                      backgroundColor: proVars.tintBg,
                      borderColor: proVars.tintBorder,
                    }}
                  >
                    <Loader2
                      className="w-8 h-8 animate-spin"
                      style={{ color: proVars.accent }}
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="text-[14.5px] font-semibold text-ink">
                        Composing crisp SVG layout…
                      </p>
                      <p className="text-[13px] text-ink-muted tabular-nums">
                        Elapsed {formatElapsedSeconds(elapsedSec)}
                      </p>
                    </div>
                  </div>
                ) : activeVisual ? (
                  <div
                    data-testid="svg-preview-frame"
                    className={`${PREVIEW_ASPECT_CLASSES[activeVisual.aspectRatio]} w-full rounded-xl overflow-hidden bg-canvas border border-line shadow-xs flex items-center justify-center`}
                  >
                    <div
                      className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                      dangerouslySetInnerHTML={{ __html: activeVisual.svgMarkup }}
                    />
                  </div>
                ) : (
                  <div
                    className={`${previewAspectClass} w-full rounded-xl border border-dashed border-line-strong bg-canvas flex flex-col items-center justify-center gap-3 p-6 text-center`}
                  >
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center"
                      style={{
                        backgroundColor: proVars.tintBg,
                        color: proVars.accent,
                      }}
                    >
                      <Layers className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-[14px] font-medium text-ink">
                        {selectedStyle.label} SVG Frame
                      </p>
                      <p className="text-[12.5px] text-ink-muted leading-relaxed">
                        Science flowcharts, study mind-maps &amp; YouTube thumbnail layouts
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {generateError ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl border bg-error-bg border-error-border text-error-ink text-[13.5px] leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{generateError}</span>
                </p>
              ) : null}

              {activeVisual ? (
                <div className="space-y-4 pt-1">
                  {/* 1-Click Download PNG / SVG Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div
                      role="group"
                      aria-label="Download PNG / SVG"
                      className="inline-flex items-stretch rounded-xl overflow-hidden border shadow-xs"
                      style={{ borderColor: proVars.tintBorder }}
                    >
                      <button
                        type="button"
                        disabled={isDownloadingPng}
                        onClick={() => handleDownloadPng(activeVisual)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-semibold text-white hover:opacity-92 disabled:opacity-60 transition-opacity whitespace-nowrap"
                        style={{ backgroundColor: proVars.button }}
                      >
                        {isDownloadingPng ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{isDownloadingPng ? 'Exporting PNG…' : 'Download PNG'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadSvg(activeVisual)}
                        className="inline-flex items-center gap-1 px-3 py-2 text-[13px] font-semibold bg-surface-soft text-ink hover:bg-hover transition-colors border-l border-line whitespace-nowrap"
                        title="Download editable vector SVG"
                      >
                        <span>/ SVG</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveVisual(null);
                        setGenerateError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13px] font-medium text-ink-muted hover:text-ink hover:bg-hover transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Clear</span>
                    </button>
                  </div>

                  {/* Copy Pro Image Prompt Box Underneath */}
                  <div className="rounded-xl bg-canvas border border-line p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-ink">
                        Pro Image Prompt
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyPrompt(activeVisual.proImagePrompt)}
                        aria-label={copiedPrompt ? 'Copied Pro Image Prompt' : 'Copy Pro Image Prompt'}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[12px] font-medium transition-all duration-200 whitespace-nowrap"
                        style={
                          copiedPrompt
                            ? {
                                backgroundColor: proVars.tintBg,
                                borderColor: proVars.tintBorder,
                                color: proVars.accent,
                              }
                            : {
                                backgroundColor: 'var(--v-surface)',
                                borderColor: 'var(--v-line)',
                                color: 'var(--v-ink)',
                              }
                        }
                      >
                        {copiedPrompt ? (
                          <Check className="w-3.5 h-3.5 animate-check-pop" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedPrompt ? 'Copied!' : 'Copy Pro Image Prompt'}</span>
                      </button>
                    </div>
                    <p className="text-[13px] text-ink-secondary leading-relaxed">
                      {activeVisual.proImagePrompt}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-[12.5px] text-ink-subtle leading-relaxed text-center">
                  Generates a crisp, scalable SVG layout with 1-click PNG &amp; SVG export plus a
                  ready-to-copy Pro Image Prompt underneath.
                </p>
              )}
            </div>

            {sessionVisuals.length > 1 ? (
              <div className="rounded-2xl bg-surface border border-line p-4 space-y-2.5 theme-surface">
                <h3 className="text-[13px] font-semibold text-ink">
                  This Session ({sessionVisuals.length})
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {sessionVisuals.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setGenerateError(null);
                        setActiveVisual(item);
                      }}
                      title={item.title}
                      className={`aspect-square rounded-lg overflow-hidden border bg-canvas transition-all ${
                        activeVisual?.id === item.id
                          ? 'ring-2 ring-offset-1 ring-offset-surface'
                          : 'border-line opacity-80 hover:opacity-100'
                      }`}
                      style={
                        activeVisual?.id === item.id
                          ? { borderColor: proVars.accent }
                          : undefined
                      }
                    >
                      <div
                        className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                        dangerouslySetInnerHTML={{ __html: item.svgMarkup }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

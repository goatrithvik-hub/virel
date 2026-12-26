import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Crown,
  KeyRound,
  Lock,
  QrCode,
  Sparkles,
  Unlock,
  X,
} from 'lucide-react';
import { getModeCssVars } from '../utils/themeUtils';

interface UpgradeProModalProps {
  open: boolean;
  proToken: string | null;
  proConfigured: boolean | null;
  onUnlocked: (token: string) => void;
  onLock: () => void;
  onClose: () => void;
}

const VIREL_UPI_ID = 'virel.pro@upi';
const CONTACT_HANDLE = '@virel.app';

const FREE_FEATURES = [
  '20 shared messages & visual generations per day (resets at midnight)',
  'Access to Study Helper, Creator Studio, Safe Space & Visual Studio',
  'PDF & image uploads across study & creator chats',
  'Voice-to-text input & Saved Vault',
  'Dark & Warm Light calm themes',
];

const PRO_FEATURES: Array<{ label: string; badge?: string }> = [
  { label: 'Unlimited messages & SVG visuals across all modes (no daily cap)' },
  { label: 'Unlimited PDF & image uploads' },
  { label: 'Full Brain Dump → Calm Action Plan workflow' },
  { label: 'Visual Studio: unlimited SVG Diagrams, Mind-Maps & Thumbnails' },
  { label: 'Teach-Back Mode & Retention Heatmap', badge: 'Soon' },
  { label: 'Early access to Video Generation', badge: 'Soon' },
];

export function UpgradeProModal({
  open,
  proToken,
  proConfigured,
  onUnlocked,
  onLock,
  onClose,
}: UpgradeProModalProps) {
  const proVars = getModeCssVars('image');
  const isUnlocked = Boolean(proToken);

  const [accessCode, setAccessCode] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [qrImageError, setQrImageError] = useState(false);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setUnlockError(null);
      setAccessCode('');
      setCopiedUpi(false);
    }
  }, [open]);

  if (!open) return null;

  const handleCopyUpi = async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(VIREL_UPI_ID);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      try {
        const helper = document.createElement('textarea');
        helper.value = VIREL_UPI_ID;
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
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = accessCode.trim();
    if (!trimmed) {
      setUnlockError('Enter your Virel Pro access code to unlock.');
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
          data.error || "That Pro access code didn't match. Please double-check and try again.",
        );
        return;
      }
      setAccessCode('');
      onUnlocked(data.token);
    } catch {
      setUnlockError('Could not reach the server to verify your code. Please try again.');
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-overlay backdrop-blur-[3px] animate-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-pro-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto calm-scroll rounded-2xl bg-surface border border-line shadow-2xl p-5 sm:p-7 space-y-6 animate-modal-pop theme-surface"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span
                className="inline-flex items-center justify-center w-7 h-7 rounded-lg border shrink-0"
                style={{
                  backgroundColor: proVars.tintBg,
                  borderColor: proVars.tintBorder,
                  color: proVars.accent,
                }}
              >
                <Crown className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2
                id="upgrade-pro-title"
                className="font-display text-[1.4rem] sm:text-[1.6rem] font-medium tracking-[-0.02em] text-ink"
              >
                Upgrade to Virel Pro
              </h2>
            </div>
            <p className="text-[14px] text-ink-muted leading-relaxed">
              Keep Virel calm and free for everyday clarity, or unlock higher limits and
              every creative &amp; study power tool.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Upgrade to Virel Pro modal"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Active Pro status banner */}
        {isUnlocked ? (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5"
            style={{
              backgroundColor: proVars.tintBg,
              borderColor: proVars.tintBorder,
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Unlock
                className="w-4.5 h-4.5 shrink-0"
                style={{ color: proVars.accent }}
                aria-hidden="true"
              />
              <div>
                <p className="text-[14px] font-semibold text-ink">
                  Virel Pro is active on this device
                </p>
                <p className="text-[12.5px] text-ink-secondary">
                  All higher limits and Visual Studio (Pro) are unlocked.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLock}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium bg-surface border border-line text-ink-secondary hover:text-ink hover:bg-hover transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lock session</span>
            </button>
          </div>
        ) : null}

        {/* Free vs Pro Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
          {/* Free Tier */}
          <div className="rounded-2xl bg-canvas border border-line p-5 flex flex-col gap-4 theme-surface">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-ink">Free</h3>
                {!isUnlocked ? (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface border border-line text-ink-muted">
                    Current plan
                  </span>
                ) : null}
              </div>
              <p className="text-[13px] text-ink-muted">
                Calm everyday study, writing &amp; grounding.
              </p>
            </div>

            <ul className="space-y-2.5 flex-1">
              {FREE_FEATURES.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[13.5px] text-ink-secondary leading-snug"
                >
                  <Check
                    className="w-4 h-4 text-ink-muted shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Virel Pro Tier */}
          <div
            className="rounded-2xl border p-5 flex flex-col gap-4 theme-surface"
            style={{
              backgroundColor: proVars.tintBg,
              borderColor: proVars.tintBorder,
            }}
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold text-ink inline-flex items-center gap-1.5">
                  <Sparkles
                    className="w-4 h-4 shrink-0"
                    style={{ color: proVars.accent }}
                    aria-hidden="true"
                  />
                  <span>Virel Pro</span>
                </h3>
                <span
                  className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold tracking-[0.07em] uppercase border"
                  style={{
                    backgroundColor: 'var(--v-surface)',
                    borderColor: proVars.tintBorder,
                    color: proVars.accent,
                  }}
                >
                  {isUnlocked ? 'Unlocked' : '₹99 / month'}
                </span>
              </div>
              <p className="text-[13px] text-ink-secondary">
                Unlimited clarity &amp; full creative studio suite.
              </p>
            </div>

            <ul className="space-y-2.5 flex-1">
              {PRO_FEATURES.map((item) => (
                <li
                  key={item.label}
                  className="flex items-start gap-2.5 text-[13.5px] text-ink leading-snug"
                >
                  <Check
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: proVars.accent }}
                    aria-hidden="true"
                  />
                  <span className="flex-1 min-w-0">
                    {item.label}
                    {item.badge ? (
                      <span
                        className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.05em] border align-middle"
                        style={{
                          borderColor: proVars.tintBorder,
                          color: proVars.accent,
                          backgroundColor: 'var(--v-surface)',
                        }}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Pay via UPI (₹99/month) Checkout Section + Pro Access Code Unlock */}
        {!isUnlocked ? (
          <section
            aria-label="Pay via UPI checkout"
            className="rounded-2xl bg-canvas border border-line p-5 space-y-5 theme-surface"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-[15.5px] font-semibold text-ink">
                  Pay via UPI (₹99/month)
                </h3>
                <p className="text-[13px] text-ink-muted">
                  Instant access code sent right after payment confirmation.
                </p>
              </div>
              <span
                className="inline-flex items-center px-2.5 py-1 rounded-lg text-[12px] font-semibold border"
                style={{
                  backgroundColor: proVars.tintBg,
                  borderColor: proVars.tintBorder,
                  color: proVars.accent,
                }}
              >
                ₹99 / mo
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              {/* UPI QR Code Image or Clean Placeholder */}
              <div className="shrink-0 flex flex-col items-center gap-2">
                {!qrImageError ? (
                  <div className="w-36 h-36 rounded-2xl overflow-hidden bg-white p-2 border border-line shadow-xs flex items-center justify-center">
                    <img
                      src="/upi-qr.png"
                      alt="Virel Pro ₹99/month UPI QR Code"
                      onError={() => setQrImageError(true)}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="w-36 h-36 rounded-2xl border border-dashed border-line-strong bg-surface flex flex-col items-center justify-center gap-2 p-3 text-center"
                    aria-label="UPI QR code placeholder"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: proVars.tintBg,
                        color: proVars.accent,
                      }}
                    >
                      <QrCode className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-[12px] font-semibold text-ink">UPI QR Code</p>
                      <p className="text-[10.5px] text-ink-muted leading-tight">
                        Add <code className="block font-mono whitespace-nowrap">public/upi-qr.png</code>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* UPI ID + 1-Click Copy + 3 Simple Instructions */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface border border-line px-3.5 py-2.5">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted">
                      UPI ID
                    </span>
                    <span className="block font-mono text-[14px] font-medium text-ink truncate">
                      {VIREL_UPI_ID}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    aria-label={copiedUpi ? 'Copied UPI ID' : 'Copy UPI ID'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border transition-all duration-200 whitespace-nowrap shrink-0"
                    style={
                      copiedUpi
                        ? {
                            backgroundColor: proVars.tintBg,
                            borderColor: proVars.tintBorder,
                            color: proVars.accent,
                          }
                        : {
                            backgroundColor: 'var(--v-surface-soft)',
                            borderColor: 'var(--v-line)',
                            color: 'var(--v-ink)',
                          }
                    }
                  >
                    {copiedUpi ? (
                      <Check className="w-3.5 h-3.5 animate-check-pop" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedUpi ? 'Copied!' : 'Copy UPI ID'}</span>
                  </button>
                </div>

                {/* 3 Simple Instructions */}
                <ol className="space-y-2 text-[13px] leading-relaxed text-ink-secondary">
                  <li>
                    <span className="font-semibold text-ink">1.</span> Scan &amp; pay ₹99 via
                    any UPI app (GPay, PhonePe, Paytm)
                  </li>
                  <li>
                    <span className="font-semibold text-ink">2.</span> Send a screenshot of
                    your payment on WhatsApp/Instagram to{' '}
                    <span className="font-medium text-ink">{CONTACT_HANDLE}</span>{' '}
                    <span className="text-ink-muted">([Your Handle/Number])</span>
                  </li>
                  <li>
                    <span className="font-semibold text-ink">3.</span> Enter the Pro Access
                    Code we send you below to unlock instantly!
                  </li>
                </ol>
              </div>
            </div>

            {/* Pro Access Code Input Right Below the 3 Steps */}
            <form
              onSubmit={handleUnlockSubmit}
              className="pt-4 border-t border-line-subtle space-y-3"
            >
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <KeyRound
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: proVars.accent }}
                  aria-hidden="true"
                />
                <label htmlFor="modal-pro-code">Get Pro / Enter Access Code</label>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <input
                  ref={codeInputRef}
                  id="modal-pro-code"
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
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: proVars.button }}
                >
                  <Unlock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isUnlocking ? 'Verifying…' : 'Unlock Virel Pro'}</span>
                </button>
              </div>

              {proConfigured === false ? (
                <p className="text-[12.5px] text-ink-muted">
                  Owner note: configure{' '}
                  <code className="font-mono text-[11.5px] px-1 py-0.5 rounded bg-surface border border-line">
                    VIREL_PRO_ACCESS_CODE
                  </code>{' '}
                  in Settings &gt; Secrets to enable unlocking.
                </p>
              ) : null}

              {unlockError ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 text-[13px] px-3 py-2 rounded-lg border bg-error-bg border-error-border text-error-ink"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{unlockError}</span>
                </p>
              ) : null}
            </form>
          </section>
        ) : null}
      </div>
    </div>
  );
}

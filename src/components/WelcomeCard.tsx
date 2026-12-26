import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, Feather, HeartHandshake, X } from 'lucide-react';
import { MAX_PROFILE_NAME } from '../utils/profileUtils';
import { getModeCssVars } from '../utils/themeUtils';
import { VirelLogo } from './VirelLogo';

interface WelcomeCardProps {
  open: boolean;
  onSaveName: (name: string) => void;
  onDismiss: () => void;
}

const MODE_HIGHLIGHTS = [
  {
    id: 'study' as const,
    title: 'Study Helper',
    desc: 'Clear explanations, clean math, and interactive quizzes.',
    Icon: BookOpen,
  },
  {
    id: 'creator' as const,
    title: 'Creator Studio',
    desc: 'Punchy hooks, 30s scripts, and fresh content ideas.',
    Icon: Feather,
  },
  {
    id: 'safe' as const,
    title: 'Safe Space',
    desc: 'Calm check-ins, warm support, and breathing resets.',
    Icon: HeartHandshake,
  },
];

export function WelcomeCard({ open, onSaveName, onDismiss }: WelcomeCardProps) {
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 140);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onDismiss]);

  if (!open) return null;

  const studyVars = getModeCssVars('study');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().slice(0, MAX_PROFILE_NAME);
    if (cleaned) {
      onSaveName(cleaned);
    } else {
      onDismiss();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[3px] animate-modal-backdrop"
      style={{ backgroundColor: 'var(--v-overlay)' }}
      role="presentation"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-card-title"
        className="w-full max-w-lg rounded-2xl bg-surface border border-line shadow-2xl p-6 sm:p-7 animate-modal-pop theme-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <VirelLogo className="w-9 h-9 shrink-0" />
            <div>
              <h2
                id="welcome-card-title"
                className="font-display text-2xl font-medium tracking-[-0.02em] text-ink"
              >
                Welcome to Virel
              </h2>
              <p className="text-[13.5px] text-ink-muted mt-0.5">
                Your calm AI companion for learning, creating, and recharging.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss welcome card"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-6">
          {MODE_HIGHLIGHTS.map(({ id, title, desc, Icon }) => {
            const vars = getModeCssVars(id);
            return (
              <div
                key={id}
                className="rounded-xl border p-3.5 theme-surface transition-transform duration-200 hover:-translate-y-0.5"
                style={{
                  backgroundColor: vars.tintBg,
                  borderColor: vars.tintBorder,
                }}
              >
                <Icon
                  className="w-4 h-4 mb-2"
                  style={{ color: vars.accent }}
                  aria-hidden="true"
                />
                <p className="text-[13.5px] font-semibold text-ink">{title}</p>
                <p className="text-[12px] text-ink-secondary leading-snug mt-1">
                  {desc}
                </p>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <div>
            <label
              htmlFor="welcome-name-input"
              className="block text-[13px] font-medium text-ink-secondary mb-1.5"
            >
              What should Virel call you?{' '}
              <span className="text-ink-subtle font-normal">(optional)</span>
            </label>
            <input
              ref={inputRef}
              id="welcome-name-input"
              type="text"
              maxLength={MAX_PROFILE_NAME}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your first name"
              autoComplete="given-name"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-soft border border-line text-[14.5px] text-ink placeholder:text-ink-subtle focus:border-line-strong transition-colors"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="text-[13px] font-medium text-ink-muted hover:text-ink transition-colors px-2 py-1.5 rounded-lg"
            >
              Skip for now
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[14px] font-semibold text-[#F5F9F9] hover:brightness-110 transition-all shadow-xs"
              style={{ backgroundColor: studyVars.button }}
            >
              <span>{name.trim() ? 'Get started' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

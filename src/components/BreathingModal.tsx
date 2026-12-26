import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import {
  BREATH_CYCLE_SEC,
  BREATH_TOTAL_CYCLES,
  getBreathPhase,
} from '../utils/chatUtils';
import { getModeCssVars } from '../utils/themeUtils';

interface BreathingModalProps {
  open: boolean;
  onClose: () => void;
}

const TOTAL_DURATION_SEC = BREATH_CYCLE_SEC * BREATH_TOTAL_CYCLES;

export function BreathingModal({ open, onClose }: BreathingModalProps) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!open) {
      setElapsed(0);
      setRunning(true);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !running || elapsed >= TOTAL_DURATION_SEC) return;
    const interval = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.1;
        if (next >= TOTAL_DURATION_SEC) {
          setRunning(false);
          return TOTAL_DURATION_SEC;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [open, running, elapsed]);

  if (!open) return null;

  const isComplete = elapsed >= TOTAL_DURATION_SEC;
  const phase = getBreathPhase(Math.min(elapsed, TOTAL_DURATION_SEC - 0.01));
  const safeVars = getModeCssVars('safe');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[3px] animate-modal-backdrop"
      style={{ backgroundColor: 'var(--v-overlay)' }}
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="breathing-dialog-title"
        className="w-full max-w-sm rounded-2xl bg-surface border border-line shadow-2xl p-6 text-center animate-modal-pop theme-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-2">
          <div className="text-left">
            <h2
              id="breathing-dialog-title"
              className="font-display text-xl font-medium text-ink"
            >
              One-minute reset
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              4s inhale · 4s hold · 6s exhale
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close breathing exercise"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-8 flex flex-col items-center justify-center">
          <div className="relative w-40 h-40 flex items-center justify-center">
            <div
              className="absolute inset-4 rounded-full transition-transform duration-150 ease-linear"
              style={{
                backgroundColor: safeVars.tintBg,
                border: `1px solid ${safeVars.tintBorder}`,
                transform: `scale(${isComplete ? 1 : phase.scale})`,
              }}
              aria-hidden="true"
            />
            <div
              className="relative z-10 w-24 h-24 rounded-full flex flex-col items-center justify-center text-[#F2F8F5] shadow-sm"
              style={{ backgroundColor: safeVars.button }}
            >
              <span className="font-display text-2xl tabular-nums">
                {isComplete ? 'Done' : phase.secondsLeft}
              </span>
            </div>
          </div>

          <p className="mt-5 font-display text-lg text-ink">
            {isComplete ? 'Welcome back.' : phase.label}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {isComplete
              ? 'Take a moment before stepping back in.'
              : `Cycle ${phase.cycle} of ${phase.totalCycles}`}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 pt-3 border-t border-line-subtle">
          {!isComplete ? (
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-[#F2F8F5] hover:brightness-110 transition-all whitespace-nowrap shrink-0"
              style={{ backgroundColor: safeVars.button }}
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? 'Pause' : 'Resume'}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setElapsed(0);
              setRunning(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-ink-secondary bg-surface-elevated hover:bg-hover transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>
        </div>
      </div>
    </div>
  );
}

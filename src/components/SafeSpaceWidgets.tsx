import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, Wind } from 'lucide-react';
import {
  BREATH_CYCLE_SEC,
  BREATH_TOTAL_CYCLES,
  getBreathPhase,
} from '../utils/chatUtils';
import {
  MOOD_OPTIONS,
  getMoodOption,
  type DailyMoodState,
  type MoodId,
} from '../utils/engagementUtils';
import { getModeCssVars } from '../utils/themeUtils';

interface SafeSpaceWidgetsProps {
  dailyMood: DailyMoodState | null;
  onSelectMood: (mood: MoodId) => void;
  onSendMoodPrompt: (prompt: string) => void;
  isStreaming: boolean;
}

const TOTAL_BREATH_SEC = BREATH_CYCLE_SEC * BREATH_TOTAL_CYCLES;

export function SafeSpaceWidgets({
  dailyMood,
  onSelectMood,
  onSendMoodPrompt,
  isStreaming,
}: SafeSpaceWidgetsProps) {
  const [breathExpanded, setBreathExpanded] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);

  const safeVars = getModeCssVars('safe');

  useEffect(() => {
    if (!breathExpanded || !running || elapsed >= TOTAL_BREATH_SEC) return;
    const timer = window.setInterval(() => {
      setElapsed((prev) => {
        const next = prev + 0.1;
        if (next >= TOTAL_BREATH_SEC) {
          setRunning(false);
          return TOTAL_BREATH_SEC;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [breathExpanded, running, elapsed]);

  const handleToggleBreath = () => {
    setBreathExpanded((prev) => {
      const next = !prev;
      if (next && elapsed === 0) {
        setRunning(true);
      } else if (!next) {
        setRunning(false);
      }
      return next;
    });
  };

  const isComplete = elapsed >= TOTAL_BREATH_SEC;
  const phase = getBreathPhase(Math.min(elapsed, TOTAL_BREATH_SEC - 0.01));
  const selectedMoodOption = dailyMood ? getMoodOption(dailyMood.mood) : null;

  return (
    <div className="shrink-0 bg-canvas/95 border-b border-line-subtle px-4 sm:px-10 py-2.5 theme-surface">
      <div className="w-full max-w-4xl mx-auto space-y-2.5">
        {/* Top compact row: 1-tap mood check-in + collapsible breathing toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[12px] font-medium text-ink-muted mr-1 whitespace-nowrap">
              Daily check-in:
            </span>
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Daily mood check-in"
            >
              {MOOD_OPTIONS.map((option) => {
                const selected = dailyMood?.mood === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelectMood(option.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12.5px] font-medium border transition-all duration-150 whitespace-nowrap ${
                      selected
                        ? 'text-ink'
                        : 'bg-surface border-line text-ink-secondary hover:text-ink hover:bg-hover'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: safeVars.tintBg,
                            borderColor: safeVars.tintBorder,
                            color: safeVars.accent,
                          }
                        : undefined
                    }
                  >
                    <span aria-hidden="true">{option.emoji}</span>
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleBreath}
            aria-expanded={breathExpanded}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12.5px] font-medium border transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor: breathExpanded ? safeVars.tintBg : 'var(--v-surface)',
              borderColor: breathExpanded ? safeVars.tintBorder : 'var(--v-line)',
              color: safeVars.accent,
            }}
          >
            <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>1-min breathe</span>
            {breathExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Gentle 1-line response when a mood is tapped */}
        {selectedMoodOption ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-ink-muted animate-soft-rise">
            <p className="leading-snug">
              <span aria-hidden="true" className="mr-1.5">{selectedMoodOption.emoji}</span>
              {selectedMoodOption.response}
            </p>
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => onSendMoodPrompt(selectedMoodOption.chatPrompt)}
              className="text-[12px] font-medium hover:underline underline-offset-2 whitespace-nowrap disabled:opacity-50"
              style={{ color: safeVars.accent }}
            >
              Talk about it
            </button>
          </div>
        ) : null}

        {/* Collapsible inline 1-minute guided breathing reset circle */}
        {breathExpanded ? (
          <div className="rounded-2xl bg-surface border border-line px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-5 animate-soft-rise theme-surface">
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                <div
                  className="absolute inset-2 rounded-full transition-transform duration-150 ease-linear"
                  style={{
                    backgroundColor: safeVars.tintBg,
                    border: `1px solid ${safeVars.tintBorder}`,
                    transform: `scale(${isComplete ? 1 : phase.scale})`,
                  }}
                  aria-hidden="true"
                />
                <div
                  className="relative z-10 w-14 h-14 rounded-full flex items-center justify-center text-[#F2F8F5] shadow-xs"
                  style={{ backgroundColor: safeVars.button }}
                >
                  <span className="font-display text-lg tabular-nums">
                    {isComplete ? 'Done' : phase.secondsLeft}
                  </span>
                </div>
              </div>

              <div>
                <p className="font-display text-[17px] text-ink leading-tight">
                  {isComplete ? 'Welcome back.' : phase.label}
                </p>
                <p className="text-[12.5px] text-ink-muted mt-0.5 tabular-nums">
                  {isComplete
                    ? 'Take a quiet second before continuing.'
                    : `Cycle ${phase.cycle} of ${phase.totalCycles} · 4s in · 4s hold · 6s out`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isComplete ? (
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-medium text-[#F2F8F5] hover:brightness-110 transition-all whitespace-nowrap"
                  style={{ backgroundColor: safeVars.button }}
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? 'Pause' : 'Start'}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setElapsed(0);
                  setRunning(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-ink-secondary bg-surface-elevated hover:bg-hover transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

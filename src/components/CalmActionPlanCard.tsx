import {
  AlertCircle,
  ArrowRight,
  ChevronUp,
  RefreshCw,
  Sparkles,
  Wind,
} from 'lucide-react';
import type { ActionPlanItem, CalmActionPlan } from '../utils/actionPlanUtils';
import { getModeCssVars } from '../utils/themeUtils';

interface CalmActionPlanCardProps {
  plan?: CalmActionPlan;
  isLoading: boolean;
  error?: string;
  onRefresh: () => void;
  onCollapse: () => void;
  onOpenBreathing: () => void;
  onSendStudyTasks: (tasks: ActionPlanItem[]) => void;
  onSendCreatorTasks: (tasks: ActionPlanItem[]) => void;
}

export function CalmActionPlanCard({
  plan,
  isLoading,
  error,
  onRefresh,
  onCollapse,
  onOpenBreathing,
  onSendStudyTasks,
  onSendCreatorTasks,
}: CalmActionPlanCardProps) {
  const safeVars = getModeCssVars('safe');
  const studyVars = getModeCssVars('study');
  const creatorVars = getModeCssVars('creator');

  if (isLoading) {
    return (
      <section
        aria-live="polite"
        aria-label="Organizing your Calm Action Plan"
        className="mt-4 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-4 animate-plan-reveal theme-surface"
      >
        <div className="flex items-center gap-2.5 text-[14px] font-medium text-ink">
          <Sparkles
            className="w-4 h-4 shrink-0 animate-gentle-pulse"
            style={{ color: safeVars.accent }}
            aria-hidden="true"
          />
          <span>Organizing your thoughts into a Calm Action Plan…</span>
        </div>

        <div className="space-y-3 animate-gentle-pulse">
          <div className="h-20 rounded-xl bg-surface-soft border border-line-subtle" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="h-32 rounded-xl bg-surface-soft border border-line-subtle" />
            <div className="h-32 rounded-xl bg-surface-soft border border-line-subtle" />
          </div>
        </div>
      </section>
    );
  }

  if (error && !plan) {
    return (
      <section
        role="alert"
        className="mt-4 rounded-2xl bg-error-bg border border-error-border px-5 py-4 text-error-ink flex items-start gap-3 animate-plan-reveal"
      >
        <AlertCircle className="w-4.5 h-4.5 mt-0.5 shrink-0" aria-hidden="true" />
        <div className="flex-1 min-w-0 space-y-2">
          <p className="text-[14px] leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium underline underline-offset-2 hover:opacity-80"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      </section>
    );
  }

  if (!plan) return null;

  const hasStudyTasks = plan.studyTasks.length > 0;
  const hasCreatorTasks = plan.creatorTasks.length > 0;

  return (
    <section
      aria-label="Calm Action Plan"
      className="mt-4 rounded-2xl bg-surface border border-line p-5 sm:p-6 space-y-5 shadow-sm animate-plan-reveal theme-surface"
    >
      {/* Card Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2">
            <span
              className="inline-flex items-center justify-center w-6 h-6 rounded-lg border shrink-0"
              style={{
                backgroundColor: safeVars.tintBg,
                borderColor: safeVars.tintBorder,
                color: safeVars.accent,
              }}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-[1.15rem] sm:text-[1.22rem] font-medium tracking-[-0.015em] text-ink">
              Calm Action Plan
            </h3>
          </div>
          <p className="text-[14px] sm:text-[14.5px] leading-[1.6] text-ink-secondary max-w-2xl">
            {plan.summary}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            title="Regenerate action plan"
            aria-label="Regenerate action plan"
            className="inline-flex items-center justify-center p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onCollapse}
            title="Collapse action plan"
            aria-label="Collapse action plan"
            className="inline-flex items-center justify-center p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors"
          >
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Inline error notice if refresh failed while showing previous plan */}
      {error ? (
        <div
          role="alert"
          className="rounded-xl bg-error-bg border border-error-border px-3.5 py-2.5 text-[13px] text-error-ink flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">{error}</span>
        </div>
      ) : null}

      {/* 1. Emotional Reset — full width calming anchor */}
      <div
        className="rounded-xl border p-4 sm:p-5 space-y-2.5 theme-surface animate-soft-rise"
        style={{
          backgroundColor: safeVars.tintBg,
          borderColor: safeVars.tintBorder,
          animationDelay: '40ms',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="text-[14px] leading-none">
              🤍
            </span>
            <span
              className="text-[12px] font-semibold tracking-[0.06em] uppercase"
              style={{ color: safeVars.accent }}
            >
              Emotional Reset
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenBreathing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-medium bg-surface/75 hover:bg-surface border transition-colors whitespace-nowrap"
            style={{
              borderColor: safeVars.tintBorder,
              color: safeVars.accent,
            }}
          >
            <Wind className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>1-min breathe</span>
          </button>
        </div>

        <div className="space-y-1">
          <p className="text-[15px] font-semibold text-ink leading-snug">
            {plan.emotionalReset.title}
          </p>
          <p className="text-[14px] leading-[1.65] text-ink-secondary">
            {plan.emotionalReset.step}
          </p>
        </div>
      </div>

      {/* 2 & 3. Study Tasks + Creator Tasks balanced 2-column grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Study Tasks */}
        <div
          className="rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-4 theme-surface animate-soft-rise"
          style={{
            backgroundColor: studyVars.tintBg,
            borderColor: studyVars.tintBorder,
            animationDelay: '100ms',
          }}
        >
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="text-[14px] leading-none">
                📚
              </span>
              <span
                className="text-[12px] font-semibold tracking-[0.06em] uppercase"
                style={{ color: studyVars.accent }}
              >
                Study Tasks
              </span>
            </div>

            {hasStudyTasks ? (
              <ul className="space-y-2.5">
                {plan.studyTasks.map((task, idx) => (
                  <li key={`${task.title}-${idx}`} className="flex items-start gap-2.5">
                    <span
                      className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: studyVars.accent }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[14px] font-semibold text-ink leading-snug">
                        {task.title}
                      </p>
                      {task.detail && task.detail.toLowerCase() !== task.title.toLowerCase() ? (
                        <p className="text-[13px] leading-[1.55] text-ink-secondary">
                          {task.detail}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13.5px] leading-[1.6] text-ink-muted">
                No urgent study tasks spotted in this vent — rest comes first.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSendStudyTasks(plan.studyTasks)}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-[#F5F9F9] transition-all duration-150 hover:brightness-110 whitespace-nowrap"
            style={{ backgroundColor: studyVars.button }}
          >
            <span>
              {hasStudyTasks ? 'Open in Study Helper' : 'Plan light study block'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* Creator Tasks */}
        <div
          className="rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-4 theme-surface animate-soft-rise"
          style={{
            backgroundColor: creatorVars.tintBg,
            borderColor: creatorVars.tintBorder,
            animationDelay: '160ms',
          }}
        >
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="text-[14px] leading-none">
                🎬
              </span>
              <span
                className="text-[12px] font-semibold tracking-[0.06em] uppercase"
                style={{ color: creatorVars.accent }}
              >
                Creator Tasks
              </span>
            </div>

            {hasCreatorTasks ? (
              <ul className="space-y-2.5">
                {plan.creatorTasks.map((task, idx) => (
                  <li key={`${task.title}-${idx}`} className="flex items-start gap-2.5">
                    <span
                      className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: creatorVars.accent }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[14px] font-semibold text-ink leading-snug">
                        {task.title}
                      </p>
                      {task.detail && task.detail.toLowerCase() !== task.title.toLowerCase() ? (
                        <p className="text-[13px] leading-[1.55] text-ink-secondary">
                          {task.detail}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13.5px] leading-[1.6] text-ink-muted">
                No video or content tasks spotted here — save your spark for later.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSendCreatorTasks(plan.creatorTasks)}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-[#F5F9F9] transition-all duration-150 hover:brightness-110 whitespace-nowrap"
            style={{ backgroundColor: creatorVars.button }}
          >
            <span>
              {hasCreatorTasks ? 'Open in Creator Studio' : 'Brainstorm in Creator Studio'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

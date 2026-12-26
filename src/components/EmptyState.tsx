import { useState } from 'react';
import { ArrowUpRight, Wind } from 'lucide-react';
import { MODE_CONFIGS, type ChatMode } from '../utils/chatUtils';
import { getPersonalizedHeading, type UserProfile } from '../utils/profileUtils';
import { getModeCssVars, type ThemeMode } from '../utils/themeUtils';

interface EmptyStateProps {
  mode: ChatMode;
  profile: UserProfile;
  theme: ThemeMode;
  onSelectPrompt: (prompt: string) => void;
  onOpenBreathing: () => void;
}

export function EmptyState({
  mode,
  profile,
  theme,
  onSelectPrompt,
  onOpenBreathing,
}: EmptyStateProps) {
  const config = MODE_CONFIGS[mode];
  const modeVars = getModeCssVars(mode);
  const [imageError, setImageError] = useState(false);

  const heading = getPersonalizedHeading(profile, mode, config.welcomeHeading);
  const roleLabel = profile.role.trim();

  return (
    <div
      key={mode}
      className="w-full max-w-4xl mx-auto px-5 sm:px-10 py-5 sm:py-7 animate-soft-rise"
    >
      {/* Balanced 2-column hero */}
      <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-6 md:gap-10 items-stretch">
        <div className="flex flex-col justify-center">
          <p className="text-[13.5px] font-medium mb-3 text-ink-muted">
            <span className="font-semibold text-ink">Virel</span>
            <span aria-hidden="true" className="mx-1.5 opacity-50">·</span>
            <span style={{ color: modeVars.accent }}>{config.label}</span>
            {roleLabel ? (
              <>
                <span aria-hidden="true" className="mx-1.5 opacity-50">·</span>
                <span className="text-ink-muted">{roleLabel}</span>
              </>
            ) : null}
          </p>
          <h1
            className="font-display text-[clamp(1.95rem,3.6vw,2.65rem)] leading-[1.14] tracking-[-0.02em] font-medium text-ink"
            style={{ textWrap: 'balance' }}
          >
            {heading}
          </h1>
          <p className="mt-4 text-[16px] leading-[1.68] text-ink-muted max-w-[46ch]">
            {config.welcomeBody}
          </p>

          {mode === 'safe' ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={onOpenBreathing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13.5px] font-medium transition-all duration-150 border hover:brightness-105 whitespace-nowrap"
                style={{
                  backgroundColor: modeVars.tintBg,
                  borderColor: modeVars.tintBorder,
                  color: modeVars.accent,
                }}
              >
                <Wind className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Start 1-minute breathing reset</span>
              </button>
            </div>
          ) : null}
        </div>

        <div
          className="relative rounded-2xl overflow-hidden border border-line aspect-[4/3] md:aspect-auto md:min-h-[208px] theme-surface"
          style={{ backgroundColor: modeVars.tintBg }}
        >
          {!imageError ? (
            <>
              <img
                key={config.imageUrl}
                src={config.imageUrl}
                alt={config.imageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className={`w-full h-full object-cover transition-all duration-300 ${
                  theme === 'dark'
                    ? 'brightness-[0.82] contrast-[1.04]'
                    : 'brightness-[0.98] contrast-[1.01]'
                }`}
              />
              <div
                aria-hidden="true"
                className={`absolute inset-0 pointer-events-none ${
                  theme === 'dark'
                    ? 'bg-gradient-to-t from-[#0E1214]/55 via-transparent to-[#0E1214]/15'
                    : 'bg-gradient-to-t from-[#F7F4EE]/25 via-transparent to-transparent'
                }`}
              />
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-center">
              <span className="font-display text-lg" style={{ color: modeVars.accent }}>
                {config.label}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Starter prompt cards */}
      <div className="mt-6 sm:mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {config.starterPrompts.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => onSelectPrompt(item.prompt)}
            className="group text-left p-4.5 rounded-2xl bg-surface border border-line hover:border-line-strong hover:bg-hover transition-all duration-150 flex flex-col justify-between gap-3 theme-surface"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-ink">
                  {item.label}
                </span>
                <ArrowUpRight
                  className="w-4 h-4 text-ink-subtle group-hover:text-ink transition-colors shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1.5 text-[13.5px] leading-[1.52] text-ink-muted line-clamp-3">
                {item.prompt}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

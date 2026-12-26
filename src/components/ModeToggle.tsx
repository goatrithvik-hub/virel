import { BookOpen, Feather, HeartHandshake, Palette } from 'lucide-react';
import { MODE_CONFIGS, MODE_ORDER, type ChatMode } from '../utils/chatUtils';
import { getModeCssVars } from '../utils/themeUtils';

export type WorkspaceMode = ChatMode | 'image';

interface ModeToggleProps {
  activeMode: WorkspaceMode;
  onChangeMode: (mode: WorkspaceMode) => void;
  disabled?: boolean;
}

const MODE_ICONS: Record<ChatMode, typeof BookOpen> = {
  study: BookOpen,
  creator: Feather,
  safe: HeartHandshake,
};

export function ModeToggle({ activeMode, onChangeMode, disabled = false }: ModeToggleProps) {
  const proVars = getModeCssVars('image');
  const isImageActive = activeMode === 'image';

  return (
    <div
      role="tablist"
      aria-label="Workspace mode"
      className="inline-flex items-center p-0.5 sm:p-1 rounded-xl bg-surface-soft border border-line max-w-full overflow-x-auto theme-surface"
    >
      {MODE_ORDER.map((modeId) => {
        const config = MODE_CONFIGS[modeId];
        const modeVars = getModeCssVars(modeId);
        const Icon = MODE_ICONS[modeId];
        const isActive = activeMode === modeId;
        return (
          <button
            key={modeId}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={disabled}
            onClick={() => onChangeMode(modeId)}
            className={`inline-flex items-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-medium transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-60 ${
              isActive
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Icon
              className="hidden sm:block w-4 h-4 shrink-0"
              style={isActive ? { color: modeVars.accent } : undefined}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">{config.label}</span>
            <span className="lg:hidden">{config.shortLabel}</span>
          </button>
        );
      })}

      <button
        type="button"
        role="tab"
        aria-selected={isImageActive}
        aria-label="Visual Studio (Pro)"
        disabled={disabled}
        onClick={() => onChangeMode('image')}
        className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-medium transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-60 ${
          isImageActive
            ? 'bg-surface text-ink shadow-xs'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        <Palette
          className="hidden sm:block w-3.5 h-3.5 shrink-0"
          style={{ color: isImageActive ? proVars.accent : undefined }}
          aria-hidden="true"
        />
        <span className="hidden lg:inline">Visual Studio</span>
        <span className="lg:hidden">Visual</span>
        <span
          className="hidden sm:inline-flex items-center px-1 py-0.5 rounded text-[9.5px] font-semibold tracking-[0.06em] uppercase leading-none border"
          style={{
            backgroundColor: proVars.tintBg,
            borderColor: proVars.tintBorder,
            color: proVars.accent,
          }}
        >
          Pro
        </span>
      </button>
    </div>
  );
}

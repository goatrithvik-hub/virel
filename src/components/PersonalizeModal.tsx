import { useEffect, useState, type FormEvent } from 'react';
import { Check, X } from 'lucide-react';
import type { ChatMode } from '../utils/chatUtils';
import { getModeCssVars } from '../utils/themeUtils';
import {
  MAX_PROFILE_GOALS,
  MAX_PROFILE_NAME,
  MAX_PROFILE_ROLE,
  VIBE_OPTIONS,
  hasSavedProfile,
  sanitizeUserProfile,
  type UserProfile,
  type VibeOption,
} from '../utils/profileUtils';

interface PersonalizeModalProps {
  open: boolean;
  activeMode: ChatMode;
  profile: UserProfile;
  onSave: (next: UserProfile) => void;
  onReset: () => void;
  onClose: () => void;
}

export function PersonalizeModal({
  open,
  activeMode,
  profile,
  onSave,
  onReset,
  onClose,
}: PersonalizeModalProps) {
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const [vibe, setVibe] = useState<VibeOption>(profile.vibe);
  const [goals, setGoals] = useState(profile.goals);

  useEffect(() => {
    if (!open) return;
    setName(profile.name);
    setRole(profile.role);
    setVibe(profile.vibe);
    setGoals(profile.goals);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, profile, onClose]);

  if (!open) return null;

  const modeVars = getModeCssVars(activeMode);
  const canClear = hasSavedProfile(profile);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeUserProfile({
      name,
      role,
      vibe,
      goals,
      updatedAt: Date.now(),
    });
    onSave(cleaned);
    onClose();
  };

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
        aria-labelledby="personalize-dialog-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto calm-scroll rounded-2xl bg-surface border border-line shadow-2xl p-6 animate-modal-pop theme-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="personalize-dialog-title"
              className="font-display text-xl font-medium text-ink"
            >
              Personalize Virel
            </h2>
            <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">
              Saved privately on this device. Virel uses these details to tailor tone, examples, and greetings.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close personalization settings"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-[13px] font-medium text-ink-secondary mb-1.5"
              >
                Your name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={MAX_PROFILE_NAME}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Rithvik"
                className="w-full px-3.5 py-2.5 rounded-xl text-[14px] bg-surface-soft border border-line text-ink placeholder:text-ink-subtle transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="profile-role"
                className="block text-[13px] font-medium text-ink-secondary mb-1.5"
              >
                Role or grade
              </label>
              <input
                id="profile-role"
                type="text"
                maxLength={MAX_PROFILE_ROLE}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Class 10 Student"
                className="w-full px-3.5 py-2.5 rounded-xl text-[14px] bg-surface-soft border border-line text-ink placeholder:text-ink-subtle transition-colors"
              />
            </div>
          </div>

          <div>
            <p className="text-[13px] font-medium text-ink-secondary mb-2">Preferred vibe</p>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              role="group"
              aria-label="Preferred tone and vibe"
            >
              {VIBE_OPTIONS.map((option) => {
                const selected = vibe === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setVibe(option.id)}
                    className={`text-left p-3 rounded-xl border transition-all duration-150 ${
                      selected
                        ? 'border-line-strong'
                        : 'bg-surface-soft border-line hover:bg-hover'
                    }`}
                    style={
                      selected
                        ? {
                            backgroundColor: modeVars.tintBg,
                            borderColor: modeVars.tintBorder,
                          }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13.5px] font-semibold text-ink">
                        {option.label}
                      </span>
                      {selected ? (
                        <Check
                          className="w-4 h-4 shrink-0"
                          style={{ color: modeVars.accent }}
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <p className="mt-1 text-[12px] leading-snug text-ink-muted">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="profile-goals"
                className="text-[13px] font-medium text-ink-secondary"
              >
                Custom goals
              </label>
              <span className="text-[12px] text-ink-subtle tabular-nums">
                {goals.length}/{MAX_PROFILE_GOALS}
              </span>
            </div>
            <textarea
              id="profile-goals"
              rows={3}
              maxLength={MAX_PROFILE_GOALS}
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              placeholder="e.g., Ace my geometry exam, post 3 YouTube Shorts a week, stay calm during midterms..."
              className="w-full resize-none px-3.5 py-2.5 rounded-xl text-[14px] leading-relaxed bg-surface-soft border border-line text-ink placeholder:text-ink-subtle transition-colors"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-line-subtle">
            <div>
              {canClear ? (
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    onClose();
                  }}
                  className="px-3 py-2 rounded-xl text-[13px] font-medium text-ink-muted hover:text-error-ink hover:bg-error-bg transition-colors"
                >
                  Clear profile
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-[13.5px] font-medium text-ink-secondary bg-surface-elevated hover:bg-hover transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-[13.5px] font-medium text-[#F5F9F9] hover:brightness-110 transition-all whitespace-nowrap"
                style={{ backgroundColor: modeVars.button }}
              >
                Save profile
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  ArrowUp,
  Crown,
  FileText,
  Mic,
  MicOff,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import {
  ATTACHMENT_ACCEPT_ATTR,
  MAX_ATTACHMENTS_PER_MESSAGE,
  formatFileSize,
  isImageMimeType,
  stripDataUrlPrefix,
  validateAttachmentFile,
  type PendingAttachment,
} from '../utils/attachmentUtils';
import {
  MAX_PROMPT_LENGTH,
  MODE_CONFIGS,
  createId,
  type ChatMode,
} from '../utils/chatUtils';
import { CREATOR_PROMPT_CHIPS } from '../utils/engagementUtils';
import { getModeCssVars } from '../utils/themeUtils';
import { DAILY_FREE_LIMIT, formatFreeLimitLabel } from '../utils/usageLimitUtils';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

interface ComposerProps {
  mode: ChatMode;
  value: string;
  attachments: PendingAttachment[];
  isStreaming: boolean;
  validationError: string | null;
  hasMessages: boolean;
  isProUnlocked: boolean;
  freeRemaining: number;
  onChange: (value: string) => void;
  onAddAttachments: (files: PendingAttachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  onError: (msg: string | null) => void;
  onSubmit: () => void;
  onStop: () => void;
  onQuickAction: (prompt: string) => void;
  onOpenUpgradeModal: () => void;
  focusSignal?: number;
}

export function Composer({
  mode,
  value,
  attachments,
  isStreaming,
  validationError,
  hasMessages,
  isProUnlocked,
  freeRemaining,
  onChange,
  onAddAttachments,
  onRemoveAttachment,
  onError,
  onSubmit,
  onStop,
  onQuickAction,
  onOpenUpgradeModal,
  focusSignal = 0,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const baseValueBeforeSpeechRef = useRef('');
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const config = MODE_CONFIGS[mode];
  const modeVars = getModeCssVars(mode);
  const proVars = getModeCssVars('image');
  const isLimitReached = !isProUnlocked && freeRemaining <= 0;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), 160)}px`;
  }, [value]);

  useEffect(() => {
    if (!focusSignal) return;
    const timer = window.setTimeout(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
      el.style.height = 'auto';
      el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), 160)}px`;
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusSignal]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    recognitionRef.current = null;
    setIsListening(false);
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  // Stop active dictation when switching modes
  useEffect(() => {
    if (isListening) {
      stopListening();
    }
    setVoiceError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleToggleVoice = () => {
    setVoiceError(null);
    onError(null);

    if (isListening) {
      stopListening();
      return;
    }

    const win = window as SpeechRecognitionWindow;
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';
      baseValueBeforeSpeechRef.current = value.trimEnd();

      let finalTranscript = '';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finalTranscript += text;
          } else {
            interim += text;
          }
        }
        const spoken = `${finalTranscript}${interim}`.trim();
        const base = baseValueBeforeSpeechRef.current;
        const combined = base && spoken ? `${base} ${spoken}` : base || spoken;
        onChange(combined.slice(0, MAX_PROMPT_LENGTH));
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Microphone access was blocked. Allow mic permission to use voice input.');
        } else if (event.error === 'no-speech') {
          setVoiceError('No speech detected. Tap the mic and try again.');
        } else if (event.error !== 'aborted') {
          setVoiceError('Voice input ran into an issue. Please try again.');
        }
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceError('Could not start voice recognition right now.');
      setIsListening(false);
      recognitionRef.current = null;
    }
  };

  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const added: PendingAttachment[] = [];
      let currentCount = attachments.length;

      for (const file of files) {
        const check = validateAttachmentFile(
          { name: file.name, type: file.type, size: file.size },
          currentCount,
        );
        if (!check.valid) {
          onError(check.error || 'Could not attach that file.');
          continue;
        }

        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsDataURL(file);
          });
          const base64Data = stripDataUrlPrefix(dataUrl);
          if (!base64Data) {
            onError(`Could not read "${file.name}".`);
            continue;
          }
          const isImg = isImageMimeType(file.type);
          added.push({
            id: createId('att'),
            name: file.name || (isImg ? 'image.png' : 'document.pdf'),
            mimeType: file.type.toLowerCase(),
            size: file.size,
            base64Data,
            ...(isImg ? { previewUrl: dataUrl } : {}),
          });
          currentCount += 1;
        } catch {
          onError(`Could not read "${file.name}".`);
        }
      }

      if (added.length > 0) {
        onError(null);
        onAddAttachments(added);
      }
    },
    [attachments.length, onAddAttachments, onError],
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageFiles = items
      .filter((item) => item.kind === 'file' && isImageMimeType(item.type))
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (imageFiles.length > 0) {
      e.preventDefault();
      void processFiles(imageFiles);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLFormElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const triggerSubmit = () => {
    if (isStreaming) return;
    if (isLimitReached) {
      onOpenUpgradeModal();
      return;
    }
    if (isListening) stopListening();
    setVoiceError(null);
    onSubmit();
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    triggerSubmit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      triggerSubmit();
    }
  };

  const hasText = value.trim().length > 0;
  const hasAttachments = attachments.length > 0;
  const canSend =
    !isLimitReached &&
    (hasText || hasAttachments) &&
    value.trim().length <= MAX_PROMPT_LENGTH;
  const nearLimit = value.length > MAX_PROMPT_LENGTH - 500;
  const displayError = validationError || voiceError;

  return (
    <div className="shrink-0 bg-canvas px-4 sm:px-10 pt-2 pb-2.5 border-t border-line-subtle theme-surface">
      <div className="w-full max-w-4xl mx-auto">
        {isLimitReached ? (
          <div
            role="status"
            className="mb-2.5 rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-soft-rise"
            style={{
              backgroundColor: proVars.tintBg,
              borderColor: proVars.tintBorder,
            }}
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-[13.5px] font-semibold text-ink">
                You&apos;ve used your {DAILY_FREE_LIMIT} free messages for today!
              </p>
              <p className="text-[12.5px] text-ink-secondary leading-snug">
                Your free allowance resets automatically at midnight — or unlock Virel Pro for
                unlimited messages &amp; Visual Studio.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenUpgradeModal}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-semibold text-white transition-opacity hover:opacity-92 whitespace-nowrap shrink-0"
              style={{ backgroundColor: proVars.button }}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Upgrade to Virel Pro</span>
            </button>
          </div>
        ) : null}

        {mode === 'creator' ? (
          <div
            className="flex flex-wrap items-center gap-2 pb-2"
            role="group"
            aria-label="Creator Studio quick prompts"
          >
            {CREATOR_PROMPT_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={isStreaming}
                onClick={() => onQuickAction(chip.prompt)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[13px] font-medium border transition-all duration-150 hover:brightness-105 whitespace-nowrap shrink-0 disabled:opacity-50"
                style={{
                  backgroundColor: modeVars.tintBg,
                  borderColor: modeVars.tintBorder,
                  color: modeVars.accent,
                }}
              >
                <span aria-hidden="true">{chip.emoji}</span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        ) : hasMessages ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-2.5 calm-scroll">
            {config.quickActions.map((action) => (
              <button
                key={action.label}
                type="button"
                disabled={isStreaming}
                onClick={() => onQuickAction(action.prompt)}
                className="px-3.5 py-1.5 rounded-lg text-[13px] font-medium bg-surface border border-line text-ink-secondary hover:text-ink hover:border-line-strong transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {action.label}
              </button>
            ))}
          </div>
        ) : null}

        <form
          onSubmit={handleFormSubmit}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl bg-surface border transition-colors px-3 py-1.5 sm:px-3.5 sm:py-2 theme-surface ${
            isDragging
              ? 'border-accent ring-2 ring-accent/25'
              : 'border-line focus-within:border-line-strong'
          }`}
        >
          {/* Attachment preview chips */}
          {attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2 pb-3 mb-2 border-b border-line-subtle">
              {attachments.map((att) => {
                const isImg = isImageMimeType(att.mimeType);
                return (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1.5 rounded-xl bg-surface-soft border border-line text-[12.5px] max-w-full"
                  >
                    {isImg && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        className="w-9 h-9 rounded-lg object-cover shrink-0 border border-line"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-surface-elevated flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-ink truncate max-w-[140px] sm:max-w-[190px]">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-ink-subtle tabular-nums">
                        {isImg ? 'Image' : 'PDF'} · {formatFileSize(att.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="p-1 rounded-lg text-ink-muted hover:text-error-ink hover:bg-error-bg transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : null}

          <label htmlFor="chat-composer" className="sr-only">
            Message Virel in {config.label} mode
          </label>
          <textarea
            id="chat-composer"
            ref={textareaRef}
            rows={1}
            disabled={isLimitReached}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={
              isLimitReached
                ? 'Daily free limit reached — unlock Virel Pro for unlimited access'
                : isListening
                  ? 'Listening… speak your thought or prompt'
                  : config.placeholder
            }
            aria-invalid={displayError ? true : undefined}
            className="block w-full resize-none bg-transparent text-[15px] leading-[1.45] text-ink placeholder:text-ink-subtle px-1 py-0.5 min-h-[24px] max-h-[160px] focus:outline-none calm-scroll disabled:opacity-60"
          />

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-0.5 min-w-0">
              <input
                ref={fileInputRef}
                type="file"
                accept={ATTACHMENT_ACCEPT_ATTR}
                multiple
                tabIndex={-1}
                aria-hidden="true"
                onChange={handleFileInputChange}
                className="sr-only"
              />

              <button
                type="button"
                disabled={isStreaming || isLimitReached || attachments.length >= MAX_ATTACHMENTS_PER_MESSAGE}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach image or PDF"
                title={`Attach image or PDF (up to ${MAX_ATTACHMENTS_PER_MESSAGE}, max 4 MB each)`}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-ink-muted hover:text-ink hover:bg-hover transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Paperclip className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={isStreaming || isLimitReached}
                onClick={handleToggleVoice}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-pressed={isListening}
                title={isListening ? 'Stop listening' : 'Speak your prompt (Voice-to-Text)'}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors shrink-0 disabled:opacity-40 ${
                  isListening
                    ? 'bg-[#B44340] text-[#FFF5F5] animate-mic-pulse'
                    : 'text-ink-muted hover:text-ink hover:bg-hover'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <div className="text-[11.5px] text-ink-muted min-w-0 truncate pl-1.5">
                {displayError ? (
                  <span className="text-error-ink font-medium">{displayError}</span>
                ) : isListening ? (
                  <span className="text-[#D9534F] font-medium">Listening… tap mic to stop</span>
                ) : nearLimit ? (
                  <span className="tabular-nums">
                    {value.length.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()}
                  </span>
                ) : (
                  <span className="hidden sm:inline opacity-80">
                    Enter to send · Attach or speak
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isProUnlocked ? (
                <span
                  data-testid="composer-quota-badge"
                  className="inline-flex items-center px-2 py-1 rounded-md text-[11.5px] font-semibold border whitespace-nowrap shrink-0"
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
                  data-testid="composer-quota-badge"
                  onClick={onOpenUpgradeModal}
                  title="Shared daily limit across all modes — resets at midnight"
                  className={`inline-flex items-center px-2 py-1 rounded-md text-[11.5px] font-medium tabular-nums border transition-colors whitespace-nowrap shrink-0 ${
                    freeRemaining === 0
                      ? 'bg-error-bg border-error-border text-error-ink'
                      : 'bg-surface-soft border-line text-ink-muted hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {formatFreeLimitLabel(freeRemaining)}
                </button>
              )}

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Stop generating response"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium bg-surface-elevated text-ink hover:bg-hover transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#F5F9F9] transition-all duration-150 hover:brightness-110 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ backgroundColor: modeVars.button }}
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>

        <footer className="mt-1.5 text-center">
          <p className="text-[11.5px] text-ink-subtle">
            AI companion — not a substitute for professional mental health advice.
          </p>
        </footer>
      </div>
    </div>
  );
}

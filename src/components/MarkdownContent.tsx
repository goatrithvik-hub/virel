import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { isSafeHttpUrl, parseMarkdownBlocks } from '../utils/chatUtils';

interface MarkdownContentProps {
  content: string;
  compact?: boolean;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /(\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${tokenIndex}`;
    tokenIndex += 1;

    if (match[2] && match[3]) {
      const label = match[2];
      const href = match[3];
      if (isSafeHttpUrl(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 text-accent hover:opacity-80"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(label);
      }
    } else if (match[4]) {
      nodes.push(
        <code
          key={key}
          className="font-mono text-[0.87em] px-1.5 py-0.5 rounded bg-surface-elevated text-ink"
        >
          {match[4]}
        </code>,
      );
    } else if (match[5] || match[6]) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {match[5] || match[6]}
        </strong>,
      );
    } else if (match[7] || match[8]) {
      nodes.push(
        <em key={key} className="italic">
          {match[7] || match[8]}
        </em>,
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div className="my-3.5 rounded-xl border border-line bg-code-bg overflow-hidden theme-surface">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-line bg-code-header">
        <span className="font-mono text-xs text-ink-muted">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13.5px] leading-relaxed font-mono text-ink">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content, compact = false }: MarkdownContentProps) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div
      className={
        compact
          ? 'space-y-2.5 text-[14px] leading-[1.65] text-ink-secondary'
          : 'space-y-3.5 text-[16px] leading-[1.76] text-ink-secondary max-w-[74ch]'
      }
    >
      {blocks.map((block, index) => {
        const key = `b-${index}`;
        switch (block.type) {
          case 'heading': {
            if (block.level === 1) {
              return (
                <h2
                  key={key}
                  className={`font-display font-medium tracking-tight text-ink pt-2 first:pt-0 ${
                    compact ? 'text-[1.05rem]' : 'text-[1.35rem]'
                  }`}
                >
                  {renderInline(block.text, key)}
                </h2>
              );
            }
            if (block.level === 2) {
              return (
                <h3
                  key={key}
                  className={`font-display font-medium tracking-tight text-ink pt-2 first:pt-0 ${
                    compact ? 'text-[1rem]' : 'text-[1.18rem]'
                  }`}
                >
                  {renderInline(block.text, key)}
                </h3>
              );
            }
            return (
              <h4
                key={key}
                className={`font-semibold text-ink pt-1 ${compact ? 'text-[14px]' : 'text-[16px]'}`}
              >
                {renderInline(block.text, key)}
              </h4>
            );
          }
          case 'code':
            return <CodeBlock key={key} language={block.language} code={block.code} />;
          case 'ul':
            return (
              <ul key={key} className="list-disc pl-5.5 space-y-2 marker:text-ink-subtle">
                {block.items.map((item, idx) => (
                  <li key={`${key}-li-${idx}`} className="pl-0.5">
                    {renderInline(item, `${key}-li-${idx}`)}
                  </li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol
                key={key}
                className="list-decimal pl-5.5 space-y-2 marker:text-ink-muted marker:font-medium"
              >
                {block.items.map((item, idx) => (
                  <li key={`${key}-ol-${idx}`} className="pl-0.5">
                    {renderInline(item, `${key}-ol-${idx}`)}
                  </li>
                ))}
              </ol>
            );
          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="rounded-xl bg-surface border border-line px-4.5 py-3.5 text-ink-secondary italic space-y-1"
              >
                {block.lines.map((line, idx) => (
                  <p key={`${key}-q-${idx}`}>{renderInline(line, `${key}-q-${idx}`)}</p>
                ))}
              </blockquote>
            );
          case 'hr':
            return <hr key={key} className="border-0 border-t border-line my-5" />;
          case 'paragraph': {
            const lines = block.text.split('\n');
            return (
              <p key={key} className="whitespace-pre-wrap break-words">
                {lines.map((line, idx) => (
                  <span key={`${key}-l-${idx}`}>
                    {renderInline(line, `${key}-l-${idx}`)}
                    {idx < lines.length - 1 ? <br /> : null}
                  </span>
                ))}
              </p>
            );
          }
          default:
            return null;
        }
      })}
    </div>
  );
}

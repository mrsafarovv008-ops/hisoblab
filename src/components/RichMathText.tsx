import { Fragment, useMemo } from 'react';
import katex from 'katex';

interface RichMathTextProps {
  text: string;
  className?: string;
}

type Segment = { type: 'text'; value: string } | { type: 'inline' | 'block'; value: string };

function splitMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'block', value: token.slice(2, -2).trim() });
    } else {
      segments.push({ type: 'inline', value: token.slice(1, -1).trim() });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return segments;
}

function renderKatexSafe(formula: string, displayMode: boolean): string {
  try {
    return katex.renderToString(formula, {
      displayMode,
      throwOnError: false,
      trust: false,
      strict: false,
    });
  } catch {
    return '';
  }
}

export function RichMathText({ text, className = '' }: RichMathTextProps) {
  const segments = useMemo(() => splitMathSegments(text || ''), [text]);

  if (!text) return null;

  return (
    <div className={`leading-relaxed whitespace-pre-line ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <Fragment key={idx}>{seg.value}</Fragment>;
        }
        const html = renderKatexSafe(seg.value, seg.type === 'block');
        if (!html) {
          return <Fragment key={idx}>{seg.value}</Fragment>;
        }
        if (seg.type === 'block') {
          return (
            <div
              key={idx}
              className="my-2 overflow-x-auto text-slate-900 dark:text-slate-100"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }
        return (
          <span
            key={idx}
            className="inline-block align-middle mx-0.5 text-slate-900 dark:text-slate-100"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </div>
  );
}

'use client';

import React, { useEffect, useRef } from 'react';
import {
  Bold,
  Eraser,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Quote,
  Underline,
} from 'lucide-react';

/** Strip unsafe scripts/handlers from rich HTML while keeping safe formatting tags. */
export function sanitizeJournalHtml(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/\son\w+=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
}

export function stripHtmlToText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/(p|div|li|h1|h2|h3|h4|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface Props {
  valueHtml: string;
  onChange: (html: string, plainText: string) => void;
  darkMode: boolean;
  placeholder?: string;
}

export default function NotebookRichEditor({
  valueHtml,
  onChange,
  darkMode,
  placeholder = 'Write your notes, teachings, bullet points, or key learnings...',
}: Props) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastExternalHtmlRef = useRef<string>(valueHtml);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    // Sync only when external state changes meaningfully (open/edit/reset)
    if (valueHtml !== lastExternalHtmlRef.current && el.innerHTML !== valueHtml) {
      el.innerHTML = sanitizeJournalHtml(valueHtml);
      lastExternalHtmlRef.current = valueHtml;
    }
  }, [valueHtml]);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const clean = sanitizeJournalHtml(el.innerHTML);
    lastExternalHtmlRef.current = clean;
    onChange(clean, stripHtmlToText(clean));
  };

  const runCmd = (command: string, val?: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand(command, false, val);
    } catch {
      // Fallback ignored on unsupported environments
    }
    emitChange();
  };

  const btnCls = darkMode
    ? 'p-1.5 rounded-lg text-slate-200 hover:bg-slate-700 hover:text-white transition cursor-pointer'
    : 'p-1.5 rounded-lg text-slate-700 hover:bg-purple-100 hover:text-purple-900 transition cursor-pointer';

  return (
    <div
      className={`rounded-2xl border overflow-hidden ${
        darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
      }`}
    >
      {/* Rich Text Formatting Toolbar */}
      <div
        className={`flex flex-wrap items-center gap-1 px-2.5 py-2 border-b ${
          darkMode ? 'border-slate-700 bg-slate-800/80' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('bold');
          }}
          className={btnCls}
          title="Bold"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('italic');
          }}
          className={btnCls}
          title="Italic"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('underline');
          }}
          className={btnCls}
          title="Underline"
        >
          <Underline className="w-4 h-4" />
        </button>

        <span className={`w-px h-4 mx-1 ${darkMode ? 'bg-slate-700' : 'bg-slate-300'}`} />

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('formatBlock', '<h3>');
          }}
          className={btnCls}
          title="Heading"
        >
          <Heading3 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('insertUnorderedList');
          }}
          className={btnCls}
          title="Bullet List"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('insertOrderedList');
          }}
          className={btnCls}
          title="Numbered List"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('formatBlock', '<blockquote>');
          }}
          className={btnCls}
          title="Quote"
        >
          <Quote className="w-4 h-4" />
        </button>

        <span className={`w-px h-4 mx-1 ${darkMode ? 'bg-slate-700' : 'bg-slate-300'}`} />

        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            runCmd('removeFormat');
          }}
          className={btnCls}
          title="Clear formatting"
        >
          <Eraser className="w-4 h-4" />
        </button>
      </div>

      {/* Editable Rich Note Surface */}
      <div className="relative">
        {!stripHtmlToText(valueHtml) && (
          <div
            className={`pointer-events-none absolute top-3 left-3.5 text-xs sm:text-sm ${
              darkMode ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={emitChange}
          onBlur={emitChange}
          className={`min-h-[150px] max-h-[360px] overflow-y-auto px-3.5 py-3 text-xs sm:text-sm leading-relaxed focus:outline-none [&_h3]:text-base [&_h3]:font-extrabold [&_h3]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1 [&_blockquote]:border-l-4 [&_blockquote]:border-purple-400 [&_blockquote]:pl-3 [&_blockquote]:italic ${
            darkMode ? 'text-slate-100' : 'text-slate-800'
          }`}
        />
      </div>
    </div>
  );
}

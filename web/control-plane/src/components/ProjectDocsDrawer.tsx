import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Check, ChevronRight, Copy, FileText, List, X } from 'lucide-react';
import type { Locale } from '../types/protocol';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';

export interface ProjectDocEntry {
  id: 'overview' | 'user-guide' | 'tech-architecture' | 'engineering-skills';
  index: string;
  filename: string;
  tabVi: string;
  tabEn: string;
  titleVi: string;
  titleEn: string;
  content: string;
}

export const PROJECT_DOCS_CATALOG: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: '01',
    filename: 'docs/01-project-overview.md',
    tabVi: '01 Tổng Quan',
    tabEn: '01 Overview',
    titleVi: 'Tổng Quan Dự Án & Bài Toán',
    titleEn: 'Project Overview & Domain ROI',
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    index: '02',
    filename: 'docs/02-user-guide.md',
    tabVi: '02 Hướng Dẫn',
    tabEn: '02 User Guide',
    titleVi: 'Hướng Dẫn Sử Dụng Chi Tiết',
    titleEn: 'Interactive User Guide',
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: '03',
    filename: 'docs/03-tech-architecture.md',
    tabVi: '03 Công Nghệ',
    tabEn: '03 Tech Stack',
    titleVi: 'Công Nghệ & Kiến Trúc Hệ Thống',
    titleEn: 'Tech Stack & Architecture',
    content: techArchDoc,
  },
  {
    id: 'engineering-skills',
    index: '04',
    filename: 'docs/04-engineering-skills.md',
    tabVi: '04 Kỹ Năng',
    tabEn: '04 Skills',
    titleVi: 'Ma Trận Kỹ Năng Kỹ Thuật',
    titleEn: 'Engineering Skills Matrix',
    content: skillsDoc,
  },
] as const;

export interface DocSectionHeading {
  id: string;
  level: number;
  text: string;
}

type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'hr' }
  | { type: 'code'; lang: string; code: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] };

function slugifyHeading(raw: string, index: number): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `doc-sec-${index}-${cleaned || 'section'}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
    } else if (trimmed[i] === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += trimmed[i];
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export function parseMarkdownBlocks(markdown: string): {
  blocks: MarkdownBlock[];
  sections: DocSectionHeading[];
} {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const sections: DocSectionHeading[] = [];
  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Headings (# to ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      headingCounter += 1;
      const id = slugifyHeading(text, headingCounter);
      blocks.push({ type: 'heading', level, text, id });
      if (level === 2) {
        sections.push({ id, level, text });
      }
      i += 1;
      continue;
    }

    // GFM Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (/^[-*]\s+/.test(cur)) {
          items.push(cur.replace(/^[-*]\s+/, ''));
          i += 1;
        } else if (cur && !cur.startsWith('#') && !cur.startsWith('```') && /^\s{2,}/.test(lines[i])) {
          items[items.length - 1] = `${items[items.length - 1]} ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (/^\d+\.\s+/.test(cur)) {
          items.push(cur.replace(/^\d+\.\s+/, ''));
          i += 1;
        } else if (cur && !cur.startsWith('#') && !cur.startsWith('```') && /^\s{2,}/.test(lines[i])) {
          items[items.length - 1] = `${items[items.length - 1]} ${cur}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (join contiguous non-structural lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('#') ||
        next.startsWith('```') ||
        next.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, sections };
}

function isSafeExternalUrl(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(url.trim());
}

/**
 * Pure React JSX inline Markdown renderer:
 * Supports inline `code`, **bold**, *italic*, and validated https:// links.
 * Strictly zero raw HTML injection.
 */
function renderInlineNodes(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\*[^*\n]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-t-${tokenIdx}`;
    tokenIdx += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="rounded border border-[var(--vg-border)] bg-[var(--vg-code-bg)] px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-[var(--vg-accent)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={k} className="font-semibold text-[var(--vg-text)]">
          {renderInlineNodes(token.slice(2, -2), `${k}-b`)}
        </strong>
      );
    } else if (token.startsWith('[') && token.includes('](') && token.endsWith(')')) {
      const splitIdx = token.indexOf('](');
      const label = token.slice(1, splitIdx);
      const href = token.slice(splitIdx + 2, -1).trim();
      if (isSafeExternalUrl(href)) {
        nodes.push(
          <a
            key={k}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--vg-accent)] underline decoration-[var(--vg-accent-border)] underline-offset-2 hover:opacity-85"
          >
            {label}
          </a>
        );
      } else {
        nodes.push(label);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={k} className="italic text-[var(--vg-text)]">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

export interface ProjectDocsDrawerProps {
  open: boolean;
  locale: Locale;
  theme: 'light' | 'dark';
  onClose: () => void;
  initialTabIndex?: number;
}

export const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({
  open,
  locale,
  theme,
  onClose,
  initialTabIndex = 0,
}) => {
  const [activeTabIdx, setActiveTabIdx] = useState<number>(() =>
    Math.min(PROJECT_DOCS_CATALOG.length - 1, Math.max(0, initialTabIndex))
  );
  const [copied, setCopied] = useState<boolean>(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  const isVi = locale === 'vi';
  const isDark = theme === 'dark';
  const activeDoc = PROJECT_DOCS_CATALOG[activeTabIdx] ?? PROJECT_DOCS_CATALOG[0];

  const { blocks, sections } = useMemo(
    () => parseMarkdownBlocks(activeDoc.content),
    [activeDoc.content]
  );

  const docStats = useMemo(() => {
    const linesCount = activeDoc.content.split(/\r?\n/).length;
    const wordsCount = activeDoc.content.trim().split(/\s+/).filter(Boolean).length;
    const bytesCount = new TextEncoder().encode(activeDoc.content).length;
    return { linesCount, wordsCount, bytesCount };
  }, [activeDoc.content]);

  // Pause background Canvas/WebGL loops while documentation reader is open (0% bg GPU!)
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
    };
  }, [open]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  // Reset scroll position inside reader when switching documents
  useEffect(() => {
    setCopied(false);
    setActiveSectionId(sections[0]?.id ?? null);
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  }, [activeTabIdx, sections]);

  const handleJumpToSection = useCallback((sectionId: string) => {
    setActiveSectionId(sectionId);
    const container = contentScrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-doc-section="${sectionId}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleCopyMarkdown = useCallback(() => {
    const text = activeDoc.content;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => {
          setCopied(false);
        });
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [activeDoc.content]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      data-testid="project-docs-backdrop"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 ${
        isDark ? 'bg-slate-950/80' : 'bg-slate-900/60'
      }`}
    >
      <div
        data-testid="project-docs-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Hồ Sơ Tài Liệu Kỹ Thuật Verdict Graph' : 'Verdict Graph Engineering Dossier'}
        className="flex h-[min(88vh,820px)] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-[var(--vg-border-strong)] bg-[var(--vg-panel)] text-[var(--vg-text)] shadow-2xl"
      >
        {/* Top Drawer Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] text-[var(--vg-accent)]">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-bold tracking-tight text-[var(--vg-text)] sm:text-base">
                  {isVi ? 'Hồ Sơ Kỹ Thuật — VERDICT GRAPH v6.0' : 'Engineering Dossier — VERDICT GRAPH v6.0'}
                </h2>
                <span className="hidden items-center gap-1 rounded-full border border-[var(--vg-border)] bg-[var(--vg-panel)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--vg-text-muted)] sm:inline-flex">
                  <FileText className="h-3 w-3 text-[var(--vg-accent)]" />
                  <span>{activeDoc.filename}</span>
                </span>
              </div>
              <p className="text-[11px] text-[var(--vg-text-muted)]">
                {isVi
                  ? '4 tài liệu Markdown độc lập (VI/EN) · Đã tạm dừng Canvas nền để tiết kiệm 100% GPU khi đọc'
                  : '4 standalone bilingual Markdown dossiers · Background Canvas paused at 0% GPU while reading'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-testid="project-docs-copy-btn"
              onClick={handleCopyMarkdown}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-panel)] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)] hover:text-[var(--vg-accent)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {isVi ? 'Đã Chép' : 'Copied'}
                  </span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{isVi ? 'Chép Markdown' : 'Copy Markdown'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="project-docs-close-btn"
              onClick={onClose}
              aria-label={isVi ? 'Đóng tài liệu' : 'Close documentation'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--vg-border)] bg-[var(--vg-panel)] text-[var(--vg-text-muted)] transition-colors hover:border-rose-500/45 hover:text-rose-700 dark:hover:text-rose-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Standalone Document Tabs */}
        <div
          role="tablist"
          aria-label={isVi ? 'Danh mục 4 tài liệu dự án' : 'Project documentation tabs'}
          className="grid grid-cols-2 gap-1.5 border-b border-[var(--vg-border)] bg-[var(--vg-surface)] px-4 py-2 sm:grid-cols-4 sm:px-5"
        >
          {PROJECT_DOCS_CATALOG.map((doc, idx) => {
            const isActive = idx === activeTabIdx;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`project-docs-tab-${idx}`}
                onClick={() => setActiveTabIdx(idx)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold transition-colors sm:text-xs ${
                  isActive
                    ? 'border-[var(--vg-accent-border)] bg-[var(--vg-panel)] text-[var(--vg-accent)] shadow-xs'
                    : 'border-transparent bg-transparent text-[var(--vg-text-muted)] hover:bg-[var(--vg-panel)] hover:text-[var(--vg-text)]'
                }`}
              >
                <span className="truncate">{isVi ? doc.tabVi : doc.tabEn}</span>
              </button>
            );
          })}
        </div>

        {/* Main Split Body: Quick Section Jump Sidebar + Scrollable Markdown Pane */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] md:flex">
            <div className="flex items-center gap-1.5 border-b border-[var(--vg-border)] px-4 py-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--vg-text-muted)]">
              <List className="h-3.5 w-3.5 text-[var(--vg-accent)]" />
              <span>{isVi ? 'Mục Lục Nhanh' : 'Quick Section Jump'}</span>
            </div>
            <nav
              aria-label={isVi ? 'Mục lục phần tài liệu' : 'Document sections'}
              className="scroll-contain flex-1 space-y-1 overflow-y-auto p-2.5"
            >
              {sections.map((sec) => {
                const isSecActive = activeSectionId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleJumpToSection(sec.id)}
                    className={`flex w-full items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] leading-snug transition-colors ${
                      isSecActive
                        ? 'bg-[var(--vg-accent-soft)] font-semibold text-[var(--vg-accent)]'
                        : 'text-[var(--vg-text-muted)] hover:bg-[var(--vg-surface)] hover:text-[var(--vg-text)]'
                    }`}
                  >
                    <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 opacity-75" />
                    <span>{sec.text}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[var(--vg-border)] px-4 py-2.5 font-mono text-[10px] text-[var(--vg-text-dim)]">
              <div>{activeDoc.filename}</div>
              <div className="mt-0.5">
                {docStats.bytesCount.toLocaleString()} B · {docStats.linesCount} lines
              </div>
            </div>
          </aside>

          {/* Rendered Pure-JSX Markdown Reader */}
          <article
            ref={contentScrollRef}
            data-testid="project-docs-content"
            className="scroll-contain min-w-0 flex-1 overflow-y-auto bg-[var(--vg-panel)] px-4 py-5 sm:px-7 sm:py-6"
          >
            {/* Mobile Compact Section Jump Strip */}
            {sections.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[var(--vg-border)] pb-3 md:hidden">
                {sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleJumpToSection(sec.id)}
                    className="rounded-full border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--vg-text-muted)] hover:border-[var(--vg-accent-border)] hover:text-[var(--vg-accent)]"
                  >
                    {sec.text}
                  </button>
                ))}
              </div>
            )}

            <div className="mx-auto max-w-[820px] space-y-4 text-[13.5px] leading-relaxed text-[var(--vg-text)]">
              {blocks.map((block, bIdx) => {
                const key = `${activeDoc.id}-b-${bIdx}`;
                if (block.type === 'heading') {
                  if (block.level === 1) {
                    return (
                      <h1
                        key={key}
                        data-doc-section={block.id}
                        className="border-b border-[var(--vg-border)] pb-2.5 font-display text-xl font-bold tracking-tight text-[var(--vg-text)] sm:text-2xl"
                      >
                        {renderInlineNodes(block.text, key)}
                      </h1>
                    );
                  }
                  if (block.level === 2) {
                    return (
                      <h2
                        key={key}
                        data-doc-section={block.id}
                        className="pt-3 font-display text-base font-bold tracking-tight text-[var(--vg-accent)] sm:text-lg"
                      >
                        {renderInlineNodes(block.text, key)}
                      </h2>
                    );
                  }
                  if (block.level === 3) {
                    return (
                      <h3
                        key={key}
                        data-doc-section={block.id}
                        className="pt-1.5 font-display text-sm font-bold text-[var(--vg-text)] sm:text-[15px]"
                      >
                        {renderInlineNodes(block.text, key)}
                      </h3>
                    );
                  }
                  return (
                    <h4
                      key={key}
                      data-doc-section={block.id}
                      className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--vg-text-muted)]"
                    >
                      {renderInlineNodes(block.text, key)}
                    </h4>
                  );
                }

                if (block.type === 'hr') {
                  return <hr key={key} className="my-3 border-[var(--vg-border)]" />;
                }

                if (block.type === 'paragraph') {
                  return (
                    <p key={key} className="text-[13.5px] leading-relaxed text-[var(--vg-text-muted)]">
                      {renderInlineNodes(block.text, key)}
                    </p>
                  );
                }

                if (block.type === 'blockquote') {
                  return (
                    <blockquote
                      key={key}
                      className="rounded-r-lg border-l-3 border-[var(--vg-accent)] bg-[var(--vg-surface-subtle)] px-4 py-2.5 text-[13px] text-[var(--vg-text)]"
                    >
                      {block.lines.map((ql, qIdx) => (
                        <p key={`${key}-q-${qIdx}`}>{renderInlineNodes(ql, `${key}-q-${qIdx}`)}</p>
                      ))}
                    </blockquote>
                  );
                }

                if (block.type === 'code') {
                  return (
                    <div
                      key={key}
                      className="overflow-hidden rounded-xl border border-[var(--vg-border)] bg-[var(--vg-code-bg)]"
                    >
                      {block.lang && (
                        <div className="border-b border-[var(--vg-border)] bg-[var(--vg-surface)] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--vg-text-dim)]">
                          {block.lang}
                        </div>
                      )}
                      <pre className="overflow-x-auto p-3.5 font-mono text-[11.5px] leading-relaxed text-[var(--vg-text)]">
                        <code>{block.code}</code>
                      </pre>
                    </div>
                  );
                }

                if (block.type === 'ul') {
                  return (
                    <ul key={key} className="list-disc space-y-1.5 pl-5 text-[13.5px] text-[var(--vg-text-muted)]">
                      {block.items.map((item, itIdx) => (
                        <li key={`${key}-li-${itIdx}`} className="leading-relaxed">
                          {renderInlineNodes(item, `${key}-li-${itIdx}`)}
                        </li>
                      ))}
                    </ul>
                  );
                }

                if (block.type === 'ol') {
                  return (
                    <ol
                      key={key}
                      className="list-decimal space-y-1.5 pl-5 text-[13.5px] text-[var(--vg-text-muted)]"
                    >
                      {block.items.map((item, itIdx) => (
                        <li key={`${key}-oli-${itIdx}`} className="leading-relaxed">
                          {renderInlineNodes(item, `${key}-oli-${itIdx}`)}
                        </li>
                      ))}
                    </ol>
                  );
                }

                return (
                  <div
                    key={key}
                    className="overflow-x-auto rounded-xl border border-[var(--vg-border)]"
                  >
                    <table className="w-full border-collapse text-left text-[12px]">
                      <thead className="bg-[var(--vg-surface)] font-mono text-[11px] font-bold text-[var(--vg-text)]">
                        <tr>
                          {block.headers.map((h, hIdx) => (
                            <th
                              key={`${key}-th-${hIdx}`}
                              className="border-b border-[var(--vg-border)] px-3 py-2"
                            >
                              {renderInlineNodes(h, `${key}-th-${hIdx}`)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--vg-border)]">
                        {block.rows.map((row, rIdx) => (
                          <tr
                            key={`${key}-tr-${rIdx}`}
                            className={
                              rIdx % 2 === 1 ? 'bg-[var(--vg-surface-subtle)]' : 'bg-[var(--vg-panel)]'
                            }
                          >
                            {block.headers.map((_, cIdx) => (
                              <td
                                key={`${key}-td-${rIdx}-${cIdx}`}
                                className="px-3 py-2 align-top text-[var(--vg-text-muted)]"
                              >
                                {renderInlineNodes(row[cIdx] ?? '', `${key}-td-${rIdx}-${cIdx}`)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          </article>
        </div>

        {/* Footer Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-4 py-2 font-mono text-[10.5px] text-[var(--vg-text-dim)] sm:px-5">
          <span>
            {isVi ? activeDoc.titleVi : activeDoc.titleEn} · {docStats.wordsCount.toLocaleString()}{' '}
            {isVi ? 'từ' : 'words'}
          </span>
          <span>
            {isVi ? 'Nhấn ESC hoặc nền ngoài để đóng' : 'Press ESC or click backdrop to close'}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ProjectDocsDrawer;

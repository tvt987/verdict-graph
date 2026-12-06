import { describe, expect, it } from 'vitest';
import { PROJECT_DOCS_CATALOG, parseMarkdownBlocks } from '../ProjectDocsDrawer';
import overviewDoc from '../../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../../docs/02-user-guide.md?raw';
import techArchDoc from '../../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../../docs/04-engineering-skills.md?raw';

const EMOJI_AND_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const UNSAFE_HTML_TAG_REGEX = /<(script|iframe|object|embed|style|form)\b|on(error|load|click)\s*=|javascript:/i;

describe('Wave 18 Project Engineering Dossier & Embedded Docs Reader', () => {
  it('loads all 4 standalone markdown dossiers non-empty and wired into PROJECT_DOCS_CATALOG', () => {
    expect(PROJECT_DOCS_CATALOG).toHaveLength(4);
    expect(PROJECT_DOCS_CATALOG.map((d) => d.filename)).toEqual([
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ]);

    const rawDocs = [overviewDoc, userGuideDoc, techArchDoc, skillsDoc];
    for (let i = 0; i < rawDocs.length; i += 1) {
      expect(rawDocs[i].trim().length).toBeGreaterThan(2000);
      expect(PROJECT_DOCS_CATALOG[i].content).toBe(rawDocs[i]);
    }
  });

  it('verifies grounded codebase facts and required bilingual sections across all 4 docs', () => {
    expect(overviewDoc).toContain('VERDICT GRAPH v6.0');
    expect(overviewDoc).toContain('Chief Risk & Compliance Architect');
    expect(overviewDoc).toContain('Adversarial Verification Analyst');
    expect(overviewDoc).toContain('CP-02');
    expect(overviewDoc).toContain('OWASP LLM01-LLM10');

    expect(userGuideDoc).toContain('X-Ray Fork Cutaway');
    expect(userGuideDoc).toContain('Inject Prompt Shockwave');
    expect(userGuideDoc).toContain('Claim Ingest');
    expect(userGuideDoc).toContain('Contradiction Probe');
    expect(userGuideDoc).toContain('Policy Adjudicate');
    expect(userGuideDoc).toContain('Signed Verdict');

    expect(techArchDoc).toContain('React');
    expect(techArchDoc).toContain('^19.1.0');
    expect(techArchDoc).toContain('FastAPI');
    expect(techArchDoc).toContain('SwiftShader');
    expect(techArchDoc).toContain('tvt:pause-bg-webgl');
    expect(techArchDoc).toContain('Content-Security-Policy');
    expect(techArchDoc).toContain('tests/golden_vectors.json');

    expect(skillsDoc).toContain('PageRank');
    expect(skillsDoc).toContain('Tarjan');
    expect(skillsDoc).toContain('Benford');
    expect(skillsDoc).toContain('Pareto');
    expect(skillsDoc).toContain('Ed25519');
  });

  it('contains strictly zero forbidden UI emojis, dingbats, or HTML/script injection patterns', () => {
    for (const entry of PROJECT_DOCS_CATALOG) {
      const combined = [
        entry.tabVi,
        entry.tabEn,
        entry.titleVi,
        entry.titleEn,
        entry.content,
      ].join('\n');
      expect(EMOJI_AND_DINGBAT_REGEX.test(combined)).toBe(false);
      expect(UNSAFE_HTML_TAG_REGEX.test(entry.content)).toBe(false);
    }
  });

  it('parses headings, tables, code fences, and quick section jump anchors cleanly in pure TS', () => {
    for (const entry of PROJECT_DOCS_CATALOG) {
      const parsed = parseMarkdownBlocks(entry.content);
      expect(parsed.blocks.length).toBeGreaterThan(10);
      expect(parsed.sections.length).toBeGreaterThanOrEqual(4);
      expect(parsed.blocks.some((b) => b.type === 'table')).toBe(true);
    }
    const techParsed = parseMarkdownBlocks(techArchDoc);
    expect(techParsed.blocks.some((b) => b.type === 'code')).toBe(true);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_ITEMS, faqs, myths, statFigures, stats, usedSources, type SourceStatus } from '../src/content/awareness';
import { isValidIsoDate } from '../src/domain';

const ALLOWED: SourceStatus[] = ['primary', 'derived', 'secondary', 'own'];

describe('awareness content: a fact without a verified source fails the build', () => {
  it('has unique ids', () => {
    const ids = ALL_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(ALL_ITEMS.map((i) => [i.id, i] as const))('%s has text, a source, a date and an allowed status', (_id, item) => {
    expect(item.text.trim().length).toBeGreaterThan(5);
    expect(ALLOWED).toContain(item.status);
    expect(isValidIsoDate(item.lastVerified)).toBe(true);
    expect(item.sources.length).toBeGreaterThan(0);
    for (const s of item.sources) {
      expect(s.name.trim().length).toBeGreaterThan(3);
      if (item.status === 'own') expect(s.url.startsWith('#')).toBe(true);
      else expect(s.url, `${item.id} source url`).toMatch(/^https:\/\/[^\s/]+\.[^\s]+$/);
    }
    if (item.status === 'derived') expect(item.formula, `${item.id} needs a formula`).toBeTruthy();
    if (item.status === 'secondary') expect(item.reviewNote, `${item.id} needs a reviewNote`).toBeTruthy();
  });

  it('has the content the brief asks for', () => {
    expect(myths.length).toBeGreaterThanOrEqual(12);
    expect(faqs.length).toBeGreaterThanOrEqual(10);
    expect(stats.length).toBeGreaterThanOrEqual(3);
    for (const g of ['health', 'process', 'who']) expect(myths.some((m) => m.group === g)).toBe(true);
  });

  it('every big number shown on a stat card appears in its sourced text', () => {
    for (const fig of statFigures) {
      const item = stats.find((s) => s.id === fig.id);
      expect(item, fig.id).toBeDefined();
      const haystack = `${item?.text} ${item?.formula ?? ''}`;
      expect(haystack, `${fig.id} shows ${fig.value}`).toContain(fig.value.toFixed(fig.decimals));
    }
  });

  it('every secondary item is listed in docs/NEEDS_HUMAN_REVIEW.md', () => {
    const doc = readFileSync(new URL('../docs/NEEDS_HUMAN_REVIEW.md', import.meta.url), 'utf8');
    const missing = ALL_ITEMS.filter((i) => i.status === 'secondary' && !doc.includes(`\`${i.id}\``)).map((i) => i.id);
    expect(missing).toEqual([]);
  });

  it('never hard-codes a number-of-lives claim that no source supports', () => {
    const text = ALL_ITEMS.map((i) => i.text).join(' ').toLowerCase();
    expect(text).not.toMatch(/up to (three|3) (lives|patients)/);
    expect(text).not.toMatch(/every two seconds.*someone|someone.*every two seconds/);
  });

  it('lists outside sources for the footer', () => {
    const s = usedSources();
    expect(s.length).toBeGreaterThan(5);
    expect(s.every((x) => x.source.url.startsWith('https://'))).toBe(true);
  });
});

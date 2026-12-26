import { describe, it, expect } from 'vitest';
import {
  makeQuote,
  locateQuote,
  highlightId,
  normalizeColor,
  CONTEXT,
  type QuoteSelector,
} from '../src/lib/highlights';

const TEXT =
  'PIM requires Entra ID P2 licensing. Conditional Access requires Entra ID P1. ' +
  'Continuous Access Evaluation pushes critical events. PIM requires Entra ID P2 again.';

describe('makeQuote', () => {
  it('captures the exact span plus bounded context on each side', () => {
    const start = TEXT.indexOf('Entra ID P2');
    const q = makeQuote(TEXT, start, start + 'Entra ID P2'.length);
    expect(q.exact).toBe('Entra ID P2');
    expect(q.prefix.endsWith('PIM requires ')).toBe(true);
    expect(q.suffix.startsWith(' licensing')).toBe(true);
    expect(q.prefix.length).toBeLessThanOrEqual(CONTEXT);
    expect(q.suffix.length).toBeLessThanOrEqual(CONTEXT);
  });

  it('clamps context at the document boundaries', () => {
    const q = makeQuote(TEXT, 0, 3); // "PIM"
    expect(q.exact).toBe('PIM');
    expect(q.prefix).toBe('');
  });
});

describe('locateQuote', () => {
  it('re-finds a unique quote', () => {
    const sel: QuoteSelector = { exact: 'Conditional Access', prefix: 'licensing. ', suffix: ' requires' };
    const hit = locateQuote(TEXT, sel);
    expect(hit).not.toBeNull();
    expect(TEXT.slice(hit!.start, hit!.end)).toBe('Conditional Access');
  });

  it('disambiguates a repeated quote using surrounding context', () => {
    // "Entra ID P2" appears twice; context must pick the SECOND occurrence.
    const secondStart = TEXT.lastIndexOf('Entra ID P2');
    const sel = makeQuote(TEXT, secondStart, secondStart + 'Entra ID P2'.length);
    const hit = locateQuote(TEXT, sel);
    expect(hit).not.toBeNull();
    expect(hit!.start).toBe(secondStart);
  });

  it('picks the first occurrence when both are equally plausible', () => {
    const sel: QuoteSelector = { exact: 'Entra ID P2', prefix: '', suffix: '' };
    const hit = locateQuote(TEXT, sel);
    expect(hit!.start).toBe(TEXT.indexOf('Entra ID P2'));
  });

  it('returns null for an orphaned quote (text no longer present)', () => {
    const sel: QuoteSelector = { exact: 'Defender for Quantum', prefix: '', suffix: '' };
    expect(locateQuote(TEXT, sel)).toBeNull();
  });

  it('returns null for an empty exact', () => {
    expect(locateQuote(TEXT, { exact: '', prefix: '', suffix: '' })).toBeNull();
  });
});

describe('highlightId', () => {
  it('is stable for the same slug + quote', () => {
    const sel = makeQuote(TEXT, 0, 3);
    expect(highlightId('/cheat/', sel)).toBe(highlightId('/cheat/', sel));
  });

  it('differs across pages for the same quote', () => {
    const sel = makeQuote(TEXT, 0, 3);
    expect(highlightId('/cheat/', sel)).not.toBe(highlightId('/appendix/', sel));
  });

  it('differs for the two same-text occurrences (context differs)', () => {
    const first = makeQuote(TEXT, TEXT.indexOf('Entra ID P2'), TEXT.indexOf('Entra ID P2') + 11);
    const second = makeQuote(TEXT, TEXT.lastIndexOf('Entra ID P2'), TEXT.lastIndexOf('Entra ID P2') + 11);
    expect(highlightId('/cheat/', first)).not.toBe(highlightId('/cheat/', second));
  });

  it('is 12 lowercase hex chars', () => {
    const id = highlightId('/cheat/', makeQuote(TEXT, 0, 3));
    expect(id).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('normalizeColor', () => {
  it('passes through known colors', () => {
    expect(normalizeColor('green')).toBe('green');
  });
  it('falls back to yellow for unknown/garbage', () => {
    expect(normalizeColor('chartreuse')).toBe('yellow');
    expect(normalizeColor(undefined)).toBe('yellow');
    expect(normalizeColor(42)).toBe('yellow');
  });
});

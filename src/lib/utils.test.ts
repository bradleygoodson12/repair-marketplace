import { describe, expect, it } from 'vitest';

import { formatCents, formatDate, parsePriceInput } from './utils';

describe('formatCents', () => {
  it('formats whole dollar amounts', () => {
    expect(formatCents(2000)).toBe('$20.00');
  });

  it('formats amounts with cents', () => {
    expect(formatCents(14999)).toBe('$149.99');
  });

  it('formats zero', () => {
    expect(formatCents(0)).toBe('$0.00');
  });
});

describe('parsePriceInput', () => {
  it('parses a plain number as a single price', () => {
    expect(parsePriceInput('250')).toEqual({ priceCents: 25000, priceMaxCents: null });
  });

  it('accepts a leading dollar sign', () => {
    expect(parsePriceInput('$250')).toEqual({ priceCents: 25000, priceMaxCents: null });
  });

  it('parses a hyphen range', () => {
    expect(parsePriceInput('200-400')).toEqual({ priceCents: 20000, priceMaxCents: 40000 });
  });

  it('parses a range with spaces and dollar signs on both ends', () => {
    expect(parsePriceInput('$200 - $400')).toEqual({ priceCents: 20000, priceMaxCents: 40000 });
  });

  it('parses a range written with "to"', () => {
    expect(parsePriceInput('200 to 400')).toEqual({ priceCents: 20000, priceMaxCents: 40000 });
  });

  it('parses a range using an en dash', () => {
    expect(parsePriceInput('200–400')).toEqual({ priceCents: 20000, priceMaxCents: 40000 });
  });

  it('rejects a range where the high end is not greater than the low end', () => {
    expect(parsePriceInput('400-200')).toBeNull();
    expect(parsePriceInput('200-200')).toBeNull();
  });

  it('rejects zero, negative, or non-numeric input', () => {
    expect(parsePriceInput('0')).toBeNull();
    expect(parsePriceInput('-50')).toBeNull();
    expect(parsePriceInput('abc')).toBeNull();
    expect(parsePriceInput('')).toBeNull();
  });

  it('rejects more than two parts', () => {
    expect(parsePriceInput('100-200-300')).toBeNull();
  });
});

describe('formatDate', () => {
  it('formats a Date object as "Mon D, YYYY"', () => {
    expect(formatDate(new Date('2026-03-05T12:00:00Z'))).toBe('Mar 5, 2026');
  });

  it('formats a date string the same way', () => {
    expect(formatDate('2026-03-05T12:00:00Z')).toBe('Mar 5, 2026');
  });
});

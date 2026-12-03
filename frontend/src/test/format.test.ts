import { describe, expect, it } from 'vitest';
import {
  formatCompactUsd,
  formatNumber,
  formatPct,
  formatPrice,
  formatTime,
  toneForChange,
} from '../lib/format.js';

describe('formatters', () => {
  it('formats prices with adaptive precision', () => {
    expect(formatPrice(94218.4)).toBe('$94,218.40');
    expect(formatPrice(0.484)).toBe('$0.4840');
    expect(formatPrice(0.000021)).toBe('$0.00002100');
    expect(formatPrice(null)).toBe('—');
  });

  it('formats percentages with explicit sign', () => {
    expect(formatPct(1.5)).toBe('+1.50%');
    expect(formatPct(-2.14)).toBe('-2.14%');
    expect(formatPct(0, false)).toBe('0.00%');
  });

  it('formats compact USD and numbers', () => {
    expect(formatCompactUsd(2_082_581_901_969)).toBe('$2.1T');
    expect(formatNumber(1234)).toBe('1,234');
  });

  it('maps change tones and invalid times', () => {
    expect(toneForChange(1)).toBe('positive');
    expect(toneForChange(-1)).toBe('negative');
    expect(toneForChange(null)).toBe('muted');
    expect(formatTime('not-a-date')).toBe('—');
  });
});

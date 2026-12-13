import { describe, expect, it } from 'vitest';
import { fromCents, toCents } from '../../src/utils/money';

describe('Money integer-cents helpers (Unit)', () => {
  it('converts decimal prices to exact integer cents without float drift', () => {
    expect(toCents(0)).toBe(0);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(499.5)).toBe(49950);
    expect(fromCents(1999)).toBe(19.99);
  });

  it('rejects negative prices or more than 2 decimal places', () => {
    expect(() => toCents(-1)).toThrow();
    expect(() => toCents(10.999)).toThrow();
  });
});

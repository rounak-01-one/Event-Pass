import { describe, expect, it } from 'vitest';
import { calculateTotalPriceCents } from '../../src/services/bookingService';
import { fromCents } from '../../src/utils/money';

describe('Booking price snapshot helper (Unit)', () => {
  it('computes exact booking total in cents without float rounding errors', () => {
    const totalCents = calculateTotalPriceCents(1999, 3);
    expect(totalCents).toBe(5997);
    expect(fromCents(totalCents)).toBe(59.97);
  });

  it('rejects non-integer or non-positive ticket quantities', () => {
    expect(() => calculateTotalPriceCents(1000, 0)).toThrow();
    expect(() => calculateTotalPriceCents(1000, -1)).toThrow();
    expect(() => calculateTotalPriceCents(1000, 1.5)).toThrow();
  });
});

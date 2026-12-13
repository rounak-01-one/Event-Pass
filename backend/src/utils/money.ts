export function toCents(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error('Amount must be a non-negative finite number');
  }
  const scaled = amount * 100;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) > 1e-6) {
    throw new Error('Amount cannot have more than 2 decimal places');
  }
  return rounded;
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function hasAtMostTwoDecimals(amount: number): boolean {
  if (!Number.isFinite(amount) || amount < 0) {
    return false;
  }
  const scaled = amount * 100;
  return Math.abs(scaled - Math.round(scaled)) <= 1e-6;
}

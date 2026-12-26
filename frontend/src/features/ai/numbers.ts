export const count = (value: number) => value.toLocaleString('en-US');

/** "$9.60". An answer costs less than a cent, so a tiny amount isn't shown as nothing. */
export function dollars(value: number): string {
  if (value > 0 && value < 0.01) return '<$0.01';
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

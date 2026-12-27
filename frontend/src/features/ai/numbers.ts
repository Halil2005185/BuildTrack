import { numberLocale } from '../../i18n';

export const count = (value: number) => value.toLocaleString(numberLocale);

/** "$9.60". An answer costs less than a cent, so a tiny amount isn't shown as nothing. */
export function dollars(value: number): string {
  if (value > 0 && value < 0.01) return '<$0.01';
  return value.toLocaleString(numberLocale, { style: 'currency', currency: 'USD' });
}

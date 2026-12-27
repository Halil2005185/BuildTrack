import { locale, numberLocale } from '../i18n';
import { useAuthStore } from '../store/authStore';

/** An amount in the currency of the company: "₺1,200", or "₺1,200.50" with 2 decimals. */
export function formatCurrency(value: number, decimals = 0): string {
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency: useAuthStore.getState().user?.company_currency ?? 'USD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDate(date: string | null | undefined, options?: Intl.DateTimeFormatOptions): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat(locale, options ?? { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(`${date.slice(0, 10)}T00:00:00`),
  );
}

/** Today, YYYY-MM-DD: at the site when its time zone is given, otherwise here. */
export const todayInput = (timeZone?: string) => dateAt(new Date(), timeZone);

/** The date of a moment on the calendar of the site, YYYY-MM-DD. */
export function dateAt(moment: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(moment);
}

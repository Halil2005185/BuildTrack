/** 1200 → "$1,200" or "₺1,200" */
export function money(amount: number, currency: string): string {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }).format(amount);
}

const known = new Set(Intl.supportedValuesOf("currency"));
export const isCurrency = (code: string) => known.has(code);

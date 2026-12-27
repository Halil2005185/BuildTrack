// The language of the interface. English is written in the code: t('Save changes') gives the text itself, or its
// translation from tr.json / ar.json. A text without a translation stays English; a test finds those.
// The words are loaded once, before the app starts (see main.tsx), so t() also works outside components.
// Changing the language loads the page again.

export const languages = { en: 'English', tr: 'Türkçe', ar: 'العربية' };
export type Language = keyof typeof languages;

export interface Words {
  /** Texts of the pages. */
  ui: Record<string, string>;
  /** Texts the server sends, with {0} for the parts that change. */
  server: Record<string, string>;
}

const STORAGE_KEY = 'siteboard-language';

function firstLanguage(): Language {
  const known = (code: string | null): code is Language => !!code && Object.hasOwn(languages, code);
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (known(saved)) return saved;
  } catch {
    // Private windows may not allow it.
  }
  const browser = navigator.language.slice(0, 2);
  return known(browser) ? browser : 'en';
}

export const language = firstLanguage();

/** For dates: the months are written in the language. Arabic keeps the digits 0-9, like the rest of the app. */
export const locale = { en: 'en-GB', tr: 'tr-TR', ar: 'ar-SY-u-nu-latn' }[language];
/** For amounts: 1,200.50 or 1.200,50 */
export const numberLocale = language === 'tr' ? 'tr-TR' : 'en-US';

let words: Words = { ui: {}, server: {} };
let patterns: { match: RegExp; translation: string }[] = [];

export function setWords(next: Words) {
  words = next;
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  patterns = Object.entries(next.server)
    .filter(([text]) => text.includes('{0}'))
    .map(([text, translation]) => ({ match: new RegExp(`^${text.split(/\{\d+\}/).map(escape).join('(.+?)')}$`, 's'), translation }));
}

export async function loadLanguage() {
  if (language === 'tr') setWords((await import('./tr.json')).default);
  if (language === 'ar') setWords((await import('./ar.json')).default);
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
}

export function changeLanguage(next: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Then it is chosen again next time.
  }
  window.location.reload();
}

const fill = (text: string, values: unknown[]) => text.replace(/\{(\d+)\}/g, (place, i) => String(values[Number(i)] ?? place));

// Arabic has other words for one, two, 3-10 and 11+: "طابق واحد|طابقان|{0} طوابق|{0} طابقاً".
const arabicForms = new Intl.PluralRules('ar');
function form(text: string, count: unknown): string {
  const forms = text.split('|');
  if (forms.length === 1) return text;
  const kind = arabicForms.select(Number(String(count).replace(/,/g, '')));
  return forms[{ zero: 3, one: 0, two: 1, few: 2, many: 3, other: 3 }[kind]];
}

/** t('{0} of {1} floors', 3, 9) */
export function t(text: string, ...values: unknown[]): string {
  const result = fill(form(words.ui[text] ?? text, values[0]), values);
  // "Istanbul · 3 طوابق": without this invisible mark the browser puts the 3 on the side of the English word.
  return language === 'ar' && /^\d/.test(result) ? `\u200f${result}` : result;
}

/** A word that comes from the data, like the name of a standard stage. The own names stay as written. */
export const known = (text: string) => words.server[text] ?? text;

/** plural(n, '1 floor', '{0} floors') */
export const plural = (count: number, one: string, many: string) => (count === 1 ? t(one) : t(many, count));

/** A message of the server. The changing parts can be known words too, like the name of a stage. */
export function tServer(text: string): string {
  const translation = words.server[text] ?? words.ui[text];
  if (translation) return translation;
  for (const { match, translation } of patterns) {
    const found = match.exec(text);
    if (found) return fill(translation, found.slice(1).map(tList));
  }
  return text;
}

/** "Steel, Concrete on Ground" and "Tower A · Concrete": every part by itself. */
function tList(text: string): string {
  for (const separator of [' · ', ', ']) {
    if (text.includes(separator)) return text.split(separator).map(tList).join(separator);
  }
  return tServer(text);
}

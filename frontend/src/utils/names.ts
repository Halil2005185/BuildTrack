import { t } from '../i18n';

/** "Ali, Sami, Omar and 12 more". known = those whose names are here; total = all who are chosen. */
export function chosenNames(known: { name: string }[], total: number): string {
  const names = known.slice(0, 3).map((person) => person.name);
  if (names.length === 0) return t('{0} selected', total);
  return `${names.join(', ')}${total > names.length ? ` ${t('and {0} more', total - names.length)}` : ''}`;
}

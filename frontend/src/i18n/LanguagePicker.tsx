import { changeLanguage, language, languages, type Language } from '.';

/** Always in the language itself, so everyone finds their own. */
export function LanguagePicker({ className = '' }: { className?: string }) {
  return (
    <select aria-label="Language / Dil / اللغة" value={language} onChange={(event) => changeLanguage(event.target.value as Language)}
      className={`h-9 cursor-pointer rounded-md border border-line bg-surface px-2 text-xs font-semibold text-primary ${className}`}>
      {Object.entries(languages).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
    </select>
  );
}

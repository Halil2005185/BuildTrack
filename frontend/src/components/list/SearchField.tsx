import { useEffect, useRef, useState } from 'react';

const WAIT = 300;

/** Searches when the typing stops for a moment, not on every letter. */
export function SearchField({ value, onSearch, label, className = '' }: { value: string | undefined; onSearch: (search: string) => void; label: string; className?: string }) {
  const [text, setText] = useState(value ?? '');
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <input type="search" aria-label={label} placeholder={label} value={text} maxLength={100}
      onChange={(event) => {
        const next = event.target.value;
        setText(next);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => onSearch(next.trim()), next ? WAIT : 0);
      }}
      onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
      className={`h-10 min-w-0 rounded-md border border-line bg-surface px-3 text-sm text-primary max-sm:basis-full max-sm:text-base ${className}`} />
  );
}

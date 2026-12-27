import { useState } from 'react';
import { ShowMore } from '../components/ui/ShowMore';

const STEP = 100;

/** Only the first rows of a long list are drawn, so the page stays fast with thousands of people. */
export function useFirstRows<T>(rows: T[]) {
  const [count, setCount] = useState(STEP);
  return { first: rows.slice(0, count), more: <ShowMore shown={Math.min(count, rows.length)} total={rows.length} onMore={() => setCount(count + STEP)} /> };
}

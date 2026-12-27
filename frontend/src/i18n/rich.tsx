import { Fragment, type ReactNode } from 'react';
import { t } from '.';

/** A sentence with bold or other parts in it: <Rich text="Delete {0}?" values={[<strong>…</strong>]} />. The order can change with the language. */
export function Rich({ text, values }: { text: string; values: ReactNode[] }) {
  return t(text, ...values.map((_, i) => `\u0000${i}\u0000`)).split('\u0000').map((part, i) => <Fragment key={i}>{i % 2 ? values[Number(part)] : part}</Fragment>);
}

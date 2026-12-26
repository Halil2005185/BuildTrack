import type { AiBalance } from '../../types/ai';
import { count } from './numbers';

/** The warning for the company admin when the AI messages run out. */
export function AiNotice({ balance }: { balance?: AiBalance }) {
  if (!balance?.low) return null;
  return (
    <p role="status" className="m-0 rounded-md border border-danger-border bg-danger-light px-4 py-3 text-sm text-danger">
      {balance.left === 0
        ? 'The AI messages of your company are used up. The help chat gives ready answers until a new package is added.'
        : `Only ${count(balance.left)} AI messages are left for your company. Order a new package in time.`}
    </p>
  );
}

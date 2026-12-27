import { t } from '../../i18n';
import type { AiBalance } from '../../types/ai';
import { count } from './numbers';

/** The warning for the company admin when the AI messages run out. */
export function AiNotice({ balance }: { balance?: AiBalance }) {
  if (!balance?.low) return null;
  return (
    <p role="status" className="m-0 rounded-md border border-danger-border bg-danger-light px-4 py-3 text-sm text-danger">
      {balance.left === 0
        ? t('The AI messages of your company are used up. The help chat gives ready answers until a new package is added.')
        : t('Only {0} AI messages are left for your company. Order a new package in time.', count(balance.left))}
    </p>
  );
}

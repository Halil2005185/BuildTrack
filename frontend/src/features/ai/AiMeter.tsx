import { Rich } from '../../i18n/rich';
import type { AiBalance } from '../../types/ai';
import { count } from './numbers';

/** How many messages are left, with a bar. */
export function AiMeter({ balance: { bought, left, low } }: { balance: AiBalance }) {
  return (
    <div>
      <p className="m-0 text-sm text-muted">
        <Rich text="{0} of {1} messages left" values={[<strong className={`text-xl tabular-nums ${low ? 'text-danger' : 'text-primary'}`}>{count(left)}</strong>, count(bought)]} />
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-page" aria-hidden>
        <div className={`h-full rounded-full ${low ? 'bg-danger' : 'bg-brand'}`} style={{ width: `${bought ? (left / bought) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

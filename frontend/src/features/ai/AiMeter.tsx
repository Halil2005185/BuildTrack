import type { AiBalance } from '../../types/ai';
import { count } from './numbers';

/** How many messages are left, with a bar. */
export function AiMeter({ balance: { bought, left, low } }: { balance: AiBalance }) {
  return (
    <div>
      <p className="m-0 text-sm text-muted">
        <strong className={`text-xl tabular-nums ${low ? 'text-danger' : 'text-primary'}`}>{count(left)}</strong> of {count(bought)} messages left
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-page" aria-hidden>
        <div className={`h-full rounded-full ${low ? 'bg-danger' : 'bg-brand'}`} style={{ width: `${bought ? (left / bought) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

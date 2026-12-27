import { useState } from 'react';

/** Ticked people of a list with pages. They stay ticked on the other pages; "everyone" is all who match, not only this page. */
export function useChosen<T>({ page, idOf, choosable, loadIds }: { page: T[]; idOf: (row: T) => string | null; choosable: number; loadIds: () => Promise<string[]> }) {
  const [chosen, setChosen] = useState<ReadonlyMap<string, T | undefined>>(new Map());   // undefined = on a page that was not opened
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const onPage = new Map(page.flatMap((row) => { const id = idOf(row); return id ? [[id, row] as const] : []; }));

  function choose(ids: string[], on: boolean) {
    setChosen((before) => {
      const next = new Map(before);
      for (const id of ids) if (on) next.set(id, onPage.get(id) ?? before.get(id)); else next.delete(id);
      return next;
    });
  }

  async function chooseAll(on: boolean) {
    setError(null);
    if (choosable <= onPage.size) return choose([...onPage.keys()], on);
    setLoading(true);
    try {
      choose(await loadIds(), on);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }

  return {
    chosen, choose, chooseAll, loading, error,
    clear: () => setChosen(new Map()),
    all: onPage.size > 0 && chosen.size >= choosable && [...onPage.keys()].every((id) => chosen.has(id)),
  };
}

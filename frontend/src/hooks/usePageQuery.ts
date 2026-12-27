import { useSearchParams } from 'react-router-dom';
import { FIRST_PAGE, PAGE_SIZES, type PageQuery } from '../types/page';

/** The page, the search and the filters of a list. They are in the address, so they are still there after loading the page again. */
export function usePageQuery(filters: string[] = []) {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));
  const query: PageQuery = {
    page: Number.isInteger(page) && page > 0 ? page : FIRST_PAGE.page,
    size: PAGE_SIZES.includes(size) ? size : FIRST_PAGE.size,
  };
  for (const name of ['search', ...filters]) query[name] = params.get(name) || undefined;

  /** Another search or filter starts on the first page again. */
  function change(changes: Partial<PageQuery>) {
    setParams((before) => {
      const next = new URLSearchParams(before);
      if (!('page' in changes)) next.delete('page');
      for (const [name, value] of Object.entries(changes)) {
        if (value === undefined || value === '' || value === FIRST_PAGE[name]) next.delete(name);
        else next.set(name, String(value));
      }
      return next;
    }, { replace: true });
  }

  const filtered = ['search', ...filters].some((name) => query[name]);
  return { query, change, filtered };
}

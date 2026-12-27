/** What a list asks the server for: ?page=2&size=20&search=ali and the filters of the list. */
export interface PageQuery {
  page: number;
  size: number;
  search?: string;
  [filter: string]: string | number | undefined;
}

export const PAGE_SIZES = [10, 20, 50];
export const FIRST_PAGE: PageQuery = { page: 1, size: 20 };

/** For LIMIT and OFFSET. */
export const limitOf = ({ page, size }: { page: number; size: number }) => ({ limit: size, offset: (page - 1) * size });

/** For ILIKE: the text anywhere in the column. % and _ are searched as they are written. */
export const contains = (search: string) => `%${search.replace(/[\\%_]/g, "\\$&")}%`;

/** For LIMIT and OFFSET. */
export const limitOf = ({ page, size }: { page: number; size: number }) => ({ limit: size, offset: (page - 1) * size });

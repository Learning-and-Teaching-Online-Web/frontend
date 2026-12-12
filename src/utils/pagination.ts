export const DEFAULT_QUIZ_PAGE_SIZE = 5;

export interface PaginatedResult<T> {
  items: T[];
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

/**
 * Slices an item list for a target 1-based page and clamps out-of-bounds pages
 * so callers always render a valid slice when items shrink or grow.
 */
export function paginateItems<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number = DEFAULT_QUIZ_PAGE_SIZE
): PaginatedResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safeRequestedPage = Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1;
  const currentPage = Math.min(Math.max(1, safeRequestedPage), totalPages);

  if (totalItems === 0) {
    return {
      items: [],
      currentPage: 1,
      pageSize: safePageSize,
      totalItems: 0,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
    };
  }

  const zeroBasedStart = (currentPage - 1) * safePageSize;
  const zeroBasedEnd = Math.min(zeroBasedStart + safePageSize, totalItems);

  return {
    items: items.slice(zeroBasedStart, zeroBasedEnd),
    currentPage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex: zeroBasedStart + 1,
    endIndex: zeroBasedEnd,
  };
}


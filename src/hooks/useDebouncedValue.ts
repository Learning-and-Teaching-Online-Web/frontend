import { useEffect, useState } from 'react';

export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Lập lịch cập nhật giá trị sau `delayMs` và trả về hàm hủy timer cũ.
 */
export function scheduleDebouncedUpdate<T>(
  value: T,
  delayMs: number,
  onApply: (nextValue: T) => void
): () => void {
  const timer = setTimeout(() => {
    onApply(value);
  }, delayMs);

  return () => clearTimeout(timer);
}

export function useDebouncedValue<T>(value: T, delayMs = SEARCH_DEBOUNCE_MS): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    return scheduleDebouncedUpdate(value, delayMs, setDebouncedValue);
  }, [value, delayMs]);

  return debouncedValue;
}


import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEARCH_DEBOUNCE_MS, scheduleDebouncedUpdate } from '../useDebouncedValue';

describe('scheduleDebouncedUpdate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('trì hoãn cập nhật đúng thời gian debounce và bỏ qua các lần gõ trung gian', () => {
    const onApply = vi.fn();

    const cancel1 = scheduleDebouncedUpdate('H', SEARCH_DEBOUNCE_MS, onApply);
    vi.advanceTimersByTime(100);
    cancel1();

    const cancel2 = scheduleDebouncedUpdate('Hó', SEARCH_DEBOUNCE_MS, onApply);
    vi.advanceTimersByTime(150);
    cancel2();

    scheduleDebouncedUpdate('Hóa', SEARCH_DEBOUNCE_MS, onApply);
    vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    expect(onApply).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith('Hóa');
  });
});


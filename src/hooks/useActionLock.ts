import { useCallback, useEffect, useRef, useState } from 'react';

export interface RunWithLockOptions {
  /** Thời gian cooldown giữ nút khóa sau khi thao tác hoàn tất (mặc định 500ms). */
  cooldownMs?: number;
  /** Bỏ qua cooldown nếu hàm ném lỗi để người dùng sửa và thử lại ngay (mặc định true). */
  skipCooldownOnError?: boolean;
}

/**
 * Đọc File sang base64 DataURL dưới dạng Promise để dùng gọn bên trong runWithLock,
 * đảm bảo nút bị khóa ngay trước khi FileReader bắt đầu đọc tệp.
 */
export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Hook khóa thao tác chống bấm đúp (double-click / nhấn Enter liên tục) đồng bộ ngay từ tick đầu tiên.
 * - Dùng `useRef` để chặn click lần 2 ngay lập tức trước cả khi React re-render.
 * - Dùng `useState` để cập nhật trạng thái `disabled` & text `"Đang xử lý..."` trên nút.
 * - Tự động giữ khóa thêm một khoảng cooldown ngắn (mặc định 500ms) sau khi hoàn tất.
 */
export function useActionLock(defaultCooldownMs = 500) {
  const lockedRef = useRef<Set<string>>(new Set());
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const mountedRef = useRef(true);
  const [lockedMap, setLockedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      timersRef.current.forEach((timer) => clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  const syncLockState = useCallback((key: string, locked: boolean) => {
    if (!mountedRef.current) return;
    setLockedMap((prev) => {
      if (Boolean(prev[key]) === locked) return prev;
      if (!locked) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: true };
    });
  }, []);

  const acquireLock = useCallback(
    (key = 'default'): boolean => {
      if (lockedRef.current.has(key)) {
        return false;
      }
      const existingTimer = timersRef.current.get(key);
      if (existingTimer) {
        clearTimeout(existingTimer);
        timersRef.current.delete(key);
      }
      lockedRef.current.add(key);
      syncLockState(key, true);
      return true;
    },
    [syncLockState],
  );

  const releaseLock = useCallback(
    (key = 'default', cooldownMs = defaultCooldownMs): void => {
      const clearNow = () => {
        timersRef.current.delete(key);
        lockedRef.current.delete(key);
        syncLockState(key, false);
      };

      const existingTimer = timersRef.current.get(key);
      if (existingTimer) {
        clearTimeout(existingTimer);
        timersRef.current.delete(key);
      }

      if (cooldownMs > 0) {
        const timer = setTimeout(clearNow, cooldownMs);
        timersRef.current.set(key, timer);
      } else {
        clearNow();
      }
    },
    [defaultCooldownMs, syncLockState],
  );

  const runWithLock = useCallback(
    async <T,>(
      key: string,
      action: () => Promise<T> | T,
      options?: RunWithLockOptions,
    ): Promise<T | undefined> => {
      if (!acquireLock(key)) {
        return undefined;
      }
      const cooldown = options?.cooldownMs ?? defaultCooldownMs;
      const skipCooldownOnError = options?.skipCooldownOnError ?? true;
      let failed = false;

      try {
        return await action();
      } catch (err) {
        failed = true;
        throw err;
      } finally {
        releaseLock(key, failed && skipCooldownOnError ? 0 : cooldown);
      }
    },
    [acquireLock, defaultCooldownMs, releaseLock],
  );

  const isLocked = useCallback(
    (key = 'default'): boolean => Boolean(lockedMap[key]),
    [lockedMap],
  );

  const isAnyLocked = useCallback(
    (): boolean => Object.keys(lockedMap).length > 0,
    [lockedMap],
  );

  return {
    isLocked,
    isAnyLocked,
    runWithLock,
    acquireLock,
    releaseLock,
    lockedMap,
  };
}

export default useActionLock;

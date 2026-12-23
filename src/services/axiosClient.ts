import axios, { type AxiosRequestConfig, type AxiosResponse } from 'axios';
import authStorage from '../utils/authStorage';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const DEFAULT_COOLDOWN_MS = 500;

export interface DuplicateRequestError extends Error {
  isDuplicateRequest: true;
  code: 'DUPLICATE_REQUEST';
}

export function createDuplicateRequestError(): DuplicateRequestError {
  const err = new Error('Yêu cầu đang được xử lý.') as DuplicateRequestError;
  err.name = 'DuplicateRequestError';
  err.isDuplicateRequest = true;
  err.code = 'DUPLICATE_REQUEST';
  return err;
}

export function isDuplicateRequestError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    isDuplicateRequest?: boolean;
    code?: string;
    response?: { status?: number; data?: { code?: string } };
  };
  return Boolean(
    candidate.isDuplicateRequest ||
      candidate.code === 'DUPLICATE_REQUEST' ||
      (candidate.response?.status === 409 && candidate.response?.data?.code === 'DUPLICATE_REQUEST'),
  );
}

const inFlightMutations = new Set<string>();
const mutationCooldownUntil = new Map<string, number>();

/** Chỉ dùng cho unit test. */
export function resetAxiosMutationGuard(): void {
  inFlightMutations.clear();
  mutationCooldownUntil.clear();
}

function isExemptMutationUrl(url?: string): boolean {
  if (!url) return false;
  const normalized = url.split('?')[0];
  if (normalized.includes('/auth/refresh')) return true;
  if (normalized.includes('/payments/zalopay/verify')) return true;
  if (/\/attendance\/(heartbeat|leave)$/.test(normalized)) return true;
  if (/\/watch-progress$/.test(normalized)) return true;
  return false;
}

function fastStringFingerprint(str: string): string {
  if (str.length <= 256) return str;
  // Tránh serialize/so sánh toàn bộ chuỗi base64 dài nhiều MB
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(str.length / 256));
  for (let i = 0; i < str.length; i += step) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `len:${str.length}:h:${hash >>> 0}:${str.slice(0, 32)}:${str.slice(-32)}`;
}

function serializePayloadForKey(data: unknown): string {
  if (data === undefined || data === null) return '';
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    const parts: string[] = [];
    data.forEach((value, key) => {
      if (typeof File !== 'undefined' && value instanceof File) {
        parts.push(`${key}=file:${value.name}:${value.size}:${value.lastModified}`);
      } else {
        parts.push(`${key}=${fastStringFingerprint(String(value))}`);
      }
    });
    parts.sort();
    return `fd:${parts.join('&')}`;
  }
  if (typeof data === 'string') {
    return fastStringFingerprint(data);
  }
  try {
    const stable = (val: unknown): unknown => {
      if (val === null || typeof val !== 'object') {
        return typeof val === 'string' ? fastStringFingerprint(val) : val;
      }
      if (Array.isArray(val)) return val.map(stable);
      const obj = val as Record<string, unknown>;
      const sorted: Record<string, unknown> = {};
      for (const k of Object.keys(obj).sort()) {
        sorted[k] = stable(obj[k]);
      }
      return sorted;
    };
    return JSON.stringify(stable(data));
  } catch {
    return String(data);
  }
}

function buildMutationKey(method: string, url: string | undefined, data: unknown): string {
  const cleanUrl = (url || '').split('?')[0].replace(/\/+$/, '');
  return `${method}|${cleanUrl}|${serializePayloadForKey(data)}`;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

const axiosClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Flag để tránh nhiều request refresh cùng lúc
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (error: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

// Interceptor cho các request (Gửi kèm Access Token và X-Idempotency-Key cho mọi request ghi)
axiosClient.interceptors.request.use(
  (config) => {
    const token = authStorage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const method = (config.method || 'GET').toUpperCase();
    if (WRITE_METHODS.has(method) && !isExemptMutationUrl(config.url)) {
      if (!config.headers['X-Idempotency-Key'] && !config.headers['x-idempotency-key']) {
        config.headers['X-Idempotency-Key'] = generateIdempotencyKey();
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor cho các response (Tự động refresh token khi nhận lỗi 401)
axiosClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Nếu nhận lỗi 401 và không phải là request đăng nhập/refresh
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/signin') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return axiosClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = authStorage.getRefreshToken();
      if (!refreshToken) {
        isRefreshing = false;
        handleAuthFailure();
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        const newAccessToken = data?.data?.access_token;

        if (newAccessToken) {
          authStorage.updateAccessToken(newAccessToken);
          axiosClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

          processQueue(null, newAccessToken);
          isRefreshing = false;
          return axiosClient(originalRequest);
        } else {
          throw new Error('Refresh token failed to issue access token');
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        isRefreshing = false;
        handleAuthFailure();
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

// Lớp chặn bấm đúp toàn cục trên các method ghi (POST / PUT / PATCH / DELETE)
function guardMutationCall<T = any, R = AxiosResponse<T>>(
  method: string,
  url: string | undefined,
  data: unknown,
  config: (AxiosRequestConfig & { _retry?: boolean; skipDuplicateGuard?: boolean }) | undefined,
  executor: () => Promise<R>,
): Promise<R> {
  const upperMethod = method.toUpperCase();
  if (
    !WRITE_METHODS.has(upperMethod) ||
    config?._retry ||
    config?.skipDuplicateGuard ||
    isExemptMutationUrl(url)
  ) {
    return executor();
  }

  const key = buildMutationKey(upperMethod, url, data);
  const now = Date.now();
  const cooldownUntil = mutationCooldownUntil.get(key) ?? 0;

  if (inFlightMutations.has(key) || cooldownUntil > now) {
    return Promise.reject(createDuplicateRequestError());
  }

  inFlightMutations.add(key);

  return executor()
    .then((response) => {
      mutationCooldownUntil.set(key, Date.now() + DEFAULT_COOLDOWN_MS);
      return response;
    })
    .catch((error) => {
      mutationCooldownUntil.delete(key);
      throw error;
    })
    .finally(() => {
      inFlightMutations.delete(key);
    });
}

const rawRequest = axiosClient.request.bind(axiosClient);
const rawPost = axiosClient.post.bind(axiosClient);
const rawPut = axiosClient.put.bind(axiosClient);
const rawPatch = axiosClient.patch.bind(axiosClient);
const rawDelete = axiosClient.delete.bind(axiosClient);

axiosClient.request = function guardedRequest<T = any, R = AxiosResponse<T>, D = any>(
  config: AxiosRequestConfig<D>,
): Promise<R> {
  return guardMutationCall(config.method || 'GET', config.url, config.data, config as any, () =>
    rawRequest<T, R, D>(config),
  );
};

axiosClient.post = function guardedPost<T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig<D>,
): Promise<R> {
  return guardMutationCall('POST', url, data, config as any, () => rawPost<T, R, D>(url, data, config));
};

axiosClient.put = function guardedPut<T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig<D>,
): Promise<R> {
  return guardMutationCall('PUT', url, data, config as any, () => rawPut<T, R, D>(url, data, config));
};

axiosClient.patch = function guardedPatch<T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  data?: D,
  config?: AxiosRequestConfig<D>,
): Promise<R> {
  return guardMutationCall('PATCH', url, data, config as any, () => rawPatch<T, R, D>(url, data, config));
};

axiosClient.delete = function guardedDelete<T = any, R = AxiosResponse<T>, D = any>(
  url: string,
  config?: AxiosRequestConfig<D>,
): Promise<R> {
  return guardMutationCall('DELETE', url, config?.data, config as any, () => rawDelete<T, R, D>(url, config));
};

function handleAuthFailure() {
  const currentPath = window.location.pathname;
  if (!currentPath.startsWith('/auth') && !currentPath.startsWith('/admin/login')) {
    authStorage.clearAuthSession();
    window.dispatchEvent(new Event('authChange'));

    if (currentPath.startsWith('/admin')) {
      window.location.href = '/admin/login';
    } else {
      window.location.href = '/auth';
    }
  }
}

export default axiosClient;

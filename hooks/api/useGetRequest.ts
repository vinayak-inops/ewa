import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getApiBaseUrl } from '@/constants/api';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
import { authedFetch } from './authed-fetch';
const CACHE_DURATION_MS = 5 * 60 * 1000;
const DEBOUNCE_MS = 300;

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

type CacheEntry = {
  data: unknown;
  timestamp: number;
  expiry: number;
};

const requestCache = new Map<string, CacheEntry>();

export type UseGetRequestOptions<T> = {
  url: string;
  method?: HttpMethod;
  params?: Record<string, string | number | boolean | null | undefined>;
  data?: unknown;
  headers?: Record<string, string>;
  requireAuth?: boolean;
  cacheDurationMs?: number;
  debounceMs?: number;
  enabled?: boolean;
  /** true (default) → /api/query/attendance/<url>  |  false → /api/query/<url> */
  attendance?: boolean;
  dependencies?: unknown[];
  onSuccess?: (data: T, requestUrl?: string) => void;
  onError?: (error: Error) => void;
};

export type UseGetRequestResult<T> = {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
};

function toQueryString(params?: Record<string, string | number | boolean | null | undefined>) {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null);
  if (entries.length === 0) return '';

  return entries
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

function toAbsoluteUrl(url: string, params?: Record<string, string | number | boolean | null | undefined>, attendance = true) {
  const base = url.startsWith('http://') || url.startsWith('https://')
    ? url
    : attendance
      ? `${getApiBaseUrl()}/api/query/attendance/${url}`
      : `${getApiBaseUrl()}/api/query/${url}`;

  const query = toQueryString(params);
  return query ? `${base}${base.includes('?') ? '&' : '?'}${query}` : base;
}


export function useGetRequest<T>({
  url,
  method = 'GET',
  params,
  data: requestData,
  headers: requestHeaders,
  requireAuth = true,
  cacheDurationMs = CACHE_DURATION_MS,
  debounceMs = DEBOUNCE_MS,
  enabled = true,
  attendance = true,
  dependencies = [],
  onSuccess,
  onError,
}: UseGetRequestOptions<T>): UseGetRequestResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<Error | null>(null);
  const normalizedMethod = method.toUpperCase() as HttpMethod;
  const shouldUseCache = normalizedMethod === 'GET';
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const requestDataKey = JSON.stringify(requestData ?? null);
  const requestHeadersKey = JSON.stringify(requestHeaders ?? {});

  const requestUrl = useMemo(() => toAbsoluteUrl(url, params, attendance), [url, JSON.stringify(params), attendance]);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const normalizedRequestData = useMemo(() => JSON.parse(requestDataKey) as unknown, [requestDataKey]);
  const normalizedRequestHeaders = useMemo(
    () => JSON.parse(requestHeadersKey) as Record<string, string>,
    [requestHeadersKey]
  );

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const cacheKey = useMemo(
    () =>
      `${normalizedMethod}:${requestUrl}:body:${requestDataKey}:auth:${requireAuth ? '1' : '0'}`,
    [normalizedMethod, requestUrl, requestDataKey, requireAuth]
  );

  const fetchData = useCallback(
    async (forceFetch = false) => {
      if (!enabled) return;
      if (!requestUrl || (!url.startsWith('http') && !getApiBaseUrl())) {
        const missingBaseUrlError = new Error(
          'Missing API base URL. Set EXPO_PUBLIC_API_BASE_URL or pass absolute URL.'
        );
        setError(missingBaseUrlError);
        onErrorRef.current?.(missingBaseUrlError);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const cached = requestCache.get(cacheKey);
        if (shouldUseCache && !forceFetch && cached && Date.now() - cached.timestamp < cached.expiry) {
         
          const cachedData = cached.data as T;
          setData(cachedData);
          onSuccessRef.current?.(cachedData, requestUrl);
          return;
        }

        const headers: Record<string, string> = {
          Accept: 'application/json',
          ...(normalizedMethod === 'GET' ? {} : { 'Content-Type': 'application/json' }),
          ...normalizedRequestHeaders,
        };

        if (requireAuth) {
          const profile = await getBffUserProfile();
          if (!profile) throw new Error('No active session');
        }

        const response = await authedFetch(requestUrl, {
          method: normalizedMethod,
          headers,
          body: normalizedMethod === 'GET' ? undefined : JSON.stringify(normalizedRequestData ?? {}),
        });

        // authedFetch handles 401 internally (clears session + redirects)
        if (response.status === 401) return;

        if (!response.ok) {
          let body = '';
          try { body = await response.text(); } catch { /* ignore */ }
          throw new Error(`${normalizedMethod} ${requestUrl} failed with status ${response.status}: ${body}`);
        }

        const rawData = (await response.json()) as T;
        const responseData = (
          Array.isArray(rawData) &&
          rawData.length > 0 &&
          rawData.every(
            (item) => typeof item === 'object' && item !== null && Object.keys(item).length === 0
          )
            ? []
            : rawData
        ) as T;
        if (shouldUseCache) {
          requestCache.set(cacheKey, { data: responseData, timestamp: Date.now(), expiry: cacheDurationMs });
        } else {
          requestCache.delete(cacheKey);
        }
        setData(responseData);
        onSuccessRef.current?.(responseData, requestUrl);
      } catch (err) {
        const fetchError = err instanceof Error ? err : new Error('Request failed');
        setError(fetchError);
        onErrorRef.current?.(fetchError);
      } finally {
        setLoading(false);
      }
    },
    [
      enabled,
      requestUrl,        // already incorporates params via JSON.stringify inside toAbsoluteUrl
      url,
      normalizedMethod,
      normalizedRequestData,
      normalizedRequestHeaders,
      cacheKey,
      cacheDurationMs,
      requireAuth,
      // params intentionally omitted — it is already encoded into requestUrl;
      // keeping it here would cause an infinite loop when callers pass inline objects.
      shouldUseCache,
    ]
  );

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      void fetchData(false);
    }, debounceMs);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [fetchData, debounceMs, enabled, ...dependencies]);

  const refetch = useCallback(async () => {
    await fetchData(true);
  }, [fetchData]);

  return {
    data,
    loading,
    error,
    refetch,
  };
}

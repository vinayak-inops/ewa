import { Platform } from 'react-native';

/**
 * Resolves the base API URL dynamically.
 * - On web running on localhost/127.0.0.1: automatically routes to the local dev proxy
 *   (http://localhost:8010) to avoid browser CORS restrictions.
 * - On native mobile (Android / iOS) or production: uses process.env.EXPO_PUBLIC_API_BASE_URL.
 */
export function getApiBaseUrl(): string {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return 'http://localhost:8010';
  }
  return (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');
}


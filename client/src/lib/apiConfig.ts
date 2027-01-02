/**
 * API Configuration utilities for dynamic URL handling
 * Supports both localhost development and external IP access
 */

export const loyaltyLanHost = "192.168.100.15";

// Get the API server port from environment or default
const API_PORT = import.meta.env?.VITE_API_PORT || '5002';

/**
 * Determines if the current access is via localhost
 */
export const isLocalhost = (): boolean => {
  if (typeof window === 'undefined') return true;
  const { hostname } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1';
};

// Prefer the browser origin on deployed domains. Preserve explicit API
// overrides and the local network development server for IP-based access.
export const getApiBaseUrl = (): string => {
  const configured = import.meta.env?.VITE_BETTER_AUTH_URL;
  // A phone opening a printed loyalty link must reach the app server, not its own loopback.
  if (typeof window !== "undefined" && window.location.hostname === loyaltyLanHost &&
      (!configured || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(configured))) return "";
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window === 'undefined') return `http://localhost:${API_PORT}`;
  const { hostname, protocol } = window.location;
  if (isLocalhost()) return '';
  if (import.meta.env?.VITE_API_PORT || (protocol === 'http:' && /^\d+(\.\d+){3}$/.test(hostname))) {
    return `${protocol}//${hostname}:${API_PORT}`;
  }
  return '';
};

/**
 * Gets the base URL for the forms server
 * NOTE: Forms are now served by the main server — this returns the main API URL.
 */
export const getFormsServerUrl = (): string => {
  return getApiBaseUrl();
};

/**
 * Builds a full API URL from a relative path
 */
export const buildApiUrl = (path: string): string => {
  const baseUrl = getApiBaseUrl();
  if (path.startsWith('http')) {
    return path;
  }
  return baseUrl ? `${baseUrl}${path}` : path;
};

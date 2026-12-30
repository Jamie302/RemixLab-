/**
 * Validates postMessage origin for OAuth popup callbacks.
 * Strictly requires exact same-origin match with the active app window.
 */
export function isTrustedOAuthOrigin(origin: string): boolean {
  if (typeof window === 'undefined' || !origin) return false;
  return origin === window.location.origin;
}

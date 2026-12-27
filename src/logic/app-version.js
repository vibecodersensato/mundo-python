/* global __APP_VERSION__ */

export const FALLBACK_APP_VERSION = '1.8.0';

export function extractLatestChangelogVersion(changelogText) {
  if (typeof changelogText !== 'string' || !changelogText.trim()) {
    return null;
  }
  const match = changelogText.match(/^##\s+\[(\d+\.\d+\.\d+)\]/m);
  return match ? match[1] : null;
}

export function formatAppVersion(version) {
  const raw = typeof version === 'string' ? version.trim() : '';
  const cleaned = raw.replace(/^v+/i, '');
  if (!cleaned) {
    return `Versão v${FALLBACK_APP_VERSION}`;
  }
  return `Versão v${cleaned}`;
}

export function getAppVersion(fallback = FALLBACK_APP_VERSION) {
  if (typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()) {
    return __APP_VERSION__.trim();
  }
  if (
    typeof globalThis !== 'undefined' &&
    typeof globalThis.__APP_VERSION__ === 'string' &&
    globalThis.__APP_VERSION__.trim()
  ) {
    return globalThis.__APP_VERSION__.trim();
  }
  return fallback;
}

export function isServiceWorkerSupported(env = globalThis) {
  const nav = env?.navigator;
  const loc = env?.location;
  if (!nav || !('serviceWorker' in nav) || typeof nav.serviceWorker?.register !== 'function') {
    return false;
  }
  if (!loc) {
    return false;
  }
  const protocol = String(loc.protocol || '');
  const hostname = String(loc.hostname || '');
  return protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
}

export async function registerServiceWorker({ swUrl = './sw.js', env = globalThis } = {}) {
  if (!isServiceWorkerSupported(env)) {
    return { registered: false, registration: null, reason: 'unsupported' };
  }
  try {
    const registration = await env.navigator.serviceWorker.register(swUrl);
    return { registered: true, registration, reason: 'ok' };
  } catch (error) {
    return { registered: false, registration: null, reason: 'error', error };
  }
}

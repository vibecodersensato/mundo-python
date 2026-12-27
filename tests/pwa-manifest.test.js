import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { APP_CACHE_VERSION } from '../src/logic/asset-bundles.js';
import { isServiceWorkerSupported, registerServiceWorker } from '../src/logic/pwa-register.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(APP_ROOT, 'public');

describe('pwa-manifest e service worker', () => {
  it('manifesto PWA e service worker cobrem instalacao em qualquer orientacao e cache offline de ativos', () => {
    const manifestPath = path.join(PUBLIC_DIR, 'manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.short_name).toBe('Mundo Python');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('any');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(Array.isArray(manifest.icons) && manifest.icons.length).toBeGreaterThanOrEqual(2);

    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('/')).toBe(false);
      expect(fs.existsSync(path.join(PUBLIC_DIR, icon.src))).toBe(true);
    }

    const indexHtml = fs.readFileSync(path.join(APP_ROOT, 'index.html'), 'utf8');
    expect(indexHtml).toContain('manifest.webmanifest');
    expect(indexHtml).toContain('theme-color');
  });

  it('service worker usa versao de cache e limpa caches antigos na ativacao sem tocar no localStorage', () => {
    const swPath = path.join(PUBLIC_DIR, 'sw.js');
    expect(fs.existsSync(swPath)).toBe(true);

    const swCode = fs.readFileSync(swPath, 'utf8');
    expect(swCode).toContain(`CACHE_VERSION = '${APP_CACHE_VERSION}'`);
    expect(swCode).toContain('caches.delete');
    expect(swCode).toContain("request.mode === 'navigate'");
    expect(swCode).not.toContain('localStorage');
  });

  it('registerServiceWorker registra com seguranca apenas em contextos suportados', async () => {
    expect(isServiceWorkerSupported({ navigator: {}, location: { protocol: 'https:' } })).toBe(
      false
    );
    expect(
      isServiceWorkerSupported({
        navigator: { serviceWorker: { register: vi.fn() } },
        location: { protocol: 'http:', hostname: 'example.com' }
      })
    ).toBe(false);

    const registerMock = vi.fn().mockResolvedValue({ scope: '/mundo-python/' });
    const env = {
      navigator: { serviceWorker: { register: registerMock } },
      location: { protocol: 'https:', hostname: 'gustavoguanabara.github.io' }
    };
    const res = await registerServiceWorker({ env });
    expect(res.registered).toBe(true);
    expect(registerMock).toHaveBeenCalledWith('./sw.js');

    const failEnv = {
      navigator: {
        serviceWorker: { register: vi.fn().mockRejectedValue(new Error('denied')) }
      },
      location: { protocol: 'http:', hostname: 'localhost' }
    };
    const failRes = await registerServiceWorker({ env: failEnv });
    expect(failRes.registered).toBe(false);
    expect(failRes.reason).toBe('error');
  });
});

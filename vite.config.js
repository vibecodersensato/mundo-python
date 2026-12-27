import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import {
  extractLatestChangelogVersion,
  FALLBACK_APP_VERSION
} from './src/logic/app-version.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveAppVersion() {
  try {
    const changelog = fs.readFileSync(path.join(__dirname, 'CHANGELOG.md'), 'utf8');
    const fromChangelog = extractLatestChangelogVersion(changelog);
    if (fromChangelog) {
      return fromChangelog;
    }
  } catch {
    // Fallback para package.json se CHANGELOG.md não estiver acessível
  }
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
    if (typeof pkg.version === 'string' && pkg.version.trim()) {
      return pkg.version.trim();
    }
  } catch {
    // Fallback seguro
  }
  return FALLBACK_APP_VERSION;
}

export default defineConfig({
  base: '/mundo-python/',
  define: {
    __APP_VERSION__: JSON.stringify(resolveAppVersion())
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    passWithNoTests: true
  }
});

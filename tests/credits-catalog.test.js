import { describe, expect, it } from 'vitest';
import { CREDITS_ENTRIES, PSF_DISCLAIMER } from '../src/logic/credits-catalog.js';

describe('credits catalog and PSF disclaimer', () => {
  it('lista autor e licença de todos os recursos e exibe aviso da PSF', () => {
    expect(CREDITS_ENTRIES.length).toBeGreaterThanOrEqual(4);
    for (const entry of CREDITS_ENTRIES) {
      expect(entry.item.length).toBeGreaterThan(0);
      expect(entry.author.length).toBeGreaterThan(0);
      expect(entry.license.length).toBeGreaterThan(0);
    }
    expect(PSF_DISCLAIMER).toContain('Python Software Foundation');
    expect(PSF_DISCLAIMER.toLowerCase()).toContain('não é um produto oficial');
  });
});

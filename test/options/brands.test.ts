// Each tool's tile in the picker and on its card: every tool shows its logo, and every logo picture named ships.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAT_BRANDS, PRESET_BRANDS, SERVICE_BRANDS, SHEETS_BRAND, type Brand } from '../../src/options/brands';

const everyToolBrand: [string, Brand][] = [
  ['googleSheet', SHEETS_BRAND],
  ...Object.entries(SERVICE_BRANDS),
  ...Object.entries(CHAT_BRANDS),
  ...Object.entries(PRESET_BRANDS)
];

const logoBrands = everyToolBrand.filter(([, brand]) => brand.logo !== undefined);

describe("the tools' tiles", () => {
  it('shows every tool by its logo', () => {
    for (const [tool, brand] of everyToolBrand) {
      const hasLogo = Boolean(brand.path || brand.logo || brand.picture);
      expect(hasLogo, tool).toBe(true);
    }
  });

  it('ships every logo picture it names, as a square that fills the tile', () => {
    for (const [tool, brand] of logoBrands) {
      // Built pages serve src/images as images/.
      const file = `src/${brand.logo}`;
      expect(existsSync(file), tool).toBe(true);
      const svg = readFileSync(file, 'utf8');
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'), tool).toBe(true);
    }
  });
});

import type { JSX } from 'preact';
import { inkOn, type Brand } from './brands';

/** A destination's tile: its logo on its color, or our own picture. */
export function BrandMark({ brand, size = 40 }: { brand: Brand; size?: number }): JSX.Element {
  if (brand.picture) {
    return <img class="brand-mark is-picture" src={brand.picture} alt="" width={size} height={size} />;
  }
  const tileSize = { width: `${size}px`, height: `${size}px` };
  if (brand.logo) {
    // The picture is drawn as the tile's background, so the tile's own rounding (and its edge, on white) applies to it.
    const isWhiteTile = brand.color.toUpperCase() === '#FFFFFF';
    const classes = isWhiteTile ? 'brand-mark is-logo is-on-white' : 'brand-mark is-logo';
    return <span class={classes} style={{ ...tileSize, backgroundColor: brand.color, backgroundImage: `url(${brand.logo})` }} aria-hidden="true" />;
  }
  const glyphSize = Math.round(size * 0.55);
  return (
    <span class="brand-mark" style={{ ...tileSize, background: brand.color, color: inkOn(brand.color) }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={glyphSize} height={glyphSize} fill="currentColor">
        <path d={brand.path} />
      </svg>
    </span>
  );
}

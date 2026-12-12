import type { JSX } from 'preact';
import { inkOn, type Brand } from './brands';

/** A destination's tile: its logo or initials on its color, or our own picture. */
export function BrandMark({ brand, size = 40 }: { brand: Brand; size?: number }): JSX.Element {
  if (brand.picture) {
    return <img class="brand-mark is-picture" src={brand.picture} alt="" width={size} height={size} />;
  }
  const ink = inkOn(brand.color);
  return (
    <span class="brand-mark" style={{ width: `${size}px`, height: `${size}px`, background: brand.color, color: ink }} aria-hidden="true">
      {brand.path ? (
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.55)} height={Math.round(size * 0.55)} fill="currentColor">
          <path d={brand.path} />
        </svg>
      ) : (
        <span class="brand-letters" style={{ fontSize: `${Math.round(size * (brand.letters && brand.letters.length > 1 ? 0.36 : 0.46))}px` }}>
          {brand.letters}
        </span>
      )}
    </span>
  );
}

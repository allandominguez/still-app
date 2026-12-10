import type { Rgb } from './types'

// The inverse of `toHex`: strictly `#rrggbb` (either case). Null for anything else rather than a
// NaN colour, since stored values could in principle be malformed.
export function fromHex(hex: string): Rgb | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!match) return null
  return {
    r: parseInt(match[1], 16),
    g: parseInt(match[2], 16),
    b: parseInt(match[3], 16),
  }
}

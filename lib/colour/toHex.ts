import type { Rgb } from './types'

function channelToHex(value: number): string {
  const clamped = Math.min(255, Math.max(0, Math.round(value)))
  return clamped.toString(16).padStart(2, '0')
}

// The one place channels are rounded. Clamping absorbs float drift just outside 0–255 from the
// saturation boost, which would otherwise print as a malformed channel.
export function toHex({ r, g, b }: Rgb): string {
  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`
}

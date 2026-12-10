import { ensureMinLightness } from '../../lib/colour/ensureMinLightness'
import { fromHex } from '../../lib/colour/fromHex'
import { toHex } from '../../lib/colour/toHex'

// The date label sits on the darkened blur (PageBlur), so a dark day colour from a dark photo
// would vanish. Anything below this HSL lightness is raised to it; tuned by eye on a device.
const MIN_OVERLAY_LIGHTNESS = 0.7

// The day's colour made legible on the darkened backdrop, computed on render so nothing extra is
// stored. Null (no colour, or one that can't be read) lets the overlay fall back to white.
export function overlayColour(dayColour: string | null): string | null {
  const rgb = dayColour && fromHex(dayColour)
  return rgb ? toHex(ensureMinLightness(rgb, MIN_OVERLAY_LIGHTNESS)) : null
}

export function formatDateOverlayLabel(date: string): string {
  const parsed = new Date(`${date}T00:00:00`)
  const weekday = parsed.toLocaleDateString('en-US', { weekday: 'short' })
  return `${parsed.getDate()}\n${weekday}`
}

const NOTE_PLACEHOLDERS = [
  'Just type...',
  'Leave a note...',
  'Anything to remember?',
  'Dear future me...',
  'Behind the scenes...',
  "What's happening?",
]

export function pickNotePlaceholder(): string {
  return NOTE_PLACEHOLDERS[Math.floor(Math.random() * NOTE_PLACEHOLDERS.length)]
}

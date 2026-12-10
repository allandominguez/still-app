import { fromHex } from '../../../lib/colour/fromHex'
import { formatDateOverlayLabel, overlayColour, pickNotePlaceholder } from '../utils'

function lightnessOf(hex: string): number {
  const { r, g, b } = fromHex(hex)!
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 2 / 255
}

describe('formatDateOverlayLabel', () => {
  it('formats as day-of-month and abbreviated weekday on separate lines', () => {
    expect(formatDateOverlayLabel('2026-06-08')).toBe('8\nMon')
  })

  it('does not zero-pad the day of month', () => {
    expect(formatDateOverlayLabel('2026-06-01')).toBe('1\nMon')
  })

  it('formats a Sunday correctly', () => {
    expect(formatDateOverlayLabel('2026-06-07')).toBe('7\nSun')
  })
})

describe('pickNotePlaceholder', () => {
  it('returns one of the known placeholder prompts', () => {
    const knownPlaceholders = [
      'Just type...',
      'Leave a note...',
      'Anything to remember?',
      'Dear future me...',
      'Behind the scenes...',
      "What's happening?",
    ]

    for (let i = 0; i < 20; i++) {
      expect(knownPlaceholders).toContain(pickNotePlaceholder())
    }
  })
})

describe('overlayColour', () => {
  it('lifts a dark day colour so the date stays readable on the darkened blur', () => {
    expect(lightnessOf(overlayColour('#0a143c')!)).toBeCloseTo(0.7, 1)
  })

  it('keeps the hue of the day colour when lightening it', () => {
    const lightened = fromHex(overlayColour('#0a143c')!)!

    // A dark blue stays blue: blue is still its strongest channel and red its weakest.
    expect(lightened.b).toBeGreaterThan(lightened.g)
    expect(lightened.g).toBeGreaterThan(lightened.r)
  })

  it('leaves a day colour that is already light as it is', () => {
    expect(overlayColour('#f0f0ff')).toBe('#f0f0ff')
  })

  it('returns null for a day with no colour so the overlay falls back to white', () => {
    expect(overlayColour(null)).toBeNull()
  })

  it('returns null for a stored colour it cannot read, rather than a broken one', () => {
    expect(overlayColour('not a colour')).toBeNull()
  })
})

import { ensureMinLightness } from '../ensureMinLightness'
import type { Rgb } from '../types'

function hsl({ r, g, b }: Rgb) {
  const [red, green, blue] = [r / 255, g / 255, b / 255]
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  const lightness = (max + min) / 2
  if (delta === 0) return { hue: 0, saturation: 0, lightness }
  const saturation = delta / (1 - Math.abs(2 * lightness - 1))
  let hue: number
  if (max === red) hue = (((green - blue) / delta + 6) % 6) * 60
  else if (max === green) hue = ((blue - red) / delta + 2) * 60
  else hue = ((red - green) / delta + 4) * 60
  return { hue, saturation, lightness }
}

describe('ensureMinLightness', () => {
  it('returns a colour that is already light enough as it is', () => {
    const light = { r: 200, g: 150, b: 150 }

    expect(ensureMinLightness(light, 0.5)).toEqual(light)
  })

  it('raises a darker colour to the minimum lightness', () => {
    const darkBlue = { r: 10, g: 20, b: 60 }

    expect(hsl(ensureMinLightness(darkBlue, 0.7)).lightness).toBeCloseTo(0.7)
  })

  it.each([
    ['dark blue', { r: 10, g: 20, b: 60 }],
    ['dark green', { r: 10, g: 60, b: 20 }],
    ['dark red', { r: 70, g: 10, b: 15 }],
    ['dark purple', { r: 50, g: 10, b: 60 }],
  ])('keeps the hue and saturation of %s', (_name, colour) => {
    const before = hsl(colour)
    const after = hsl(ensureMinLightness(colour, 0.7))

    expect(after.hue).toBeCloseTo(before.hue)
    expect(after.saturation).toBeCloseTo(before.saturation)
  })

  it('lightens pure red to a lighter red', () => {
    const result = ensureMinLightness({ r: 255, g: 0, b: 0 }, 0.7)

    expect(result.r).toBeCloseTo(255)
    expect(result.g).toBeCloseTo(102)
    expect(result.b).toBeCloseTo(102)
  })

  it('turns black into a grey at the minimum lightness', () => {
    const result = ensureMinLightness({ r: 0, g: 0, b: 0 }, 0.7)

    expect(result.r).toBeCloseTo(178.5)
    expect(result.g).toBeCloseTo(178.5)
    expect(result.b).toBeCloseTo(178.5)
  })

  it('treats a minimum above 1 as white', () => {
    const result = ensureMinLightness({ r: 10, g: 20, b: 60 }, 2)

    expect(result.r).toBeCloseTo(255)
    expect(result.g).toBeCloseTo(255)
    expect(result.b).toBeCloseTo(255)
  })
})

import { averageColour } from '../averageColour'
import type { DecodedImage } from '../decodePng'

function image(channels: 3 | 4, ...pixels: number[][]): DecodedImage {
  return {
    width: pixels.length,
    height: 1,
    channels,
    data: Uint8Array.from(pixels.flat()),
  }
}

describe('averageColour', () => {
  it('returns the colour itself for a single-colour image', () => {
    const solid = image(3, [200, 100, 50], [200, 100, 50], [200, 100, 50])

    expect(averageColour(solid)).toEqual({ r: 200, g: 100, b: 50 })
  })

  it('returns the mean of each channel across all pixels', () => {
    const mixed = image(3, [0, 0, 0], [255, 100, 50])

    expect(averageColour(mixed)).toEqual({ r: 127.5, g: 50, b: 25 })
  })

  it('weights every pixel equally wherever it sits in the image', () => {
    const tall: DecodedImage = {
      width: 1,
      height: 3,
      channels: 3,
      data: Uint8Array.from([30, 0, 0, 60, 0, 0, 90, 0, 0]),
    }

    expect(averageColour(tall)).toEqual({ r: 60, g: 0, b: 0 })
  })

  it('ignores alpha, so a transparent pixel counts like any other', () => {
    const withAlpha = image(4, [100, 100, 100, 255], [200, 200, 200, 0])

    expect(averageColour(withAlpha)).toEqual({ r: 150, g: 150, b: 150 })
  })

  it('returns null for an image with no pixels', () => {
    expect(averageColour(image(3))).toBeNull()
  })
})

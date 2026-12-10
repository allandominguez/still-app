import { colourfulAverage } from '../colourfulAverage'
import type { DecodedImage } from '../decodePng'

function image(channels: 3 | 4, ...pixels: number[][]): DecodedImage {
  return {
    width: pixels.length,
    height: 1,
    channels,
    data: Uint8Array.from(pixels.flat()),
  }
}

describe('colourfulAverage', () => {
  it('returns the colour itself for a single-colour image', () => {
    const solid = image(3, [200, 100, 50], [200, 100, 50], [200, 100, 50])

    const result = colourfulAverage(solid)

    expect(result?.r).toBeCloseTo(200)
    expect(result?.g).toBeCloseTo(100)
    expect(result?.b).toBeCloseTo(50)
  })

  it('lets a vivid pixel dominate a grey one of the same size', () => {
    const vividAndGrey = image(3, [200, 100, 100], [100, 100, 100])

    const result = colourfulAverage(vividAndGrey)

    // A plain mean would give r = 150; the vivid pixel counts about 78 times more, so r lands
    // almost on 200.
    expect(result?.r).toBeCloseTo(198.74, 1)
    expect(result?.g).toBeCloseTo(100)
    expect(result?.b).toBeCloseTo(100)
  })

  it('barely lets a black area dull a vivid one', () => {
    const redAndBlack = image(3, [255, 0, 0], [0, 0, 0])

    const result = colourfulAverage(redAndBlack)

    expect(result?.r).toBeCloseTo(254.49, 1)
    expect(result?.g).toBe(0)
    expect(result?.b).toBe(0)
  })

  it('falls back to the plain mean for a photo with no colour in it', () => {
    const greys = image(3, [0, 0, 0], [100, 100, 100])

    expect(colourfulAverage(greys)).toEqual({ r: 50, g: 50, b: 50 })
  })

  it('weights a pixel the same wherever it sits in the image', () => {
    const tall: DecodedImage = {
      width: 1,
      height: 3,
      channels: 3,
      data: Uint8Array.from([200, 100, 100, 100, 100, 100, 100, 100, 100]),
    }

    expect(colourfulAverage(tall)).toEqual(
      colourfulAverage(image(3, [100, 100, 100], [100, 100, 100], [200, 100, 100])),
    )
  })

  it('ignores alpha, so a transparent pixel counts like any other', () => {
    const withAlpha = image(4, [100, 100, 100, 255], [200, 200, 200, 0])

    const result = colourfulAverage(withAlpha)

    expect(result?.r).toBeCloseTo(150)
    expect(result?.g).toBeCloseTo(150)
    expect(result?.b).toBeCloseTo(150)
  })

  it('returns null for an image with no pixels', () => {
    expect(colourfulAverage(image(3))).toBeNull()
  })
})

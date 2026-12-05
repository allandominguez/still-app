import type { DecodedImage } from './decodePng'
import type { Rgb } from './types'

// Mean of every pixel, each counting equally. Alpha is ignored: photos are opaque, so it carries
// no information here. Null for an image with no pixels rather than a NaN colour.
export function averageColour({ data, channels }: DecodedImage): Rgb | null {
  const pixelCount = data.length / channels
  if (pixelCount === 0) return null

  let r = 0
  let g = 0
  let b = 0
  for (let i = 0; i < data.length; i += channels) {
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
  }

  return { r: r / pixelCount, g: g / pixelCount, b: b / pixelCount }
}

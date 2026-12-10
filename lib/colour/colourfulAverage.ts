import type { DecodedImage } from './decodePng'
import type { Rgb } from './types'

// Added to every pixel's weight so an all-grey photo still averages to a sensible grey instead of
// dividing by zero. It is small enough to leave any coloured pixel in charge.
const GREY_WEIGHT = 0.002

// Mean of every pixel, each weighted by the square of how colourful it is (channel spread, 0–1).
// Vivid pixels pull the result towards their colour while greys, blacks and whites barely count,
// which stops large dark or pale areas from washing a photo's colour out. Alpha is ignored: photos
// are opaque. Null for an image with no pixels rather than a NaN colour.
export function colourfulAverage({ data, channels }: DecodedImage): Rgb | null {
  if (data.length === 0) return null

  let r = 0
  let g = 0
  let b = 0
  let totalWeight = 0
  for (let i = 0; i < data.length; i += channels) {
    const chroma =
      (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2])) /
      255
    const weight = chroma * chroma + GREY_WEIGHT
    r += data[i] * weight
    g += data[i + 1] * weight
    b += data[i + 2] * weight
    totalWeight += weight
  }

  return { r: r / totalWeight, g: g / totalWeight, b: b / totalWeight }
}

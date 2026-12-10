import { colourfulAverage } from './colourfulAverage'
import { readPixels } from './readPixels'
import { toHex } from './toHex'

// The day's colour for a photo as `#rrggbb`, or null when it can't be worked out. Never throws:
// a colour failing must not break saving the photo it belongs to. `readPixels` already returns
// null instead of throwing, so the catch is a backstop for the guarantee made here.
export async function extractDayColour(uri: string): Promise<string | null> {
  try {
    const pixels = await readPixels(uri)
    if (!pixels) return null

    const colour = colourfulAverage(pixels)
    return colour && toHex(colour)
  } catch {
    return null
  }
}

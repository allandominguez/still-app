import { averageColour } from './averageColour'
import { boostSaturation } from './boostSaturation'
import { readPixels } from './readPixels'
import { toHex } from './toHex'

// Photo averages come out muted; +80% saturation matches the "Average + boost" look in the colour
// method mockup (see Visual Design Language, Implementation Notes).
const SATURATION_BOOST = 0.8

// The day's colour for a photo as `#rrggbb`, or null when it can't be worked out. Never throws:
// a colour failing must not break saving the photo it belongs to. `readPixels` already returns
// null instead of throwing, so the catch is a backstop for the guarantee made here.
export async function extractDayColour(uri: string): Promise<string | null> {
  try {
    const pixels = await readPixels(uri)
    if (!pixels) return null

    const average = averageColour(pixels)
    return average && toHex(boostSaturation(average, SATURATION_BOOST))
  } catch {
    return null
  }
}

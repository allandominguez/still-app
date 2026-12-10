import { useRef } from 'react'
import { extractDayColour } from '../../../lib/colour/extractDayColour'
import { getPhotoDaysMissingColour, updateDayColour } from '../../../lib/repositories/day'

export type GenerateColoursResult = { filled: number; failed: number }

// Fills in `day_color` for photo days saved before colours were extracted. Days are handled one
// at a time (each extraction decodes a whole photo, so running them together would spike memory)
// and each colour is written as soon as it's ready, so `onDayFilled` can refresh the calendar and
// the user watches it fill in. A day that can't be filled stays null, which is also what makes a
// re-run retry exactly those days.
export function useGenerateColours(onDayFilled: () => void) {
  const isRunning = useRef(false)

  // Resolves to null when a run is already in progress, so a double trigger can't race itself.
  const generateColours = async (): Promise<GenerateColoursResult | null> => {
    if (isRunning.current) return null
    isRunning.current = true

    try {
      const days = await getPhotoDaysMissingColour()
      let filled = 0
      let failed = 0

      for (const { date, photo_path } of days) {
        const colour = await extractDayColour(photo_path)
        if (!colour) {
          failed++
          continue
        }

        try {
          await updateDayColour(date, photo_path, colour)
          filled++
          onDayFilled()
        } catch {
          failed++
        }
      }

      return { filled, failed }
    } finally {
      isRunning.current = false
    }
  }

  return { generateColours }
}

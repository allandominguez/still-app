import { act, renderHook } from '@testing-library/react-native'
import { useGenerateColours } from '../useGenerateColours'

const mockExtractDayColour = jest.fn()
const mockGetPhotoDaysMissingColour = jest.fn()
const mockUpdateDayColour = jest.fn()
const mockTrace = jest.fn()

jest.mock('../../../../lib/logging/trace', () => ({
  trace: (...args: unknown[]) => mockTrace(...args),
}))

jest.mock('../../../../lib/colour/extractDayColour', () => ({
  extractDayColour: (...args: unknown[]) => mockExtractDayColour(...args),
}))

jest.mock('../../../../lib/repositories/day', () => ({
  getPhotoDaysMissingColour: (...args: unknown[]) => mockGetPhotoDaysMissingColour(...args),
  updateDayColour: (...args: unknown[]) => mockUpdateDayColour(...args),
}))

const JUNE_8 = { date: '2026-06-08', photo_path: 'file://photos/2026-06-08.jpg' }
const JUNE_7 = { date: '2026-06-07', photo_path: 'file://photos/2026-06-07.jpg' }

describe('useGenerateColours', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    mockUpdateDayColour.mockResolvedValue(undefined)
  })

  it('stores each photo day’s extracted colour and reports how many were filled', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    mockExtractDayColour.mockImplementation(async (uri: string) =>
      uri === JUNE_8.photo_path ? '#112233' : '#445566',
    )
    const { result } = await renderHook(() => useGenerateColours(jest.fn()))

    let outcome
    await act(async () => {
      outcome = await result.current.generateColours()
    })

    expect(outcome).toEqual({ filled: 2, failed: 0 })
    expect(mockUpdateDayColour).toHaveBeenCalledWith('2026-06-08', JUNE_8.photo_path, '#112233')
    expect(mockUpdateDayColour).toHaveBeenCalledWith('2026-06-07', JUNE_7.photo_path, '#445566')
  })

  it('reports nothing filled and touches nothing when every photo already has a colour', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([])
    const { result } = await renderHook(() => useGenerateColours(jest.fn()))

    let outcome
    await act(async () => {
      outcome = await result.current.generateColours()
    })

    expect(outcome).toEqual({ filled: 0, failed: 0 })
    expect(mockUpdateDayColour).not.toHaveBeenCalled()
  })

  it('counts a photo whose colour could not be read as failed and leaves its day alone', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    mockExtractDayColour.mockResolvedValueOnce(null).mockResolvedValueOnce('#445566')
    const { result } = await renderHook(() => useGenerateColours(jest.fn()))

    let outcome
    await act(async () => {
      outcome = await result.current.generateColours()
    })

    expect(outcome).toEqual({ filled: 1, failed: 1 })
    expect(mockUpdateDayColour).toHaveBeenCalledTimes(1)
    expect(mockUpdateDayColour).toHaveBeenCalledWith('2026-06-07', JUNE_7.photo_path, '#445566')
  })

  it('counts a failed save as failed and carries on with the remaining days', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    mockExtractDayColour.mockResolvedValue('#112233')
    mockUpdateDayColour.mockRejectedValueOnce(new Error('SQLITE_BUSY'))
    const onDayFilled = jest.fn()
    const { result } = await renderHook(() => useGenerateColours(onDayFilled))

    let outcome
    await act(async () => {
      outcome = await result.current.generateColours()
    })

    expect(outcome).toEqual({ filled: 1, failed: 1 })
    expect(onDayFilled).toHaveBeenCalledTimes(1)
  })

  it('tells the calendar after each colour is saved, not only at the end', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    mockExtractDayColour.mockResolvedValue('#112233')
    const events: string[] = []
    mockUpdateDayColour.mockImplementation(async (date: string) => {
      events.push(`saved ${date}`)
    })
    const { result } = await renderHook(() => useGenerateColours(() => events.push('refresh')))

    await act(async () => {
      await result.current.generateColours()
    })

    expect(events).toEqual(['saved 2026-06-08', 'refresh', 'saved 2026-06-07', 'refresh'])
  })

  it('works through photos one at a time instead of decoding them together', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    let finishFirst!: (colour: string) => void
    mockExtractDayColour
      .mockImplementationOnce(() => new Promise<string>((resolve) => (finishFirst = resolve)))
      .mockResolvedValueOnce('#445566')
    const { result } = await renderHook(() => useGenerateColours(jest.fn()))

    let run!: Promise<unknown>
    await act(async () => {
      run = result.current.generateColours()
    })
    expect(mockExtractDayColour).toHaveBeenCalledTimes(1)

    await act(async () => {
      finishFirst('#112233')
      await run
    })

    expect(mockExtractDayColour).toHaveBeenCalledTimes(2)
  })

  it('ignores a second trigger while a run is still in progress', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8])
    let finishFirst!: (colour: string) => void
    mockExtractDayColour.mockImplementationOnce(
      () => new Promise<string>((resolve) => (finishFirst = resolve)),
    )
    const { result } = await renderHook(() => useGenerateColours(jest.fn()))

    let first!: Promise<unknown>
    let second: unknown
    await act(async () => {
      first = result.current.generateColours()
      second = await result.current.generateColours()
    })
    await act(async () => {
      finishFirst('#112233')
      await first
    })

    expect(second).toBeNull()
    expect(mockUpdateDayColour).toHaveBeenCalledTimes(1)
  })

  it('can run again after the days could not be looked up', async () => {
    mockGetPhotoDaysMissingColour
      .mockRejectedValueOnce(new Error('SQLITE_BUSY'))
      .mockResolvedValueOnce([JUNE_8])
    mockExtractDayColour.mockResolvedValue('#112233')
    const { result } = await renderHook(() => useGenerateColours(jest.fn()))

    await act(async () => {
      await expect(result.current.generateColours()).rejects.toThrow('SQLITE_BUSY')
    })
    let outcome
    await act(async () => {
      outcome = await result.current.generateColours()
    })

    expect(outcome).toEqual({ filled: 1, failed: 0 })
  })
  describe('tracing', () => {
    it('leaves a trail of the dates it filled, the ones it could not, and the totals', async () => {
      mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
      mockExtractDayColour.mockResolvedValueOnce('#112233').mockResolvedValueOnce(null)
      const { result } = await renderHook(() => useGenerateColours(jest.fn()))

      await act(async () => {
        await result.current.generateColours()
      })

      expect(mockTrace.mock.calls).toEqual([
        ['[generateColours] start', { count: 2 }],
        ['[generateColours] day', { date: '2026-06-08', outcome: 'filled' }],
        ['[generateColours] day', { date: '2026-06-07', outcome: 'unreadable' }],
        ['[generateColours] done', { filled: 1, failed: 1 }],
      ])
    })

    it('records a day whose colour could not be saved', async () => {
      mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8])
      mockExtractDayColour.mockResolvedValue('#112233')
      mockUpdateDayColour.mockRejectedValueOnce(new Error('SQLITE_BUSY'))
      const { result } = await renderHook(() => useGenerateColours(jest.fn()))

      await act(async () => {
        await result.current.generateColours()
      })

      expect(mockTrace).toHaveBeenCalledWith('[generateColours] day', {
        date: '2026-06-08',
        outcome: 'save failed',
      })
    })

    it('records that a run was aborted when the days could not be looked up', async () => {
      mockGetPhotoDaysMissingColour.mockRejectedValue(new Error('SQLITE_BUSY'))
      const { result } = await renderHook(() => useGenerateColours(jest.fn()))

      await act(async () => {
        await expect(result.current.generateColours()).rejects.toThrow()
      })

      expect(mockTrace).toHaveBeenCalledWith('[generateColours] aborted', { reason: 'Error' })
    })

    it('still records an aborted run when the failure is not a proper error', async () => {
      mockGetPhotoDaysMissingColour.mockRejectedValue('database is locked')
      const { result } = await renderHook(() => useGenerateColours(jest.fn()))

      await act(async () => {
        await expect(result.current.generateColours()).rejects.toBe('database is locked')
      })

      expect(mockTrace).toHaveBeenCalledWith('[generateColours] aborted', { reason: 'unknown' })
    })

    it('never puts a photo path, colour or error message in a trace', async () => {
      mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
      mockExtractDayColour.mockResolvedValueOnce('#112233').mockResolvedValueOnce(null)
      mockUpdateDayColour.mockRejectedValueOnce(new Error('SQLITE_BUSY at /private/path'))
      const { result } = await renderHook(() => useGenerateColours(jest.fn()))

      await act(async () => {
        await result.current.generateColours()
      })

      const everything = JSON.stringify(mockTrace.mock.calls)
      expect(everything).not.toContain('photos/')
      expect(everything).not.toContain('#112233')
      expect(everything).not.toContain('SQLITE_BUSY')
    })
  })
})

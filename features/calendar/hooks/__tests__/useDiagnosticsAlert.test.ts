import { act, renderHook } from '@testing-library/react-native'
import { Alert, AlertButton } from 'react-native'
import { useDiagnosticsAlert } from '../useDiagnosticsAlert'

const mockShareAsync = jest.fn()
const mockGetTraceLogUri = jest.fn()
const mockExtractDayColour = jest.fn()
const mockGetPhotoDaysMissingColour = jest.fn()
const mockUpdateDayColour = jest.fn()

jest.mock('expo-sharing', () => ({
  shareAsync: (...args: unknown[]) => mockShareAsync(...args),
}))

jest.mock('../../../../lib/logging/trace', () => ({
  getTraceLogUri: () => mockGetTraceLogUri(),
  trace: jest.fn(),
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

let alertSpy: jest.SpyInstance

// The last alert shown, as the user would see it.
function lastAlert() {
  const [title, message, buttons] = alertSpy.mock.calls[alertSpy.mock.calls.length - 1]
  return { title, message, buttons: (buttons ?? []) as AlertButton[] }
}

async function pressButton(label: string) {
  const button = lastAlert().buttons.find((b) => b.text === label)
  await act(async () => {
    await (button?.onPress as (() => Promise<void>) | undefined)?.()
  })
}

async function openAlert(onDayFilled = jest.fn()) {
  const { result } = await renderHook(() => useDiagnosticsAlert(onDayFilled))
  await act(() => result.current.open())
  return { onDayFilled }
}

describe('useDiagnosticsAlert', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined)
    mockUpdateDayColour.mockResolvedValue(undefined)
    mockExtractDayColour.mockResolvedValue('#112233')
  })

  it('offers to share the logs or generate colours, with a way to back out', async () => {
    await openAlert()

    const { title, message, buttons } = lastAlert()
    expect(title).toBe('Diagnostics')
    expect(message).toMatch(/diagnostic log/i)
    expect(message).toMatch(/colours/i)
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Share logs', 'Generate colours'])
  })

  it('hands the diagnostic log to the share sheet when sharing logs', async () => {
    mockGetTraceLogUri.mockReturnValue('file://logs/trace.log')
    await openAlert()

    await pressButton('Share logs')

    expect(mockShareAsync).toHaveBeenCalledWith('file://logs/trace.log')
  })

  it('shares nothing when no diagnostic log has been written yet', async () => {
    mockGetTraceLogUri.mockReturnValue(null)
    await openAlert()

    await pressButton('Share logs')

    expect(mockShareAsync).not.toHaveBeenCalled()
  })

  it('reports how many days were filled once colours are generated', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    await openAlert()

    await pressButton('Generate colours')

    expect(lastAlert()).toMatchObject({ title: 'Colours generated', message: '2 days filled.' })
  })

  it('says "1 day" rather than "1 days" when a single day was filled', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8])
    await openAlert()

    await pressButton('Generate colours')

    expect(lastAlert().message).toBe('1 day filled.')
  })

  it('tells the user which days failed and that running it again retries them', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    mockExtractDayColour.mockResolvedValueOnce('#112233').mockResolvedValueOnce(null)
    await openAlert()

    await pressButton('Generate colours')

    expect(lastAlert().message).toBe(
      '1 day filled. 1 day could not be read; run it again to retry.',
    )
  })

  it('says there is nothing to do when every photo already has a colour', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([])
    await openAlert()

    await pressButton('Generate colours')

    expect(lastAlert()).toMatchObject({
      title: 'Nothing to do',
      message: 'Every photo already has a colour.',
    })
  })

  it('refreshes the calendar as each day is filled', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8, JUNE_7])
    const { onDayFilled } = await openAlert()

    await pressButton('Generate colours')

    expect(onDayFilled).toHaveBeenCalledTimes(2)
  })

  it('shows an error instead of crashing when the photos cannot be looked up', async () => {
    mockGetPhotoDaysMissingColour.mockRejectedValue(new Error('SQLITE_BUSY'))
    await openAlert()

    await pressButton('Generate colours')

    expect(lastAlert()).toMatchObject({ title: 'Could not generate colours' })
  })

  it('says so when colours are already being generated', async () => {
    mockGetPhotoDaysMissingColour.mockResolvedValue([JUNE_8])
    let finishFirst!: (colour: string) => void
    mockExtractDayColour.mockImplementationOnce(
      () => new Promise<string>((resolve) => (finishFirst = resolve)),
    )
    const { result } = await renderHook(() => useDiagnosticsAlert(jest.fn()))
    await act(() => result.current.open())
    const generate = lastAlert().buttons.find((b) => b.text === 'Generate colours')
    const onPress = generate?.onPress as () => Promise<void>

    let first!: Promise<void>
    await act(async () => {
      first = onPress()
      await onPress()
    })
    expect(lastAlert().title).toBe('Already running')

    await act(async () => {
      finishFirst('#112233')
      await first
    })
    expect(lastAlert().title).toBe('Colours generated')
  })
})

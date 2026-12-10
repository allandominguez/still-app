import { extractDayColour } from '../extractDayColour'
import * as readPixelsModule from '../readPixels'

// A real 2×1 RGB PNG: one pixel (200,100,100), one (100,100,100). The vivid pixel counts about 78
// times more than the grey one, so the colourful average works out by hand to (198.7,100,100),
// i.e. #c76464. The whole chain runs for real and only the device (manipulator and file system)
// is mocked.
const PNG_TWO_PIXELS = Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 2, 0, 0, 0, 1, 8, 2, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 12, 73, 68, 65, 84, 120, 156, 99, 56, 145, 2, 2, 0, 10, 147, 2, 189, 0, 0,
  0, 0, 0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0,
])

const mockArrayBuffer = jest.fn()

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({
    arrayBuffer: () => mockArrayBuffer(),
    delete: jest.fn(),
  })),
}))

const mockRenderAsync = jest.fn()

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: {
    manipulate: () => ({ resize: jest.fn().mockReturnThis(), renderAsync: mockRenderAsync }),
  },
  SaveFormat: { PNG: 'png' },
}))

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

beforeEach(() => {
  mockArrayBuffer.mockResolvedValue(bufferOf(PNG_TWO_PIXELS))
  mockRenderAsync.mockResolvedValue({
    saveAsync: jest.fn().mockResolvedValue({ uri: 'file:///cache/sample.png' }),
  })
})

describe('extractDayColour', () => {
  it("returns the photo's colourful average as hex, with vivid pixels counting for more", async () => {
    expect(await extractDayColour('file:///photos/1.jpg')).toBe('#c76464')
  })

  it('returns null when the photo cannot be read', async () => {
    mockRenderAsync.mockRejectedValue(new Error('decode failed'))

    expect(await extractDayColour('file:///photos/missing.jpg')).toBeNull()
  })

  it('returns null when the converted image is not a PNG it can decode', async () => {
    mockArrayBuffer.mockResolvedValue(bufferOf(Uint8Array.from([1, 2, 3, 4])))

    expect(await extractDayColour('file:///photos/1.jpg')).toBeNull()
  })

  it('returns null instead of throwing when a step fails unexpectedly', async () => {
    const spy = jest
      .spyOn(readPixelsModule, 'readPixels')
      .mockRejectedValue(new Error('unexpected'))

    try {
      await expect(extractDayColour('file:///photos/1.jpg')).resolves.toBeNull()
    } finally {
      spy.mockRestore()
    }
  })
})

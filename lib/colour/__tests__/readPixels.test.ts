import { readPixels } from '../readPixels'

// A real 1×1 RGB PNG of (10, 20, 30), so the decoder runs for real and only the device is mocked.
const PNG_10_20_30 = Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 12, 73, 68, 65, 84, 120, 156, 99, 224, 18, 145, 3, 0, 0, 104, 0, 61, 0, 0,
  0, 0, 0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0,
])

const PNG_URI = 'file:///cache/sample.png'

const mockArrayBuffer = jest.fn()
const mockFileDelete = jest.fn()
const mockFileConstructor = jest.fn()

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => {
    mockFileConstructor(uri)
    return {
      arrayBuffer: () => mockArrayBuffer(),
      delete: () => mockFileDelete(),
    }
  }),
}))

const mockSaveAsync = jest.fn()
const mockRenderAsync = jest.fn()
const mockResize = jest.fn()
const mockManipulate = jest.fn()

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: (...args: unknown[]) => mockManipulate(...args) },
  SaveFormat: { PNG: 'png' },
}))

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

beforeEach(() => {
  jest.clearAllMocks()

  mockArrayBuffer.mockResolvedValue(bufferOf(PNG_10_20_30))
  mockSaveAsync.mockResolvedValue({ uri: PNG_URI, width: 64, height: 64 })
  mockRenderAsync.mockResolvedValue({ saveAsync: mockSaveAsync })
  mockResize.mockReturnThis()
  mockManipulate.mockReturnValue({ resize: mockResize, renderAsync: mockRenderAsync })
})

describe('readPixels', () => {
  it("returns the pixels of the photo's downscaled PNG", async () => {
    expect(await readPixels('file:///photos/1.jpg')).toEqual({
      width: 1,
      height: 1,
      channels: 3,
      data: Uint8Array.from([10, 20, 30]),
    })
  })

  it('asks the manipulator for a 64×64 PNG of the given photo, then reads that file', async () => {
    await readPixels('file:///photos/1.jpg')

    expect(mockManipulate).toHaveBeenCalledWith('file:///photos/1.jpg')
    expect(mockResize).toHaveBeenCalledWith({ width: 64, height: 64 })
    expect(mockSaveAsync).toHaveBeenCalledWith({ format: 'png' })
    expect(mockFileConstructor).toHaveBeenCalledWith(PNG_URI)
  })

  it('removes the temporary PNG once it has been read', async () => {
    await readPixels('file:///photos/1.jpg')

    expect(mockFileDelete).toHaveBeenCalledTimes(1)
  })

  it('still returns the pixels when the temporary PNG cannot be removed', async () => {
    mockFileDelete.mockImplementation(() => {
      throw new Error('busy')
    })

    expect(await readPixels('file:///photos/1.jpg')).not.toBeNull()
  })

  it('returns null when the photo cannot be opened or converted', async () => {
    mockRenderAsync.mockRejectedValue(new Error('decode failed'))

    expect(await readPixels('file:///photos/missing.jpg')).toBeNull()
  })

  it('returns null when the converted file cannot be read, and still cleans it up', async () => {
    mockArrayBuffer.mockRejectedValue(new Error('read failed'))

    expect(await readPixels('file:///photos/1.jpg')).toBeNull()
    expect(mockFileDelete).toHaveBeenCalledTimes(1)
  })

  it('returns null when what the manipulator wrote is not a PNG the decoder supports', async () => {
    mockArrayBuffer.mockResolvedValue(bufferOf(Uint8Array.from([1, 2, 3, 4])))

    expect(await readPixels('file:///photos/1.jpg')).toBeNull()
  })
})

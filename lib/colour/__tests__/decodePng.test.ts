import { zlibSync } from 'fflate'
import { decodePng } from '../decodePng'

// Fixtures are built from filtered bytes worked out by hand (see the comment on each test), not
// from a forward-filter helper that would mirror the decoder's own arithmetic. Chunk CRCs are
// zeroed because the decoder does not check them.

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]

type Row = { filter: number; bytes: number[] }

function chunk(type: string, body: number[] | Uint8Array): number[] {
  const length = body.length
  return [
    (length >>> 24) & 255,
    (length >>> 16) & 255,
    (length >>> 8) & 255,
    length & 255,
    ...Array.from(type, (c) => c.charCodeAt(0)),
    ...body,
    0,
    0,
    0,
    0,
  ]
}

function ihdr(
  width: number,
  height: number,
  { bitDepth = 8, colourType = 2, interlace = 0 } = {},
): number[] {
  return chunk('IHDR', [0, 0, 0, width, 0, 0, 0, height, bitDepth, colourType, 0, 0, interlace])
}

function scanlines(rows: Row[]): Uint8Array {
  return Uint8Array.from(rows.flatMap((row) => [row.filter, ...row.bytes]))
}

function png(
  width: number,
  height: number,
  rows: Row[],
  options: { colourType?: number; bitDepth?: number; interlace?: number } = {},
): Uint8Array {
  return Uint8Array.from([
    ...SIGNATURE,
    ...ihdr(width, height, options),
    ...chunk('IDAT', zlibSync(scanlines(rows))),
    ...chunk('IEND', []),
  ])
}

const NONE = 0
const SUB = 1
const UP = 2
const AVERAGE = 3
const PAETH = 4

describe('decodePng', () => {
  describe('row filters', () => {
    // Row 0 (None): (10,20,30) (40,50,60). Row 1 is expected to decode to (11,22,33) (44,55,66).
    const above: Row = { filter: NONE, bytes: [10, 20, 30, 40, 50, 60] }
    const expectedRow = [11, 22, 33, 44, 55, 66]

    it('reads unfiltered rows as they are', () => {
      const image = decodePng(png(2, 2, [above, { filter: NONE, bytes: expectedRow }]))

      expect(image).toEqual({
        width: 2,
        height: 2,
        channels: 3,
        data: Uint8Array.from([...above.bytes, ...expectedRow]),
      })
    })

    it('adds each byte to the same channel of the pixel on its left (Sub)', () => {
      // pixel 1 has nothing on its left; pixel 2 = 44-11, 55-22, 66-33
      const row: Row = { filter: SUB, bytes: [11, 22, 33, 33, 33, 33] }

      expect(decodePng(png(2, 2, [above, row]))?.data.slice(6)).toEqual(
        Uint8Array.from(expectedRow),
      )
    })

    it('adds each byte to the pixel directly above it (Up)', () => {
      const row: Row = { filter: UP, bytes: [1, 2, 3, 4, 5, 6] }

      expect(decodePng(png(2, 2, [above, row]))?.data.slice(6)).toEqual(
        Uint8Array.from(expectedRow),
      )
    })

    it('adds the rounded-down mean of left and above (Average)', () => {
      // pixel 1: left 0, above 10,20,30 -> 5,10,15. pixel 2: left 11,22,33, above 40,50,60 ->
      // 25,36,46
      const row: Row = { filter: AVERAGE, bytes: [6, 12, 18, 19, 19, 20] }

      expect(decodePng(png(2, 2, [above, row]))?.data.slice(6)).toEqual(
        Uint8Array.from(expectedRow),
      )
    })

    it('picks whichever of left, above and upper-left is closest to their gradient (Paeth)', () => {
      // Row 0: (12,120,100) (10,200,60). Row 1 should decode to (100,50,100) (110,140,70).
      // Pixel 1 has only "above" to go on. Pixel 2 channels pick left=100 (red),
      // upper-left=120 (green) and above=60 (blue), so all three branches run.
      const top: Row = { filter: NONE, bytes: [12, 120, 100, 10, 200, 60] }
      const row: Row = { filter: PAETH, bytes: [88, 186, 0, 10, 20, 10] }

      expect(decodePng(png(2, 2, [top, row]))?.data.slice(6)).toEqual(
        Uint8Array.from([100, 50, 100, 110, 140, 70]),
      )
    })

    it('treats the row above the first row as zeros', () => {
      const image = decodePng(
        png(2, 2, [
          { filter: UP, bytes: [10, 20, 30, 40, 50, 60] },
          { filter: AVERAGE, bytes: [1, 2, 3, 4, 5, 6] },
        ]),
      )

      // Row 0 Up with nothing above is just the bytes. Row 1 pixel 1: above/2 = 5,10,15.
      // Pixel 2: left 6,12,18 and above 40,50,60 -> 23,31,39.
      expect(image?.data).toEqual(Uint8Array.from([10, 20, 30, 40, 50, 60, 6, 12, 18, 27, 36, 45]))
    })

    it('wraps around at 256 instead of overflowing', () => {
      const image = decodePng(
        png(1, 2, [
          { filter: NONE, bytes: [250, 250, 250] },
          { filter: UP, bytes: [10, 10, 10] },
        ]),
      )

      expect(image?.data.slice(3)).toEqual(Uint8Array.from([4, 4, 4]))
    })

    it('uses a different filter on each row of one image', () => {
      const image = decodePng(
        png(2, 3, [
          { filter: NONE, bytes: [10, 20, 30, 40, 50, 60] },
          { filter: UP, bytes: [1, 2, 3, 4, 5, 6] },
          { filter: SUB, bytes: [11, 22, 33, 1, 1, 1] },
        ]),
      )

      expect(image?.data).toEqual(
        Uint8Array.from([10, 20, 30, 40, 50, 60, 11, 22, 33, 44, 55, 66, 11, 22, 33, 12, 23, 34]),
      )
    })
  })

  describe('pixel formats', () => {
    it('reads RGBA images with four channels per pixel', () => {
      // Sub steps back one whole 4-byte pixel: 40-10, 50-20, 60-30, and alpha 255-255
      const image = decodePng(
        png(2, 1, [{ filter: SUB, bytes: [10, 20, 30, 255, 30, 30, 30, 0] }], { colourType: 6 }),
      )

      expect(image).toEqual({
        width: 2,
        height: 1,
        channels: 4,
        data: Uint8Array.from([10, 20, 30, 255, 40, 50, 60, 255]),
      })
    })
  })

  describe('chunk layout', () => {
    it('joins pixel data split across several IDAT chunks', () => {
      const deflated = zlibSync(scanlines([{ filter: NONE, bytes: [1, 2, 3, 4, 5, 6] }]))
      const half = Math.floor(deflated.length / 2)
      const bytes = Uint8Array.from([
        ...SIGNATURE,
        ...ihdr(2, 1),
        ...chunk('IDAT', deflated.slice(0, half)),
        ...chunk('IDAT', deflated.slice(half)),
        ...chunk('IEND', []),
      ])

      expect(decodePng(bytes)?.data).toEqual(Uint8Array.from([1, 2, 3, 4, 5, 6]))
    })

    it('skips chunks it does not need, such as text metadata', () => {
      const deflated = zlibSync(scanlines([{ filter: NONE, bytes: [1, 2, 3] }]))
      const bytes = Uint8Array.from([
        ...SIGNATURE,
        ...ihdr(1, 1),
        ...chunk(
          'tEXt',
          Array.from('Comment\0hi', (c) => c.charCodeAt(0)),
        ),
        ...chunk('IDAT', deflated),
        ...chunk('IEND', []),
      ])

      expect(decodePng(bytes)?.data).toEqual(Uint8Array.from([1, 2, 3]))
    })

    it('decodes a view into a larger buffer', () => {
      const encoded = png(1, 1, [{ filter: NONE, bytes: [7, 8, 9] }])
      const padded = new Uint8Array(encoded.length + 5)
      padded.set(encoded, 3)

      expect(decodePng(padded.subarray(3, 3 + encoded.length))?.data).toEqual(
        Uint8Array.from([7, 8, 9]),
      )
    })
  })

  describe('unsupported or damaged input', () => {
    const rows = [{ filter: NONE, bytes: [1, 2, 3] }]

    it.each([
      ['16-bit', { bitDepth: 16 }],
      ['greyscale', { colourType: 0 }],
      ['palette', { colourType: 3 }],
      ['greyscale with alpha', { colourType: 4 }],
      ['interlaced', { interlace: 1 }],
    ])('returns null for %s PNGs', (_name, options) => {
      expect(decodePng(png(1, 1, rows, options))).toBeNull()
    })

    it('returns null when the bytes are not a PNG', () => {
      expect(decodePng(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))).toBeNull()
    })

    it('returns null for empty input', () => {
      expect(decodePng(new Uint8Array(0))).toBeNull()
    })

    it('returns null when the file is cut off', () => {
      const whole = png(2, 1, [{ filter: NONE, bytes: [1, 2, 3, 4, 5, 6] }])

      expect(decodePng(whole.slice(0, whole.length - 20))).toBeNull()
    })

    it('returns null when the pixel data is not valid compressed data', () => {
      const bytes = Uint8Array.from([
        ...SIGNATURE,
        ...ihdr(1, 1),
        ...chunk('IDAT', [1, 2, 3, 4, 5, 6]),
        ...chunk('IEND', []),
      ])

      expect(decodePng(bytes)).toBeNull()
    })

    it('returns null when the pixel data does not match the declared size', () => {
      expect(decodePng(png(2, 2, [{ filter: NONE, bytes: [1, 2, 3, 4, 5, 6] }]))).toBeNull()
    })

    it('returns null for a row with an unknown filter type', () => {
      expect(decodePng(png(1, 1, [{ filter: 5, bytes: [1, 2, 3] }]))).toBeNull()
    })

    it('returns null when there is no header or no pixel data', () => {
      const noHeader = Uint8Array.from([
        ...SIGNATURE,
        ...chunk('IDAT', zlibSync(scanlines(rows))),
        ...chunk('IEND', []),
      ])
      const noPixels = Uint8Array.from([...SIGNATURE, ...ihdr(1, 1), ...chunk('IEND', [])])

      expect(decodePng(noHeader)).toBeNull()
      expect(decodePng(noPixels)).toBeNull()
    })

    it('returns null for an image with no width or height', () => {
      expect(decodePng(png(0, 1, rows))).toBeNull()
    })

    it('returns null when the header chunk is the wrong length', () => {
      const bytes = Uint8Array.from([
        ...SIGNATURE,
        ...chunk('IHDR', [0, 0, 0, 1]),
        ...chunk('IDAT', zlibSync(scanlines(rows))),
        ...chunk('IEND', []),
      ])

      expect(decodePng(bytes)).toBeNull()
    })
  })
})

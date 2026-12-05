import { unzlibSync } from 'fflate'

export type DecodedImage = {
  width: number
  height: number
  channels: 3 | 4
  // width × height × channels bytes, row by row, one byte per channel
  data: Uint8Array
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const IHDR_LENGTH = 13
const CHUNK_OVERHEAD = 12 // length + type + CRC
const COLOUR_TYPE_RGB = 2
const COLOUR_TYPE_RGBA = 6

const FILTER_NONE = 0
const FILTER_SUB = 1
const FILTER_UP = 2
const FILTER_AVERAGE = 3
const FILTER_PAETH = 4

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft
  const distLeft = Math.abs(estimate - left)
  const distUp = Math.abs(estimate - up)
  const distUpLeft = Math.abs(estimate - upLeft)
  if (distLeft <= distUp && distLeft <= distUpLeft) return left
  return distUp <= distUpLeft ? up : upLeft
}

// Reverses the per-row filters in place. Writes into a Uint8Array wrap modulo 256, as the PNG
// spec requires, so no explicit masking is needed.
function unfilter(
  raw: Uint8Array,
  width: number,
  height: number,
  bytesPerPixel: number,
): Uint8Array | null {
  const stride = width * bytesPerPixel
  const out = new Uint8Array(stride * height)

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const row = y * stride
    const above = row - stride

    for (let i = 0; i < stride; i++) {
      const left = i >= bytesPerPixel ? out[row + i - bytesPerPixel] : 0
      const up = y > 0 ? out[above + i] : 0
      const upLeft = y > 0 && i >= bytesPerPixel ? out[above + i - bytesPerPixel] : 0

      switch (filter) {
        case FILTER_NONE:
          out[row + i] = raw[src + i]
          break
        case FILTER_SUB:
          out[row + i] = raw[src + i] + left
          break
        case FILTER_UP:
          out[row + i] = raw[src + i] + up
          break
        case FILTER_AVERAGE:
          out[row + i] = raw[src + i] + ((left + up) >> 1)
          break
        case FILTER_PAETH:
          out[row + i] = raw[src + i] + paeth(left, up, upLeft)
          break
        default:
          return null
      }
    }
  }

  return out
}

function concat(parts: Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0))
  let offset = 0
  for (const part of parts) {
    joined.set(part, offset)
    offset += part.length
  }
  return joined
}

// Decodes the PNGs that expo-image-manipulator writes on Android: 8-bit RGB or RGBA, not
// interlaced. We decode by hand because `fast-png` crashes Hermes at import (it needs a latin1
// TextDecoder). Returns null for anything else, or for data that is truncated or corrupt, so
// callers can treat "no colour" as one case. CRCs are not checked: the input is a temp file the
// manipulator wrote moments ago, so at worst a rare bit flip skews one photo's colour.
export function decodePng(bytes: Uint8Array): DecodedImage | null {
  try {
    if (SIGNATURE.some((value, i) => bytes[i] !== value)) return null

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    let header: { width: number; height: number; channels: 3 | 4 } | null = null
    const idat: Uint8Array[] = []

    let offset = SIGNATURE.length
    while (offset + CHUNK_OVERHEAD <= bytes.length) {
      const length = view.getUint32(offset)
      const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
      const body = offset + 8
      if (body + length + 4 > bytes.length) return null

      if (type === 'IHDR') {
        if (length !== IHDR_LENGTH) return null
        const bitDepth = bytes[body + 8]
        const colourType = bytes[body + 9]
        const interlace = bytes[body + 12]
        if (bitDepth !== 8 || interlace !== 0) return null
        if (colourType !== COLOUR_TYPE_RGB && colourType !== COLOUR_TYPE_RGBA) return null
        header = {
          width: view.getUint32(body),
          height: view.getUint32(body + 4),
          channels: colourType === COLOUR_TYPE_RGB ? 3 : 4,
        }
      } else if (type === 'IDAT') {
        idat.push(bytes.subarray(body, body + length))
      } else if (type === 'IEND') {
        break
      }

      offset = body + length + 4
    }

    if (!header || idat.length === 0) return null
    const { width, height, channels } = header
    if (width === 0 || height === 0) return null

    const raw = unzlibSync(concat(idat))
    if (raw.length !== height * (width * channels + 1)) return null

    const data = unfilter(raw, width, height, channels)
    return data && { width, height, channels, data }
  } catch {
    return null
  }
}

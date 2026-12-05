import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { decodePng, type DecodedImage } from './decodePng'

// A colour average doesn't need detail, and decoding a full-size photo would be slow. A fixed
// square ignores the aspect ratio on purpose: stretching each axis evenly leaves every source
// pixel the same weight, so the mean is unchanged, and the PNG is always the same small size.
const SAMPLE_SIZE = 64

// Best-effort: a leftover few-KB cache file is not worth failing the read over.
function discard(file: File): void {
  try {
    file.delete()
  } catch {
    // ignore
  }
}

// Downscales the photo, has the manipulator write it as a PNG, and decodes that. Bytes are read
// with `arrayBuffer()` because the base64 route would need `atob`, which Hermes may not provide.
// Null on any failure (unreadable photo, unsupported PNG) — never throws.
export async function readPixels(uri: string): Promise<DecodedImage | null> {
  try {
    const context = ImageManipulator.manipulate(uri)
    context.resize({ width: SAMPLE_SIZE, height: SAMPLE_SIZE })
    const image = await context.renderAsync()
    const { uri: pngUri } = await image.saveAsync({ format: SaveFormat.PNG })

    const file = new File(pngUri)
    try {
      return decodePng(new Uint8Array(await file.arrayBuffer()))
    } finally {
      discard(file)
    }
  } catch {
    return null
  }
}

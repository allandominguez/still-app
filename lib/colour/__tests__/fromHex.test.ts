import { fromHex } from '../fromHex'
import { toHex } from '../toHex'

describe('fromHex', () => {
  it('reads each channel from a #rrggbb colour', () => {
    expect(fromHex('#112233')).toEqual({ r: 17, g: 34, b: 51 })
  })

  it('reads upper-case hex the same as lower-case', () => {
    expect(fromHex('#A3C4F5')).toEqual(fromHex('#a3c4f5'))
  })

  it('round-trips with toHex', () => {
    expect(toHex(fromHex('#c76464')!)).toBe('#c76464')
  })

  it.each(['', '#12', '#1234567', 'c76464', 'red', '#gggggg'])(
    'returns null for the malformed value "%s"',
    (value) => {
      expect(fromHex(value)).toBeNull()
    },
  )
})

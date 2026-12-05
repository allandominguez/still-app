import { toHex } from '../toHex'

describe('toHex', () => {
  it('formats whole channel values as a lowercase #rrggbb string', () => {
    expect(toHex({ r: 255, g: 128, b: 0 })).toBe('#ff8000')
    expect(toHex({ r: 171, g: 205, b: 239 })).toBe('#abcdef')
  })

  it('pads single-digit channels with a leading zero', () => {
    expect(toHex({ r: 10, g: 11, b: 12 })).toBe('#0a0b0c')
  })

  it('rounds fractional channels to the nearest whole value', () => {
    expect(toHex({ r: 169.6, g: 80.4, b: 127.5 })).toBe('#aa5080')
  })

  it('clamps channels that drifted outside 0–255', () => {
    expect(toHex({ r: 255.00000000000003, g: -1e-15, b: 300 })).toBe('#ff00ff')
    expect(toHex({ r: -20, g: 0.4, b: 255.4 })).toBe('#0000ff')
  })
})

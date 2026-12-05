import { boostSaturation } from '../boostSaturation'
import type { Rgb } from '../types'

function expectColour(actual: Rgb, expected: Rgb) {
  expect(actual.r).toBeCloseTo(expected.r, 5)
  expect(actual.g).toBeCloseTo(expected.g, 5)
  expect(actual.b).toBeCloseTo(expected.b, 5)
}

// Worked by hand: (150,120,100) has lightness 125/255 and saturation 0.2, so +80% makes it 0.36.
// Same lightness at that saturation spans 80 to 170, with the middle channel 40% of the way up.
const MUTED = [150, 120, 100]
const BOOSTED = [170, 116, 80]

describe('boostSaturation', () => {
  it('makes a muted colour more vivid without changing how light it is', () => {
    const result = boostSaturation({ r: 150, g: 100, b: 100 }, 0.8)

    // saturation 0.2 -> 0.36; lightness stays 125/255, so the channels spread to 170 and 80
    expectColour(result, { r: 170, g: 80, b: 80 })
  })

  it('keeps the colour the same hue whichever channel is strongest', () => {
    // Each ordering of three different values lands in a different sixth of the colour wheel,
    // so a permutation of the input must give the same permutation of the output.
    const orderings = [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ]

    for (const order of orderings) {
      const input = order.map((i) => MUTED[i])
      const expected = order.map((i) => BOOSTED[i])

      expectColour(boostSaturation({ r: input[0], g: input[1], b: input[2] }, 0.8), {
        r: expected[0],
        g: expected[1],
        b: expected[2],
      })
    }
  })

  it('stops at full saturation instead of overshooting', () => {
    // (200,50,50) is already at saturation 0.6, so +80% would pass 1; capped, it spans 250 to 0
    expectColour(boostSaturation({ r: 200, g: 50, b: 50 }, 0.8), { r: 250, g: 0, b: 0 })
  })

  it('leaves a fully saturated colour as it is', () => {
    expectColour(boostSaturation({ r: 255, g: 0, b: 0 }, 0.8), { r: 255, g: 0, b: 0 })
  })

  it.each([
    ['black', 0],
    ['mid grey', 128],
    ['white', 255],
  ])('keeps %s as it is, since a grey has no colour to boost', (_name, level) => {
    expect(boostSaturation({ r: level, g: level, b: level }, 0.8)).toEqual({
      r: level,
      g: level,
      b: level,
    })
  })

  it('changes nothing with an amount of 0', () => {
    expectColour(boostSaturation({ r: 150, g: 120, b: 100 }, 0), { r: 150, g: 120, b: 100 })
  })

  it('drains a colour to a grey of the same lightness with an amount of -1 or less', () => {
    expectColour(boostSaturation({ r: 150, g: 120, b: 100 }, -1), { r: 125, g: 125, b: 125 })
    expectColour(boostSaturation({ r: 150, g: 120, b: 100 }, -3), { r: 125, g: 125, b: 125 })
  })
})

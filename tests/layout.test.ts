import { describe, expect, it } from 'vitest'
import {
  TRAIL_BACK,
  TRAIL_FULL_BACK,
  TRAIL_HALF_WIDTH,
  TRAIL_HEAD_TOP,
  TRAIL_RIBBON_TOP,
  TRAIL_RISE_BACK,
  trailCrestHeight,
} from '../src/render/layout'

describe('hauteur du sillage derrière la roue', () => {
  it('naît à hauteur constante juste derrière le pneu', () => {
    expect(trailCrestHeight(TRAIL_BACK)).toBe(TRAIL_RIBBON_TOP)
    expect(trailCrestHeight(TRAIL_RISE_BACK)).toBe(TRAIL_RIBBON_TOP)
    expect(TRAIL_HEAD_TOP).toBe(TRAIL_RIBBON_TOP)
    expect(TRAIL_RIBBON_TOP).toBeGreaterThan(1.1)
    expect(TRAIL_RIBBON_TOP).toBeLessThan(1.8)
    expect(TRAIL_HALF_WIDTH).toBeGreaterThan(0.1)
    expect(TRAIL_RISE_BACK).toBeGreaterThan(TRAIL_BACK)
  })

  it('garde la même hauteur sur tout le ruban', () => {
    expect(trailCrestHeight(TRAIL_FULL_BACK)).toBeCloseTo(TRAIL_RIBBON_TOP, 5)
    expect(trailCrestHeight(TRAIL_FULL_BACK + 1)).toBeCloseTo(TRAIL_RIBBON_TOP, 5)
    expect(trailCrestHeight((TRAIL_RISE_BACK + TRAIL_FULL_BACK) / 2)).toBe(TRAIL_RIBBON_TOP)
  })
})

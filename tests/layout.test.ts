import { describe, expect, it } from 'vitest'
import {
  TRAIL_BACK,
  TRAIL_FULL_BACK,
  TRAIL_HEAD_TOP,
  TRAIL_RIBBON_TOP,
  TRAIL_RISE_BACK,
  trailCrestHeight,
} from '../src/render/layout'

describe('hauteur du sillage derrière la roue', () => {
  it('naît bas juste derrière le pneu', () => {
    expect(trailCrestHeight(TRAIL_BACK)).toBe(TRAIL_HEAD_TOP)
    expect(trailCrestHeight(TRAIL_RISE_BACK)).toBe(TRAIL_HEAD_TOP)
    expect(TRAIL_HEAD_TOP).toBeLessThan(0.8)
    expect(TRAIL_RISE_BACK).toBeGreaterThan(TRAIL_BACK)
  })

  it('devient un mur vertical une fois dégagé de la roue', () => {
    expect(trailCrestHeight(TRAIL_FULL_BACK)).toBeCloseTo(TRAIL_RIBBON_TOP, 5)
    expect(trailCrestHeight(TRAIL_FULL_BACK + 1)).toBeCloseTo(TRAIL_RIBBON_TOP, 5)
    expect(TRAIL_RIBBON_TOP).toBeGreaterThan(1)
    const mid = trailCrestHeight((TRAIL_RISE_BACK + TRAIL_FULL_BACK) / 2)
    expect(mid).toBeGreaterThan(TRAIL_HEAD_TOP)
    expect(mid).toBeLessThan(TRAIL_RIBBON_TOP)
  })
})

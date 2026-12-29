import { describe, expect, it } from 'vitest'
import { headingForward } from '../src/game/math'
import { createControlState, readBikeInput, steerFromSides, touchSide } from '../src/input/controls'
import { createMatch, stepMatch } from '../src/game/simulation'
import { EMPTY_INPUT } from '../src/game/types'
import { createRace, stepRace } from '../src/race/sim'

/** Gauche écran, caméra derrière la moto, Y vers le haut. */
function screenLeft(heading: number): { x: number; z: number } {
  const forward = headingForward(heading)
  return { x: forward.z, z: -forward.x }
}

describe('sens des virages vu depuis la caméra', () => {
  it('associe la gauche clavier et tactile à la gauche de l’écran', () => {
    expect(steerFromSides(true, false)).toBe(1)
    expect(steerFromSides(false, true)).toBe(-1)
    expect(touchSide(40, 390)).toBe('left')
    expect(touchSide(300, 390)).toBe('right')
    const state = createControlState()
    state.left = true
    expect(readBikeInput(state).turn).toBe(1)
    state.left = false
    state.right = true
    expect(readBikeInput(state).turn).toBe(-1)
  })

  it('fait tourner la moto de match vers la gauche de l’écran', () => {
    const match = createMatch({ seed: 3, openingCountdown: false })
    match.countdown = 0
    const bike = match.bikes[0]
    bike.x = 0
    bike.z = 0
    bike.heading = 0
    bike.invulnTimer = 4
    const before = headingForward(bike.heading)
    const left = screenLeft(bike.heading)
    const input = readBikeInput({ ...createControlState(), left: true })
    for (let i = 0; i < 12; i += 1) stepMatch(match, input, 1 / 60)
    const after = headingForward(bike.heading)
    const towardLeft = (after.x - before.x) * left.x + (after.z - before.z) * left.z
    expect(towardLeft).toBeGreaterThan(0.05)
  })

  it('fait tourner la moto de course vers la gauche de l’écran', () => {
    const race = createRace('solaire', 'sport', 3)
    race.countdown = 0
    const player = race.racers[0]
    player.heading = 0
    player.speed = 12
    const before = headingForward(player.heading)
    const left = screenLeft(player.heading)
    const steer = steerFromSides(true, false)
    for (let i = 0; i < 10; i += 1) stepRace(race, { steer, throttle: 1, brake: 0 }, 1 / 60)
    const after = headingForward(player.heading)
    const towardLeft = (after.x - before.x) * left.x + (after.z - before.z) * left.z
    expect(towardLeft).toBeGreaterThan(0.02)
    expect(player.heading).toBeGreaterThan(0)
  })

  it('garde le cap droit sans entrée', () => {
    const match = createMatch({ seed: 1 })
    match.countdown = 0
    const bike = match.bikes[0]
    bike.heading = 0
    stepMatch(match, EMPTY_INPUT, 1 / 60)
    expect(bike.heading).toBe(0)
  })
})

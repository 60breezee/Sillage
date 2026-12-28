import { describe, expect, it } from 'vitest'
import { botInput, createRace, raceOrder, stepRace } from '../src/race/sim'
import { buildTrack, nearestSample, terrainHeight } from '../src/race/tracks'

describe('circuits', () => {
  it('ferme chaque tracé, aligne le départ et garde un relief continu', () => {
    for (const id of ['solaire', 'cretes', 'canyon'] as const) {
      const track = buildTrack(id)
      expect(track.length).toBeGreaterThan(500)
      const start = track.samples[0]
      const end = track.samples[track.samples.length - 1]
      expect(Math.hypot(start.x - end.x, start.z - end.z)).toBeLessThan(6)
      expect(Math.atan2(start.tx, start.tz)).toBeGreaterThan(-0.2)
      expect(Math.atan2(start.tx, start.tz)).toBeLessThan(0.2)
      const height = terrainHeight(track, start.x, start.z)
      expect(height).toBeCloseTo(start.y, 1)
      let worst = 0
      for (let x = -120; x <= 120; x += 8) {
        for (let z = -180; z <= 100; z += 8) {
          const h = terrainHeight(track, x, z)
          const hx = terrainHeight(track, x + 8, z)
          worst = Math.max(worst, Math.abs(hx - h))
        }
      }
      expect(worst).toBeLessThan(8)
      const ahead = track.samples[18]
      expect(ahead.y - start.y).toBeGreaterThan(3.2)
      const sideX = start.x + 96
      const sideZ = start.z + 36
      expect(terrainHeight(track, sideX, sideZ) - start.y).toBeGreaterThan(4.5)
    }
  })
})

describe('course', () => {
  it('garde le premier tour après la ligne et fait avancer les pilotes', () => {
    const race = createRace('solaire', 'sport', 4)
    const track = buildTrack('solaire')
    for (let i = 0; i < 60 * 8; i += 1) {
      stepRace(race, botInput(race, race.racers[0]), 1 / 60)
    }
    expect(race.countdown).toBe(0)
    expect(race.racers[0].lap).toBe(1)
    expect(race.racers.every((racer) => Math.abs(nearestSample(track, racer.x, racer.z).lateral) < track.def.width * 0.7)).toBe(true)
    expect(race.racers.some((racer) => !racer.player && racer.progress > 20)).toBe(true)
    expect(raceOrder(race)).toHaveLength(5)
  })

  it('laisse une ligne droite au gaz sans quitter la piste', () => {
    const race = createRace('solaire', 'sport', 3)
    const track = buildTrack('solaire')
    for (let i = 0; i < 60 * 6; i += 1) stepRace(race, { steer: 0, throttle: 1, brake: 0 }, 1 / 60)
    const player = race.racers[0]
    expect(player.lap).toBe(1)
    expect(player.speed).toBeGreaterThan(12)
    expect(Math.abs(nearestSample(track, player.x, player.z).lateral)).toBeLessThan(track.def.width * 0.5)
  })
})

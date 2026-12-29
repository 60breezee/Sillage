import { describe, expect, it } from 'vitest'
import { botInput, createRace, raceOrder, raceResults, stepRace } from '../src/race/sim'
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

  it('déclenche le nitro, le perfect et recharge en drift', () => {
    const race = createRace('solaire', 'sport', 3)
    race.countdown = 0
    const player = race.racers[0]
    player.nitro = 40
    player.speed = 20
    stepRace(race, { steer: 0, throttle: 1, brake: 0, nitro: true }, 1 / 60)
    expect(player.nitroTier).toBe(1)
    stepRace(race, { steer: 0, throttle: 1, brake: 0, nitro: false }, 1 / 60)
    for (let i = 0; i < 24; i += 1) stepRace(race, { steer: 0, throttle: 1, brake: 0, nitro: false }, 1 / 60)
    stepRace(race, { steer: 0, throttle: 1, brake: 0, nitro: true }, 1 / 60)
    expect(player.nitroTier).toBe(2)
    expect(player.perfects).toBe(1)
    const before = player.nitro
    player.nitroTier = 0
    player.speed = 18
    for (let i = 0; i < 30; i += 1) stepRace(race, { steer: 1, throttle: 1, brake: 1, drift: true }, 1 / 60)
    expect(player.drifting).toBe(true)
    expect(player.nitro).toBeGreaterThan(before - 1)
    expect(player.driftMeters).toBeGreaterThan(4)
  })

  it('attribue des durées et des largeurs différentes selon le circuit', () => {
    const solaire = createRace('solaire', 'sport', 3)
    const cretes = createRace('cretes', 'sport', 3)
    const canyon = createRace('canyon', 'sport', 3)
    expect(solaire.laps).toBe(3)
    expect(cretes.laps).toBe(2)
    expect(canyon.laps).toBe(4)
    expect(buildTrack('solaire').def.width).toBeGreaterThan(buildTrack('cretes').def.width + 2)
  })

  it('enregistre un temps d’arrivée distinct pour chaque pilote', () => {
    const race = createRace('cretes', 'sport', 3)
    race.countdown = 0
    const player = race.racers[0]
    player.lap = race.laps
    player.armed = true
    player.crossedStart = true
    player.trackDist = 2
    player.progress = (race.laps - 1) * 10
    // Force the finish condition used by the simulation.
    player.lap = race.laps + 1
    player.finished = true
    player.finishTime = 41.2
    race.time = 44.6
    race.racers[1].finished = true
    race.racers[1].finishTime = 43.05
    race.racers[2].finished = false
    race.racers[3].finished = true
    race.racers[3].finishTime = 46.4
    const rows = raceResults(race)
    const times = rows.filter((row) => row.finished).map((row) => row.time)
    expect(new Set(times).size).toBe(times.length)
    expect(rows[0].time).toBeLessThan(rows[1].time)
    expect(rows.find((row) => !row.finished)?.gap).toBeGreaterThan(0)
    expect(race.ended).toBe(false)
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

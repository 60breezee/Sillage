import { ARENA_HALF_D, ARENA_HALF_W, BIKE_RADIUS } from './constants'
import { dist, headingForward, wrapAngle } from './math'
import { hitsArenaWall, hitsObstacle } from './collision'
import { hazardAt } from './hazard'
import type { Bike, BikeInput, Difficulty, MatchState } from './types'
import { EMPTY_INPUT } from './types'

interface DiffTune {
  look: number
  caution: number
  aggression: number
  pickupBias: number
  panic: number
}

const TUNING: Record<Difficulty, DiffTune> = {
  detente: { look: 11, caution: 1.3, aggression: 0.12, pickupBias: 0.5, panic: 5.4 },
  normal: { look: 14, caution: 1.08, aggression: 0.4, pickupBias: 0.78, panic: 6.2 },
  feroce: { look: 17, caution: 0.92, aggression: 0.74, pickupBias: 1.02, panic: 7.1 },
}

const RAYS = [-1.25, -0.9, -0.55, -0.28, 0, 0.28, 0.55, 0.9, 1.25]

function probeDistance(state: MatchState, bike: Bike, heading: number, maxLook: number): number {
  const step = 0.65
  const fwd = headingForward(heading)
  for (let d = 1.05; d <= maxLook; d += step) {
    const x = bike.x + fwd.x * d
    const z = bike.z + fwd.z * d
    if (hitsArenaWall(x, z, BIKE_RADIUS + 0.2)) return d
    if (hitsObstacle(x, z, state.obstacles, BIKE_RADIUS + 0.15)) return d
    if (hazardAt(x, z)) return d
  }
  return maxLook
}

function nearestPickup(state: MatchState, bike: Bike): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null
  let bestD = 24
  for (const p of state.pickups) {
    if (!p.alive) continue
    const d = dist(bike.x, bike.z, p.x, p.z)
    if (d < bestD) {
      bestD = d
      best = { x: p.x, z: p.z }
    }
  }
  return best
}

function nearestEnemy(state: MatchState, bike: Bike): Bike | null {
  let best: Bike | null = null
  let bestD = 18
  for (const other of state.bikes) {
    if (!other.alive || other.team === bike.team) continue
    const d = dist(bike.x, bike.z, other.x, other.z)
    if (d < bestD) {
      bestD = d
      best = other
    }
  }
  return best
}

export function thinkBot(state: MatchState, bike: Bike): BikeInput {
  if (!bike.alive) return { ...EMPTY_INPUT }
  const tune = TUNING[state.difficulty]
  const pickup = nearestPickup(state, bike)
  const enemy = nearestEnemy(state, bike)
  const forwardLook = probeDistance(state, bike, bike.heading, tune.look)

  let bestScore = -Infinity
  let bestTurn = 0
  let bestLook = 0

  for (const ray of RAYS) {
    const heading = wrapAngle(bike.heading + ray)
    const look = probeDistance(state, bike, heading, tune.look)
    let score = look * tune.caution
    score -= Math.abs(ray) * 1.15
    if (look < 3.6) score -= 10
    if (pickup) {
      const desired = Math.atan2(pickup.x - bike.x, pickup.z - bike.z)
      const align = 1 - Math.abs(wrapAngle(desired - heading)) / Math.PI
      score += align * tune.pickupBias * 3.6
    }
    if (enemy && tune.aggression > 0) {
      const desired = Math.atan2(enemy.x - bike.x, enemy.z - bike.z)
      const align = 1 - Math.abs(wrapAngle(desired - heading)) / Math.PI
      score += align * tune.aggression * 2.1
    }
    const inwardX = bike.x > 0 ? -1 : 1
    const inwardZ = bike.z > 0 ? -1 : 1
    const edge =
      Math.max(0, Math.abs(bike.x) - (ARENA_HALF_W - 10)) / 10 +
      Math.max(0, Math.abs(bike.z) - (ARENA_HALF_D - 8)) / 8
    if (edge > 0) {
      const desired = Math.atan2(inwardX, inwardZ)
      const align = 1 - Math.abs(wrapAngle(desired - heading)) / Math.PI
      score += align * edge * 5
    }
    if (score > bestScore) {
      bestScore = score
      bestTurn = ray
      bestLook = look
    }
  }

  if (forwardLook < tune.panic) {
    const leftLook = probeDistance(state, bike, wrapAngle(bike.heading - 1.15), tune.look)
    const rightLook = probeDistance(state, bike, wrapAngle(bike.heading + 1.15), tune.look)
    bestTurn = leftLook >= rightLook ? -1.25 : 1.25
    bestLook = Math.max(leftLook, rightLook)
  }

  const input: BikeInput = {
    turn: Math.max(-1, Math.min(1, bestTurn / 0.9)),
    boost: bike.energy > 34 && bestLook > 9 && forwardLook > 8 && state.difficulty !== 'detente',
    bouclier: false,
    emp: false,
    dash: false,
  }

  if (forwardLook < 4.6 && bike.shieldCooldown <= 0) input.bouclier = true
  if (forwardLook < 3.8 && bike.dashCooldown <= 0) input.dash = true
  if (enemy && dist(bike.x, bike.z, enemy.x, enemy.z) < 8 && bike.empCooldown <= 0) {
    input.emp = state.difficulty === 'feroce' || forwardLook < 5
  }

  return input
}

export function difficultyLabel(difficulty: Difficulty): string {
  if (difficulty === 'detente') return 'Détente'
  if (difficulty === 'feroce') return 'Féroce'
  return 'Normal'
}

import { BIKE_RADIUS } from './constants'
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
  boost: boolean
}

const ALLY_TUNE: DiffTune = {
  look: 16,
  caution: 1.22,
  aggression: 0.34,
  pickupBias: 0.7,
  panic: 7.4,
  boost: true,
}

const ENEMY_TUNE: Record<Difficulty, DiffTune> = {
  detente: { look: 12, caution: 1.34, aggression: 0.16, pickupBias: 0.42, panic: 6.6, boost: false },
  normal: { look: 15, caution: 1.12, aggression: 0.46, pickupBias: 0.74, panic: 7.2, boost: true },
  feroce: { look: 18, caution: 1.02, aggression: 0.82, pickupBias: 0.96, panic: 8.1, boost: true },
}

const RAYS = [-1.35, -1.05, -0.75, -0.48, -0.24, 0, 0.24, 0.48, 0.75, 1.05, 1.35]

function tuneFor(state: MatchState, bike: Bike): DiffTune {
  if (bike.team === 'bleu') return ALLY_TUNE
  return ENEMY_TUNE[state.difficulty]
}

function probeDistance(state: MatchState, bike: Bike, heading: number, maxLook: number): number {
  const step = 0.55
  const fwd = headingForward(heading)
  for (let d = 1.05; d <= maxLook; d += step) {
    const x = bike.x + fwd.x * d
    const z = bike.z + fwd.z * d
    if (hitsArenaWall(x, z, BIKE_RADIUS + 0.55, state.halfW, state.halfD)) return d
    if (hitsObstacle(x, z, state.obstacles, BIKE_RADIUS + 0.35)) return d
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

function inwardHeading(bike: Bike, halfW: number, halfD: number): number {
  const nearX = Math.abs(bike.x) > halfW - 9
  const nearZ = Math.abs(bike.z) > halfD - 7
  const inwardX = nearX ? (bike.x > 0 ? -1 : 1) : 0
  const inwardZ = nearZ ? (bike.z > 0 ? -1 : 1) : 0
  if (inwardX === 0 && inwardZ === 0) return bike.heading
  return Math.atan2(inwardX, inwardZ)
}

function headingAwayFromWall(bike: Bike, halfW: number, halfD: number): boolean {
  const fwd = headingForward(bike.heading)
  if (bike.x > halfW - 9 && fwd.x > 0.15) return false
  if (bike.x < -halfW + 9 && fwd.x < -0.15) return false
  if (bike.z > halfD - 7 && fwd.z > 0.15) return false
  if (bike.z < -halfD + 7 && fwd.z < -0.15) return false
  return true
}

export function thinkBot(state: MatchState, bike: Bike): BikeInput {
  if (!bike.alive) return { ...EMPTY_INPUT }
  const tune = tuneFor(state, bike)
  const pickup = nearestPickup(state, bike)
  const enemy = nearestEnemy(state, bike)
  const forwardLook = probeDistance(state, bike, bike.heading, tune.look)
  const nearEdge = Math.abs(bike.x) > state.halfW - 9 || Math.abs(bike.z) > state.halfD - 7

  let bestScore = -Infinity
  let bestHeading = bike.heading
  let bestLook = 0

  for (const ray of RAYS) {
    const heading = wrapAngle(bike.heading + ray)
    const look = probeDistance(state, bike, heading, tune.look)
    let score = look * tune.caution
    score -= Math.abs(ray) * 1.05
    if (look < 4.2) score -= 14
    if (pickup) {
      const desired = Math.atan2(pickup.x - bike.x, pickup.z - bike.z)
      const align = 1 - Math.abs(wrapAngle(desired - heading)) / Math.PI
      score += align * tune.pickupBias * 3.2
    }
    if (enemy && tune.aggression > 0) {
      const desired = Math.atan2(enemy.x - bike.x, enemy.z - bike.z)
      const align = 1 - Math.abs(wrapAngle(desired - heading)) / Math.PI
      score += align * tune.aggression * 2.4
    }
    if (nearEdge) {
      const align = 1 - Math.abs(wrapAngle(inwardHeading(bike, state.halfW, state.halfD) - heading)) / Math.PI
      score += align * 7.5
    }
    if (score > bestScore) {
      bestScore = score
      bestHeading = heading
      bestLook = look
    }
  }

  if (nearEdge && !headingAwayFromWall(bike, state.halfW, state.halfD)) {
    bestHeading = inwardHeading(bike, state.halfW, state.halfD)
    bestLook = probeDistance(state, bike, bestHeading, tune.look)
  } else if (forwardLook < tune.panic) {
    const leftLook = probeDistance(state, bike, wrapAngle(bike.heading - 1.2), tune.look)
    const rightLook = probeDistance(state, bike, wrapAngle(bike.heading + 1.2), tune.look)
    let escape = leftLook >= rightLook ? -1.35 : 1.35
    if (bike.turnVisual !== 0) {
      const keepSign = bike.turnVisual < 0 ? -1 : 1
      const keepLook = probeDistance(state, bike, wrapAngle(bike.heading + keepSign * 1.2), tune.look)
      const otherLook = keepSign < 0 ? rightLook : leftLook
      if (keepLook + 0.35 >= otherLook) escape = keepSign * 1.35
    }
    bestHeading = wrapAngle(bike.heading + escape)
    bestLook = Math.max(leftLook, rightLook)
  }

  const delta = wrapAngle(bestHeading - bike.heading)
  const input: BikeInput = {
    turn: Math.max(-1, Math.min(1, delta / 0.42)),
    boost:
      tune.boost &&
      bike.energy > 38 &&
      bestLook > 10 &&
      forwardLook > 9 &&
      !nearEdge,
    bouclier: false,
    emp: false,
    dash: false,
  }

  if (forwardLook < 4.8 && bike.shieldCooldown <= 0) input.bouclier = true
  if (forwardLook < 3.6 && bike.dashCooldown <= 0 && !nearEdge) input.dash = true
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

export function difficultyHint(difficulty: Difficulty): string {
  if (difficulty === 'detente') return 'Adversaires prudents, peu agressifs.'
  if (difficulty === 'feroce') return 'Adversaires rapides, ils coupent et utilisent l’onde.'
  return 'Match équilibré, premier à 30 ou meilleur score à 3:30.'
}

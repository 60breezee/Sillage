import {
  BASE_SPEED,
  BOOST_DRAIN,
  BOOST_MULT,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_MULT,
  EMP_COOLDOWN,
  EMP_PUSH,
  EMP_RADIUS,
  ENERGY_MAX,
  ENERGY_REGEN,
  FIXED_DT,
  GRIND_ENERGY,
  GRIND_MULT,
  INVULN_DURATION,
  LIGHTNING_ENERGY,
  MATCH_COUNTDOWN,
  LIBRE_DURATION,
  MATCH_DURATION,
  MAX_PICKUPS,
  PICKUP_INTERVAL,
  PICKUP_RADIUS,
  RESPAWN_DELAY,
  RING_ENERGY,
  SHIELD_COOLDOWN,
  SHIELD_DURATION,
  SPEED_BUFF_DURATION,
  SPEED_BUFF_MULT,
  TURN_RATE,
  WIN_SCORE,
  ARENA_HALF_D,
  ARENA_HALF_W,
  FREE_HALF_D,
  FREE_HALF_W,
} from './constants'
import { PICKUP_ZONES, SPAWNS, createObstacles } from './arena'
import { FREE_PICKUP_ZONES, FREE_SPAWNS, createFreeObstacles } from './freeArena'
import { thinkBot } from './bots'
import { clampInsideArena, findTrailHit, hitsArenaWall, hitsObstacle, isGrinding } from './collision'
import { clamp, dist, headingForward, wrapAngle } from './math'
import { rngRange } from './rng'
import { rebuildHazardGrid } from './hazard'
import { clearTrail, eraseTrailInRadius, expireTrail, pushTrailPoint, createTrail } from './trail'
import type {
  Bike,
  BikeInput,
  Difficulty,
  GameEvent,
  MatchConfig,
  MatchState,
  Pickup,
  PickupKind,
  PlayMode,
  Team,
  Winner,
} from './types'
import { EMPTY_INPUT } from './types'

const BLEU_NAMES = ['Pilote', 'Nacre', 'Lumen']
const ROUGE_NAMES = ['Braise', 'Silex', 'Rubis']

function makeBike(id: number, playMode: PlayMode): Bike {
  const spawn = playMode === 'libre' ? FREE_SPAWNS[id % FREE_SPAWNS.length] : SPAWNS[id]
  const team: Team = id < 3 ? 'bleu' : 'rouge'
  const names = team === 'bleu' ? BLEU_NAMES : ROUGE_NAMES
  return {
    id,
    team,
    isPlayer: id === 0,
    name: playMode === 'libre' ? 'Pilote' : names[id % 3],
    x: spawn.x,
    z: spawn.z,
    heading: spawn.heading,
    speed: BASE_SPEED,
    alive: true,
    respawnTimer: 0,
    invulnTimer: INVULN_DURATION,
    energy: ENERGY_MAX,
    shieldTimer: 0,
    shieldCooldown: 0,
    empCooldown: 0,
    dashCooldown: 0,
    dashTimer: 0,
    boostActive: false,
    speedBuffTimer: 0,
    grinding: false,
    trail: createTrail(),
    spawnX: spawn.x,
    spawnZ: spawn.z,
    spawnHeading: spawn.heading,
    turnVisual: 0,
  }
}

export function createMatch(config: MatchConfig = {}): MatchState {
  const seed = (config.seed ?? 1) >>> 0
  const difficulty: Difficulty = config.difficulty ?? 'normal'
  const playMode: PlayMode = config.playMode ?? 'match'
  const libre = playMode === 'libre'
  const withBots = libre && Boolean(config.withBots)
  const ids = libre ? (withBots ? [0, 3, 4, 5] : [0]) : [0, 1, 2, 3, 4, 5]
  const state: MatchState = {
    tick: 0,
    time: 0,
    remaining: libre ? LIBRE_DURATION : MATCH_DURATION,
    scoreBleu: 0,
    scoreRouge: 0,
    bikes: ids.map((id) => makeBike(id, playMode)),
    pickups: [],
    obstacles: libre ? createFreeObstacles() : createObstacles(),
    events: [],
    ended: false,
    winner: null,
    rngState: seed || 1,
    nextPickupAt: 1.2,
    pickupSerial: 1,
    difficulty,
    seed: seed || 1,
    countdown: config.openingCountdown ? MATCH_COUNTDOWN : 0,
    playMode,
    halfW: libre ? FREE_HALF_W : ARENA_HALF_W,
    halfD: libre ? FREE_HALF_D : ARENA_HALF_D,
    bonusCount: 0,
  }
  spawnPickup(state)
  spawnPickup(state)
  if (libre) {
    spawnPickup(state)
    spawnPickup(state)
  }
  return state
}

function spawnPickup(state: MatchState): void {
  const live = state.pickups.filter((p) => p.alive).length
  if (live >= MAX_PICKUPS) return
  let placed = false
  const zones = state.playMode === 'libre' ? FREE_PICKUP_ZONES : PICKUP_ZONES
  for (let attempt = 0; attempt < 12 && !placed; attempt += 1) {
    const zoneRoll = rngRange(state.rngState, 0, zones.length)
    state.rngState = zoneRoll.state
    const zone = zones[Math.min(zones.length - 1, Math.floor(zoneRoll.value))]
    const rx = rngRange(state.rngState, -3.2, 3.2)
    state.rngState = rx.state
    const rz = rngRange(state.rngState, -3.2, 3.2)
    state.rngState = rz.state
    const kindRoll = rngRange(state.rngState, 0, 1)
    state.rngState = kindRoll.state
    const x = zone.x + rx.value
    const z = zone.z + rz.value
    if (hitsObstacle(x, z, state.obstacles, 1.6)) continue
    let blocked = false
    for (const p of state.pickups) {
      if (p.alive && dist(p.x, p.z, x, z) < 6) blocked = true
    }
    if (blocked) continue
    const kind: PickupKind = kindRoll.value > 0.48 ? 'eclair' : 'anneau'
    const existing = state.pickups.find((p) => !p.alive)
    if (existing) {
      existing.alive = true
      existing.kind = kind
      existing.x = x
      existing.z = z
    } else {
      const pickup: Pickup = { id: state.pickupSerial, kind, x, z, alive: true }
      state.pickupSerial += 1
      state.pickups.push(pickup)
    }
    placed = true
  }
}

function currentSpeed(bike: Bike): number {
  let speed = BASE_SPEED
  if (bike.speedBuffTimer > 0) speed *= SPEED_BUFF_MULT
  if (bike.boostActive) speed *= BOOST_MULT
  if (bike.dashTimer > 0) speed *= DASH_MULT
  if (bike.grinding) speed *= GRIND_MULT
  return speed
}

function tryAbilities(state: MatchState, bike: Bike, input: BikeInput): void {
  if (input.bouclier && bike.shieldCooldown <= 0 && bike.shieldTimer <= 0) {
    bike.shieldTimer = SHIELD_DURATION
    bike.shieldCooldown = SHIELD_COOLDOWN
    state.events.push({ type: 'ability', bikeId: bike.id, ability: 'bouclier' })
  }
  if (input.emp && bike.empCooldown <= 0) {
    bike.empCooldown = EMP_COOLDOWN
    for (const other of state.bikes) {
      if (other.team === bike.team) continue
      eraseTrailInRadius(other.trail, bike.x, bike.z, EMP_RADIUS)
      if (!other.alive) continue
      const d = dist(bike.x, bike.z, other.x, other.z)
      if (d < EMP_RADIUS && d > 0.001) {
        const nx = (other.x - bike.x) / d
        const nz = (other.z - bike.z) / d
        other.x += nx * EMP_PUSH
        other.z += nz * EMP_PUSH
        clampInsideArena(other, state.halfW, state.halfD)
      }
    }
    state.events.push({ type: 'ability', bikeId: bike.id, ability: 'emp' })
  }
  if (input.dash && bike.dashCooldown <= 0 && bike.dashTimer <= 0) {
    bike.dashTimer = DASH_DURATION
    bike.dashCooldown = DASH_COOLDOWN
    state.events.push({ type: 'ability', bikeId: bike.id, ability: 'dash' })
  }
}

function killBike(
  state: MatchState,
  bike: Bike,
  killer: Bike | null,
  cause: 'mur' | 'borne' | 'sillage' | 'propre',
): void {
  if (!bike.alive) return
  bike.alive = false
  bike.respawnTimer = RESPAWN_DELAY
  bike.boostActive = false
  bike.dashTimer = 0
  bike.shieldTimer = 0
  const killerTeam: Team = killer && killer.team !== bike.team ? killer.team : bike.team === 'bleu' ? 'rouge' : 'bleu'
  if (state.playMode !== 'libre') {
    if (killerTeam === 'bleu') state.scoreBleu += 1
    else state.scoreRouge += 1
  }
  const event: GameEvent = {
    type: 'takedown',
    victimId: bike.id,
    victimName: bike.name,
    victimTeam: bike.team,
    killerName: killer && killer.team !== bike.team ? killer.name : 'Arène',
    killerTeam,
    cause,
    x: bike.x,
    z: bike.z,
  }
  state.events.push(event)
}

function respawnBike(bike: Bike): void {
  bike.alive = true
  bike.x = bike.spawnX
  bike.z = bike.spawnZ
  bike.heading = bike.spawnHeading
  bike.speed = BASE_SPEED
  bike.respawnTimer = 0
  bike.invulnTimer = INVULN_DURATION
  bike.energy = ENERGY_MAX
  bike.shieldTimer = 0
  bike.dashTimer = 0
  bike.boostActive = false
  bike.speedBuffTimer = 0
  bike.grinding = false
  bike.turnVisual = 0
  clearTrail(bike.trail)
}

function resolveWinner(state: MatchState): void {
  if (state.ended) return
  if (state.playMode === 'libre') {
    if (state.remaining <= 0) {
      state.ended = true
      state.winner = 'nul'
      state.events.push({ type: 'fin', winner: 'nul' })
    }
    return
  }
  let winner: Winner | null = null
  if (state.scoreBleu >= WIN_SCORE || state.scoreRouge >= WIN_SCORE) {
    if (state.scoreBleu === state.scoreRouge) winner = 'nul'
    else winner = state.scoreBleu > state.scoreRouge ? 'bleu' : 'rouge'
  } else if (state.remaining <= 0) {
    if (state.scoreBleu === state.scoreRouge) winner = 'nul'
    else winner = state.scoreBleu > state.scoreRouge ? 'bleu' : 'rouge'
  }
  if (winner) {
    state.ended = true
    state.winner = winner
    state.events.push({ type: 'fin', winner })
  }
}

function collectPickups(state: MatchState, bike: Bike): void {
  for (const pickup of state.pickups) {
    if (!pickup.alive) continue
    if (dist(bike.x, bike.z, pickup.x, pickup.z) > PICKUP_RADIUS + 0.4) continue
    pickup.alive = false
    if (pickup.kind === 'eclair') {
      bike.energy = clamp(bike.energy + LIGHTNING_ENERGY, 0, ENERGY_MAX)
      bike.speedBuffTimer = SPEED_BUFF_DURATION
    } else {
      bike.energy = clamp(bike.energy + RING_ENERGY, 0, ENERGY_MAX)
      bike.shieldCooldown = Math.max(0, bike.shieldCooldown - 4.5)
      if (bike.shieldTimer <= 0 && bike.shieldCooldown <= 0) {
        bike.shieldTimer = SHIELD_DURATION * 0.7
      }
    }
    if (bike.isPlayer) state.bonusCount += 1
    state.events.push({
      type: 'pickup',
      bikeId: bike.id,
      kind: pickup.kind,
      x: pickup.x,
      z: pickup.z,
    })
  }
}

function stepBike(state: MatchState, bike: Bike, input: BikeInput, dt: number): void {
  bike.shieldCooldown = Math.max(0, bike.shieldCooldown - dt)
  bike.empCooldown = Math.max(0, bike.empCooldown - dt)
  bike.dashCooldown = Math.max(0, bike.dashCooldown - dt)
  bike.shieldTimer = Math.max(0, bike.shieldTimer - dt)
  bike.dashTimer = Math.max(0, bike.dashTimer - dt)
  bike.speedBuffTimer = Math.max(0, bike.speedBuffTimer - dt)
  bike.invulnTimer = Math.max(0, bike.invulnTimer - dt)

  if (!bike.alive) {
    bike.respawnTimer -= dt
    expireTrail(bike.trail, state.time)
    if (bike.respawnTimer <= 0) respawnBike(bike)
    return
  }

  tryAbilities(state, bike, input)

  const turn = clamp(input.turn, -1, 1)
  bike.turnVisual = turn
  bike.heading = wrapAngle(bike.heading + turn * TURN_RATE * dt)
  bike.grinding = isGrinding(state, bike)

  const wantsBoost = input.boost && bike.energy > 0.5
  bike.boostActive = wantsBoost
  if (wantsBoost) {
    bike.energy = Math.max(0, bike.energy - BOOST_DRAIN * dt)
  } else {
    bike.energy = Math.min(ENERGY_MAX, bike.energy + ENERGY_REGEN * dt)
  }
  if (bike.grinding) {
    bike.energy = Math.min(ENERGY_MAX, bike.energy + GRIND_ENERGY * dt)
  }

  bike.speed = currentSpeed(bike)
  const fwd = headingForward(bike.heading)
  bike.x += fwd.x * bike.speed * dt
  bike.z += fwd.z * bike.speed * dt

  expireTrail(bike.trail, state.time)
  pushTrailPoint(bike.trail, bike.x, bike.z, state.time)

  collectPickups(state, bike)

  if (bike.invulnTimer > 0) {
    clampInsideArena(bike, state.halfW, state.halfD)
    return
  }

  if (hitsArenaWall(bike.x, bike.z, undefined, state.halfW, state.halfD)) {
    killBike(state, bike, null, 'mur')
    return
  }
  if (hitsObstacle(bike.x, bike.z, state.obstacles)) {
    killBike(state, bike, null, 'borne')
    return
  }

  const hit = findTrailHit(state, bike)
  if (!hit) return
  if (hit.own) {
    killBike(state, bike, bike, 'propre')
    return
  }
  if (bike.shieldTimer > 0) {
    bike.shieldTimer = 0
    return
  }
  const owner = state.bikes[hit.ownerId]
  killBike(state, bike, owner, 'sillage')
}

export function stepMatch(state: MatchState, playerInput: BikeInput, dt = FIXED_DT): void {
  if (state.ended) return
  state.tick += 1
  if (state.countdown > 0) {
    state.countdown = Math.max(0, state.countdown - dt)
    return
  }
  state.time += dt
  const limit = state.playMode === 'libre' ? LIBRE_DURATION : MATCH_DURATION
  state.remaining = Math.max(0, limit - state.time)

  if (state.time >= state.nextPickupAt) {
    spawnPickup(state)
    state.nextPickupAt = state.time + PICKUP_INTERVAL
  }

  for (const bike of state.bikes) {
    expireTrail(bike.trail, state.time)
  }

  rebuildHazardGrid(state)

  for (const bike of state.bikes) {
    const input = bike.isPlayer ? playerInput : thinkBot(state, bike)
    stepBike(state, bike, input, dt)
  }

  resolveWinner(state)
}

export function applySteps(state: MatchState, playerInput: BikeInput, steps: number): void {
  for (let i = 0; i < steps; i += 1) stepMatch(state, playerInput, FIXED_DT)
}

export function clearEvents(state: MatchState): void {
  state.events = []
}

export function hashMatch(state: MatchState): string {
  const parts = [
    state.tick,
    state.scoreBleu,
    state.scoreRouge,
    state.remaining.toFixed(4),
    state.rngState,
  ]
  for (const b of state.bikes) {
    parts.push(
      b.x.toFixed(4),
      b.z.toFixed(4),
      b.heading.toFixed(4),
      b.alive ? 1 : 0,
      b.energy.toFixed(3),
      b.trail.count,
    )
  }
  return parts.join('|')
}

export function livingCount(state: MatchState, team: Team): number {
  return state.bikes.filter((b) => b.team === team && b.alive).length
}

export { EMPTY_INPUT }

import {
  buildTrack,
  nearestSample,
  pointAlong,
  terrainHeight,
  type BikeId,
  type DriveStyle,
  type TrackId,
} from './tracks'

export interface RaceInput {
  steer: number
  throttle: number
  brake: number
  nitro?: boolean
  drift?: boolean
}

export type RaceEventKind = 'nitro' | 'perfect' | 'drift' | 'air' | 'land' | 'takedown' | 'frôlement' | 'aspiration'

export interface RaceEvent {
  kind: RaceEventKind
  text: string
}

export interface Racer {
  id: number
  name: string
  bike: BikeId
  style: DriveStyle
  player: boolean
  x: number
  z: number
  y: number
  heading: number
  speed: number
  steer: number
  lateral: number
  progress: number
  trackDist: number
  lap: number
  armed: boolean
  crossedStart: boolean
  finished: boolean
  finishTime: number
  wheelSpin: number
  nitro: number
  nitroTier: 0 | 1 | 2
  nitroTime: number
  nitroLatch: boolean
  perfectWindow: number
  drifting: boolean
  velHeading: number
  air: number
  vy: number
  trick: number
  spin: number
  slip: number
  takedowns: number
  perfects: number
  driftMeters: number
  offroadTime: number
  rampLock: number
}

export interface RaceState {
  trackId: TrackId
  time: number
  countdown: number
  laps: number
  racers: Racer[]
  ended: boolean
  events: RaceEvent[]
  hitstop: number
}

const STYLES: DriveStyle[] = ['agressif', 'technique', 'regulier']
const BIKES: BikeId[] = ['sport', 'roadster', 'cross']
const NAMES = ['Pilote', 'Aurore', 'Silex', 'Nacre', 'Brume']

function wrapAngle(a: number): number {
  let v = a
  while (v > Math.PI) v -= Math.PI * 2
  while (v < -Math.PI) v += Math.PI * 2
  return v
}

export function createRace(trackId: TrackId, bike: BikeId, rivals = 4): RaceState {
  const track = buildTrack(trackId)
  const count = 1 + Math.max(3, Math.min(5, rivals))
  const racers: Racer[] = []
  for (let i = 0; i < count; i += 1) {
    const slot = i === 0 ? count - 1 : i - 1
    const row = Math.floor(slot / 2)
    const side = slot % 2 === 0 ? -1.8 : 1.8
    const startDist = track.length - 14 - row * 5.6
    const start = pointAlong(track, startDist, side)
    racers.push({
      id: i,
      name: NAMES[i],
      bike: i === 0 ? bike : BIKES[i % BIKES.length],
      style: STYLES[(i + 1) % STYLES.length],
      player: i === 0,
      x: start.x,
      z: start.z,
      y: terrainHeight(track, start.x, start.z),
      heading: Math.atan2(start.tx, start.tz),
      speed: 0,
      steer: 0,
      lateral: side,
      progress: startDist - track.length,
      trackDist: startDist,
      lap: 1,
      armed: false,
      crossedStart: false,
      finished: false,
      finishTime: 0,
      wheelSpin: 0,
      nitro: 28,
      nitroTier: 0,
      nitroTime: 0,
      nitroLatch: false,
      perfectWindow: 0,
      drifting: false,
      velHeading: Math.atan2(start.tx, start.tz),
      air: 0,
      vy: 0,
      trick: 0,
      spin: 0,
      slip: 0,
      takedowns: 0,
      perfects: 0,
      driftMeters: 0,
      offroadTime: 0,
      rampLock: 0,
    })
  }
  return { trackId, time: 0, countdown: 3, laps: track.def.laps, racers, ended: false, events: [], hitstop: 0 }
}

function curvatureAhead(trackId: TrackId, progress: number, look: number): number {
  const track = buildTrack(trackId)
  let worst = 0
  for (let d = 6; d <= look; d += 6) {
    const sample = pointAlong(track, progress + d, 0)
    worst = Math.max(worst, Math.abs(sample.curvature))
  }
  return worst
}

export function botInput(state: RaceState, racer: Racer): RaceInput {
  const track = buildTrack(state.trackId)
  const pace = racer.style === 'agressif' ? 1.05 : racer.style === 'technique' ? 0.97 : 1
  const look = 12 + racer.speed * (racer.style === 'technique' ? 0.9 : 0.72)
  const bend = curvatureAhead(state.trackId, racer.progress, look + 10)
  const targetSpeed = (bend > 0.28 ? 15 : bend > 0.14 ? 21 : 29) * pace
  let lane = racer.style === 'agressif' ? -1.5 : racer.style === 'technique' ? 1.4 : 0.15
  for (const other of state.racers) {
    if (other.id === racer.id || other.finished) continue
    const dx = other.x - racer.x
    const dz = other.z - racer.z
    const ahead = dx * Math.sin(racer.heading) + dz * Math.cos(racer.heading)
    const side = dx * Math.cos(racer.heading) - dz * Math.sin(racer.heading)
    if (ahead > 0.4 && ahead < 12 && Math.abs(side) < 2.6) {
      lane += side > 0 ? -2.3 : 2.3
    }
  }
  const half = track.def.width * 0.5 - 1.3
  lane = Math.max(-half, Math.min(half, lane))
  const aim = pointAlong(track, racer.trackDist + look, lane)
  const desired = Math.atan2(aim.x - racer.x, aim.z - racer.z)
  const delta = wrapAngle(desired - racer.heading)
  return {
    steer: Math.max(-1, Math.min(1, delta / 0.42)),
    throttle: racer.speed < targetSpeed ? 1 : 0.2,
    brake: racer.speed > targetSpeed + 1.4 ? 1 : 0,
    nitro: racer.nitro > 40 && bend < 0.12 && racer.speed > 18,
    drift: false,
  }
}

function stepRacer(state: RaceState, racer: Racer, input: RaceInput, dt: number): void {
  if (racer.finished) {
    const track = buildTrack(state.trackId)
    const near = nearestSample(track, racer.x, racer.z)
    const side = racer.id % 2 === 0 ? 1 : -1
    const park = track.def.width * 0.5 + 3.2
    racer.speed = Math.max(0, racer.speed - 10 * dt)
    racer.x += Math.sin(racer.heading) * racer.speed * dt + -near.sample.tz * side * 4 * dt
    racer.z += Math.cos(racer.heading) * racer.speed * dt + near.sample.tx * side * 4 * dt
    const after = nearestSample(track, racer.x, racer.z)
    if (Math.abs(after.lateral) > park) {
      const sign = Math.sign(after.lateral) || side
      racer.x = after.sample.x + -after.sample.tz * sign * park
      racer.z = after.sample.z + after.sample.tx * sign * park
    }
    racer.y = terrainHeight(track, racer.x, racer.z)
    return
  }
  const track = buildTrack(state.trackId)
  const near = nearestSample(track, racer.x, racer.z)
  const onRoad = Math.abs(near.lateral) < track.def.width * 0.58
  const grip = onRoad ? 1 : 0.64
  if (!onRoad) racer.offroadTime += dt
  racer.steer += (input.steer - racer.steer) * Math.min(1, dt * 8)
  racer.rampLock = Math.max(0, racer.rampLock - dt)
  racer.spin = Math.max(0, racer.spin - dt)
  tickNitro(state, racer, input, dt)
  const wantsDrift = Boolean(input.drift) || (input.brake > 0.2 && Math.abs(racer.steer) > 0.35 && racer.speed > 11)
  racer.drifting = wantsDrift && racer.air <= 0 && racer.spin <= 0
  const nitroBoost = racer.nitroTier === 2 ? 1.34 : racer.nitroTier === 1 ? 1.18 : 1
  const cap = (onRoad ? 33 : 16) * nitroBoost
  const accel = input.throttle * 15 * grip - input.brake * (racer.drifting ? 8 : 22) - racer.speed * (onRoad ? 0.32 : 0.85)
  racer.speed = Math.max(0, Math.min(cap, racer.speed + accel * dt + (racer.nitroTier > 0 ? 10 * dt : 0)))
  const turnGain = racer.drifting ? 2.35 : 1.55
  const turn = racer.steer * (turnGain + racer.speed * 0.03) * grip * (racer.spin > 0 ? 0.2 : 1)
  racer.heading = wrapAngle(racer.heading + turn * dt + (racer.spin > 0 ? 7 * dt : 0))
  if (racer.drifting) {
    racer.velHeading = wrapAngle(racer.velHeading + wrapAngle(racer.heading - racer.velHeading) * Math.min(1, dt * 3.2))
    racer.driftMeters += racer.speed * dt
    racer.nitro = Math.min(100, racer.nitro + 16 * Math.abs(racer.steer) * dt)
  } else {
    racer.velHeading = wrapAngle(racer.velHeading + wrapAngle(racer.heading - racer.velHeading) * Math.min(1, dt * 10))
  }
  const moveHeading = racer.drifting ? racer.velHeading : racer.heading
  racer.x += Math.sin(moveHeading) * racer.speed * dt
  racer.z += Math.cos(moveHeading) * racer.speed * dt
  tickAir(state, racer, track, input, dt)
  tickProximity(state, racer, dt)

  for (const other of state.racers) {
    if (other.id === racer.id || other.finished) continue
    const dx = racer.x - other.x
    const dz = racer.z - other.z
    const dist = Math.hypot(dx, dz)
    if (dist > 0.001 && dist < 1.85) {
      const push = (1.85 - dist) * 0.55
      racer.x += (dx / dist) * push
      racer.z += (dz / dist) * push
      racer.speed *= 0.985
      if (racer.player && racer.nitroTier > 0 && other.spin <= 0 && racer.speed > other.speed + 2) {
        other.spin = 0.85
        other.speed *= 0.55
        racer.takedowns += 1
        state.events.push({ kind: 'takedown', text: 'TAKEDOWN !' })
        state.hitstop = 0.08
      }
    }
  }

  const after = nearestSample(track, racer.x, racer.z)
  const half = track.def.width * 0.5
  if (racer.player && Math.abs(input.steer) < 0.05 && racer.speed > 2) {
    const tangent = Math.atan2(after.sample.tx, after.sample.tz)
    const pull = wrapAngle(tangent - racer.heading)
    racer.heading = wrapAngle(racer.heading + pull * Math.min(1, dt * 3.4))
    const center = Math.max(-3.2, Math.min(3.2, -after.lateral * 1.15))
    racer.x += -after.sample.tz * center * dt
    racer.z += after.sample.tx * center * dt
  }
  if (Math.abs(after.lateral) > half * 0.96) {
    const tangent = Math.atan2(after.sample.tx, after.sample.tz)
    const pull = wrapAngle(tangent - racer.heading)
    const strength = racer.player ? 0.7 : 1.35
    racer.heading = wrapAngle(racer.heading + pull * Math.min(1, dt * strength))
  }
  const limit = half + 4.8
  if (Math.abs(after.lateral) > limit) {
    const side = Math.sign(after.lateral) || 1
    racer.x = after.sample.x + -after.sample.tz * side * limit
    racer.z = after.sample.z + after.sample.tx * side * limit
    racer.speed *= 0.92
  }
  const ground = terrainHeight(track, racer.x, racer.z)
  racer.y = ground + racer.air
  racer.wheelSpin += (racer.speed * dt) / 0.32
  racer.lateral = after.lateral

  const previous = racer.trackDist
  const next = after.sample.dist
  const forwardWrap = next + track.length * 0.5 < previous
  const backwardWrap = previous + track.length * 0.5 < next
  if (next > track.length * 0.42 && next < track.length * 0.78) racer.armed = true
  if (forwardWrap) {
    if (!racer.crossedStart) racer.crossedStart = true
    else if (racer.armed) {
      racer.lap += 1
      racer.armed = false
    }
  } else if (backwardWrap && racer.crossedStart) {
    racer.lap = Math.max(1, racer.lap - 1)
  }
  racer.trackDist = next
  racer.progress = (racer.lap - 1) * track.length + next
  if (!racer.crossedStart) racer.progress = next - track.length
  if (racer.lap > state.laps) {
    racer.finished = true
    racer.finishTime = state.time
    racer.lap = state.laps
  }
}

function tickNitro(state: RaceState, racer: Racer, input: RaceInput, dt: number): void {
  const pressed = Boolean(input.nitro)
  const edge = pressed && !racer.nitroLatch
  racer.nitroLatch = pressed
  racer.perfectWindow = Math.max(0, racer.perfectWindow - dt)
  if (racer.nitroTier > 0) {
    racer.nitroTime += dt
    racer.nitro = Math.max(0, racer.nitro - (racer.nitroTier === 2 ? 28 : 18) * dt)
    if (edge && racer.perfectWindow > 0 && racer.nitroTier === 1) {
      racer.nitroTier = 2
      racer.perfectWindow = 0
      racer.perfects += 1
      if (racer.player) state.events.push({ kind: 'perfect', text: 'PERFECT NITRO' })
    }
    const limit = racer.nitroTier === 2 ? 1.7 : 2.3
    if (racer.nitro <= 0 || racer.nitroTime >= limit) {
      racer.nitroTier = 0
      racer.nitroTime = 0
    }
    return
  }
  if (edge && racer.nitro >= 16) {
    racer.nitroTier = racer.nitro >= 96 ? 2 : 1
    racer.nitroTime = 0
    racer.perfectWindow = racer.nitroTier === 1 ? 0.72 : 0
    if (racer.nitroTier === 2) racer.perfects += 1
    if (racer.player) {
      state.events.push({
        kind: racer.nitroTier === 2 ? 'perfect' : 'nitro',
        text: racer.nitroTier === 2 ? 'NITRO MAX' : 'NITRO',
      })
    }
  }
}

function tickAir(
  state: RaceState,
  racer: Racer,
  track: ReturnType<typeof buildTrack>,
  input: RaceInput,
  dt: number,
): void {
  if (racer.air > 0 || racer.vy > 0) {
    if (racer.player && Math.abs(input.steer) > 0.4) racer.trick += input.steer * dt * 2.4
    racer.vy -= 18 * dt
    racer.air = Math.max(0, racer.air + racer.vy * dt)
    racer.nitro = Math.min(100, racer.nitro + 12 * dt)
    if (racer.air <= 0) {
      racer.vy = 0
      const clean = Math.abs(racer.trick) > 0.45
      if (racer.player) state.events.push({ kind: 'land', text: clean ? 'FIGURE + NITRO' : 'ATTERRISSAGE' })
      if (clean) {
        racer.nitro = Math.min(100, racer.nitro + 14)
        racer.speed = Math.min(40, racer.speed + 3)
      } else if (Math.abs(racer.trick) > 1.4) {
        racer.speed *= 0.82
      }
      racer.trick = 0
    }
    return
  }
  if (racer.rampLock > 0 || racer.speed < 14) return
  const along = racer.trackDist / Math.max(1, track.length)
  for (const ramp of track.def.ramps) {
    const delta = Math.abs(along - ramp)
    if (delta < 0.012 || delta > 0.988) {
      racer.vy = 6.4 + racer.speed * 0.04
      racer.air = 0.05
      racer.rampLock = 1.4
      if (racer.player) state.events.push({ kind: 'air', text: 'SAUT' })
      break
    }
  }
}

function tickProximity(state: RaceState, racer: Racer, dt: number): void {
  racer.slip = Math.max(0, racer.slip - dt)
  for (const other of state.racers) {
    if (other.id === racer.id || other.finished) continue
    const dx = other.x - racer.x
    const dz = other.z - racer.z
    const ahead = dx * Math.sin(racer.heading) + dz * Math.cos(racer.heading)
    const side = dx * Math.cos(racer.heading) - dz * Math.sin(racer.heading)
    if (ahead > 4 && ahead < 13 && Math.abs(side) < 1.6 && racer.speed > 16) {
      racer.slip = 0.2
      racer.nitro = Math.min(100, racer.nitro + 11 * dt)
      racer.speed = Math.min(36, racer.speed + 4 * dt)
    } else if (ahead > -1 && ahead < 3.2 && Math.abs(side) > 1.3 && Math.abs(side) < 2.5 && racer.speed > 14) {
      racer.nitro = Math.min(100, racer.nitro + 18 * dt)
    }
  }
}

export function stepRace(state: RaceState, input: RaceInput, dt: number): void {
  if (state.ended) return
  if (state.countdown > 0) {
    state.countdown = Math.max(0, state.countdown - dt)
    return
  }
  if (state.hitstop > 0) {
    state.hitstop = Math.max(0, state.hitstop - dt)
    return
  }
  state.time += dt
  for (const racer of state.racers) {
    const command = racer.player ? input : botInput(state, racer)
    stepRacer(state, racer, command, dt)
  }
  if (state.racers.every((racer) => racer.finished)) state.ended = true
}

export interface RaceResultRow {
  name: string
  player: boolean
  finished: boolean
  time: number
  gap: number
}

export function raceResults(state: RaceState): RaceResultRow[] {
  const order = raceOrder(state)
  const leader = order[0]
  const leaderTime = leader?.finished ? leader.finishTime : state.time
  return order.map((racer) => {
    const time = racer.finished ? racer.finishTime : state.time
    return {
      name: racer.name,
      player: racer.player,
      finished: racer.finished,
      time,
      gap: Math.max(0, time - leaderTime),
    }
  })
}

export function raceOrder(state: RaceState): Racer[] {
  return [...state.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime
    if (a.finished) return -1
    if (b.finished) return 1
    return b.progress - a.progress
  })
}

export function formatRaceTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`
}

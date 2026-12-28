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
}

export interface RaceState {
  trackId: TrackId
  time: number
  countdown: number
  laps: number
  racers: Racer[]
  ended: boolean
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
    })
  }
  return { trackId, time: 0, countdown: 3, laps: 3, racers, ended: false }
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
  racer.steer += (input.steer - racer.steer) * Math.min(1, dt * 8)
  const accel = input.throttle * 15 * grip - input.brake * 22 - racer.speed * (onRoad ? 0.32 : 0.85)
  racer.speed = Math.max(0, Math.min(onRoad ? 33 : 16, racer.speed + accel * dt))
  const turn = racer.steer * (1.55 + racer.speed * 0.03) * grip
  racer.heading = wrapAngle(racer.heading + turn * dt)
  racer.x += Math.sin(racer.heading) * racer.speed * dt
  racer.z += Math.cos(racer.heading) * racer.speed * dt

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
  racer.y = terrainHeight(track, racer.x, racer.z)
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

export function stepRace(state: RaceState, input: RaceInput, dt: number): void {
  if (state.ended) return
  if (state.countdown > 0) {
    state.countdown = Math.max(0, state.countdown - dt)
    return
  }
  state.time += dt
  for (const racer of state.racers) {
    const command = racer.player ? input : botInput(state, racer)
    stepRacer(state, racer, command, dt)
  }
  if (state.racers[0].finished) state.ended = true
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

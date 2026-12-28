import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  BIKE_RADIUS,
  GRIND_GAP,
  GRIND_PARALLEL,
  OWN_TRAIL_GRACE,
  OWN_TRAIL_SKIP,
  TRAIL_RADIUS,
} from './constants'
import { circleHitsAabb, distPointToSegment, headingForward } from './math'
import { forEachSegment } from './trail'
import type { Bike, MatchState, Obstacle, TrailBuffer } from './types'

export function hitsArenaWall(
  x: number,
  z: number,
  radius = BIKE_RADIUS,
  halfW = ARENA_HALF_W,
  halfD = ARENA_HALF_D,
): boolean {
  return x < -halfW + radius || x > halfW - radius || z < -halfD + radius || z > halfD - radius
}

export function hitsObstacle(x: number, z: number, obstacles: Obstacle[], radius = BIKE_RADIUS): boolean {
  for (const o of obstacles) {
    if (circleHitsAabb(x, z, radius, o.minX, o.maxX, o.minZ, o.maxZ)) return true
  }
  return false
}

export function trailHitsBike(
  trail: TrailBuffer,
  bike: Bike,
  now: number,
  ownTrail: boolean,
): boolean {
  const hitR = BIKE_RADIUS + TRAIL_RADIUS
  let hit = false
  forEachSegment(trail, (ax, az, bx, bz, t, indexFromEnd) => {
    if (hit) return
    if (ownTrail) {
      if (indexFromEnd < OWN_TRAIL_SKIP) return
      if (now - t < OWN_TRAIL_GRACE) return
    }
    if (distPointToSegment(bike.x, bike.z, ax, az, bx, bz) <= hitR) hit = true
  })
  return hit
}

export function findTrailHit(
  state: MatchState,
  bike: Bike,
): { ownerId: number; own: boolean } | null {
  for (const other of state.bikes) {
    const own = other.id === bike.id
    if (!own && other.team === bike.team) continue
    if (trailHitsBike(other.trail, bike, state.time, own)) {
      return { ownerId: other.id, own }
    }
  }
  return null
}

function parallelEnough(heading: number, tx: number, tz: number): boolean {
  const fwd = headingForward(heading)
  const len = Math.hypot(tx, tz) || 1
  const align = Math.abs(fwd.x * (tx / len) + fwd.z * (tz / len))
  return align >= 1 - GRIND_PARALLEL
}

function nearWallGrind(bike: Bike, halfW: number, halfD: number): boolean {
  const limitX = halfW - BIKE_RADIUS
  const limitZ = halfD - BIKE_RADIUS
  const gapX = Math.min(limitX - Math.abs(bike.x), GRIND_GAP + 1)
  const gapZ = Math.min(limitZ - Math.abs(bike.z), GRIND_GAP + 1)
  const fwd = headingForward(bike.heading)
  if (gapX >= 0 && gapX <= GRIND_GAP && Math.abs(fwd.z) >= 1 - GRIND_PARALLEL) return true
  if (gapZ >= 0 && gapZ <= GRIND_GAP && Math.abs(fwd.x) >= 1 - GRIND_PARALLEL) return true
  return false
}

function nearObstacleGrind(bike: Bike, obstacles: Obstacle[]): boolean {
  for (const o of obstacles) {
    const cx = Math.max(o.minX, Math.min(o.maxX, bike.x))
    const cz = Math.max(o.minZ, Math.min(o.maxZ, bike.z))
    const dx = bike.x - cx
    const dz = bike.z - cz
    const d = Math.hypot(dx, dz)
    if (d < BIKE_RADIUS || d > BIKE_RADIUS + GRIND_GAP) continue
    const alongX = Math.abs(bike.z - (o.minZ + o.maxZ) * 0.5) <= (o.maxZ - o.minZ) * 0.5 + 0.2
    const alongZ = Math.abs(bike.x - (o.minX + o.maxX) * 0.5) <= (o.maxX - o.minX) * 0.5 + 0.2
    const fwd = headingForward(bike.heading)
    if (alongX && Math.abs(fwd.z) >= 1 - GRIND_PARALLEL) return true
    if (alongZ && Math.abs(fwd.x) >= 1 - GRIND_PARALLEL) return true
  }
  return false
}

function nearTrailGrind(state: MatchState, bike: Bike): boolean {
  const hitR = BIKE_RADIUS + TRAIL_RADIUS
  const outer = hitR + GRIND_GAP
  let grinding = false
  for (const other of state.bikes) {
    if (other.team === bike.team && other.id !== bike.id) continue
    forEachSegment(other.trail, (ax, az, bx, bz, t, indexFromEnd) => {
      if (grinding) return
      if (other.id === bike.id) {
        if (indexFromEnd < OWN_TRAIL_SKIP) return
        if (state.time - t < OWN_TRAIL_GRACE) return
      }
      const d = distPointToSegment(bike.x, bike.z, ax, az, bx, bz)
      if (d > hitR && d <= outer && parallelEnough(bike.heading, bx - ax, bz - az)) grinding = true
    })
  }
  return grinding
}

export function isGrinding(state: MatchState, bike: Bike): boolean {
  if (!bike.alive) return false
  return (
    nearWallGrind(bike, state.halfW, state.halfD) ||
    nearObstacleGrind(bike, state.obstacles) ||
    nearTrailGrind(state, bike)
  )
}

export function clampInsideArena(bike: Bike, halfW = ARENA_HALF_W, halfD = ARENA_HALF_D): void {
  const minX = -halfW + BIKE_RADIUS
  const maxX = halfW - BIKE_RADIUS
  const minZ = -halfD + BIKE_RADIUS
  const maxZ = halfD - BIKE_RADIUS
  bike.x = Math.max(minX, Math.min(maxX, bike.x))
  bike.z = Math.max(minZ, Math.min(maxZ, bike.z))
}

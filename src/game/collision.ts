import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  BIKE_RADIUS,
  OWN_TRAIL_GRACE,
  OWN_TRAIL_SKIP,
  TRAIL_RADIUS,
} from './constants'
import { circleHitsAabb, distPointToSegment } from './math'
import { forEachSegment } from './trail'
import type { Bike, MatchState, Obstacle, TrailBuffer } from './types'

export function hitsArenaWall(x: number, z: number, radius = BIKE_RADIUS): boolean {
  return (
    x < -ARENA_HALF_W + radius ||
    x > ARENA_HALF_W - radius ||
    z < -ARENA_HALF_D + radius ||
    z > ARENA_HALF_D - radius
  )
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

export function clampInsideArena(bike: Bike): void {
  const minX = -ARENA_HALF_W + BIKE_RADIUS
  const maxX = ARENA_HALF_W - BIKE_RADIUS
  const minZ = -ARENA_HALF_D + BIKE_RADIUS
  const maxZ = ARENA_HALF_D - BIKE_RADIUS
  bike.x = Math.max(minX, Math.min(maxX, bike.x))
  bike.z = Math.max(minZ, Math.min(maxZ, bike.z))
}

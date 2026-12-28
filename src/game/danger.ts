import { BIKE_RADIUS, TRAIL_RADIUS } from './constants'
import { distPointToSegment, headingForward } from './math'
import { forEachSegment } from './trail'
import type { Bike, MatchState } from './types'

export interface DangerReading {
  left: number
  right: number
  front: number
}

function probe(state: MatchState, bike: Bike, heading: number, reach: number): number {
  const fwd = headingForward(heading)
  let nearest = reach
  for (let d = 0.8; d <= reach; d += 0.7) {
    const x = bike.x + fwd.x * d
    const z = bike.z + fwd.z * d
    if (x < -state.halfW + BIKE_RADIUS || x > state.halfW - BIKE_RADIUS) nearest = Math.min(nearest, d)
    if (z < -state.halfD + BIKE_RADIUS || z > state.halfD - BIKE_RADIUS) nearest = Math.min(nearest, d)
    for (const obstacle of state.obstacles) {
      if (x > obstacle.minX - BIKE_RADIUS && x < obstacle.maxX + BIKE_RADIUS && z > obstacle.minZ - BIKE_RADIUS && z < obstacle.maxZ + BIKE_RADIUS) {
        nearest = Math.min(nearest, d)
      }
    }
  }
  const hitR = BIKE_RADIUS + TRAIL_RADIUS + 0.35
  for (const other of state.bikes) {
    if (other.id !== bike.id && other.team === bike.team) continue
    forEachSegment(other.trail, (ax, az, bx, bz, t, indexFromEnd) => {
      if (other.id === bike.id && indexFromEnd < 8) return
      if (other.id === bike.id && state.time - t < 1.05) return
      for (let d = 1.2; d <= Math.min(nearest, reach); d += 0.8) {
        const x = bike.x + fwd.x * d
        const z = bike.z + fwd.z * d
        if (distPointToSegment(x, z, ax, az, bx, bz) <= hitR) nearest = Math.min(nearest, d)
      }
    })
  }
  return nearest
}

function strength(distance: number, reach: number): number {
  if (distance >= reach) return 0
  return Math.max(0, Math.min(1, 1 - distance / reach))
}

export function readDanger(state: MatchState, bike: Bike): DangerReading {
  if (!bike.alive) return { left: 0, right: 0, front: 0 }
  const reach = 9
  return {
    left: strength(probe(state, bike, bike.heading - Math.PI / 2, reach), reach),
    right: strength(probe(state, bike, bike.heading + Math.PI / 2, reach), reach),
    front: strength(probe(state, bike, bike.heading, reach), reach),
  }
}

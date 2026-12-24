import { TRAIL_CAPACITY, TRAIL_SAMPLE, TRAIL_TTL } from './constants'
import type { TrailBuffer } from './types'

export function createTrail(): TrailBuffer {
  return {
    xs: new Float32Array(TRAIL_CAPACITY),
    zs: new Float32Array(TRAIL_CAPACITY),
    ts: new Float32Array(TRAIL_CAPACITY),
    head: 0,
    count: 0,
    lastX: 0,
    lastZ: 0,
    hasLast: false,
  }
}

export function clearTrail(trail: TrailBuffer): void {
  trail.head = 0
  trail.count = 0
  trail.hasLast = false
}

function indexAt(trail: TrailBuffer, i: number): number {
  const start = (trail.head - trail.count + TRAIL_CAPACITY) % TRAIL_CAPACITY
  return (start + i) % TRAIL_CAPACITY
}

export function trailPoint(
  trail: TrailBuffer,
  i: number,
): { x: number; z: number; t: number } {
  const idx = indexAt(trail, i)
  return { x: trail.xs[idx], z: trail.zs[idx], t: trail.ts[idx] }
}

export function expireTrail(trail: TrailBuffer, now: number): void {
  while (trail.count > 0) {
    const oldest = trailPoint(trail, 0)
    if (now - oldest.t <= TRAIL_TTL) break
    trail.count -= 1
  }
  if (trail.count === 0) trail.hasLast = false
}

export function pushTrailPoint(trail: TrailBuffer, x: number, z: number, now: number): void {
  if (trail.hasLast) {
    const dx = x - trail.lastX
    const dz = z - trail.lastZ
    if (dx * dx + dz * dz < TRAIL_SAMPLE * TRAIL_SAMPLE) return
  }
  trail.xs[trail.head] = x
  trail.zs[trail.head] = z
  trail.ts[trail.head] = now
  trail.head = (trail.head + 1) % TRAIL_CAPACITY
  if (trail.count < TRAIL_CAPACITY) trail.count += 1
  trail.lastX = x
  trail.lastZ = z
  trail.hasLast = true
}

export function forEachSegment(
  trail: TrailBuffer,
  fn: (ax: number, az: number, bx: number, bz: number, t: number, indexFromEnd: number) => void,
): void {
  if (trail.count < 2) return
  for (let i = 0; i < trail.count - 1; i += 1) {
    const a = trailPoint(trail, i)
    const b = trailPoint(trail, i + 1)
    const indexFromEnd = trail.count - 2 - i
    fn(a.x, a.z, b.x, b.z, b.t, indexFromEnd)
  }
}

export function eraseTrailInRadius(trail: TrailBuffer, x: number, z: number, radius: number): number {
  if (trail.count === 0) return 0
  const r2 = radius * radius
  const keepX: number[] = []
  const keepZ: number[] = []
  const keepT: number[] = []
  let erased = 0
  for (let i = 0; i < trail.count; i += 1) {
    const p = trailPoint(trail, i)
    const dx = p.x - x
    const dz = p.z - z
    if (dx * dx + dz * dz <= r2) {
      erased += 1
      continue
    }
    keepX.push(p.x)
    keepZ.push(p.z)
    keepT.push(p.t)
  }
  clearTrail(trail)
  for (let i = 0; i < keepX.length; i += 1) {
    trail.xs[trail.head] = keepX[i]
    trail.zs[trail.head] = keepZ[i]
    trail.ts[trail.head] = keepT[i]
    trail.head = (trail.head + 1) % TRAIL_CAPACITY
    trail.count += 1
  }
  if (trail.count > 0) {
    const last = trailPoint(trail, trail.count - 1)
    trail.lastX = last.x
    trail.lastZ = last.z
    trail.hasLast = true
  }
  return erased
}

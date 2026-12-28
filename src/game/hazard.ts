import { BIKE_RADIUS, FREE_HALF_D, FREE_HALF_W, OWN_TRAIL_GRACE } from './constants'
import { forEachSegment } from './trail'
import type { MatchState } from './types'

export const HAZARD_CELL = 1.15
const PAD = 3
export const HAZARD_COLS = Math.ceil((FREE_HALF_W * 2 + PAD * 2) / HAZARD_CELL)
export const HAZARD_ROWS = Math.ceil((FREE_HALF_D * 2 + PAD * 2) / HAZARD_CELL)

const grid = new Uint8Array(HAZARD_COLS * HAZARD_ROWS)
let boundW = FREE_HALF_W
let boundD = FREE_HALF_D

function cellIndex(x: number, z: number): number {
  const cx = Math.floor((x + boundW + PAD) / HAZARD_CELL)
  const cz = Math.floor((z + boundD + PAD) / HAZARD_CELL)
  if (cx < 0 || cz < 0 || cx >= HAZARD_COLS || cz >= HAZARD_ROWS) return -1
  return cz * HAZARD_COLS + cx
}

function mark(x: number, z: number, radius: number): void {
  const r = Math.ceil(radius / HAZARD_CELL)
  const cx = Math.floor((x + boundW + PAD) / HAZARD_CELL)
  const cz = Math.floor((z + boundD + PAD) / HAZARD_CELL)
  for (let dz = -r; dz <= r; dz += 1) {
    for (let dx = -r; dx <= r; dx += 1) {
      const ix = cx + dx
      const iz = cz + dz
      if (ix < 0 || iz < 0 || ix >= HAZARD_COLS || iz >= HAZARD_ROWS) continue
      grid[iz * HAZARD_COLS + ix] = 1
    }
  }
}

export function rebuildHazardGrid(state: MatchState): void {
  boundW = state.halfW
  boundD = state.halfD
  grid.fill(0)
  for (const bike of state.bikes) {
    forEachSegment(bike.trail, (ax, az, bx, bz, t) => {
      if (state.time - t < OWN_TRAIL_GRACE * 0.35) return
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / HAZARD_CELL))
      for (let i = 0; i <= steps; i += 1) {
        const u = i / steps
        mark(ax + (bx - ax) * u, az + (bz - az) * u, BIKE_RADIUS + 0.35)
      }
    })
  }
  for (const o of state.obstacles) {
    const cx = (o.minX + o.maxX) * 0.5
    const cz = (o.minZ + o.maxZ) * 0.5
    mark(cx, cz, Math.max(o.maxX - o.minX, o.maxZ - o.minZ) * 0.7 + BIKE_RADIUS)
  }
}

export function hazardAt(x: number, z: number): boolean {
  const idx = cellIndex(x, z)
  if (idx < 0) return true
  return grid[idx] === 1
}

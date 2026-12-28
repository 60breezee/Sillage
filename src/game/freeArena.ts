import { FREE_HALF_D, FREE_HALF_W } from './constants'
import type { ArenaBlock } from './arena'
import type { Obstacle } from './types'

export const FREE_SPAWN = { x: 0, z: -54, heading: 0 }

export const FREE_SPAWNS = [
  FREE_SPAWN,
  { x: -18, z: -46, heading: 0.15 },
  { x: 18, z: -46, heading: -0.15 },
  { x: 0, z: 42, heading: Math.PI },
]

export const FREE_PICKUP_ZONES: Array<{ x: number; z: number }> = [
  { x: 0, z: -28 },
  { x: 0, z: 0 },
  { x: 0, z: 36 },
  { x: -46, z: 8 },
  { x: 46, z: -8 },
  { x: -28, z: 42 },
  { x: 28, z: -36 },
  { x: 62, z: 28 },
  { x: -62, z: -24 },
]

export const FREE_BLOCKS: ArenaBlock[] = [
  { x: -11, z: 15, hx: 6.4, hz: 1.15 },
  { x: 11, z: 15, hx: 6.4, hz: 1.15 },
  { x: -11, z: -15, hx: 6.4, hz: 1.15 },
  { x: 11, z: -15, hx: 6.4, hz: 1.15 },
  { x: -17.2, z: 0, hx: 1.15, hz: 6.2 },
  { x: 17.2, z: 0, hx: 1.15, hz: 6.2 },

  { x: -48, z: 22, hx: 9.5, hz: 1.2 },
  { x: -64, z: 10, hx: 1.2, hz: 8.4 },
  { x: -48, z: -4, hx: 9.5, hz: 1.2 },
  { x: -64, z: -18, hx: 1.2, hz: 7.2 },

  { x: 48, z: -22, hx: 9.5, hz: 1.2 },
  { x: 64, z: -10, hx: 1.2, hz: 8.4 },
  { x: 48, z: 4, hx: 9.5, hz: 1.2 },
  { x: 64, z: 18, hx: 1.2, hz: 7.2 },

  { x: -9, z: 50, hx: 1.35, hz: 3.4 },
  { x: 9, z: 50, hx: 1.35, hz: 3.4 },
  { x: -24, z: -40, hx: 5.2, hz: 1.15 },
  { x: 24, z: -40, hx: 5.2, hz: 1.15 },

  { x: -34, z: 46, hx: 4.6, hz: 1.15 },
  { x: 34, z: -48, hx: 4.6, hz: 1.15 },
  { x: -72, z: 40, hx: 1.2, hz: 5.5 },
  { x: 72, z: -40, hx: 1.2, hz: 5.5 },
]

export function createFreeObstacles(): Obstacle[] {
  return FREE_BLOCKS.map((block) => ({
    minX: block.x - block.hx,
    maxX: block.x + block.hx,
    minZ: block.z - block.hz,
    maxZ: block.z + block.hz,
  }))
}

export function freeSpawnClear(): boolean {
  const margin = 3
  if (Math.abs(FREE_SPAWN.x) > FREE_HALF_W - margin || Math.abs(FREE_SPAWN.z) > FREE_HALF_D - margin) {
    return false
  }
  return FREE_BLOCKS.every((block) => {
    const dx = Math.max(Math.abs(FREE_SPAWN.x - block.x) - block.hx, 0)
    const dz = Math.max(Math.abs(FREE_SPAWN.z - block.z) - block.hz, 0)
    return Math.hypot(dx, dz) > margin
  })
}

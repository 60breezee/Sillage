import type { Obstacle } from './types'

export interface ArenaBlock {
  x: number
  z: number
  hx: number
  hz: number
}

export const ARENA_BLOCKS: ArenaBlock[] = [
  { x: -16, z: 20, hx: 1.2, hz: 3.4 },
  { x: 16, z: -20, hx: 1.2, hz: 3.4 },
  { x: -16, z: -20, hx: 1.2, hz: 3.4 },
  { x: 16, z: 20, hx: 1.2, hz: 3.4 },
  { x: 0, z: 24, hx: 6.2, hz: 1.05 },
  { x: 0, z: -24, hx: 6.2, hz: 1.05 },
  { x: -24, z: 16.5, hx: 3.4, hz: 1.15 },
  { x: 24, z: -16.5, hx: 3.4, hz: 1.15 },
]

export function createObstacles(): Obstacle[] {
  return ARENA_BLOCKS.map((block) => ({
    minX: block.x - block.hx,
    maxX: block.x + block.hx,
    minZ: block.z - block.hz,
    maxZ: block.z + block.hz,
  }))
}

export const SPAWNS: Array<{ x: number; z: number; heading: number }> = [
  { x: -32, z: -10, heading: Math.PI / 2 },
  { x: -32, z: 0, heading: Math.PI / 2 },
  { x: -32, z: 10, heading: Math.PI / 2 },
  { x: 32, z: -10, heading: -Math.PI / 2 },
  { x: 32, z: 0, heading: -Math.PI / 2 },
  { x: 32, z: 10, heading: -Math.PI / 2 },
]

export const PICKUP_ZONES: Array<{ x: number; z: number }> = [
  { x: 0, z: 0 },
  { x: -18, z: 0 },
  { x: 18, z: 0 },
  { x: 0, z: 11 },
  { x: 0, z: -11 },
  { x: -8, z: 8 },
  { x: 8, z: -8 },
]

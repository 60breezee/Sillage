import type { Obstacle } from './types'

export function createObstacles(): Obstacle[] {
  return [
    { minX: -19.2, maxX: -16.6, minZ: -1.3, maxZ: 1.3 },
    { minX: 16.6, maxX: 19.2, minZ: -1.3, maxZ: 1.3 },
  ]
}

export const SPAWNS: Array<{ x: number; z: number; heading: number }> = [
  { x: -32, z: -10, heading: Math.PI / 2 },
  { x: -32, z: 0, heading: Math.PI / 2 },
  { x: -32, z: 10, heading: Math.PI / 2 },
  { x: 32, z: -10, heading: -Math.PI / 2 },
  { x: 32, z: 0, heading: -Math.PI / 2 },
  { x: 32, z: 10, heading: -Math.PI / 2 },
]

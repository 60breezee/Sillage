import type { Obstacle } from './types'

export function createObstacles(): Obstacle[] {
  const crystals = [
    { x: -20, z: 8, r: 1.12 },
    { x: 20, z: -8, r: 1.18 },
    { x: 0, z: -20, r: 1.04 },
  ]
  return crystals.map((c) => ({
    minX: c.x - c.r,
    maxX: c.x + c.r,
    minZ: c.z - c.r,
    maxZ: c.z + c.r,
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

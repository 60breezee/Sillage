import { ARENA_HALF_D, ARENA_HALF_W } from '../game'
import { CHALET_TINTS, type Placement } from './kit'

export interface VillageLayout {
  chalets: Record<'chalet_a' | 'chalet_b' | 'chalet_c', Placement[]>
  pines: Placement[]
  lamps: Placement[]
  drifts: Placement[]
  barriers: Placement[]
  crystals: Placement[]
}

export const CRYSTAL_OBSTACLES: Array<{ x: number; z: number; r: number; rot: number; scale: number }> = [
  { x: -20, z: 8, r: 1.12, rot: 0.3, scale: 1 },
  { x: 20, z: -8, r: 1.18, rot: -0.4, scale: 1.05 },
  { x: 0, z: -20, r: 1.04, rot: 0.8, scale: 0.92 },
]

export function buildVillageLayout(): VillageLayout {
  const chalets: VillageLayout['chalets'] = { chalet_a: [], chalet_b: [], chalet_c: [] }
  const pines: Placement[] = []
  const lamps: Placement[] = []
  const drifts: Placement[] = []
  let tintIndex = 0

  const addChalet = (
    kind: 'chalet_a' | 'chalet_b' | 'chalet_c',
    x: number,
    z: number,
    rot: number,
    scale: number,
  ) => {
    chalets[kind].push({
      x,
      z,
      rot,
      scale,
      tint: CHALET_TINTS[tintIndex % CHALET_TINTS.length],
    })
    tintIndex += 1
    drifts.push({
      x: x + Math.sin(rot) * 2.6,
      z: z + Math.cos(rot) * 2.6,
      rot,
      scale: 0.9 + (tintIndex % 3) * 0.04,
    })
  }

  addChalet('chalet_a', -28, -47.2, 0.04, 1)
  addChalet('chalet_b', 0.4, -48.1, -0.06, 1.04)
  addChalet('chalet_c', 28.5, -47, 0.08, 0.97)
  addChalet('chalet_c', -27.2, 47.6, Math.PI + 0.05, 0.98)
  addChalet('chalet_a', 3.2, 48.2, Math.PI - 0.04, 1.02)
  addChalet('chalet_b', 29.4, 47.4, Math.PI + 0.07, 1)

  pines.push(
    { x: -14.2, z: -46.8, rot: 0.35, scale: 0.96 },
    { x: 14.6, z: -47.1, rot: -0.28, scale: 1.04 },
    { x: -12.4, z: 47.2, rot: 0.18, scale: 0.94 },
    { x: 16.8, z: 47, rot: -0.4, scale: 1 },
  )

  lamps.push(
    { x: -40.5, z: -36.6, rot: 0.2 },
    { x: 40.5, z: -36.6, rot: -0.2 },
    { x: -40.5, z: 36.6, rot: Math.PI - 0.2 },
    { x: 40.5, z: 36.6, rot: Math.PI + 0.2 },
    { x: -44.8, z: 0, rot: Math.PI / 2 },
    { x: 44.8, z: 0, rot: -Math.PI / 2 },
  )

  const barriers: Placement[] = []
  const pitch = 2.45
  const zEdge = ARENA_HALF_D + 0.62
  const xEdge = ARENA_HALF_W + 0.62
  for (let x = -ARENA_HALF_W + pitch / 2; x < ARENA_HALF_W; x += pitch) {
    barriers.push({ x, z: -zEdge, rot: 0 })
    barriers.push({ x, z: zEdge, rot: Math.PI })
  }
  for (let z = -ARENA_HALF_D + pitch / 2; z < ARENA_HALF_D; z += pitch) {
    barriers.push({ x: -xEdge, z, rot: Math.PI / 2 })
    barriers.push({ x: xEdge, z, rot: -Math.PI / 2 })
  }

  const crystals: Placement[] = CRYSTAL_OBSTACLES.map((c) => ({
    x: c.x,
    z: c.z,
    rot: c.rot,
    scale: c.scale,
  }))

  return { chalets, pines, lamps, drifts, barriers, crystals }
}

// Le pneu arrière se termine vers z = -1.10 et l’anneau néon vers z = -1.145.
// En vue de poursuite, un mur trop haut se projette encore sur la roue :
// la tête reste une bande basse juste derrière le pneu, assez longue pour
// rester visible en virage, puis le mur monte une fois dégagé de la roue.
export const TRAIL_EMITTER_LOCAL = { x: 0, y: 0.36, z: -1.22 }
export const TRAIL_RIBBON_BOTTOM = 0.025
export const TRAIL_HEAD_TOP = 0.16
export const TRAIL_RIBBON_TOP = 0.7
export const TRAIL_HALF_WIDTH = 0.095
export const TRAIL_BACK = -TRAIL_EMITTER_LOCAL.z
export const TRAIL_RISE_BACK = 2.28
export const TRAIL_FULL_BACK = 3.12

export function trailCrestHeight(backDist: number): number {
  if (backDist <= TRAIL_RISE_BACK) return TRAIL_HEAD_TOP
  const span = TRAIL_FULL_BACK - TRAIL_RISE_BACK
  const t = Math.min(1, Math.max(0, (backDist - TRAIL_RISE_BACK) / span))
  const s = t * t * (3 - 2 * t)
  return TRAIL_HEAD_TOP + (TRAIL_RIBBON_TOP - TRAIL_HEAD_TOP) * s
}

export function emitterWorld(
  x: number,
  z: number,
  heading: number,
  roll = 0,
): { x: number; y: number; z: number } {
  const lx = TRAIL_EMITTER_LOCAL.x
  const ly = TRAIL_EMITTER_LOCAL.y
  const lz = TRAIL_EMITTER_LOCAL.z
  const cosR = Math.cos(roll)
  const sinR = Math.sin(roll)
  const rx = lx * cosR - ly * sinR
  const ry = lx * sinR + ly * cosR
  const cosH = Math.cos(heading)
  const sinH = Math.sin(heading)
  return {
    x: x + rx * cosH + lz * sinH,
    y: ry,
    z: z - rx * sinH + lz * cosH,
  }
}

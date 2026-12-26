// Moto affichée à l'échelle 1.55. La roue arrière se termine vers z = -2.36.
// Le sillage naît juste derrière le pneu, puis monte en mur vertical.
export const TRAIL_EMITTER_LOCAL = { x: 0, y: 0.1, z: -2.44 }
export const TRAIL_RIBBON_BOTTOM = 0.02
export const TRAIL_HEAD_TOP = 0.72
export const TRAIL_RIBBON_TOP = 1.38
export const TRAIL_HALF_WIDTH = 0.055
export const TRAIL_BACK = -TRAIL_EMITTER_LOCAL.z
export const TRAIL_RISE_BACK = 2.58
export const TRAIL_FULL_BACK = 3.05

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

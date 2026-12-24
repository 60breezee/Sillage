export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export function wrapAngle(a: number): number {
  let x = a
  while (x > Math.PI) x -= Math.PI * 2
  while (x < -Math.PI) x += Math.PI * 2
  return x
}

export function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx
  const dz = az - bz
  return dx * dx + dz * dz
}

export function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz)
}

export function headingForward(heading: number): { x: number; z: number } {
  return { x: Math.sin(heading), z: Math.cos(heading) }
}

export function distPointToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax
  const abz = bz - az
  const apx = px - ax
  const apz = pz - az
  const abLen2 = abx * abx + abz * abz
  if (abLen2 < 1e-10) return Math.hypot(apx, apz)
  let t = (apx * abx + apz * abz) / abLen2
  t = clamp(t, 0, 1)
  const cx = ax + abx * t
  const cz = az + abz * t
  return Math.hypot(px - cx, pz - cz)
}

export function circleHitsAabb(
  x: number,
  z: number,
  radius: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  const cx = clamp(x, minX, maxX)
  const cz = clamp(z, minZ, maxZ)
  return dist2(x, z, cx, cz) <= radius * radius
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds - 1e-6))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${r.toString().padStart(2, '0')}`
}

import * as THREE from 'three'
import { fbm } from './noise'

export type TrackId = 'solaire' | 'cretes' | 'canyon'
export type BikeId = 'sport' | 'roadster' | 'cross'
export type DriveStyle = 'agressif' | 'technique' | 'regulier'

export interface TrackDef {
  id: TrackId
  name: string
  blurb: string
  width: number
  points: Array<[number, number, number]>
  banks: number[]
  hill: number
  rockiness: number
}

export const TRACKS: TrackDef[] = [
  {
    id: 'solaire',
    name: 'Circuit Solaire',
    blurb: 'Collines méditerranéennes, courbes rapides en dévers.',
    width: 9.6,
    hill: 7,
    rockiness: 0.22,
    points: [
      [0, 2.2, -108],
      [0, 2.4, -76],
      [2, 3.0, -44],
      [16, 4.8, -14],
      [44, 7.8, 6],
      [74, 11.2, 8],
      [98, 12.6, -14],
      [102, 11.0, -46],
      [88, 8.2, -76],
      [60, 6.0, -108],
      [28, 5.8, -138],
      [-8, 8.8, -172],
      [-46, 12.6, -186],
      [-82, 14.0, -168],
      [-102, 11.0, -104],
      [-108, 7.8, -68],
      [-96, 5.2, -32],
      [-70, 4.0, -4],
      [-42, 5.4, 8],
      [-36, 4.2, -22],
      [-40, 3.2, -58],
      [-36, 2.8, -96],
      [-28, 2.5, -128],
      [-18, 2.3, -154],
      [-8, 2.2, -158],
      [0, 2.2, -146],
      [0, 2.2, -126],
    ],
    banks: [0.02, 0.02, 0.04, 0.1, 0.16, 0.22, 0.2, 0.14, 0.1, 0.12, 0.16, 0.2, 0.22, 0.16, 0.12, 0.1, 0.12, 0.16, 0.12, 0.1, 0.08, 0.06, 0.04, 0.03, 0.02, 0.02, 0.02],
  },
  {
    id: 'cretes',
    name: 'Col des Crêtes',
    blurb: 'Montée, crête panoramique, épingles et descente.',
    width: 9.2,
    hill: 8,
    rockiness: 0.48,
    points: [
      [0, 3.0, -112],
      [0, 3.8, -80],
      [6, 6.4, -48],
      [26, 11.2, -20],
      [52, 16.8, 4],
      [76, 22.4, 28],
      [82, 26.8, 58],
      [62, 29.2, 82],
      [30, 28.6, 90],
      [4, 26.4, 74],
      [-6, 24.0, 48],
      [12, 21.6, 32],
      [-8, 19.0, 14],
      [-34, 16.2, 0],
      [-58, 13.2, -18],
      [-78, 10.2, -44],
      [-82, 7.6, -74],
      [-64, 5.6, -102],
      [-40, 4.4, -128],
      [-22, 3.6, -150],
      [-8, 3.2, -166],
      [0, 3.0, -152],
      [0, 3.0, -130],
    ],
    banks: [0.02, 0.03, 0.08, 0.14, 0.18, 0.22, 0.24, 0.18, 0.16, 0.2, 0.24, 0.2, 0.22, 0.18, 0.16, 0.18, 0.14, 0.1, 0.08, 0.06, 0.04, 0.03, 0.02],
  },
  {
    id: 'canyon',
    name: 'Canyon du Levant',
    blurb: 'Relief cassé, bosses et enchaînements en S.',
    width: 9.0,
    hill: 8,
    rockiness: 0.82,
    points: [
      [0, 2.0, -104],
      [0, 2.4, -72],
      [4, 3.8, -40],
      [22, 6.6, -12],
      [16, 3.6, 16],
      [38, 7.8, 36],
      [28, 4.6, 62],
      [54, 9.0, 78],
      [78, 6.2, 56],
      [68, 3.8, 28],
      [88, 8.2, 4],
      [74, 4.6, -24],
      [86, 7.8, -52],
      [64, 4.4, -78],
      [42, 7.2, -104],
      [16, 4.2, -138],
      [-12, 6.6, -176],
      [-42, 4.0, -168],
      [-58, 6.8, -122],
      [-78, 3.8, -92],
      [-70, 6.4, -60],
      [-86, 3.6, -28],
      [-70, 6.2, 0],
      [-56, 4.4, -14],
      [-44, 3.4, -32],
      [-36, 2.8, -54],
      [-28, 2.2, -92],
      [-20, 2.1, -126],
      [-10, 2.0, -148],
      [0, 2.0, -136],
      [0, 2.0, -120],
    ],
    banks: [0.02, 0.03, 0.08, 0.16, 0.2, 0.18, 0.22, 0.16, 0.2, 0.18, 0.22, 0.16, 0.2, 0.16, 0.14, 0.16, 0.18, 0.14, 0.16, 0.14, 0.16, 0.14, 0.12, 0.1, 0.08, 0.06, 0.04, 0.03, 0.02, 0.02, 0.02],
  },
]

export const BIKE_CHOICES: Array<{ id: BikeId; name: string; file: string }> = [
  { id: 'sport', name: 'Sport', file: '/assets/bikes/moto-sport-racer.glb' },
  { id: 'roadster', name: 'Roadster', file: '/assets/bikes/moto-roadster-racer.glb' },
  { id: 'cross', name: 'Café Racer', file: '/assets/bikes/moto-cross-pilot.glb' },
]

export interface TrackSample {
  x: number
  y: number
  z: number
  tx: number
  tz: number
  bank: number
  curvature: number
  dist: number
}

export interface BuiltTrack {
  def: TrackDef
  samples: TrackSample[]
  length: number
}

const cache = new Map<TrackId, BuiltTrack>()

export function buildTrack(id: TrackId): BuiltTrack {
  const hit = cache.get(id)
  if (hit) return hit
  const def = TRACKS.find((track) => track.id === id) ?? TRACKS[0]
  const curve = new THREE.CatmullRomCurve3(
    def.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    true,
    'catmullrom',
    0.42,
  )
  const count = 360
  const samples: TrackSample[] = []
  let length = 0
  let prev = curve.getPointAt(0)
  for (let i = 0; i < count; i += 1) {
    const u = i / count
    const p = curve.getPointAt(u)
    const t = curve.getTangentAt(u)
    const flat = Math.hypot(t.x, t.z) || 1
    if (i > 0) length += Math.hypot(p.x - prev.x, p.z - prev.z)
    prev = p
    const bankIndex = u * def.banks.length
    const b0 = def.banks[Math.floor(bankIndex) % def.banks.length]
    const b1 = def.banks[(Math.floor(bankIndex) + 1) % def.banks.length]
    const bf = bankIndex - Math.floor(bankIndex)
    samples.push({
      x: p.x,
      y: p.y,
      z: p.z,
      tx: t.x / flat,
      tz: t.z / flat,
      bank: b0 + (b1 - b0) * bf,
      curvature: 0,
      dist: length,
    })
  }
  length += Math.hypot(curve.getPointAt(0).x - prev.x, curve.getPointAt(0).z - prev.z)
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 3 + count) % count]
    const b = samples[(i + 3) % count]
    samples[i].curvature = a.tx * b.tz - a.tz * b.tx
  }
  const built = { def, samples, length }
  cache.set(id, built)
  return built
}

export function nearestSample(track: BuiltTrack, x: number, z: number): { index: number; lateral: number; sample: TrackSample } {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < track.samples.length; i += 1) {
    const s = track.samples[i]
    const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  const sample = track.samples[best]
  const lateral = (x - sample.x) * -sample.tz + (z - sample.z) * sample.tx
  return { index: best, lateral, sample }
}

function roadHeightAt(sample: TrackSample, lateral: number, half: number): number {
  const clamped = Math.max(-half, Math.min(half, lateral))
  return sample.y + clamped * Math.sin(sample.bank)
}

export function terrainHeight(track: BuiltTrack, x: number, z: number): number {
  const half = track.def.width * 0.5
  const shoulder = half + 42
  const anchorRadius = half + 220
  const hills =
    (fbm(x * 0.012, z * 0.012, 5) - 0.5) * track.def.hill * 1.05 +
    (fbm(x * 0.034 + 8, z * 0.034, 4) - 0.5) * track.def.hill * 0.32
  const ridge = track.def.rockiness * Math.max(0, fbm(x * 0.024, z * 0.024, 3) - 0.62) * 4.2
  let bestD = Infinity
  let best = track.samples[0]
  let bestLat = 0
  let weight = 0
  let blended = 0
  let anchorW = 0
  let anchorH = 0
  for (const sample of track.samples) {
    const dx = x - sample.x
    const dz = z - sample.z
    const d = Math.hypot(dx, dz)
    const lateral = dx * -sample.tz + dz * sample.tx
    if (d < bestD) {
      bestD = d
      best = sample
      bestLat = lateral
    }
    if (d < anchorRadius) {
      const w = 1 / (d * d + 10)
      anchorW += w
      anchorH += sample.y * w
    }
    if (d < shoulder) {
      const w = 1 / (d * d + 1.6)
      weight += w
      blended += roadHeightAt(sample, lateral, half) * w
    }
  }
  const anchor = anchorW > 0 ? anchorH / anchorW : best.y
  const natural = anchor + hills + ridge
  if (bestD <= half) return roadHeightAt(best, bestLat, half)
  const road = weight > 0 ? blended / weight : best.y
  if (bestD >= shoulder) return natural
  const t = (bestD - half) / (shoulder - half)
  const ease = t * t * (3 - 2 * t)
  return road * (1 - ease) + natural * ease
}

export function terrainNormal(track: BuiltTrack, x: number, z: number): { x: number; y: number; z: number } {
  const e = 0.8
  const hL = terrainHeight(track, x - e, z)
  const hR = terrainHeight(track, x + e, z)
  const hD = terrainHeight(track, x, z - e)
  const hU = terrainHeight(track, x, z + e)
  const nx = hL - hR
  const nz = hD - hU
  const ny = 2 * e
  const len = Math.hypot(nx, ny, nz) || 1
  return { x: nx / len, y: ny / len, z: nz / len }
}

export function pointAlong(track: BuiltTrack, distance: number, lateral: number): TrackSample {
  const wrapped = ((distance % track.length) + track.length) % track.length
  let index = 0
  for (let i = 0; i < track.samples.length; i += 1) {
    if (track.samples[i].dist <= wrapped) index = i
  }
  const a = track.samples[index]
  const b = track.samples[(index + 1) % track.samples.length]
  const span = index === track.samples.length - 1 ? track.length - a.dist : b.dist - a.dist
  const t = span > 1e-4 ? Math.max(0, Math.min(1, (wrapped - a.dist) / span)) : 0
  const tx = a.tx + (b.tx - a.tx) * t
  const tz = a.tz + (b.tz - a.tz) * t
  const flat = Math.hypot(tx, tz) || 1
  const ntx = tx / flat
  const ntz = tz / flat
  return {
    x: a.x + (b.x - a.x) * t + -ntz * lateral,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t + ntx * lateral,
    tx: ntx,
    tz: ntz,
    bank: a.bank + (b.bank - a.bank) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    dist: wrapped,
  }
}

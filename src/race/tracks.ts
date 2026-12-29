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
  laps: number
  points: Array<[number, number, number]>
  banks: number[]
  hill: number
  rockiness: number
  scenery: 'jacaranda' | 'pine' | 'rock'
  sky: string
  fog: string
  ramps: number[]
}

export const TRACKS: TrackDef[] = [
  {
    id: 'solaire',
    name: 'Circuit Solaire',
    blurb: 'Collines méditerranéennes, courbes rapides en dévers.',
    width: 11.2,
    laps: 3,
    scenery: 'jacaranda',
    sky: '#d7e6f4',
    fog: '#d7e6f4',
    ramps: [0.18, 0.46, 0.73],
    hill: 12,
    rockiness: 0.28,
    points: [
      [0, 1.5, -108],
      [0, 6.4, -80],
      [2, 12.2, -52],
      [8, 6.6, -26],
      [22, 13.6, -4],
      [48, 15.4, 8],
      [76, 16.2, 10],
      [98, 14.2, -14],
      [102, 12.0, -46],
      [88, 10.2, -76],
      [60, 8.4, -108],
      [28, 6.2, -138],
      [-8, 8.8, -172],
      [-46, 13.6, -186],
      [-82, 15.4, -168],
      [-102, 12.2, -104],
      [-108, 9.0, -68],
      [-96, 6.6, -32],
      [-70, 5.0, -4],
      [-42, 6.4, 8],
      [-36, 4.8, -22],
      [-40, 3.4, -58],
      [-36, 2.6, -96],
      [-28, 2.2, -128],
      [-18, 2.0, -154],
      [-8, 2.0, -158],
      [0, 2.0, -146],
      [0, 2.0, -126],
    ],
    banks: [0.02, 0.02, 0.05, 0.08, 0.12, 0.16, 0.22, 0.2, 0.14, 0.1, 0.12, 0.16, 0.2, 0.22, 0.16, 0.12, 0.1, 0.12, 0.16, 0.12, 0.1, 0.08, 0.06, 0.04, 0.03, 0.02, 0.02, 0.02],
  },
  {
    id: 'cretes',
    name: 'Col des Crêtes',
    blurb: 'Montée, crête panoramique, épingles et descente.',
    width: 7.8,
    laps: 2,
    scenery: 'pine',
    sky: '#c5d5e4',
    fog: '#b7c6d2',
    ramps: [0.22, 0.58],
    hill: 13,
    rockiness: 0.52,
    points: [
      [0, 2.2, -112],
      [0, 8.2, -78],
      [6, 14.2, -46],
      [16, 11.0, -22],
      [36, 17.4, 0],
      [58, 22.4, 8],
      [78, 26.4, 30],
      [82, 30.4, 58],
      [62, 32.6, 82],
      [30, 31.8, 90],
      [4, 29.2, 74],
      [-6, 26.4, 48],
      [12, 23.6, 32],
      [-8, 20.6, 14],
      [-34, 17.4, 0],
      [-58, 14.0, -18],
      [-78, 10.6, -44],
      [-82, 7.6, -74],
      [-64, 5.2, -102],
      [-40, 3.8, -128],
      [-22, 3.0, -150],
      [-8, 2.6, -166],
      [0, 2.4, -152],
      [0, 2.4, -130],
    ],
    banks: [0.02, 0.03, 0.08, 0.12, 0.16, 0.18, 0.22, 0.24, 0.18, 0.16, 0.2, 0.24, 0.2, 0.22, 0.18, 0.16, 0.18, 0.14, 0.1, 0.08, 0.06, 0.04, 0.03, 0.02],
  },
  {
    id: 'canyon',
    name: 'Canyon du Levant',
    blurb: 'Relief cassé, bosses et enchaînements en S.',
    width: 8.6,
    laps: 4,
    scenery: 'rock',
    sky: '#e7c7a4',
    fog: '#d8b48c',
    ramps: [0.16, 0.39, 0.62, 0.84],
    hill: 13,
    rockiness: 0.86,
    points: [
      [0, 1.4, -104],
      [0, 7.4, -70],
      [4, 12.8, -38],
      [14, 5.4, -12],
      [22, 10.2, 16],
      [38, 8.6, 36],
      [28, 4.4, 62],
      [54, 10.2, 78],
      [78, 6.4, 56],
      [68, 3.6, 28],
      [88, 9.0, 4],
      [74, 4.4, -24],
      [86, 8.6, -52],
      [64, 4.2, -78],
      [42, 8.0, -104],
      [16, 4.0, -138],
      [-12, 7.2, -176],
      [-42, 3.8, -168],
      [-58, 7.4, -122],
      [-78, 3.6, -92],
      [-70, 6.8, -60],
      [-86, 3.4, -28],
      [-70, 6.6, 0],
      [-56, 4.2, -14],
      [-44, 3.2, -32],
      [-36, 2.6, -54],
      [-28, 2.0, -92],
      [-20, 1.8, -126],
      [-10, 1.6, -148],
      [0, 1.6, -136],
      [0, 1.6, -120],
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

interface TrackIndex {
  cell: number
  minX: number
  minZ: number
  cols: number
  rows: number
  buckets: number[][]
}

export interface BuiltTrack {
  def: TrackDef
  samples: TrackSample[]
  length: number
  index: TrackIndex
}

const INDEX_CELL = 24
const INDEX_REACH = 2

function buildIndex(samples: TrackSample[]): TrackIndex {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const sample of samples) {
    minX = Math.min(minX, sample.x)
    maxX = Math.max(maxX, sample.x)
    minZ = Math.min(minZ, sample.z)
    maxZ = Math.max(maxZ, sample.z)
  }
  const pad = 96
  minX -= pad
  minZ -= pad
  maxX += pad
  maxZ += pad
  const cols = Math.max(1, Math.ceil((maxX - minX) / INDEX_CELL))
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / INDEX_CELL))
  const buckets: number[][] = Array.from({ length: cols * rows }, () => [])
  samples.forEach((sample, i) => {
    const cx = Math.floor((sample.x - minX) / INDEX_CELL)
    const cz = Math.floor((sample.z - minZ) / INDEX_CELL)
    for (let dz = -INDEX_REACH; dz <= INDEX_REACH; dz += 1) {
      for (let dx = -INDEX_REACH; dx <= INDEX_REACH; dx += 1) {
        const x = cx + dx
        const z = cz + dz
        if (x < 0 || z < 0 || x >= cols || z >= rows) continue
        buckets[z * cols + x].push(i)
      }
    }
  })
  return { cell: INDEX_CELL, minX, minZ, cols, rows, buckets }
}

function samplesNear(track: BuiltTrack, x: number, z: number, radius: number): number[] | null {
  const { index } = track
  const cx = Math.floor((x - index.minX) / index.cell)
  const cz = Math.floor((z - index.minZ) / index.cell)
  if (cx < -2 || cz < -2 || cx > index.cols + 1 || cz > index.rows + 1) return null
  const reach = Math.max(1, Math.ceil(radius / index.cell))
  const found: number[] = []
  const seen = new Set<number>()
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const ix = cx + dx
      const iz = cz + dz
      if (ix < 0 || iz < 0 || ix >= index.cols || iz >= index.rows) continue
      for (const sampleIndex of index.buckets[iz * index.cols + ix]) {
        if (seen.has(sampleIndex)) continue
        seen.add(sampleIndex)
        found.push(sampleIndex)
      }
    }
  }
  return found.length > 0 ? found : null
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
  const built = { def, samples, length, index: buildIndex(samples) }
  cache.set(id, built)
  return built
}

export function nearestSample(track: BuiltTrack, x: number, z: number): { index: number; lateral: number; sample: TrackSample } {
  let best = 0
  let bestD = Infinity
  const nearby = samplesNear(track, x, z, 36)
  const consider = (i: number) => {
    const s = track.samples[i]
    const d = (s.x - x) * (s.x - x) + (s.z - z) * (s.z - z)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  if (nearby) {
    for (const i of nearby) consider(i)
  } else {
    for (let i = 0; i < track.samples.length; i += 1) consider(i)
  }
  const sample = track.samples[best]
  const lateral = (x - sample.x) * -sample.tz + (z - sample.z) * sample.tx
  return { index: best, lateral, sample }
}

function roadHeightAt(sample: TrackSample, lateral: number, half: number): number {
  const clamped = Math.max(-half, Math.min(half, lateral))
  return sample.y + clamped * Math.sin(sample.bank)
}

function mound(x: number, z: number, cx: number, cz: number, radius: number, height: number): number {
  const d = Math.hypot((x - cx) / radius, (z - cz) / radius)
  if (d >= 1) return 0
  const t = 1 - d
  return height * t * t * (3 - 2 * t)
}

function scenicHills(track: BuiltTrack, x: number, z: number): number {
  const start = track.samples[0]
  const fx = start.tx
  const fz = start.tz
  const rx = -start.tz
  const rz = start.tx
  const amp = track.def.hill
  const spots: Array<[number, number, number, number]> = [
    [start.x + rx * 118 + fx * 36, start.z + rz * 118 + fz * 36, 108, amp * 1.25],
    [start.x - rx * 132 + fx * 58, start.z - rz * 132 + fz * 58, 128, amp * 1.28],
    [start.x + fx * 150 + rx * 22, start.z + fz * 150 + rz * 22, 120, amp * 1.15],
    [start.x + fx * 88 - rx * 70, start.z + fz * 88 - rz * 70, 96, amp * 0.95],
    [start.x - fx * 20 + rx * 140, start.z - fz * 20 + rz * 140, 110, amp * 1.2],
  ]
  let height = 0
  for (const [cx, cz, radius, rise] of spots) height += mound(x, z, cx, cz, radius, rise)
  return height
}

export function terrainHeight(track: BuiltTrack, x: number, z: number): number {
  const half = track.def.width * 0.5
  const shoulder = half + 28
  const anchorRadius = half + 220
  const hills =
    (fbm(x * 0.01, z * 0.01, 5) - 0.42) * track.def.hill * 1.55 +
    (fbm(x * 0.028 + 8, z * 0.028, 4) - 0.5) * track.def.hill * 0.48
  const ridge = track.def.rockiness * Math.max(0, fbm(x * 0.02, z * 0.02, 3) - 0.55) * 5.2
  let bestD = Infinity
  let best = track.samples[0]
  let bestLat = 0
  let weight = 0
  let blended = 0
  let anchorW = 0
  let anchorH = 0
  const nearby = samplesNear(track, x, z, anchorRadius)
  const visit = (sample: TrackSample) => {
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
  if (nearby) {
    for (const i of nearby) visit(track.samples[i])
  } else {
    for (const sample of track.samples) visit(sample)
  }
  if (nearby && anchorW === 0) {
    for (const sample of track.samples) visit(sample)
  }
  const anchor = anchorW > 0 ? anchorH / anchorW : best.y
  const backdrop = Math.max(0, bestD - shoulder) * 0.018 * track.def.hill
  const scenicFade = Math.max(0, Math.min(1, (bestD - shoulder) / 48))
  const natural = anchor + hills + ridge + backdrop + scenicHills(track, x, z) * scenicFade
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

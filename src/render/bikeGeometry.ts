import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const WHEEL_RADIUS = 0.56
export const REAR_WHEEL_Z = -1.12
export const FRONT_WHEEL_Z = 1.16
export const BIKE_SCALE = 1.78

type Station = {
  z: number
  hw: number
  yb: number
  yt: number
}

function loft(stations: Station[], ringCount = 20): THREE.BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []
  const point = (s: Station, k: number): [number, number, number] => {
    const t = (k / ringCount) * Math.PI * 2
    const cx = Math.cos(t)
    const cy = Math.sin(t)
    const mid = (s.yb + s.yt) * 0.5
    const halfH = (s.yt - s.yb) * 0.5
    const width = s.hw * (0.62 + 0.38 * Math.pow(Math.abs(cx), 0.72))
    const height = halfH * (cy >= 0 ? 0.78 + 0.22 * Math.pow(cy, 0.6) : 0.62 + 0.2 * Math.pow(-cy, 0.7))
    return [cx * width, mid + cy * height, s.z]
  }

  for (const station of stations) {
    for (let k = 0; k < ringCount; k += 1) {
      const p = point(station, k)
      positions.push(p[0], p[1], p[2])
    }
  }

  for (let i = 0; i < stations.length - 1; i += 1) {
    for (let k = 0; k < ringCount; k += 1) {
      const n = (k + 1) % ringCount
      const a = i * ringCount + k
      const b = i * ringCount + n
      const c = (i + 1) * ringCount + k
      const d = (i + 1) * ringCount + n
      indices.push(a, c, b, b, c, d)
    }
  }

  const cap = (index: number, outward: boolean) => {
    const station = stations[index]
    const center = positions.length / 3
    positions.push(0, (station.yb + station.yt) * 0.5, station.z)
    for (let k = 0; k < ringCount; k += 1) {
      const n = (k + 1) % ringCount
      const a = index * ringCount + k
      const b = index * ringCount + n
      if (outward) indices.push(center, a, b)
      else indices.push(center, b, a)
    }
  }
  cap(0, false)
  cap(stations.length - 1, true)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function mergeSmooth(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const cleaned = parts.map((geo) => {
    geo.deleteAttribute('uv')
    geo.deleteAttribute('uv1')
    if (!geo.getAttribute('normal')) geo.computeVertexNormals()
    return geo
  })
  const merged = mergeGeometries(cleaned, false)
  if (!merged) throw new Error('fusion de géométrie impossible')
  merged.computeVertexNormals()
  return merged
}

export function createObsidianBike() {
  const hull = loft([
    { z: -1.18, hw: 0.28, yb: 0.4, yt: 0.56 },
    { z: -0.96, hw: 0.48, yb: 0.3, yt: 0.66 },
    { z: -0.7, hw: 0.64, yb: 0.22, yt: 0.74 },
    { z: -0.4, hw: 0.72, yb: 0.18, yt: 0.8 },
    { z: -0.08, hw: 0.74, yb: 0.17, yt: 0.82 },
    { z: 0.24, hw: 0.7, yb: 0.18, yt: 0.78 },
    { z: 0.56, hw: 0.58, yb: 0.22, yt: 0.7 },
    { z: 0.88, hw: 0.42, yb: 0.26, yt: 0.58 },
    { z: 1.16, hw: 0.26, yb: 0.32, yt: 0.48 },
    { z: 1.4, hw: 0.12, yb: 0.36, yt: 0.42 },
    { z: 1.52, hw: 0.04, yb: 0.38, yt: 0.4 },
  ])

  const canopy = loft(
    [
      { z: -0.22, hw: 0.16, yb: 0.68, yt: 0.74 },
      { z: 0.05, hw: 0.22, yb: 0.7, yt: 0.84 },
      { z: 0.28, hw: 0.18, yb: 0.66, yt: 0.78 },
      { z: 0.5, hw: 0.08, yb: 0.62, yt: 0.68 },
    ],
    16,
  )

  const body = mergeSmooth([hull, canopy])

  const blade = (x: number, z: number, len: number, tilt: number) => {
    const geo = new THREE.BoxGeometry(0.016, 0.022, len, 1, 1, 8)
    geo.rotateZ(tilt)
    geo.translate(x, 0.48, z)
    return geo
  }
  const spine = new THREE.BoxGeometry(0.018, 0.014, 0.86, 1, 1, 6)
  spine.translate(0, 0.84, 0.02)
  const accents = mergeSmooth([
    blade(-0.62, -0.02, 1.05, 0.42),
    blade(0.62, -0.02, 1.05, -0.42),
    blade(-0.56, 0.42, 0.58, 0.28),
    blade(0.56, 0.42, 0.58, -0.28),
    spine,
  ])

  const tire = new THREE.TorusGeometry(WHEEL_RADIUS - 0.07, 0.105, 18, 64)
  tire.rotateY(Math.PI / 2)
  const lip = new THREE.TorusGeometry(WHEEL_RADIUS - 0.2, 0.028, 12, 48)
  lip.rotateY(Math.PI / 2)
  const wheel = mergeSmooth([tire, lip])

  const side = (x: number, radius: number, tube: number) => {
    const geo = new THREE.TorusGeometry(radius, tube, 10, 72)
    geo.rotateY(Math.PI / 2)
    geo.translate(x, 0, 0)
    return geo
  }
  const band = (x: number) => {
    const geo = new THREE.TorusGeometry(WHEEL_RADIUS + 0.01, 0.008, 8, 56, Math.PI * 1.35)
    geo.rotateY(Math.PI / 2)
    geo.rotateX(-0.38)
    geo.translate(x, 0, 0)
    return geo
  }
  const rings = mergeSmooth([
    side(-0.11, WHEEL_RADIUS - 0.012, 0.006),
    side(0.11, WHEEL_RADIUS - 0.012, 0.006),
    side(-0.1, WHEEL_RADIUS - 0.2, 0.005),
    side(0.1, WHEEL_RADIUS - 0.2, 0.005),
    band(-0.046),
    band(0.046),
  ])

  return { body, accents, wheel, rings }
}

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const WHEEL_RADIUS = 0.56
export const REAR_WHEEL_Z = -1.12
export const FRONT_WHEEL_Z = 1.16
export const BIKE_SCALE = 1.78

function solid(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo
  flat.deleteAttribute('uv')
  flat.deleteAttribute('uv1')
  flat.computeVertexNormals()
  return flat
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts.map(solid), false)
  if (!merged) throw new Error('fusion de géométrie impossible')
  merged.computeVertexNormals()
  return merged
}

function place(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  if (rx) geo.rotateX(rx)
  if (ry) geo.rotateY(ry)
  if (rz) geo.rotateZ(rz)
  geo.translate(x, y, z)
  return geo
}

type Station = {
  z: number
  hw: number
  yb: number
  yt: number
  ridge: number
}

function hullGeometry(stations: Station[]): THREE.BufferGeometry {
  const ring = (s: Station): Array<[number, number, number]> => {
    const mid = (s.yb + s.yt) * 0.5
    return [
      [-s.hw * 0.42, s.yb, s.z],
      [-s.hw, s.yb + 0.04, s.z],
      [-s.hw, mid, s.z],
      [-s.hw * 0.78, s.yt - 0.04, s.z],
      [-s.ridge, s.yt, s.z],
      [s.ridge, s.yt, s.z],
      [s.hw * 0.78, s.yt - 0.04, s.z],
      [s.hw, mid, s.z],
      [s.hw, s.yb + 0.04, s.z],
      [s.hw * 0.42, s.yb, s.z],
    ]
  }

  const positions: number[] = []
  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
  }

  for (let i = 0; i < stations.length - 1; i += 1) {
    const a = ring(stations[i])
    const b = ring(stations[i + 1])
    for (let k = 0; k < a.length; k += 1) {
      const n = (k + 1) % a.length
      pushTri(a[k], b[k], a[n])
      pushTri(a[n], b[k], b[n])
    }
  }

  const cap = (station: Station, flip: boolean) => {
    const pts = ring(station)
    const c: [number, number, number] = [0, (station.yb + station.yt) * 0.5, station.z]
    for (let k = 0; k < pts.length; k += 1) {
      const n = (k + 1) % pts.length
      if (flip) pushTri(c, pts[n], pts[k])
      else pushTri(c, pts[k], pts[n])
    }
  }
  cap(stations[0], true)
  cap(stations[stations.length - 1], false)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

function torus(radius: number, tube: number, radial = 10, tubular = 36, arc = Math.PI * 2) {
  return new THREE.TorusGeometry(radius, tube, radial, tubular, arc)
}

export function createObsidianBike() {
  const hull = hullGeometry([
    { z: -1.02, hw: 0.42, yb: 0.38, yt: 0.62, ridge: 0.16 },
    { z: -0.72, hw: 0.62, yb: 0.28, yt: 0.74, ridge: 0.22 },
    { z: -0.38, hw: 0.7, yb: 0.22, yt: 0.8, ridge: 0.24 },
    { z: -0.02, hw: 0.72, yb: 0.2, yt: 0.82, ridge: 0.26 },
    { z: 0.42, hw: 0.66, yb: 0.22, yt: 0.76, ridge: 0.22 },
    { z: 0.88, hw: 0.5, yb: 0.26, yt: 0.64, ridge: 0.16 },
    { z: 1.24, hw: 0.3, yb: 0.32, yt: 0.5, ridge: 0.1 },
    { z: 1.46, hw: 0.12, yb: 0.36, yt: 0.44, ridge: 0.04 },
  ])

  const canopy = hullGeometry([
    { z: -0.18, hw: 0.2, yb: 0.68, yt: 0.78, ridge: 0.08 },
    { z: 0.18, hw: 0.22, yb: 0.7, yt: 0.84, ridge: 0.09 },
    { z: 0.52, hw: 0.16, yb: 0.64, yt: 0.74, ridge: 0.06 },
  ])

  const haunchL = new THREE.BoxGeometry(0.12, 0.3, 0.7)
  place(haunchL, -0.62, 0.5, -0.38, 0, 0, 0.18)
  const haunchR = new THREE.BoxGeometry(0.12, 0.3, 0.7)
  place(haunchR, 0.62, 0.5, -0.38, 0, 0, -0.18)

  const skirtL = new THREE.BoxGeometry(0.1, 0.18, 1.45)
  place(skirtL, -0.64, 0.32, 0.04, 0, 0, 0.06)
  const skirtR = new THREE.BoxGeometry(0.1, 0.18, 1.45)
  place(skirtR, 0.64, 0.32, 0.04, 0, 0, -0.06)

  const nose = new THREE.BoxGeometry(0.28, 0.12, 0.34)
  place(nose, 0, 0.36, 1.22, -0.18)

  const body = merge([hull, canopy, haunchL, haunchR, skirtL, skirtR, nose])

  const blade = (x: number, z: number, len: number, tilt: number) => {
    const geo = new THREE.BoxGeometry(0.018, 0.028, len)
    return place(geo, x, 0.5, z, 0, 0, tilt)
  }
  const accents = merge([
    blade(-0.66, -0.04, 1.05, 0.48),
    blade(0.66, -0.04, 1.05, -0.48),
    blade(-0.62, 0.46, 0.62, 0.36),
    blade(0.62, 0.46, 0.62, -0.36),
    place(new THREE.BoxGeometry(0.38, 0.016, 0.016), 0, 0.56, -1.0),
    place(new THREE.BoxGeometry(0.02, 0.018, 0.78), 0, 0.84, 0.06),
    place(new THREE.BoxGeometry(0.18, 0.016, 0.02), 0, 0.42, 1.4),
  ])

  const tire = torus(WHEEL_RADIUS - 0.08, 0.1, 12, 40)
  tire.rotateY(Math.PI / 2)
  const lip = torus(WHEEL_RADIUS - 0.2, 0.03, 8, 32)
  lip.rotateY(Math.PI / 2)
  const wheel = merge([tire, lip])

  const sideL = torus(WHEEL_RADIUS - 0.015, 0.007, 8, 48)
  sideL.rotateY(Math.PI / 2)
  sideL.translate(-0.11, 0, 0)
  const sideR = torus(WHEEL_RADIUS - 0.015, 0.007, 8, 48)
  sideR.rotateY(Math.PI / 2)
  sideR.translate(0.11, 0, 0)
  const innerL = torus(WHEEL_RADIUS - 0.2, 0.006, 8, 40)
  innerL.rotateY(Math.PI / 2)
  innerL.translate(-0.1, 0, 0)
  const innerR = torus(WHEEL_RADIUS - 0.2, 0.006, 8, 40)
  innerR.rotateY(Math.PI / 2)
  innerR.translate(0.1, 0, 0)

  const bandA = torus(WHEEL_RADIUS + 0.012, 0.009, 8, 40, Math.PI * 1.4)
  bandA.rotateY(Math.PI / 2)
  bandA.rotateX(-0.42)
  bandA.translate(-0.048, 0, 0)
  const bandB = torus(WHEEL_RADIUS + 0.012, 0.009, 8, 40, Math.PI * 1.4)
  bandB.rotateY(Math.PI / 2)
  bandB.rotateX(-0.42)
  bandB.translate(0.048, 0, 0)

  const rings = merge([sideL, sideR, innerL, innerR, bandA, bandB])

  return { body, accents, wheel, rings }
}

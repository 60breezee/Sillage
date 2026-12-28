import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const WHEEL_RADIUS = 0.52
export const REAR_WHEEL_Z = -0.92
export const FRONT_WHEEL_Z = 1.02
export const BIKE_SCALE = 1.72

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

function box(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) {
  const geo = new THREE.BoxGeometry(w, h, d, 2, 2, 2)
  if (rx) geo.rotateX(rx)
  geo.translate(x, y, z)
  return geo
}

export function createDaylightBike() {
  const body = mergeSmooth([
    box(0.62, 0.28, 1.55, 0, 0.52, 0.02),
    box(0.48, 0.22, 0.7, 0, 0.62, 0.62, -0.18),
    box(0.42, 0.16, 0.42, 0, 0.48, 1.05, -0.28),
    box(0.5, 0.18, 0.55, 0, 0.58, -0.62),
    box(0.18, 0.34, 0.7, -0.28, 0.46, 0.05),
    box(0.18, 0.34, 0.7, 0.28, 0.46, 0.05),
  ])

  const rider = mergeSmooth([
    box(0.34, 0.42, 0.38, 0, 0.98, -0.08),
    box(0.28, 0.26, 0.28, 0, 1.28, 0.08),
    box(0.12, 0.12, 0.42, -0.22, 0.92, 0.22, -0.4),
    box(0.12, 0.12, 0.42, 0.22, 0.92, 0.22, -0.4),
    box(0.14, 0.36, 0.16, -0.16, 0.72, -0.22),
    box(0.14, 0.36, 0.16, 0.16, 0.72, -0.22),
  ])

  const stripe = mergeSmooth([
    box(0.06, 0.05, 1.35, -0.32, 0.58, 0.02),
    box(0.06, 0.05, 1.35, 0.32, 0.58, 0.02),
    box(0.22, 0.04, 0.08, 0, 1.42, 0.08),
  ])

  const tire = new THREE.TorusGeometry(WHEEL_RADIUS - 0.08, 0.09, 12, 28)
  tire.rotateY(Math.PI / 2)
  const rim = new THREE.TorusGeometry(WHEEL_RADIUS - 0.18, 0.025, 8, 24)
  rim.rotateY(Math.PI / 2)
  const wheel = mergeSmooth([tire, rim])

  return { body, rider, stripe, wheel }
}

export function createObsidianBike() {
  return createDaylightBike()
}

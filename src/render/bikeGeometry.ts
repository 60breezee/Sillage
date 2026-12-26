import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const WHEEL_RADIUS = 0.5
export const REAR_WHEEL_Z = -1.02
export const FRONT_WHEEL_Z = 1.05

function solid(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const next = geo.index ? geo.toNonIndexed() : geo
  next.computeVertexNormals()
  return next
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

export function createObsidianBike() {
  const profile = new THREE.Shape()
  profile.moveTo(-1.08, 0.3)
  profile.bezierCurveTo(-1.16, 0.48, -1.02, 0.68, -0.72, 0.74)
  profile.bezierCurveTo(-0.38, 0.82, -0.05, 0.86, 0.28, 0.8)
  profile.bezierCurveTo(0.62, 0.72, 0.96, 0.58, 1.2, 0.44)
  profile.lineTo(1.24, 0.34)
  profile.bezierCurveTo(0.9, 0.26, 0.35, 0.2, -0.15, 0.2)
  profile.bezierCurveTo(-0.62, 0.2, -0.95, 0.24, -1.08, 0.3)
  profile.closePath()

  const fairing = new THREE.ExtrudeGeometry(profile, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16,
  })
  fairing.translate(0, 0, -0.31)
  fairing.rotateY(-Math.PI / 2)

  const nose = new THREE.SphereGeometry(0.24, 16, 12)
  nose.scale(0.82, 0.46, 1.4)
  place(nose, 0, 0.4, 1.04)

  const tank = new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)
  tank.scale(1.05, 0.52, 1.4)
  place(tank, 0, 0.68, 0.1)

  const rearCowl = new THREE.SphereGeometry(0.28, 16, 12)
  rearCowl.scale(1.15, 0.55, 0.95)
  place(rearCowl, 0, 0.58, -0.78)

  const fender = new THREE.TorusGeometry(0.42, 0.07, 8, 18, Math.PI)
  fender.rotateY(Math.PI / 2)
  fender.rotateZ(Math.PI)
  place(fender, 0, 0.5, -1.02)

  const flankL = new THREE.BoxGeometry(0.08, 0.22, 1.15)
  place(flankL, -0.34, 0.42, -0.05, 0, 0, 0.18)
  const flankR = new THREE.BoxGeometry(0.08, 0.22, 1.15)
  place(flankR, 0.34, 0.42, -0.05, 0, 0, -0.18)

  const belly = new THREE.BoxGeometry(0.42, 0.1, 1.25)
  place(belly, 0, 0.26, 0.0)

  const screen = new THREE.BoxGeometry(0.3, 0.14, 0.035)
  place(screen, 0, 0.76, 0.64, -0.5)

  const forkL = new THREE.CylinderGeometry(0.024, 0.024, 0.64, 8)
  place(forkL, -0.11, 0.5, 0.94, 0.4)
  const forkR = new THREE.CylinderGeometry(0.024, 0.024, 0.64, 8)
  place(forkR, 0.11, 0.5, 0.94, 0.4)

  const body = merge([fairing, nose, tank, rearCowl, fender, flankL, flankR, belly, screen, forkL, forkR])

  const stripeL = new THREE.BoxGeometry(0.02, 0.03, 1.7)
  place(stripeL, -0.33, 0.5, 0.02)
  const stripeR = new THREE.BoxGeometry(0.02, 0.03, 1.7)
  place(stripeR, 0.33, 0.5, 0.02)
  const spine = new THREE.BoxGeometry(0.022, 0.016, 1.05)
  place(spine, 0, 0.84, -0.02)
  const tailLight = new THREE.BoxGeometry(0.46, 0.045, 0.035)
  place(tailLight, 0, 0.6, -1.12)
  const tailL = new THREE.BoxGeometry(0.03, 0.03, 0.42)
  place(tailL, -0.28, 0.56, -0.92)
  const tailR = new THREE.BoxGeometry(0.03, 0.03, 0.42)
  place(tailR, 0.28, 0.56, -0.92)
  const brow = new THREE.BoxGeometry(0.24, 0.016, 0.028)
  place(brow, 0, 0.48, 1.18)
  const accents = merge([stripeL, stripeR, spine, tailLight, tailL, tailR, brow])

  const tire = new THREE.TorusGeometry(WHEEL_RADIUS - 0.065, 0.072, 10, 28)
  tire.rotateY(Math.PI / 2)
  const rim = new THREE.CylinderGeometry(0.26, 0.26, 0.09, 18)
  rim.rotateZ(Math.PI / 2)
  const hub = new THREE.CylinderGeometry(0.085, 0.085, 0.16, 12)
  hub.rotateZ(Math.PI / 2)
  const wheel = merge([tire, rim, hub])

  const outer = new THREE.TorusGeometry(WHEEL_RADIUS - 0.004, 0.026, 8, 36)
  outer.rotateY(Math.PI / 2)
  const inner = new THREE.TorusGeometry(WHEEL_RADIUS - 0.155, 0.018, 8, 32)
  inner.rotateY(Math.PI / 2)
  const rings = merge([outer, inner])

  const torso = new THREE.CapsuleGeometry(0.11, 0.26, 4, 8)
  place(torso, 0, 0.9, -0.1, 1.05)
  const helmet = new THREE.SphereGeometry(0.135, 14, 10)
  helmet.scale(1, 0.9, 1.1)
  place(helmet, 0, 1.08, 0.16)
  const armL = new THREE.CapsuleGeometry(0.038, 0.26, 3, 6)
  place(armL, -0.16, 0.8, 0.2, 1.25)
  const armR = new THREE.CapsuleGeometry(0.038, 0.26, 3, 6)
  place(armR, 0.16, 0.8, 0.2, 1.25)
  const rider = merge([torso, helmet, armL, armR])

  return { body, accents, wheel, rings, rider }
}

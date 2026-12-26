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
  profile.moveTo(-0.92, 0.34)
  profile.bezierCurveTo(-0.98, 0.52, -0.78, 0.7, -0.48, 0.74)
  profile.bezierCurveTo(-0.18, 0.8, 0.12, 0.84, 0.38, 0.78)
  profile.bezierCurveTo(0.68, 0.7, 0.98, 0.58, 1.18, 0.46)
  profile.lineTo(1.22, 0.38)
  profile.bezierCurveTo(0.92, 0.3, 0.42, 0.24, -0.08, 0.24)
  profile.bezierCurveTo(-0.48, 0.24, -0.78, 0.28, -0.92, 0.34)
  profile.closePath()

  const fairing = new THREE.ExtrudeGeometry(profile, {
    depth: 0.5,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 14,
  })
  fairing.translate(0, 0, -0.25)
  fairing.rotateY(-Math.PI / 2)

  const nose = new THREE.SphereGeometry(0.22, 14, 10)
  nose.scale(0.78, 0.48, 1.35)
  place(nose, 0, 0.42, 1.02)

  const tank = new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)
  tank.scale(0.92, 0.55, 1.35)
  place(tank, 0, 0.7, 0.12)

  const tail = new THREE.SphereGeometry(0.18, 12, 8)
  tail.scale(0.7, 0.42, 1.15)
  place(tail, 0, 0.62, -0.72)

  const belly = new THREE.BoxGeometry(0.34, 0.1, 1.15)
  place(belly, 0, 0.28, 0.02)

  const screen = new THREE.BoxGeometry(0.28, 0.16, 0.04)
  place(screen, 0, 0.78, 0.62, -0.55)

  const forkL = new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8)
  place(forkL, -0.1, 0.52, 0.92, 0.42)
  const forkR = new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8)
  place(forkR, 0.1, 0.52, 0.92, 0.42)

  const swing = new THREE.BoxGeometry(0.08, 0.06, 0.55)
  place(swing, 0, 0.4, -0.72)

  const body = merge([fairing, nose, tank, tail, belly, screen, forkL, forkR, swing])

  const stripeL = new THREE.BoxGeometry(0.018, 0.028, 1.62)
  place(stripeL, -0.27, 0.52, 0.04)
  const stripeR = new THREE.BoxGeometry(0.018, 0.028, 1.62)
  place(stripeR, 0.27, 0.52, 0.04)
  const spine = new THREE.BoxGeometry(0.02, 0.016, 1.15)
  place(spine, 0, 0.82, 0.0)
  const brow = new THREE.BoxGeometry(0.22, 0.016, 0.03)
  place(brow, 0, 0.5, 1.16)
  const accents = merge([stripeL, stripeR, spine, brow])

  const tire = new THREE.TorusGeometry(WHEEL_RADIUS - 0.07, 0.078, 10, 28)
  tire.rotateY(Math.PI / 2)
  const rim = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18)
  rim.rotateZ(Math.PI / 2)
  const hub = new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12)
  hub.rotateZ(Math.PI / 2)
  const wheel = merge([tire, rim, hub])

  const outer = new THREE.TorusGeometry(WHEEL_RADIUS - 0.005, 0.028, 8, 36)
  outer.rotateY(Math.PI / 2)
  const inner = new THREE.TorusGeometry(WHEEL_RADIUS - 0.16, 0.02, 8, 32)
  inner.rotateY(Math.PI / 2)
  const rings = merge([outer, inner])

  const torso = new THREE.CapsuleGeometry(0.12, 0.28, 4, 8)
  place(torso, 0, 0.96, -0.08, 0.92)
  const helmet = new THREE.SphereGeometry(0.145, 14, 10)
  helmet.scale(1, 0.92, 1.08)
  place(helmet, 0, 1.16, 0.18)
  const armL = new THREE.CapsuleGeometry(0.04, 0.28, 3, 6)
  place(armL, -0.17, 0.86, 0.2, 1.2)
  const armR = new THREE.CapsuleGeometry(0.04, 0.28, 3, 6)
  place(armR, 0.17, 0.86, 0.2, 1.2)
  const legL = new THREE.CapsuleGeometry(0.045, 0.22, 3, 6)
  place(legL, -0.12, 0.62, -0.18, 0.7)
  const legR = new THREE.CapsuleGeometry(0.045, 0.22, 3, 6)
  place(legR, 0.12, 0.62, -0.18, 0.7)
  const rider = merge([torso, helmet, armL, armR, legL, legR])

  return { body, accents, wheel, rings, rider }
}

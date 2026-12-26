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

function place(geo: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  geo.translate(x, y, z)
  return geo
}

export function createObsidianBike() {
  const profile = new THREE.Shape()
  profile.moveTo(-0.78, 0.38)
  profile.bezierCurveTo(-0.8, 0.62, -0.5, 0.78, -0.16, 0.8)
  profile.bezierCurveTo(0.18, 0.84, 0.46, 0.86, 0.7, 0.76)
  profile.bezierCurveTo(0.98, 0.62, 1.18, 0.52, 1.22, 0.42)
  profile.lineTo(1.05, 0.3)
  profile.bezierCurveTo(0.5, 0.24, -0.05, 0.24, -0.62, 0.3)
  profile.closePath()

  const fairing = new THREE.ExtrudeGeometry(profile, {
    depth: 0.46,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 10,
  })
  fairing.translate(0, 0, -0.23)
  fairing.rotateY(-Math.PI / 2)

  const nose = new THREE.SphereGeometry(0.2, 12, 8)
  nose.scale(0.85, 0.52, 1.25)
  place(nose, 0, 0.44, 0.98)

  const cowl = new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)
  cowl.scale(0.95, 0.5, 1.45)
  place(cowl, 0, 0.66, 0.18)

  const tail = new THREE.BoxGeometry(0.28, 0.12, 0.32)
  place(tail, 0, 0.66, -0.62)

  const body = merge([fairing, nose, cowl, tail])

  const stripeL = new THREE.BoxGeometry(0.022, 0.022, 1.55)
  place(stripeL, -0.26, 0.56, 0.06)
  const stripeR = new THREE.BoxGeometry(0.022, 0.022, 1.55)
  place(stripeR, 0.26, 0.56, 0.06)
  const spine = new THREE.BoxGeometry(0.024, 0.018, 1.2)
  place(spine, 0, 0.8, 0.02)
  const accents = merge([stripeL, stripeR, spine])

  const tire = new THREE.TorusGeometry(WHEEL_RADIUS - 0.08, 0.085, 8, 24)
  tire.rotateY(Math.PI / 2)
  const hub = new THREE.CylinderGeometry(0.1, 0.1, 0.14, 12)
  hub.rotateZ(Math.PI / 2)
  const wheel = merge([tire, hub])

  const outer = new THREE.TorusGeometry(WHEEL_RADIUS - 0.01, 0.032, 8, 32)
  outer.rotateY(Math.PI / 2)
  const inner = new THREE.TorusGeometry(WHEEL_RADIUS - 0.17, 0.024, 8, 28)
  inner.rotateY(Math.PI / 2)
  const rings = merge([outer, inner])

  const torso = new THREE.CapsuleGeometry(0.13, 0.3, 4, 8)
  torso.rotateX(0.78)
  place(torso, 0, 0.98, -0.06)
  const helmet = new THREE.SphereGeometry(0.15, 12, 10)
  place(helmet, 0, 1.2, 0.16)
  const armL = new THREE.CapsuleGeometry(0.045, 0.26, 3, 6)
  armL.rotateX(1.15)
  place(armL, -0.18, 0.88, 0.18)
  const armR = new THREE.CapsuleGeometry(0.045, 0.26, 3, 6)
  armR.rotateX(1.15)
  place(armR, 0.18, 0.88, 0.18)
  const rider = merge([torso, helmet, armL, armR])

  return { body, accents, wheel, rings, rider }
}

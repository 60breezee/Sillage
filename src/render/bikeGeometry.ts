import * as THREE from 'three'

export function createBikeGeometries() {
  const chassis = new THREE.BoxGeometry(0.38, 0.18, 1.35)
  chassis.translate(0, 0.42, -0.02)

  const belly = new THREE.BoxGeometry(0.28, 0.12, 0.9)
  belly.translate(0, 0.3, -0.05)

  const nose = new THREE.ConeGeometry(0.16, 0.62, 7)
  nose.rotateX(Math.PI / 2)
  nose.translate(0, 0.4, 0.92)

  const tail = new THREE.BoxGeometry(0.22, 0.16, 0.28)
  tail.translate(0, 0.46, -0.78)

  const canopy = new THREE.SphereGeometry(0.2, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)
  canopy.scale(1.05, 0.7, 1.45)
  canopy.translate(0, 0.56, 0.18)

  const seat = new THREE.BoxGeometry(0.26, 0.08, 0.38)
  seat.translate(0, 0.54, -0.28)

  const wheel = new THREE.CylinderGeometry(0.27, 0.27, 0.1, 16)
  wheel.rotateZ(Math.PI / 2)

  const rim = new THREE.TorusGeometry(0.27, 0.035, 8, 18)

  const fork = new THREE.BoxGeometry(0.06, 0.28, 0.06)
  fork.translate(0, 0.34, 0.62)

  const torso = new THREE.CapsuleGeometry(0.11, 0.26, 3, 7)
  torso.rotateX(0.55)
  torso.translate(0, 0.78, -0.12)

  const arm = new THREE.CapsuleGeometry(0.045, 0.22, 2, 6)
  arm.rotateX(1.15)
  arm.translate(0.16, 0.7, 0.12)

  const helmet = new THREE.SphereGeometry(0.145, 10, 8)
  helmet.translate(0, 1.02, 0.08)

  const visor = new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)
  visor.rotateX(1.15)
  visor.translate(0, 1.02, 0.16)

  return { chassis, belly, nose, tail, canopy, seat, wheel, rim, fork, torso, arm, helmet, visor }
}

import * as THREE from 'three'
import { ARENA_BLOCKS, ARENA_HALF_D, ARENA_HALF_W } from '../game'

const WALL_H = 7.4
const RIDGE_H = 13.6

function beam(
  group: THREE.Group,
  material: THREE.Material,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  thickness = 0.055,
) {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az)
  const len = dir.length()
  if (len < 0.001) return
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, thickness, len), material)
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())
  group.add(mesh)
}

function panel(
  group: THREE.Group,
  material: THREE.Material,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  rotY = 0,
) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  mesh.position.set(x, y, z)
  mesh.rotation.y = rotY
  group.add(mesh)
}

function diamond(
  group: THREE.Group,
  material: THREE.Material,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  axis: 'x' | 'z',
  thickness = 0.07,
) {
  const pts =
    axis === 'x'
      ? [
          [cx, cy + ry, cz],
          [cx, cy, cz + rx],
          [cx, cy - ry, cz],
          [cx, cy, cz - rx],
        ]
      : [
          [cx, cy + ry, cz],
          [cx + rx, cy, cz],
          [cx, cy - ry, cz],
          [cx - rx, cy, cz],
        ]
  for (let i = 0; i < 4; i += 1) {
    const a = pts[i]
    const b = pts[(i + 1) % 4]
    beam(group, material, a[0], a[1], a[2], b[0], b[1], b[2], thickness)
  }
}

function invertedTriangle(
  group: THREE.Group,
  material: THREE.Material,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  axis: 'x' | 'z',
) {
  const top = r * 0.62
  const bot = -r * 0.78
  const half = r * 0.7
  if (axis === 'x') {
    beam(group, material, cx, cy + top, cz - half, cx, cy + top, cz + half, 0.08)
    beam(group, material, cx, cy + top, cz + half, cx, cy + bot, cz, 0.08)
    beam(group, material, cx, cy + bot, cz, cx, cy + top, cz - half, 0.08)
  } else {
    beam(group, material, cx - half, cy + top, cz, cx + half, cy + top, cz, 0.08)
    beam(group, material, cx + half, cy + top, cz, cx, cy + bot, cz, 0.08)
    beam(group, material, cx, cy + bot, cz, cx - half, cy + top, cz, 0.08)
  }
}

function roofY(z: number): number {
  const t = Math.min(1, Math.abs(z) / ARENA_HALF_D)
  return RIDGE_H + (WALL_H - RIDGE_H) * t
}

export function createStadiumShell(): THREE.Group {
  const group = new THREE.Group()
  const wall = new THREE.MeshStandardMaterial({
    color: '#05080c',
    roughness: 0.78,
    metalness: 0.22,
    side: THREE.DoubleSide,
  })
  const panelMat = new THREE.MeshStandardMaterial({
    color: '#070b10',
    roughness: 0.7,
    metalness: 0.28,
    side: THREE.DoubleSide,
  })
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#0a1016',
    roughness: 0.74,
    metalness: 0.24,
    side: THREE.DoubleSide,
  })
  const cyan = new THREE.MeshBasicMaterial({ color: '#3ad7f0', toneMapped: false })
  const cyanSoft = new THREE.MeshBasicMaterial({
    color: '#1a8ea3',
    toneMapped: false,
    transparent: true,
    opacity: 0.85,
  })
  const glow = new THREE.MeshBasicMaterial({
    color: '#7af4ff',
    toneMapped: false,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })

  const w = ARENA_HALF_W
  const d = ARENA_HALF_D

  const addBox = (bw: number, bh: number, bd: number, x: number, y: number, z: number, mat = wall) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)
    mesh.position.set(x, y, z)
    group.add(mesh)
  }

  addBox(0.8, WALL_H + 0.4, d * 2 + 1.6, -w - 0.4, (WALL_H + 0.4) * 0.5, 0)
  addBox(0.8, WALL_H + 0.4, d * 2 + 1.6, w + 0.4, (WALL_H + 0.4) * 0.5, 0)
  addBox(w * 2 + 1.6, WALL_H + 0.4, 0.8, 0, (WALL_H + 0.4) * 0.5, -d - 0.4)
  addBox(w * 2 + 1.6, WALL_H + 0.4, 0.8, 0, (WALL_H + 0.4) * 0.5, d + 0.4)

  const roofShape = new THREE.Shape()
  roofShape.moveTo(-d - 0.6, WALL_H)
  roofShape.lineTo(0, RIDGE_H)
  roofShape.lineTo(d + 0.6, WALL_H)
  roofShape.lineTo(d + 0.6, WALL_H + 0.28)
  roofShape.lineTo(0, RIDGE_H + 0.28)
  roofShape.lineTo(-d - 0.6, WALL_H + 0.28)
  roofShape.closePath()
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: w * 2 + 1.6, bevelEnabled: false })
  roofGeo.rotateY(Math.PI / 2)
  roofGeo.translate(-w - 0.8, 0, 0)
  group.add(new THREE.Mesh(roofGeo, roofMat))

  for (let x = -w + 4; x <= w - 4; x += 8) {
    beam(group, cyanSoft, x, WALL_H, -d, x, RIDGE_H, 0, 0.04)
    beam(group, cyanSoft, x, RIDGE_H, 0, x, WALL_H, d, 0.04)
    beam(group, cyan, x, roofY(-d * 0.5), -d * 0.5, x + 4, roofY(-d * 0.5), -d * 0.5, 0.03)
  }
  beam(group, cyan, -w, RIDGE_H, 0, w, RIDGE_H, 0, 0.06)
  beam(group, cyan, -w, WALL_H, -d, w, WALL_H, -d, 0.05)
  beam(group, cyan, -w, WALL_H, d, w, WALL_H, d, 0.05)
  beam(group, cyan, -w, WALL_H, -d, -w, WALL_H, d, 0.05)
  beam(group, cyan, w, WALL_H, -d, w, WALL_H, d, 0.05)

  for (let z = -d + 6; z <= d - 6; z += 8) {
    beam(group, cyanSoft, -w, 0.2, z, -w, WALL_H, z, 0.035)
    beam(group, cyanSoft, w, 0.2, z, w, WALL_H, z, 0.035)
    panel(group, panelMat, 6.4, 4.6, -w + 0.02, 3.5, z, Math.PI / 2)
    panel(group, panelMat, 6.4, 4.6, w - 0.02, 3.5, z, -Math.PI / 2)
    diamond(group, cyanSoft, -w + 0.04, 3.6, z, 2.4, 1.7, 'x', 0.03)
    diamond(group, cyanSoft, w - 0.04, 3.6, z, 2.4, 1.7, 'x', 0.03)
  }

  for (let x = -w + 8; x <= w - 8; x += 10) {
    beam(group, cyanSoft, x, 0.2, -d, x, WALL_H, -d, 0.035)
    beam(group, cyanSoft, x, 0.2, d, x, WALL_H, d, 0.035)
  }

  for (const side of [-1, 1] as const) {
    const x = side * (w - 0.06)
    diamond(group, cyan, x, 5.4, 0, 7.4, 5.2, 'x', 0.09)
    diamond(group, cyanSoft, x, 5.4, 0, 5.2, 3.6, 'x', 0.05)
    invertedTriangle(group, cyan, x, 5.15, 0, 2.5, 'x')
    const halo = new THREE.Mesh(new THREE.CircleGeometry(2.1, 28), glow)
    halo.position.set(x - side * 0.04, 5.15, 0)
    halo.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
    group.add(halo)
  }

  const obstacle = new THREE.MeshStandardMaterial({
    color: '#080d12',
    roughness: 0.48,
    metalness: 0.42,
  })
  const lip = new THREE.MeshBasicMaterial({ color: '#1d6d7c', toneMapped: false })
  for (const block of ARENA_BLOCKS) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(block.hx * 2, 1.05, block.hz * 2), obstacle)
    mesh.position.set(block.x, 0.525, block.z)
    group.add(mesh)
    const x0 = block.x - block.hx
    const x1 = block.x + block.hx
    const z0 = block.z - block.hz
    const z1 = block.z + block.hz
    beam(group, lip, x0, 1.06, z0, x1, 1.06, z0, 0.03)
    beam(group, lip, x1, 1.06, z0, x1, 1.06, z1, 0.03)
    beam(group, lip, x1, 1.06, z1, x0, 1.06, z1, 0.03)
    beam(group, lip, x0, 1.06, z1, x0, 1.06, z0, 0.03)
  }

  return group
}

export function buildStadiumLines(): THREE.BufferGeometry {
  const pts: number[] = []
  const push = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    pts.push(x1, y1, z1, x2, y2, z2)
  }
  const w = ARENA_HALF_W
  const d = ARENA_HALF_D
  for (let x = -w + 4; x < w; x += 8) {
    push(x, roofY(-d + 1.2) - 0.02, -d + 1.2, x, roofY(d - 1.2) - 0.02, d - 1.2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return geo
}

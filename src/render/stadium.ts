import * as THREE from 'three'
import { ARENA_BLOCKS, ARENA_HALF_D, ARENA_HALF_W } from '../game'

const WALL_H = 8.2
const RIDGE_H = 14.2

function beam(
  group: THREE.Group,
  material: THREE.Material,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  thickness = 0.04,
) {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az)
  const len = dir.length()
  if (len < 0.001) return
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, thickness, len), material)
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())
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
  thickness = 0.06,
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
  const top = r * 0.58
  const bot = -r * 0.72
  const half = r * 0.66
  if (axis === 'x') {
    beam(group, material, cx, cy + top, cz - half, cx, cy + top, cz + half, 0.055)
    beam(group, material, cx, cy + top, cz + half, cx, cy + bot, cz, 0.055)
    beam(group, material, cx, cy + bot, cz, cx, cy + top, cz - half, 0.055)
  } else {
    beam(group, material, cx - half, cy + top, cz, cx + half, cy + top, cz, 0.055)
    beam(group, material, cx + half, cy + top, cz, cx, cy + bot, cz, 0.055)
    beam(group, material, cx, cy + bot, cz, cx - half, cy + top, cz, 0.055)
  }
}

export function createStadiumShell(): THREE.Group {
  const group = new THREE.Group()
  const wall = new THREE.MeshStandardMaterial({
    color: '#070b10',
    roughness: 0.42,
    metalness: 0.55,
    side: THREE.DoubleSide,
  })
  const stand = new THREE.MeshStandardMaterial({
    color: '#101820',
    roughness: 0.34,
    metalness: 0.66,
  })
  const facet = new THREE.MeshStandardMaterial({
    color: '#16202a',
    roughness: 0.32,
    metalness: 0.68,
  })
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#05080c',
    roughness: 0.7,
    metalness: 0.28,
    side: THREE.DoubleSide,
  })
  const cyan = new THREE.MeshBasicMaterial({ color: '#5ce6f6', toneMapped: false })
  const cyanSoft = new THREE.MeshBasicMaterial({
    color: '#176878',
    toneMapped: false,
  })
  const glow = new THREE.MeshBasicMaterial({
    color: '#5ee7f5',
    toneMapped: false,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  })

  const w = ARENA_HALF_W
  const d = ARENA_HALF_D

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material = wall,
    rotY = 0,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)
    mesh.position.set(x, y, z)
    mesh.rotation.y = rotY
    group.add(mesh)
  }

  addBox(1.4, WALL_H + 1.2, d * 2 + 4, -w - 2.4, (WALL_H + 1.2) * 0.5, 0)
  addBox(1.4, WALL_H + 1.2, d * 2 + 4, w + 2.4, (WALL_H + 1.2) * 0.5, 0)
  addBox(w * 2 + 4, WALL_H + 1.2, 1.4, 0, (WALL_H + 1.2) * 0.5, -d - 2.4)
  addBox(w * 2 + 4, WALL_H + 1.2, 1.4, 0, (WALL_H + 1.2) * 0.5, d + 2.4)

  const roofShape = new THREE.Shape()
  roofShape.moveTo(-d - 1.2, WALL_H - 0.2)
  roofShape.lineTo(0, RIDGE_H)
  roofShape.lineTo(d + 1.2, WALL_H - 0.2)
  roofShape.lineTo(d + 1.2, WALL_H + 0.35)
  roofShape.lineTo(0, RIDGE_H + 0.4)
  roofShape.lineTo(-d - 1.2, WALL_H + 0.35)
  roofShape.closePath()
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: w * 2 + 2.4, bevelEnabled: false })
  roofGeo.rotateY(Math.PI / 2)
  roofGeo.translate(-w - 1.2, 0, 0)
  group.add(new THREE.Mesh(roofGeo, roofMat))

  const addStandRun = (alongX: boolean, sign: number) => {
    for (let tier = 0; tier < 5; tier += 1) {
      const rise = 1.15
      const y = rise * 0.5 + tier * rise
      const depth = 1.15
      if (alongX) {
        const z = sign * (d + 0.35 + tier * 0.42)
        addBox(w * 2 - 1.2, rise, depth, 0, y, z, tier % 2 === 0 ? stand : facet)
        beam(group, cyanSoft, -w + 1.2, y + rise * 0.48, sign * (d + 0.05), w - 1.2, y + rise * 0.48, sign * (d + 0.05), 0.03)
      } else {
        const x = sign * (w + 0.35 + tier * 0.42)
        addBox(depth, rise, d * 2 - 1.2, x, y, 0, tier % 2 === 0 ? stand : facet)
        beam(group, cyanSoft, sign * (w + 0.05), y + rise * 0.48, -d + 1.2, sign * (w + 0.05), y + rise * 0.48, d - 1.2, 0.03)
      }
    }
  }
  addStandRun(true, -1)
  addStandRun(true, 1)
  addStandRun(false, -1)
  addStandRun(false, 1)

  for (let z = -d + 5; z <= d - 5; z += 7.5) {
    for (const sign of [-1, 1] as const) {
      const x = sign * (w - 0.08)
      addBox(0.42, 6.4, 0.55, x, 3.3, z, facet)
      addBox(0.18, 5.6, 2.4, sign * (w - 0.28), 3.2, z, facet, sign * 0.18)
      beam(group, cyanSoft, x, 0.4, z - 0.28, x, 6.4, z - 0.28, 0.025)
      beam(group, cyanSoft, x, 6.4, z - 0.28, x, 6.4, z + 0.28, 0.025)
    }
  }

  for (let x = -w + 6; x <= w - 6; x += 8) {
    for (const sign of [-1, 1] as const) {
      const z = sign * (d - 0.08)
      addBox(0.55, 6.4, 0.42, x, 3.3, z, facet)
      beam(group, cyanSoft, x - 0.28, 0.4, z, x - 0.28, 6.4, z, 0.025)
    }
  }

  for (const side of [-1, 1] as const) {
    const x = side * (w + 0.02)
    addBox(0.22, 7.2, 14.5, side * (w + 0.18), 4.5, 0, facet)
    diamond(group, cyan, x, 4.6, 0, 6.2, 3.4, 'x', 0.09)
    diamond(group, cyanSoft, x, 4.6, 0, 4.4, 2.4, 'x', 0.05)
    invertedTriangle(group, cyan, x, 4.4, 0, 2.3, 'x')
    const halo = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), glow)
    halo.position.set(x - side * 0.05, 4.4, 0)
    halo.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
    group.add(halo)
  }

  const obstacle = new THREE.MeshStandardMaterial({
    color: '#080d12',
    roughness: 0.4,
    metalness: 0.5,
  })
  const lip = new THREE.MeshBasicMaterial({ color: '#1a5c68', toneMapped: false })
  for (const block of ARENA_BLOCKS) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(block.hx * 2, 1.05, block.hz * 2), obstacle)
    mesh.position.set(block.x, 0.525, block.z)
    group.add(mesh)
    const x0 = block.x - block.hx
    const x1 = block.x + block.hx
    const z0 = block.z - block.hz
    const z1 = block.z + block.hz
    beam(group, lip, x0, 1.06, z0, x1, 1.06, z0, 0.025)
    beam(group, lip, x1, 1.06, z0, x1, 1.06, z1, 0.025)
    beam(group, lip, x1, 1.06, z1, x0, 1.06, z1, 0.025)
    beam(group, lip, x0, 1.06, z1, x0, 1.06, z0, 0.025)
  }

  return group
}

export function buildStadiumLines(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([], 3))
  return geo
}

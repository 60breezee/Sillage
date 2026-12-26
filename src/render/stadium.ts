import * as THREE from 'three'
import { ARENA_HALF_D, ARENA_HALF_W, ARENA_BLOCKS } from '../game'

function pushLine(
  pts: number[],
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
) {
  pts.push(x1, y1, z1, x2, y2, z2)
}

function hexagon(pts: number[], cx: number, cy: number, cz: number, r: number, axis: 'x' | 'z') {
  const verts: Array<[number, number]> = []
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 6
    verts.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  for (let i = 0; i < 6; i += 1) {
    const [ax, ay] = verts[i]
    const [bx, by] = verts[(i + 1) % 6]
    if (axis === 'z') pushLine(pts, cx + ax, cy + ay, cz, cx + bx, cy + by, cz)
    else pushLine(pts, cx, cy + ay, cz + ax, cx, cy + by, cz + bx)
  }
}

function invertedTriangle(pts: number[], cx: number, cy: number, cz: number, r: number, axis: 'x' | 'z') {
  const top = r * 0.72
  const bot = -r * 0.85
  const half = r * 0.78
  if (axis === 'z') {
    pushLine(pts, cx - half, cy + top, cz, cx + half, cy + top, cz)
    pushLine(pts, cx + half, cy + top, cz, cx, cy + bot, cz)
    pushLine(pts, cx, cy + bot, cz, cx - half, cy + top, cz)
  } else {
    pushLine(pts, cx, cy + top, cz - half, cx, cy + top, cz + half)
    pushLine(pts, cx, cy + top, cz + half, cx, cy + bot, cz)
    pushLine(pts, cx, cy + bot, cz, cx, cy + top, cz - half)
  }
}

export function buildStadiumLines(): THREE.BufferGeometry {
  const pts: number[] = []
  const w = ARENA_HALF_W
  const d = ARENA_HALF_D
  const h = 8.4

  pushLine(pts, -w, 0.04, -d, w, 0.04, -d)
  pushLine(pts, -w, 0.04, d, w, 0.04, d)
  pushLine(pts, -w, 0.04, -d, -w, 0.04, d)
  pushLine(pts, w, 0.04, -d, w, 0.04, d)

  pushLine(pts, -w, h, -d, w, h, -d)
  pushLine(pts, -w, h, d, w, h, d)
  pushLine(pts, -w, h, -d, -w, h, d)
  pushLine(pts, w, h, -d, w, h, d)

  for (let x = -w + 4; x < w; x += 8) {
    pushLine(pts, x, h, -d, x, h, d)
  }
  for (let z = -d + 4; z < d; z += 8) {
    pushLine(pts, -w, h, z, w, h, z)
  }

  for (const y of [1.6, 3.2, 4.8, 6.4]) {
    pushLine(pts, -w, y, -d, w, y, -d)
    pushLine(pts, -w, y, d, w, y, d)
    pushLine(pts, -w, y, -d, -w, y, d)
    pushLine(pts, w, y, -d, w, y, d)
  }

  for (let x = -w; x <= w + 0.01; x += 4) {
    pushLine(pts, x, 0.04, -d, x, h, -d)
    pushLine(pts, x, 0.04, d, x, h, d)
    if (x + 4 <= w && Math.round(x) % 8 === 0) {
      pushLine(pts, x, 3.2, -d, x + 4, 4.8, -d)
      pushLine(pts, x, 3.2, d, x + 4, 4.8, d)
    }
  }

  for (let z = -d; z <= d + 0.01; z += 4) {
    pushLine(pts, -w, 0.04, z, -w, h, z)
    pushLine(pts, w, 0.04, z, w, h, z)
    if (z + 4 <= d && Math.round(z) % 8 === 0) {
      pushLine(pts, -w, 3.2, z, -w, 4.8, z + 4)
      pushLine(pts, w, 3.2, z, w, 4.8, z + 4)
    }
  }

  hexagon(pts, 0, 4.5, -d + 0.08, 6.2, 'z')
  hexagon(pts, 0, 4.5, d - 0.08, 6.2, 'z')
  invertedTriangle(pts, 0, 4.3, -d + 0.1, 2.8, 'z')
  invertedTriangle(pts, 0, 4.3, d - 0.1, 2.8, 'z')
  hexagon(pts, -w + 0.08, 4.3, 0, 3.4, 'x')
  hexagon(pts, w - 0.08, 4.3, 0, 3.4, 'x')
  invertedTriangle(pts, -w + 0.1, 4.15, 0, 1.6, 'x')
  invertedTriangle(pts, w - 0.1, 4.15, 0, 1.6, 'x')

  for (const block of ARENA_BLOCKS) {
    const y0 = 0.04
    const y1 = 1.72
    const x0 = block.x - block.hx
    const x1 = block.x + block.hx
    const z0 = block.z - block.hz
    const z1 = block.z + block.hz
    pushLine(pts, x0, y0, z0, x1, y0, z0)
    pushLine(pts, x1, y0, z0, x1, y0, z1)
    pushLine(pts, x1, y0, z1, x0, y0, z1)
    pushLine(pts, x0, y0, z1, x0, y0, z0)
    pushLine(pts, x0, y1, z0, x1, y1, z0)
    pushLine(pts, x1, y1, z0, x1, y1, z1)
    pushLine(pts, x1, y1, z1, x0, y1, z1)
    pushLine(pts, x0, y1, z1, x0, y1, z0)
    pushLine(pts, x0, y0, z0, x0, y1, z0)
    pushLine(pts, x1, y0, z0, x1, y1, z0)
    pushLine(pts, x1, y0, z1, x1, y1, z1)
    pushLine(pts, x0, y0, z1, x0, y1, z1)
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  return geo
}

export function createStadiumShell(): THREE.Group {
  const group = new THREE.Group()
  const wall = new THREE.MeshStandardMaterial({
    color: '#06090d',
    roughness: 0.84,
    metalness: 0.12,
  })
  const stand = new THREE.MeshStandardMaterial({
    color: '#05080c',
    roughness: 0.86,
    metalness: 0.08,
  })
  const w = ARENA_HALF_W
  const d = ARENA_HALF_D

  const addWall = (width: number, height: number, depth: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wall)
    mesh.position.set(x, y, z)
    group.add(mesh)
  }

  addWall(w * 2 + 1.2, 8.6, 0.7, 0, 4.3, -d - 0.35)
  addWall(w * 2 + 1.2, 8.6, 0.7, 0, 4.3, d + 0.35)
  addWall(0.7, 8.6, d * 2 + 1.2, -w - 0.35, 4.3, 0)
  addWall(0.7, 8.6, d * 2 + 1.2, w + 0.35, 4.3, 0)

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w * 2 + 2, 0.35, d * 2 + 2),
    new THREE.MeshStandardMaterial({ color: '#04070b', roughness: 0.9, metalness: 0.1 }),
  )
  roof.position.set(0, 8.7, 0)
  group.add(roof)

  for (let i = 0; i < 4; i += 1) {
    const y = 1.1 + i * 1.35
    const inset = 1.4 + i * 0.85
    const tier = new THREE.Mesh(new THREE.BoxGeometry(w * 2 - 2, 0.28, 1.5), stand)
    tier.position.set(0, y, -d - inset)
    group.add(tier)
    const tierB = tier.clone()
    tierB.position.z = d + inset
    group.add(tierB)
    const side = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, d * 2 - 2), stand)
    side.position.set(-w - inset, y, 0)
    group.add(side)
    const sideB = side.clone()
    sideB.position.x = w + inset
    group.add(sideB)
  }

  const obstacleMat = new THREE.MeshStandardMaterial({
    color: '#0a1016',
    roughness: 0.55,
    metalness: 0.28,
  })
  for (const block of ARENA_BLOCKS) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(block.hx * 2, 1.68, block.hz * 2), obstacleMat)
    mesh.position.set(block.x, 0.84, block.z)
    group.add(mesh)
  }

  return group
}

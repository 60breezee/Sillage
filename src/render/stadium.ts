import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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
    color: '#06090d',
    roughness: 0.38,
    metalness: 0.62,
    side: THREE.DoubleSide,
  })
  const stand = new THREE.MeshStandardMaterial({
    color: '#152430',
    roughness: 0.2,
    metalness: 0.88,
  })
  const facet = new THREE.MeshStandardMaterial({
    color: '#274556',
    roughness: 0.1,
    metalness: 0.94,
  })
  const recess = new THREE.MeshStandardMaterial({
    color: '#010203',
    roughness: 0.82,
    metalness: 0.08,
  })
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#05080c',
    roughness: 0.7,
    metalness: 0.28,
    side: THREE.DoubleSide,
  })
  const cyan = new THREE.MeshBasicMaterial({ color: '#7af0ff', toneMapped: false })
  const cyanSoft = new THREE.MeshBasicMaterial({
    color: '#2a8a9a',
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

  const roofY = (z: number) => {
    const t = 1 - Math.min(1, Math.abs(z) / (d + 1.2))
    return WALL_H - 0.28 + (RIDGE_H - WALL_H) * t
  }
  beam(group, cyanSoft, -w + 1.5, RIDGE_H - 0.35, 0, w - 1.5, RIDGE_H - 0.35, 0, 0.04)
  for (let x = -w + 6; x <= w - 6; x += 10) {
    beam(group, cyanSoft, x, roofY(-d + 1.2), -d + 1.2, x, RIDGE_H - 0.4, 0, 0.028)
    beam(group, cyanSoft, x, RIDGE_H - 0.4, 0, x, roofY(d - 1.2), d - 1.2, 0.028)
  }
  for (const frac of [0.34, 0.62]) {
    const z = (d + 0.4) * frac
    const y = roofY(z) - 0.08
    beam(group, cyanSoft, -w + 2, y, -z, w - 2, y, -z, 0.024)
    beam(group, cyanSoft, -w + 2, y, z, w - 2, y, z, 0.024)
  }

  const addStandRun = (alongX: boolean, sign: number) => {
    for (let tier = 0; tier < 4; tier += 1) {
      const rise = 1.28
      const y = 0.9 + tier * rise
      const depth = 1.55
      if (alongX) {
        const z = sign * (d + 1.85 + tier * 0.78)
        for (let x = -w + 8; x <= w - 8; x += 8) {
          addBox(5.4, rise * 0.78, depth, x, y, z, tier % 2 === 0 ? stand : facet)
          addBox(5.1, rise * 0.42, 0.28, x, y + rise * 0.22, sign * (d + 1.42 + tier * 0.78), recess)
          beam(
            group,
            cyanSoft,
            x - 2.4,
            y + rise * 0.34,
            sign * (d + 1.48 + tier * 0.78),
            x + 2.4,
            y + rise * 0.34,
            sign * (d + 1.48 + tier * 0.78),
            0.014,
          )
        }
      } else {
        const x = sign * (w + 1.85 + tier * 0.78)
        const gap = 10.2
        for (const z0 of [-d + 6.5, -d + 14.5, d - 14.5, d - 6.5]) {
          if (Math.abs(z0) < gap) continue
          addBox(depth, rise * 0.7, 5.2, x, y, z0, tier % 2 === 0 ? stand : facet)
          addBox(0.22, rise * 0.38, 4.9, sign * (w + 1.55 + tier * 0.78), y + rise * 0.22, z0, recess)
          beam(
            group,
            cyanSoft,
            sign * (w + 1.48 + tier * 0.78),
            y + rise * 0.34,
            z0 - 2.3,
            sign * (w + 1.48 + tier * 0.78),
            y + rise * 0.34,
            z0 + 2.3,
            0.014,
          )
        }
      }
    }
  }
  addStandRun(true, -1)
  addStandRun(true, 1)
  addStandRun(false, -1)
  addStandRun(false, 1)

  const addWallRelief = () => {
    for (const sign of [-1, 1] as const) {
      for (let x = -w + 10; x <= w - 10; x += 8) {
        addBox(4.8, 6.6, 0.55, x, 3.5, sign * (d + 1.95), recess)
        addBox(5.5, 0.55, 1.55, x, 0.48, sign * (d + 0.42), stand)
        addBox(0.38, 6.4, 1.35, x - 2.55, 3.4, sign * (d + 0.55), facet)
        addBox(0.38, 6.4, 1.35, x + 2.55, 3.4, sign * (d + 0.55), facet)
        beam(group, cyanSoft, x - 2.5, 0.78, sign * (d - 0.04), x + 2.5, 0.78, sign * (d - 0.04), 0.02)
        for (let tier = 0; tier < 3; tier += 1) {
          const y = 1.55 + tier * 1.95
          addBox(5.05, 0.28, 1.25, x, y, sign * (d + 0.38), tier === 1 ? facet : stand)
          addBox(4.55, 1.42, 0.22, x, y + 0.92, sign * (d + 0.02), recess)
          beam(
            group,
            cyanSoft,
            x - 2.4,
            y + 0.16,
            sign * (d - 0.1),
            x + 2.4,
            y + 0.16,
            sign * (d - 0.1),
            0.016,
          )
        }
        beam(group, cyan, x - 2.35, 0.35, sign * (d - 0.08), x - 2.35, 7.15, sign * (d - 0.08), 0.016)
        beam(group, cyan, x + 2.35, 0.35, sign * (d - 0.08), x + 2.35, 7.15, sign * (d - 0.08), 0.016)
      }
      for (let z = -d + 8; z <= d - 8; z += 7.5) {
        if (Math.abs(z) < emblemClear + 3.2) continue
        addBox(0.55, 6.6, 4.6, sign * (w + 1.95), 3.5, z, recess)
        addBox(1.55, 0.55, 5.3, sign * (w + 0.42), 0.48, z, stand)
        addBox(1.35, 6.4, 0.38, sign * (w + 0.55), 3.4, z - 2.45, facet)
        addBox(1.35, 6.4, 0.38, sign * (w + 0.55), 3.4, z + 2.45, facet)
        beam(group, cyanSoft, sign * (w - 0.04), 0.78, z - 2.4, sign * (w - 0.04), 0.78, z + 2.4, 0.02)
        for (let tier = 0; tier < 3; tier += 1) {
          const y = 1.55 + tier * 1.95
          addBox(1.25, 0.28, 4.85, sign * (w + 0.38), y, z, tier === 1 ? facet : stand)
          addBox(0.22, 1.42, 4.35, sign * (w + 0.02), y + 0.92, z, recess)
          beam(
            group,
            cyanSoft,
            sign * (w - 0.1),
            y + 0.16,
            z - 2.3,
            sign * (w - 0.1),
            y + 0.16,
            z + 2.3,
            0.016,
          )
        }
      }
    }
  }

  const emblemClear = 9.4
  addWallRelief()
  for (let z = -d + 5; z <= d - 5; z += 7.5) {
    if (Math.abs(z) < emblemClear) continue
    for (const sign of [-1, 1] as const) {
      addBox(0.7, 7.9, 5.1, sign * (w + 2.35), 4.0, z, recess)
      addBox(1.7, 7.55, 1.85, sign * (w + 0.95), 3.88, z, facet)
      addBox(0.42, 6.7, 2.35, sign * (w + 0.22), 3.45, z, stand)
      addBox(0.85, 0.32, 2.05, sign * (w + 0.62), 7.62, z, facet)
      beam(group, cyan, sign * (w + 0.04), 0.18, z - 0.9, sign * (w + 0.04), 7.42, z - 0.9, 0.034)
      beam(group, cyan, sign * (w + 0.04), 0.18, z + 0.9, sign * (w + 0.04), 7.42, z + 0.9, 0.034)
      beam(group, cyanSoft, sign * (w + 0.06), 7.42, z - 0.9, sign * (w + 0.06), 7.42, z + 0.9, 0.02)
    }
  }

  for (const sign of [-1, 1] as const) {
    for (const z of [-emblemClear, emblemClear]) {
      addBox(1.45, 7.75, 1.15, sign * (w + 0.82), 3.98, z, facet)
      addBox(0.46, 6.9, 0.32, sign * (w + 0.2), 3.55, z, stand)
      beam(group, cyan, sign * (w + 0.03), 0.18, z - 0.52, sign * (w + 0.03), 7.5, z - 0.52, 0.028)
      beam(group, cyan, sign * (w + 0.03), 0.18, z + 0.52, sign * (w + 0.03), 7.5, z + 0.52, 0.028)
    }
  }

  for (let x = -w + 6; x <= w - 6; x += 8) {
    for (const sign of [-1, 1] as const) {
      addBox(5.2, 7.7, 0.62, x, 3.9, sign * (d + 2.35), recess)
      addBox(1.95, 7.5, 1.7, x, 3.85, sign * (d + 0.95), facet)
      addBox(2.55, 6.55, 0.38, x, 3.38, sign * (d + 0.2), stand)
      addBox(2.15, 0.3, 0.85, x, 7.55, sign * (d + 0.62), facet)
      beam(group, cyan, x - 0.95, 0.18, sign * (d + 0.03), x - 0.95, 7.36, sign * (d + 0.03), 0.034)
      beam(group, cyan, x + 0.95, 0.18, sign * (d + 0.03), x + 0.95, 7.36, sign * (d + 0.03), 0.034)
      beam(group, cyanSoft, x - 0.95, 7.36, sign * (d + 0.04), x + 0.95, 7.36, sign * (d + 0.04), 0.022)
    }
  }

  for (const side of [-1, 1] as const) {
    const x = side * (w + 0.08)
    addBox(0.16, 7.6, 12.4, side * (w + 0.34), 4.55, 0, recess)
    diamond(group, cyan, x, 4.6, 0, 6.2, 3.4, 'x', 0.09)
    diamond(group, cyanSoft, x, 4.6, 0, 4.4, 2.4, 'x', 0.05)
    invertedTriangle(group, cyan, x, 4.4, 0, 2.3, 'x')
    const halo = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), glow)
    halo.position.set(x - side * 0.04, 4.4, 0)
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

  mergeStaticMeshes(group)
  return group
}

function mergeStaticMeshes(group: THREE.Group) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>()
  const doomed: THREE.Mesh[] = []
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue
    const material = child.material
    if (Array.isArray(material) || material.transparent) continue
    child.updateMatrix()
    const geo = child.geometry.clone()
    geo.applyMatrix4(child.matrix)
    const list = buckets.get(material) ?? []
    list.push(geo)
    buckets.set(material, list)
    doomed.push(child)
  }
  for (const mesh of doomed) {
    group.remove(mesh)
    mesh.geometry.dispose()
  }
  for (const [material, geos] of buckets) {
    const merged = mergeGeometries(geos, false)
    for (const geo of geos) geo.dispose()
    if (!merged) continue
    group.add(new THREE.Mesh(merged, material))
  }
}

export function buildStadiumLines(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([], 3))
  return geo
}

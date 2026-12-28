import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ARENA_BLOCKS, ARENA_HALF_D, ARENA_HALF_W } from '../game'

function beam(
  group: THREE.Group,
  material: THREE.Material,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  thickness = 0.035,
) {
  const dir = new THREE.Vector3(bx - ax, by - ay, bz - az)
  const len = dir.length()
  if (len < 0.001) return
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, thickness, len), material)
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())
  group.add(mesh)
}

function hexPoints(cx: number, cy: number, r: number): Array<[number, number]> {
  const pts: Array<[number, number]> = []
  for (let i = 0; i < 6; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return pts
}

function hexRing(
  group: THREE.Group,
  material: THREE.Material,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  axis: 'x' | 'z',
  thickness = 0.055,
) {
  const pts = hexPoints(0, 0, r)
  for (let i = 0; i < 6; i += 1) {
    const a = pts[i]
    const b = pts[(i + 1) % 6]
    if (axis === 'x') {
      beam(group, material, cx, cy + a[1], cz + a[0], cx, cy + b[1], cz + b[0], thickness)
    } else {
      beam(group, material, cx + a[0], cy + a[1], cz, cx + b[0], cy + b[1], cz, thickness)
    }
  }
}

function invertedMark(
  group: THREE.Group,
  material: THREE.Material,
  cx: number,
  cy: number,
  cz: number,
  r: number,
  axis: 'x' | 'z',
) {
  const top = r * 0.42
  const bot = -r * 0.62
  const half = r * 0.58
  const inner = r * 0.28
  if (axis === 'x') {
    beam(group, material, cx, cy + top, cz - half, cx, cy + top, cz + half, 0.04)
    beam(group, material, cx, cy + top, cz + half, cx, cy + bot, cz, 0.04)
    beam(group, material, cx, cy + bot, cz, cx, cy + top, cz - half, 0.04)
    beam(group, material, cx, cy + top * 0.15, cz - inner, cx, cy + top * 0.15, cz + inner, 0.028)
    beam(group, material, cx, cy + top * 0.15, cz + inner, cx, cy - r * 0.28, cz, 0.028)
    beam(group, material, cx, cy - r * 0.28, cz, cx, cy + top * 0.15, cz - inner, 0.028)
  } else {
    beam(group, material, cx - half, cy + top, cz, cx + half, cy + top, cz, 0.04)
    beam(group, material, cx + half, cy + top, cz, cx, cy + bot, cz, 0.04)
    beam(group, material, cx, cy + bot, cz, cx - half, cy + top, cz, 0.04)
    beam(group, material, cx - inner, cy + top * 0.15, cz, cx + inner, cy + top * 0.15, cz, 0.028)
    beam(group, material, cx + inner, cy + top * 0.15, cz, cx, cy - r * 0.28, cz, 0.028)
    beam(group, material, cx, cy - r * 0.28, cz, cx - inner, cy + top * 0.15, cz, 0.028)
  }
}

export function createStadiumShell(): THREE.Group {
  const group = new THREE.Group()
  const wall = new THREE.MeshStandardMaterial({
    color: '#080d12',
    roughness: 0.55,
    metalness: 0.42,
    side: THREE.DoubleSide,
  })
  const panel = new THREE.MeshStandardMaterial({
    color: '#101820',
    roughness: 0.4,
    metalness: 0.58,
  })
  const stand = new THREE.MeshStandardMaterial({
    color: '#070b10',
    roughness: 0.78,
    metalness: 0.18,
  })
  const recess = new THREE.MeshStandardMaterial({
    color: '#020406',
    roughness: 0.9,
    metalness: 0.05,
  })
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#010204',
    roughness: 0.95,
    metalness: 0.02,
    side: THREE.DoubleSide,
  })
  const cyan = new THREE.MeshBasicMaterial({ color: '#7af6ff', toneMapped: false })
  const cyanSoft = new THREE.MeshBasicMaterial({ color: '#2a8ea0', toneMapped: false })
  const glow = new THREE.MeshBasicMaterial({
    color: '#3ad4e8',
    toneMapped: false,
    transparent: true,
    opacity: 0.28,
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
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)
    mesh.position.set(x, y, z)
    group.add(mesh)
  }

  addBox(2.2, 12.5, d * 2 + 8, -w - 3.4, 6.2, 0)
  addBox(2.2, 12.5, d * 2 + 8, w + 3.4, 6.2, 0)
  addBox(w * 2 + 8, 12.5, 2.2, 0, 6.2, -d - 3.4)
  addBox(w * 2 + 8, 12.5, 2.2, 0, 6.2, d + 3.4)

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 10, d * 2 + 10), roofMat)
  roof.rotation.x = Math.PI / 2
  roof.position.y = 13.4
  group.add(roof)

  const addBleachers = (alongX: boolean, sign: number) => {
    for (let tier = 0; tier < 5; tier += 1) {
      const y = 0.28 + tier * 0.42
      if (alongX) {
        addBox(w * 2 - 6, 0.38, 1.15, 0, y, sign * (d + 1.15 + tier * 0.55), stand)
        beam(
          group,
          cyanSoft,
          -w + 4,
          y + 0.2,
          sign * (d + 0.62 + tier * 0.55),
          w - 4,
          y + 0.2,
          sign * (d + 0.62 + tier * 0.55),
          0.012,
        )
      } else {
        addBox(1.15, 0.38, d * 2 - 8, sign * (w + 1.15 + tier * 0.55), y, 0, stand)
      }
    }
  }
  addBleachers(true, -1)
  addBleachers(true, 1)
  addBleachers(false, -1)
  addBleachers(false, 1)

  const arch = (
    along: 'x' | 'z',
    sign: number,
    center: number,
    span: number,
  ) => {
    const base = along === 'x' ? d + 2.1 : w + 2.1
    const topInset = 2.6
    const y0 = 1.7
    const y1 = 10.2
    const halfB = span * 0.5
    const halfT = span * 0.28
    const at = (u: number, y: number, depth: number): [number, number, number] =>
      along === 'x'
        ? [center + u, y, sign * (base - depth)]
        : [sign * (base - depth), y, center + u]
    const bl = at(-halfB, y0, 0)
    const br = at(halfB, y0, 0)
    const tl = at(-halfT, y1, topInset)
    const tr = at(halfT, y1, topInset)
    const apex = at(0, y1 + 0.15, topInset + 0.35)
    beam(group, cyan, bl[0], bl[1], bl[2], tl[0], tl[1], tl[2], 0.12)
    beam(group, cyan, br[0], br[1], br[2], tr[0], tr[1], tr[2], 0.12)
    beam(group, cyan, tl[0], tl[1], tl[2], apex[0], apex[1], apex[2], 0.09)
    beam(group, cyan, tr[0], tr[1], tr[2], apex[0], apex[1], apex[2], 0.09)
    const il = at(-halfT * 0.55, y0 + 2.4, topInset * 0.45)
    const ir = at(halfT * 0.55, y0 + 2.4, topInset * 0.45)
    beam(group, cyanSoft, il[0], il[1], il[2], apex[0], apex[1] - 1.6, apex[2], 0.035)
    beam(group, cyanSoft, ir[0], ir[1], ir[2], apex[0], apex[1] - 1.6, apex[2], 0.035)
    const panelMesh = new THREE.Mesh(
      along === 'x'
        ? new THREE.BoxGeometry(span * 0.72, 7.4, 0.35)
        : new THREE.BoxGeometry(0.35, 7.4, span * 0.72),
      panel,
    )
    const placed = at(0, 5.6, 0.9)
    panelMesh.position.set(placed[0], placed[1], placed[2])
    if (along === 'z') panelMesh.rotation.y = Math.PI / 2
    group.add(panelMesh)
  }

  for (const sign of [-1, 1] as const) {
    for (const center of [-26, 0, 26]) arch('x', sign, center, 16.5)
    for (const center of [-16, 16]) arch('z', sign, center, 14)
  }

  for (const sign of [-1, 1] as const) {
    const x = sign * (w + 1.15)
    addBox(0.28, 9.4, 16.5, sign * (w + 1.55), 5.1, 0, recess)
    hexRing(group, cyan, x, 4.55, 0, 5.35, 'x', 0.07)
    hexRing(group, cyanSoft, x, 4.55, 0, 3.85, 'x', 0.045)
    invertedMark(group, cyan, x, 4.45, 0, 1.85, 'x')
    const halo = new THREE.Mesh(new THREE.CircleGeometry(2.4, 28), glow)
    halo.position.set(x - sign * 0.06, 4.45, 0)
    halo.rotation.y = sign > 0 ? -Math.PI / 2 : Math.PI / 2
    group.add(halo)

    const z = sign * (d + 1.15)
    addBox(16.5, 9.4, 0.28, 0, 5.1, sign * (d + 1.55), recess)
    hexRing(group, cyanSoft, 0, 4.55, z, 4.4, 'z', 0.05)
    hexRing(group, cyanSoft, 0, 4.55, z, 3.15, 'z', 0.032)
  }

  const obstacle = new THREE.MeshStandardMaterial({
    color: '#05080c',
    roughness: 0.34,
    metalness: 0.72,
  })
  const lip = new THREE.MeshBasicMaterial({ color: '#2ec4d6', toneMapped: false })
  for (const block of ARENA_BLOCKS) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(block.hx * 2, 0.38, block.hz * 2), obstacle)
    mesh.position.set(block.x, 0.19, block.z)
    group.add(mesh)
    const x0 = block.x - block.hx
    const x1 = block.x + block.hx
    const z0 = block.z - block.hz
    const z1 = block.z + block.hz
    beam(group, lip, x0, 0.39, z0, x1, 0.39, z0, 0.018)
    beam(group, lip, x1, 0.39, z0, x1, 0.39, z1, 0.018)
    beam(group, lip, x1, 0.39, z1, x0, 0.39, z1, 0.018)
    beam(group, lip, x0, 0.39, z1, x0, 0.39, z0, 0.018)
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
    const geo = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()
    geo.deleteAttribute('uv')
    geo.deleteAttribute('uv1')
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

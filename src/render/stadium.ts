import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ARENA_BLOCKS, ARENA_HALF_D, ARENA_HALF_W } from '../game'

function labelTexture(text: string, color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#f4f1ea'
    ctx.fillRect(0, 0, 256, 128)
    ctx.fillStyle = color
    ctx.font = '700 72px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 128, 68)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function createStadiumShell(): THREE.Group {
  const group = new THREE.Group()
  const wall = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.82, metalness: 0.04 })
  const blockMat = new THREE.MeshStandardMaterial({ color: '#ebe6dc', roughness: 0.78, metalness: 0.05 })
  const trimBleu = new THREE.MeshStandardMaterial({ color: '#146cff', roughness: 0.45, metalness: 0.08 })
  const trimRouge = new THREE.MeshStandardMaterial({ color: '#ff3b1f', roughness: 0.45, metalness: 0.08 })
  const pylon = new THREE.MeshStandardMaterial({ color: '#e7e2d8', roughness: 0.7, metalness: 0.06 })

  const w = ARENA_HALF_W
  const d = ARENA_HALF_D

  const addBox = (
    bw: number,
    bh: number,
    bd: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }

  addBox(2.4, 7.2, d * 2 + 6, -w - 1.4, 3.4, 0, wall)
  addBox(2.4, 7.2, d * 2 + 6, w + 1.4, 3.4, 0, wall)
  addBox(w * 2 + 6, 7.2, 2.4, 0, 3.4, -d - 1.4, wall)
  addBox(w * 2 + 6, 7.2, 2.4, 0, 3.4, d + 1.4, wall)

  addBox(w * 2 + 2, 0.28, 0.42, 0, 7.05, -d - 0.15, trimBleu)
  addBox(w * 2 + 2, 0.28, 0.42, 0, 7.05, d + 0.15, trimRouge)
  addBox(0.42, 0.28, d * 2 + 2, -w - 0.15, 7.05, 0, trimBleu)
  addBox(0.42, 0.28, d * 2 + 2, w + 0.15, 7.05, 0, trimRouge)

  const corners: Array<[number, number]> = [
    [-w - 1.2, -d - 1.2],
    [w + 1.2, -d - 1.2],
    [-w - 1.2, d + 1.2],
    [w + 1.2, d + 1.2],
  ]
  for (const [x, z] of corners) {
    addBox(2.6, 9.4, 2.6, x, 4.7, z, pylon)
    addBox(2.9, 0.32, 2.9, x, 9.5, z, x < 0 ? trimBleu : trimRouge)
  }

  const marks: Array<{ text: string; color: string; x: number; y: number; z: number; ry: number }> = [
    { text: 'N', color: '#146cff', x: 0, y: 4.2, z: d + 0.12, ry: Math.PI },
    { text: 'S', color: '#ff3b1f', x: 0, y: 4.2, z: -d - 0.12, ry: 0 },
    { text: 'E', color: '#1f7a4d', x: w + 0.12, y: 4.2, z: 0, ry: -Math.PI / 2 },
    { text: 'O', color: '#8a5a12', x: -w - 0.12, y: 4.2, z: 0, ry: Math.PI / 2 },
  ]
  for (const mark of marks) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 2.1),
      new THREE.MeshBasicMaterial({ map: labelTexture(mark.text, mark.color) }),
    )
    mesh.position.set(mark.x, mark.y, mark.z)
    mesh.rotation.y = mark.ry
    group.add(mesh)
  }

  for (const block of ARENA_BLOCKS) {
    addBox(block.hx * 2, 0.7, block.hz * 2, block.x, 0.35, block.z, blockMat)
    addBox(block.hx * 2 + 0.08, 0.08, block.hz * 2 + 0.08, block.x, 0.74, block.z, block.x < 0 ? trimBleu : trimRouge)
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
    if (Array.isArray(material) || material.transparent || (material instanceof THREE.MeshBasicMaterial && material.map)) {
      continue
    }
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
    const mesh = new THREE.Mesh(merged, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
  }
}

export function buildStadiumLines(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([], 3))
  return geo
}

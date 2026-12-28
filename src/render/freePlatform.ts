import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FREE_BLOCKS, FREE_HALF_D, FREE_HALF_W } from '../game'

function addBox(
  geos: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
) {
  const geo = new THREE.BoxGeometry(w, h, d)
  geo.translate(x, y, z)
  geos.push(geo)
}

function chevron(x: number, z: number, heading: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, 1.6)
  shape.lineTo(1.1, -0.7)
  shape.lineTo(0.45, -0.7)
  shape.lineTo(0, 0.35)
  shape.lineTo(-0.45, -0.7)
  shape.lineTo(-1.1, -0.7)
  shape.closePath()
  const geo = new THREE.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  geo.rotateY(heading)
  geo.translate(x, 0.03, z)
  return geo
}

export function createFreePlatform(): THREE.Group {
  const group = new THREE.Group()
  const body: THREE.BufferGeometry[] = []
  const lip: THREE.BufferGeometry[] = []
  const marks: THREE.BufferGeometry[] = []

  const w = FREE_HALF_W
  const d = FREE_HALF_D

  addBox(body, 2.6, 4.4, d * 2 + 5, -w - 1.5, 2.1, 0)
  addBox(body, 2.6, 4.4, d * 2 + 5, w + 1.5, 2.1, 0)
  addBox(body, w * 2 + 5, 4.4, 2.6, 0, 2.1, -d - 1.5)
  addBox(body, w * 2 + 5, 4.4, 2.6, 0, 2.1, d + 1.5)

  addBox(lip, w * 2, 0.16, 0.28, 0, 4.35, -d - 0.2)
  addBox(lip, w * 2, 0.16, 0.28, 0, 4.35, d + 0.2)
  addBox(lip, 0.28, 0.16, d * 2, -w - 0.2, 4.35, 0)
  addBox(lip, 0.28, 0.16, d * 2, w + 0.2, 4.35, 0)

  for (const block of FREE_BLOCKS) {
    const tall = block.hx < 1.6 && block.hz > 2.8
    const height = tall ? 2.4 : 0.85
    addBox(body, block.hx * 2, height, block.hz * 2, block.x, height * 0.5, block.z)
    addBox(lip, block.hx * 2 + 0.1, 0.08, block.hz * 2 + 0.1, block.x, height + 0.03, block.z)
  }

  const pylons: Array<[number, number]> = [
    [-w + 4, -d + 4],
    [w - 4, -d + 4],
    [-w + 4, d - 4],
    [w - 4, d - 4],
  ]
  for (const [x, z] of pylons) {
    addBox(body, 2.2, 8.2, 2.2, x, 4.1, z)
    addBox(lip, 2.5, 0.28, 2.5, x, 8.3, z)
  }

  marks.push(chevron(0, -40, 0))
  marks.push(chevron(0, -18, 0))
  marks.push(chevron(0, 8, 0))
  marks.push(chevron(-36, 0, Math.PI / 2))
  marks.push(chevron(36, 0, -Math.PI / 2))
  marks.push(chevron(0, 40, Math.PI))

  const merge = (parts: THREE.BufferGeometry[]) => {
    const merged = mergeGeometries(
      parts.map((geo) => {
        const flat = geo.index ? geo.toNonIndexed() : geo
        flat.deleteAttribute('uv')
        flat.deleteAttribute('uv1')
        return flat
      }),
      false,
    )
    for (const geo of parts) geo.dispose()
    if (!merged) throw new Error('plateforme libre impossible à fusionner')
    merged.computeVertexNormals()
    return merged
  }

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.8, metalness: 0.04 })
  const lipMat = new THREE.MeshStandardMaterial({ color: '#146cff', roughness: 0.48, metalness: 0.06 })
  const markMat = new THREE.MeshStandardMaterial({ color: '#7f8d99', roughness: 0.7, metalness: 0.02 })
  const bodyMesh = new THREE.Mesh(merge(body), bodyMat)
  const lipMesh = new THREE.Mesh(merge(lip), lipMat)
  const markMesh = new THREE.Mesh(merge(marks), markMat)
  bodyMesh.castShadow = true
  bodyMesh.receiveShadow = true
  lipMesh.castShadow = true
  markMesh.receiveShadow = true
  group.add(bodyMesh, lipMesh, markMesh)
  return group
}

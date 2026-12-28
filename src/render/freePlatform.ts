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

export function createFreePlatform(): THREE.Group {
  const group = new THREE.Group()
  const body: THREE.BufferGeometry[] = []
  const lip: THREE.BufferGeometry[] = []
  const glow: THREE.BufferGeometry[] = []

  const w = FREE_HALF_W
  const d = FREE_HALF_D

  addBox(body, 2.4, 3.2, d * 2 + 4, -w - 1.4, 1.4, 0)
  addBox(body, 2.4, 3.2, d * 2 + 4, w + 1.4, 1.4, 0)
  addBox(body, w * 2 + 4, 3.2, 2.4, 0, 1.4, -d - 1.4)
  addBox(body, w * 2 + 4, 3.2, 2.4, 0, 1.4, d + 1.4)

  addBox(lip, w * 2, 0.08, 0.12, 0, 0.08, -d + 0.2)
  addBox(lip, w * 2, 0.08, 0.12, 0, 0.08, d - 0.2)
  addBox(lip, 0.12, 0.08, d * 2, -w + 0.2, 0.08, 0)
  addBox(lip, 0.12, 0.08, d * 2, w - 0.2, 0.08, 0)

  for (const block of FREE_BLOCKS) {
    const tall = block.hx < 1.6 && block.hz > 2.8
    const height = tall ? 2.6 : 0.72
    addBox(body, block.hx * 2, height, block.hz * 2, block.x, height * 0.5, block.z)
    addBox(lip, block.hx * 2 + 0.08, 0.05, 0.08, block.x, height + 0.02, block.z - block.hz)
    addBox(lip, block.hx * 2 + 0.08, 0.05, 0.08, block.x, height + 0.02, block.z + block.hz)
    addBox(lip, 0.08, 0.05, block.hz * 2 + 0.08, block.x - block.hx, height + 0.02, block.z)
    addBox(lip, 0.08, 0.05, block.hz * 2 + 0.08, block.x + block.hx, height + 0.02, block.z)
  }

  const pylons: Array<[number, number]> = [
    [-78, -56],
    [78, -56],
    [-78, 56],
    [78, 56],
    [0, 62],
    [-30, 0],
    [30, 0],
  ]
  for (const [x, z] of pylons) {
    addBox(body, 1.1, 7.4, 1.1, x, 3.7, z)
    addBox(glow, 0.16, 6.6, 0.16, x, 3.8, z)
  }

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

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#0a1218',
    roughness: 0.42,
    metalness: 0.55,
  })
  const lipMat = new THREE.MeshBasicMaterial({ color: '#7af4ff', toneMapped: false })
  const glowMat = new THREE.MeshBasicMaterial({ color: '#b8fbff', toneMapped: false })
  group.add(new THREE.Mesh(merge(body), bodyMat))
  group.add(new THREE.Mesh(merge(lip), lipMat))
  group.add(new THREE.Mesh(merge(glow), glowMat))
  return group
}

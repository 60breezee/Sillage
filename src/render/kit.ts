import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface KitPrim {
  geometry: THREE.BufferGeometry
  material: THREE.Material
  materialName: string
}

export interface AssetKit {
  prims: Record<string, KitPrim[]>
  iceAlbedo: THREE.Texture
  iceRoughness: THREE.Texture
  iceNormal: THREE.Texture
  snowAlbedo: THREE.Texture
  snowNormal: THREE.Texture
  snowRoughness: THREE.Texture
  hdri: THREE.DataTexture
}

const MODEL_NAMES = [
  'light_bike_blue',
  'light_bike_red',
  'chalet_a',
  'chalet_b',
  'chalet_c',
  'pine_snow',
  'streetlamp',
  'snow_drift',
  'ice_crystal',
  'pickup_lightning',
  'pickup_shield',
  'mountain_ring',
] as const

function cheapMaterial(material: THREE.Material): THREE.Material {
  if (material instanceof THREE.MeshPhysicalMaterial) {
    const std = new THREE.MeshStandardMaterial({
      color: material.color.clone(),
      map: material.map,
      normalMap: material.normalMap,
      roughnessMap: material.roughnessMap,
      metalnessMap: material.metalnessMap,
      emissiveMap: material.emissiveMap,
      aoMap: material.aoMap,
      roughness: material.roughness,
      metalness: material.metalness,
      emissive: material.emissive.clone(),
      emissiveIntensity: material.emissiveIntensity,
      transparent: material.transparent,
      opacity: material.opacity,
      side: material.side,
    })
    std.name = material.name
    std.envMapIntensity = 0.75
    return std
  }
  if (material instanceof THREE.MeshStandardMaterial) {
    material.envMapIntensity = 0.75
  }
  return material
}

function extractPrims(root: THREE.Object3D): KitPrim[] {
  const prims: KitPrim[] = []
  root.updateMatrixWorld(true)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    const geometry = mesh.geometry.clone()
    geometry.applyMatrix4(mesh.matrixWorld)
    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material
    const material = cheapMaterial(source.clone())
    prims.push({ geometry, material, materialName: material.name || source.name })
  })
  return prims
}

function loadTexture(url: string, color: boolean): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping
        tex.wrapT = THREE.RepeatWrapping
        tex.anisotropy = 4
        if (color) tex.colorSpace = THREE.SRGBColorSpace
        resolve(tex)
      },
      undefined,
      reject,
    )
  })
}

function loadGlb(url: string): Promise<KitPrim[]> {
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      url,
      (gltf) => resolve(extractPrims(gltf.scene)),
      undefined,
      reject,
    )
  })
}

function loadHdri(url: string): Promise<THREE.DataTexture> {
  return new Promise((resolve, reject) => {
    new RGBELoader().load(url, resolve, undefined, reject)
  })
}

let kitPromise: Promise<AssetKit> | null = null

export function loadAssetKit(): Promise<AssetKit> {
  if (!kitPromise) {
    kitPromise = (async () => {
      const prims: Record<string, KitPrim[]> = {}
      await Promise.all(
        MODEL_NAMES.map(async (name) => {
          prims[name] = await loadGlb(`/models/${name}.glb`)
        }),
      )
      const [iceAlbedo, iceRoughness, iceNormal, snowAlbedo, snowNormal, snowRoughness, hdri] = await Promise.all([
        loadTexture('/textures/ice_albedo.png', true),
        loadTexture('/textures/ice_roughness.png', false),
        loadTexture('/textures/ice_normal.png', false),
        loadTexture('/textures/snow_albedo.jpg', true),
        loadTexture('/textures/snow_normal.png', false),
        loadTexture('/textures/snow_roughness.png', false),
        loadHdri('/hdri/winter_twilight_1k.hdr'),
      ])
      iceAlbedo.repeat.set(12, 9)
      iceRoughness.repeat.set(12, 9)
      iceNormal.repeat.set(12, 9)
      snowAlbedo.repeat.set(18, 14)
      snowNormal.repeat.set(18, 14)
      snowRoughness.repeat.set(18, 14)
      hdri.mapping = THREE.EquirectangularReflectionMapping
      return { prims, iceAlbedo, iceRoughness, iceNormal, snowAlbedo, snowNormal, snowRoughness, hdri }
    })()
  }
  return kitPromise
}

export interface Placement {
  x: number
  z: number
  rot?: number
  scale?: number
  y?: number
  tint?: THREE.Color
}

export function createInstancedPrims(
  prims: KitPrim[],
  placements: Placement[],
  options?: { tintWalls?: boolean },
): THREE.InstancedMesh[] {
  const dummy = new THREE.Object3D()
  return prims.map((prim) => {
    const material = prim.material.clone()
    if (options?.tintWalls && prim.materialName === 'Mat_WallFacade' && material instanceof THREE.MeshStandardMaterial) {
      material.color.set('#ffffff')
    }
    const mesh = new THREE.InstancedMesh(prim.geometry, material, Math.max(1, placements.length))
    mesh.count = placements.length
    mesh.frustumCulled = false
    mesh.castShadow = false
    mesh.receiveShadow = false
    placements.forEach((p, i) => {
      dummy.position.set(p.x, p.y ?? 0, p.z)
      dummy.rotation.set(0, p.rot ?? 0, 0)
      dummy.scale.setScalar(p.scale ?? 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      if (options?.tintWalls && prim.materialName === 'Mat_WallFacade' && p.tint) {
        mesh.setColorAt(i, p.tint)
      }
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return mesh
  })
}

export const CHALET_TINTS = ['#F2C7BF', '#C2DED4', '#F5DEB3', '#C8D4E3', '#F5EFE0'].map(
  (hex) => new THREE.Color(hex),
)

export interface BatchEntry {
  prims: KitPrim[]
  placements: Placement[]
}

function geometryCost(geometry: THREE.BufferGeometry): { vertices: number; indices: number } {
  const vertices = geometry.getAttribute('position')?.count ?? 0
  const indices = geometry.index ? geometry.index.count : vertices
  return { vertices, indices }
}

export function createMaterialBatches(entries: BatchEntry[]): THREE.BatchedMesh[] {
  const groups = new Map<
    string,
    { material: THREE.Material; items: Array<{ geometry: THREE.BufferGeometry; placement: Placement; tint?: THREE.Color }> }
  >()

  for (const entry of entries) {
    for (const prim of entry.prims) {
      const key = prim.materialName || prim.material.uuid
      const group = groups.get(key) ?? { material: prim.material, items: [] }
      for (const placement of entry.placements) {
        group.items.push({
          geometry: prim.geometry,
          placement,
          tint: prim.materialName === 'Mat_WallFacade' ? placement.tint : undefined,
        })
      }
      groups.set(key, group)
    }
  }

  const dummy = new THREE.Object3D()
  const batches: THREE.BatchedMesh[] = []
  for (const group of groups.values()) {
    if (group.items.length === 0) continue
    const unique = new Map<THREE.BufferGeometry, number>()
    let vertices = 0
    let indices = 0
    for (const item of group.items) {
      if (unique.has(item.geometry)) continue
      unique.set(item.geometry, unique.size)
      const cost = geometryCost(item.geometry)
      vertices += cost.vertices
      indices += cost.indices
    }
    const material = group.material.clone()
    if (group.items.some((item) => item.tint) && material instanceof THREE.MeshStandardMaterial) {
      material.color.set('#ffffff')
    }
    const batch = new THREE.BatchedMesh(group.items.length, Math.max(1, vertices), Math.max(1, indices), material)
    batch.castShadow = false
    batch.receiveShadow = false
    batch.frustumCulled = false
    const geometryIds = new Map<THREE.BufferGeometry, number>()
    for (const item of group.items) {
      let geometryId = geometryIds.get(item.geometry)
      if (geometryId === undefined) {
        geometryId = batch.addGeometry(item.geometry)
        geometryIds.set(item.geometry, geometryId)
      }
      const instanceId = batch.addInstance(geometryId)
      dummy.position.set(item.placement.x, item.placement.y ?? 0, item.placement.z)
      dummy.rotation.set(0, item.placement.rot ?? 0, 0)
      dummy.scale.setScalar(item.placement.scale ?? 1)
      dummy.updateMatrix()
      batch.setMatrixAt(instanceId, dummy.matrix)
      if (item.tint) batch.setColorAt(instanceId, item.tint)
    }
    batches.push(batch)
  }
  return batches
}

function box(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d)
  geometry.translate(x, y, z)
  return geometry
}

export function createRailPrims(): KitPrim[] {
  const body = mergeGeometries(
    [box(4, 0.2, 0.46, 0, 0.1, 0), box(3.92, 0.7, 0.16, 0, 0.52, 0), box(4, 0.07, 0.2, 0, 0.9, 0)],
    false,
  )
  const snow = mergeGeometries([box(3.7, 0.08, 0.28, 0, 0.98, 0)], false)
  const glow = mergeGeometries([box(3.86, 0.045, 0.05, 0, 0.78, 0.09)], false)
  if (!body || !snow || !glow) throw new Error('rail merge failed')
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#6d7380', roughness: 0.62, metalness: 0.18 })
  bodyMat.name = 'Mat_RailBody'
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f3f6fa', roughness: 0.88, metalness: 0 })
  snowMat.name = 'Mat_RailSnow'
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#d7e7f4',
    emissive: '#c5d8ea',
    emissiveIntensity: 0.45,
    roughness: 0.3,
  })
  glowMat.name = 'Mat_RailGlow'
  return [
    { geometry: body, material: bodyMat, materialName: bodyMat.name },
    { geometry: snow, material: snowMat, materialName: snowMat.name },
    { geometry: glow, material: glowMat, materialName: glowMat.name },
  ]
}

export function createTintedChaletPrims(prims: KitPrim[], placements: Placement[]): THREE.InstancedMesh[] {
  if (placements.length === 0) return []
  const walls = prims.filter((prim) => prim.materialName === 'Mat_WallFacade')
  const rest = prims.filter((prim) => prim.materialName !== 'Mat_WallFacade')
  const meshes = createInstancedPrims(rest, placements)
  const groups = new Map<string, Placement[]>()
  for (const placement of placements) {
    const key = placement.tint ? `#${placement.tint.getHexString()}` : '#F4F0EA'
    const list = groups.get(key) ?? []
    list.push(placement)
    groups.set(key, list)
  }
  for (const [hex, group] of groups) {
    const tintedWalls = walls.map((prim) => {
      const material = prim.material.clone()
      if (material instanceof THREE.MeshStandardMaterial) material.color.set(hex)
      return { ...prim, material }
    })
    meshes.push(...createInstancedPrims(tintedWalls, group))
  }
  return meshes
}

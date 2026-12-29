import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { loadGltf, loadTexture } from './assets'
import { beginLoadTask, endLoadTask, reportLoadProgress } from '../load/progress'
import type { QualityProfile } from '../perf/quality'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { steerFromSides, type ControlState } from '../input/controls'
import { audioEngine } from '../audio/AudioEngine'
import { fbm, hash2 } from './noise'
import { createRace, raceOrder, raceResults, stepRace, type RaceState } from './sim'
import {
  BIKE_CHOICES,
  buildTrack,
  nearestSample,
  terrainHeight,
  terrainNormal,
  type BikeId,
  type TrackId,
} from './tracks'

export interface RaceHud {
  place: number
  total: number
  lap: number
  laps: number
  time: number
  speed: number
  countdown: number
  ended: boolean
  order: Array<{ name: string; time: number; gap: number; finished: boolean; player: boolean }>
  playerFinished: boolean
  map: Array<{ x: number; z: number; player: boolean }>
  heading: number
  nitro: number
  nitroTier: number
  drifting: boolean
  toast: string | null
  perfectWindow: number
  perfects: number
  driftMeters: number
  offroadTime: number
}

const LEAF_CARDS: Array<[number, number, number, number]> = [
  [0.27, 0.08, 0.94, 0.48],
  [0.08, 0.32, 0.43, 0.7],
  [0.3, 0.7, 0.74, 0.99],
]

function buildLeafCanopy(leafGeo: THREE.BufferGeometry, branchGeo: THREE.BufferGeometry | null): THREE.BufferGeometry {
  const anchors: Array<{ x: number; y: number; z: number }> = []
  const cell = 0.72
  const buckets = new Map<string, { x: number; y: number; z: number; n: number }>()
  const absorb = (geometry: THREE.BufferGeometry, minY: number) => {
    const position = geometry.attributes.position
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i)
      const y = position.getY(i)
      const z = position.getZ(i)
      if (y < minY) continue
      const key = `${Math.round(x / cell)}:${Math.round(y / cell)}:${Math.round(z / cell)}`
      const bucket = buckets.get(key) ?? { x: 0, y: 0, z: 0, n: 0 }
      bucket.x += x
      bucket.y += y
      bucket.z += z
      bucket.n += 1
      buckets.set(key, bucket)
    }
  }
  absorb(leafGeo, 2.4)
  if (branchGeo) absorb(branchGeo, 3.6)
  for (const bucket of buckets.values()) {
    anchors.push({ x: bucket.x / bucket.n, y: bucket.y / bucket.n, z: bucket.z / bucket.n })
  }
  if (anchors.length < 24) {
    for (let i = 0; i < 48; i += 1) {
      const a = hash2(i, 2.2) * Math.PI * 2
      const r = 1.2 + hash2(i, 4.4) * 4.6
      anchors.push({ x: Math.cos(a) * r, y: 5.5 + hash2(i, 6.6) * 8, z: Math.sin(a) * r })
    }
  }
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  let cursor = 0
  const pushCard = (cx: number, cy: number, cz: number, seed: number) => {
    const card = LEAF_CARDS[Math.floor(hash2(seed, 1.7) * LEAF_CARDS.length) % LEAF_CARDS.length]
    const yaw = hash2(seed, 3.1) * Math.PI * 2
    const pitch = (hash2(seed, 5.3) - 0.5) * 0.9
    const roll = (hash2(seed, 7.9) - 0.5) * 0.7
    const width = 1.55 + hash2(seed, 9.2) * 0.85
    const height = 1.15 + hash2(seed, 11.4) * 0.7
    const cyaw = Math.cos(yaw)
    const syaw = Math.sin(yaw)
    const cp = Math.cos(pitch)
    const sp = Math.sin(pitch)
    const cr = Math.cos(roll)
    const sr = Math.sin(roll)
    const ax = cyaw * cr
    const ay = sr
    const az = syaw * cr
    const bx = -cyaw * sr * cp + syaw * sp
    const by = cr * cp
    const bz = -syaw * sr * cp - cyaw * sp
    const nx = ay * bz - az * by
    const ny = az * bx - ax * bz
    const nz = ax * by - ay * bx
    const corners = [
      [-0.5, -0.15],
      [0.5, -0.15],
      [0.5, 0.85],
      [-0.5, 0.85],
    ]
    const uvCorners = [
      [card[0], card[3]],
      [card[2], card[3]],
      [card[2], card[1]],
      [card[0], card[1]],
    ]
    for (let i = 0; i < 4; i += 1) {
      const px = corners[i][0] * width
      const py = corners[i][1] * height
      positions.push(cx + ax * px + bx * py, cy + ay * px + by * py, cz + az * px + bz * py)
      normals.push(nx, ny, nz)
      uvs.push(uvCorners[i][0], uvCorners[i][1])
    }
    indices.push(cursor, cursor + 1, cursor + 2, cursor, cursor + 2, cursor + 3)
    cursor += 4
  }
  anchors.forEach((anchor, index) => {
    pushCard(anchor.x, anchor.y, anchor.z, index + 1)
    if (hash2(index, 13.5) > 0.38) {
      pushCard(
        anchor.x + (hash2(index, 15.1) - 0.5) * 0.7,
        anchor.y + (hash2(index, 17.3) - 0.4) * 0.55,
        anchor.z + (hash2(index, 19.7) - 0.5) * 0.7,
        index + 80,
      )
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  return geometry
}

function wrapFoliage(material: THREE.Material): THREE.Material {
  const mat = material.clone()
  if (mat instanceof THREE.MeshStandardMaterial) {
    const leafy = /leaves|leaf|twig|shrub|fern/i.test(mat.name) || mat.transparent
    mat.side = THREE.DoubleSide
    mat.metalness = 0
    mat.metalnessMap = null
    mat.roughness = Math.max(mat.roughness, 0.78)
    if (mat.map) {
      mat.map.colorSpace = THREE.SRGBColorSpace
      mat.map.anisotropy = 4
      mat.map.flipY = false
      mat.map.needsUpdate = true
    }
    if (leafy) {
      mat.alphaTest = 0.38
      mat.transparent = false
      mat.depthWrite = true
      mat.alphaToCoverage = true
      mat.color.set(/shrub|fern/i.test(mat.name) ? '#d7e6b0' : /twig|pine/i.test(mat.name) ? '#d5e4ae' : '#f7fbe8')
    } else {
      mat.color.offsetHSL(0.01, 0.04, 0.03)
    }
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         float wrap = clamp(dot(normal, normalize(vec3(0.42, 0.72, 0.28))) * 0.5 + 0.5, 0.0, 1.0);
         reflectedLight.directDiffuse += diffuseColor.rgb * wrap * 0.28;`,
      )
    }
    mat.customProgramCacheKey = () => `foliage-${mat.name}-${leafy ? 'leaf' : 'wood'}`
  }
  return mat
}

function createSoftParticleTexture(inner: string, mid: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.CanvasTexture(canvas)
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.38, mid)
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function Terrain({ trackId, segments }: { trackId: TrackId; segments: number }) {
  const track = useMemo(() => buildTrack(trackId), [trackId])
  const geometry = useMemo(() => {
    beginLoadTask()
    const size = 560
    const seg = segments
    const geo = new THREE.PlaneGeometry(size, size, seg, seg)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const masks = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const ground = terrainHeight(track, x, z)
      const near = nearestSample(track, x, z)
      const roadDist = Math.hypot(x - near.sample.x, z - near.sample.z)
      const half = track.def.width * 0.5
      const underRoad = roadDist < half + 2.2
      pos.setY(i, underRoad ? Math.min(ground, near.sample.y) - 0.28 : ground)
      masks[i] = Math.abs(near.lateral) < half + 0.08 ? 1 : 0
      const n = fbm(x * 0.028, z * 0.028, 5)
      const dry = fbm(x * 0.06 + 3, z * 0.06, 3)
      const rise = Math.max(0, ground - near.sample.y)
      const shade = Math.min(0.28, rise * 0.014)
      const palette = track.def.scenery === 'rock'
        ? [0.62, 0.5, 0.36]
        : track.def.scenery === 'pine'
          ? [0.42, 0.52, 0.4]
          : [0.55, 0.66, 0.38]
      colors[i * 3] = palette[0] + n * 0.08 + dry * 0.05 - shade * 0.4
      colors[i * 3 + 1] = palette[1] + n * 0.07 - shade
      colors[i * 3 + 2] = palette[2] + n * 0.04 - shade * 0.35
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setAttribute('roadMask', new THREE.BufferAttribute(masks, 1))
    geo.computeVertexNormals()
    endLoadTask('Relief du circuit')
    return geo
  }, [track, segments])

  const material = useMemo(() => {
    const grass = loadTexture('/assets/env/textures/grass_diff.jpg', 36, true)
    const grassNor = loadTexture('/assets/env/textures/grass_nor.jpg', 36, false)
    const grassRough = loadTexture('/assets/env/textures/grass_rough.jpg', 36, false)
    const rock = loadTexture('/assets/env/textures/rock_diff.jpg', 22, true)
    const rockNor = loadTexture('/assets/env/textures/rock_nor.jpg', 22, false)
    const rockRough = loadTexture('/assets/env/textures/rock_rough.jpg', 22, false)
    const mat = new THREE.MeshStandardMaterial({
      map: grass,
      normalMap: grassNor,
      roughnessMap: grassRough,
      roughness: 0.94,
      metalness: 0.02,
      vertexColors: true,
      color: '#d7e4b0',
    })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.rockMap = { value: rock }
      shader.uniforms.rockNor = { value: rockNor }
      shader.uniforms.rockRough = { value: rockRough }
      shader.uniforms.rockiness = { value: track.def.rockiness }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vGroundUp;\nvarying float vRoadMask;\nattribute float roadMask;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadMask = roadMask;')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vGroundUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vGroundUp;\nvarying float vRoadMask;\nuniform sampler2D rockMap;\nuniform sampler2D rockNor;\nuniform sampler2D rockRough;\nuniform float rockiness;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vRoadMask > 0.42) discard;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           float slope = 1.0 - clamp(vGroundUp, 0.0, 1.0);
           float rockMix = smoothstep(0.16, 0.48, slope + rockiness * 0.22);
           vec4 rockSample = texture2D(rockMap, vMapUv * 0.7);
           diffuseColor.rgb = mix(diffuseColor.rgb, rockSample.rgb, rockMix);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
           vec3 rockN = texture2D(rockNor, vNormalMapUv * 0.7).xyz * 2.0 - 1.0;
           normal = normalize(mix(normal, rockN, rockMix * 0.65));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float rockR = texture2D(rockRough, vRoughnessMapUv * 0.7).g;
           roughnessFactor = mix(roughnessFactor, rockR, rockMix);`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
           float wrap = clamp(dot(normal, normalize(vec3(0.45, 0.7, 0.3))) * 0.5 + 0.5, 0.0, 1.0);
           reflectedLight.directDiffuse += diffuseColor.rgb * wrap * 0.16;`,
        )
    }
    mat.customProgramCacheKey = () => `terrain-${track.def.id}`
    return mat
  }, [track])

  return <mesh geometry={geometry} material={material} receiveShadow />
}

function TrackRibbon({ trackId }: { trackId: TrackId }) {
  const track = useMemo(() => buildTrack(trackId), [trackId])
  const geometry = useMemo(() => {
    const half = track.def.width * 0.5
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const n = track.samples.length
    const steps = n * 3
    for (let i = 0; i <= steps; i += 1) {
      const u = (i % steps) / steps
      const f = u * n
      const i0 = Math.floor(f) % n
      const i1 = (i0 + 1) % n
      const t = f - Math.floor(f)
      const a = track.samples[i0]
      const b = track.samples[i1]
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      const y = a.y + (b.y - a.y) * t
      let tx = a.tx + (b.tx - a.tx) * t
      let tz = a.tz + (b.tz - a.tz) * t
      const flat = Math.hypot(tx, tz) || 1
      tx /= flat
      tz /= flat
      const nx = -tz
      const nz = tx
      const bank = Math.sin(a.bank + (b.bank - a.bank) * t)
      const dist = a.dist + (i1 === 0 ? track.length - a.dist : b.dist - a.dist) * t
      for (const side of [-1, 1]) {
        positions.push(x + nx * half * side, y + half * side * bank + 0.08, z + nz * half * side)
        uvs.push(side < 0 ? 0 : 1, dist / 6)
      }
    }
    for (let i = 0; i < steps; i += 1) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setIndex(indices)
    geo.setAttribute('uv2', geo.attributes.uv)
    geo.computeVertexNormals()
    return geo
  }, [track])

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: loadTexture('/assets/env/textures/asphalt_diff.jpg', 1, true),
        normalMap: loadTexture('/assets/env/textures/asphalt_nor.jpg', 1, false),
        roughnessMap: loadTexture('/assets/env/textures/asphalt_rough.jpg', 1, false),
        aoMap: loadTexture('/assets/env/textures/asphalt_ao.jpg', 1, false),
        roughness: 0.88,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  )

  const curb = useMemo(() => {
    const positions: number[] = []
    const uvs: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    const n = track.samples.length
    const half = track.def.width * 0.5
    for (let i = 0; i <= n; i += 1) {
      const s = track.samples[i % n]
      const nx = -s.tz
      const nz = s.tx
      const bank = Math.sin(s.bank)
      const stripe = Math.floor(s.dist / 2.2) % 2 === 0
      const tone = stripe ? [0.86, 0.16, 0.12] : [0.96, 0.95, 0.92]
      for (const side of [-1, 1]) {
        const inner = half * side
        const outer = (half + 0.85) * side
        positions.push(s.x + nx * inner, s.y + inner * bank + 0.09, s.z + nz * inner)
        positions.push(s.x + nx * outer, s.y + outer * bank * 0.4 + 0.12, s.z + nz * outer)
        uvs.push(0, s.dist / 3, 1, s.dist / 3)
        colors.push(...tone, ...tone)
      }
    }
    for (let i = 0; i < n; i += 1) {
      const a = i * 4
      indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5)
      indices.push(a + 2, a + 3, a + 6, a + 3, a + 7, a + 6)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
  }, [track])

  const shoulder = useMemo(() => {
    const positions: number[] = []
    const indices: number[] = []
    const n = track.samples.length
    const steps = n * 3
    const inner = track.def.width * 0.5 - 0.04
    const outer = track.def.width * 0.5 + 1.55
    for (let i = 0; i <= steps; i += 1) {
      const u = (i % steps) / steps
      const f = u * n
      const i0 = Math.floor(f) % n
      const i1 = (i0 + 1) % n
      const t = f - Math.floor(f)
      const a = track.samples[i0]
      const b = track.samples[i1]
      const x = a.x + (b.x - a.x) * t
      const z = a.z + (b.z - a.z) * t
      const y = a.y + (b.y - a.y) * t
      let tx = a.tx + (b.tx - a.tx) * t
      let tz = a.tz + (b.tz - a.tz) * t
      const flat = Math.hypot(tx, tz) || 1
      tx /= flat
      tz /= flat
      const nx = -tz
      const nz = tx
      for (const side of [-1, 1]) {
        positions.push(x + nx * inner * side, y + 0.03, z + nz * inner * side)
        positions.push(x + nx * outer * side, y - 0.02, z + nz * outer * side)
      }
    }
    for (let i = 0; i < steps; i += 1) {
      const a = i * 4
      indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5)
      indices.push(a + 2, a + 3, a + 6, a + 3, a + 7, a + 6)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
  }, [track])

  return (
    <group>
      <mesh geometry={shoulder} receiveShadow>
        <meshStandardMaterial
          color={track.def.scenery === 'rock' ? '#c4a078' : track.def.scenery === 'pine' ? '#8d9aa3' : '#cfc6b4'}
          roughness={0.92}
        />
      </mesh>
      <mesh geometry={geometry} material={material} receiveShadow />
      <mesh geometry={curb} receiveShadow>
        <meshStandardMaterial
          map={loadTexture('/assets/env/textures/concrete_diff.jpg', 1, true)}
          normalMap={loadTexture('/assets/env/textures/concrete_nor.jpg', 1, false)}
          roughnessMap={loadTexture('/assets/env/textures/concrete_rough.jpg', 1, false)}
          vertexColors
          roughness={0.72}
        />
      </mesh>
    </group>
  )
}

function Barriers({ trackId, compact }: { trackId: TrackId; compact: boolean }) {
  const track = useMemo(() => buildTrack(trackId), [trackId])
  const group = useMemo(() => {
    const step = compact ? 6 : 4
    const count = Math.ceil(track.samples.length / step) * 2
    const postGeo = new THREE.BoxGeometry(0.14, 0.86, 0.14)
    const railGeo = new THREE.BoxGeometry(0.08, 0.1, 1)
    const mat = new THREE.MeshStandardMaterial({ color: '#e4e8ec', roughness: 0.38, metalness: 0.42 })
    const posts = new THREE.InstancedMesh(postGeo, mat, count)
    const rails = new THREE.InstancedMesh(railGeo, mat, count)
    const dummy = new THREE.Object3D()
    let placed = 0
    const half = track.def.width * 0.5 + 1.2
    for (let i = 0; i < track.samples.length; i += step) {
      const s = track.samples[i]
      const next = track.samples[(i + step) % track.samples.length]
      for (const side of [-1, 1]) {
        const x = s.x + -s.tz * side * half
        const z = s.z + s.tx * side * half
        const y = terrainHeight(track, x, z)
        dummy.position.set(x, y + 0.43, z)
        dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        posts.setMatrixAt(placed, dummy.matrix)
        const nx = next.x + -next.tz * side * half
        const nz = next.z + next.tx * side * half
        const ny = terrainHeight(track, nx, nz)
        const dx = nx - x
        const dz = nz - z
        const len = Math.hypot(dx, dz) || 1
        dummy.position.set((x + nx) * 0.5, (y + ny) * 0.5 + 0.72, (z + nz) * 0.5)
        dummy.rotation.set(0, Math.atan2(dx, dz), 0)
        dummy.scale.set(1, 1, len)
        dummy.updateMatrix()
        rails.setMatrixAt(placed, dummy.matrix)
        placed += 1
      }
    }
    posts.count = placed
    rails.count = placed
    posts.castShadow = true
    rails.castShadow = true
    posts.instanceMatrix.needsUpdate = true
    rails.instanceMatrix.needsUpdate = true
    posts.computeBoundingSphere()
    rails.computeBoundingSphere()
    const root = new THREE.Group()
    root.add(posts, rails)
    return root
  }, [track, compact])
  return <primitive object={group} />
}

function startGridTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const cols = 6
    const rows = 3
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#f7f4ee' : '#2a3140'
        ctx.fillRect((x * canvas.width) / cols, (y * canvas.height) / rows, canvas.width / cols + 1, canvas.height / rows + 1)
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function StartGate({ trackId }: { trackId: TrackId }) {
  const track = buildTrack(trackId)
  const s = track.samples[0]
  const yaw = Math.atan2(s.tx, s.tz)
  return (
    <group position={[s.x, s.y, s.z]} rotation={[0, yaw, 0]}>
      <mesh position={[-(track.def.width * 0.5 + 0.3), 2.5, 0]} castShadow>
        <boxGeometry args={[0.38, 5, 0.38]} />
        <meshStandardMaterial color="#f7f4ee" roughness={0.5} />
      </mesh>
      <mesh position={[track.def.width * 0.5 + 0.3, 2.5, 0]} castShadow>
        <boxGeometry args={[0.38, 5, 0.38]} />
        <meshStandardMaterial color="#f7f4ee" roughness={0.5} />
      </mesh>
      <mesh position={[0, 4.85, 0]} castShadow>
        <boxGeometry args={[track.def.width + 0.6, 0.42, 0.42]} />
        <meshStandardMaterial color="#146cff" roughness={0.35} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[track.def.width * 0.92, 0.7]} />
        <meshStandardMaterial color="#f4f7fb" roughness={0.28} metalness={0.12} />
      </mesh>
    </group>
  )
}

function StartMark({ trackId }: { trackId: TrackId }) {
  const grid = useMemo(() => startGridTexture(), [])
  return (
    <>
      <StartGate trackId={trackId} />
      <StartGrid trackId={trackId} texture={grid} />
    </>
  )
}

function StartGrid({ trackId, texture }: { trackId: TrackId; texture: THREE.CanvasTexture }) {
  const track = useMemo(() => buildTrack(trackId), [trackId])
  const geometry = useMemo(() => {
    const half = track.def.width * 0.42
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const steps = 16
    for (let i = 0; i <= steps; i += 1) {
      const dist = track.length - 7.2 + (i / steps) * 5.4
      let sample = track.samples[0]
      for (const candidate of track.samples) {
        if (candidate.dist <= dist) sample = candidate
      }
      const nx = -sample.tz
      const nz = sample.tx
      positions.push(sample.x + nx * half, sample.y + 0.12, sample.z + nz * half)
      positions.push(sample.x - nx * half, sample.y + 0.12, sample.z - nz * half)
      const v = i / steps
      uvs.push(0, v, 1, v)
    }
    for (let i = 0; i < steps; i += 1) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return geo
  }, [track])
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial map={texture} roughness={0.62} metalness={0.04} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-3} />
    </mesh>
  )
}

function WetPatch({ trackId, compact }: { trackId: TrackId; compact: boolean }) {
  const track = buildTrack(trackId)
  const s = track.samples[0]
  const yaw = Math.atan2(s.tx, s.tz)
  const reflector = useMemo(() => {
    if (compact) return null
    return new Reflector(new THREE.PlaneGeometry(3.2, 5.4), {
      textureWidth: 256,
      textureHeight: 128,
      color: 0x6d7c84,
    })
  }, [compact, track.def.width])
  if (!reflector) {
    return (
      <mesh
        position={[s.x + -s.tz * (track.def.width * 0.5 + 4.2), terrainHeight(track, s.x, s.z) + 0.05, s.z + s.tx * (track.def.width * 0.5 + 4.2)]}
        rotation={[-Math.PI / 2, 0, yaw]}
      >
        <planeGeometry args={[3.1, 5.2]} />
        <meshStandardMaterial color="#7f929c" roughness={0.18} metalness={0.38} />
      </mesh>
    )
  }
  reflector.rotation.x = -Math.PI / 2
  reflector.rotation.z = -yaw
  reflector.position.set(s.x + -s.tz * (track.def.width * 0.5 + 4.2), s.y + 0.05, s.z + s.tx * (track.def.width * 0.5 + 4.2))
  return <primitive object={reflector} />
}

function Scatter({ trackId, scale }: { trackId: TrackId; scale: number }) {
  const track = useMemo(() => buildTrack(trackId), [trackId])
  const [group, setGroup] = useState<THREE.Group | null>(null)
  useEffect(() => {
    let live = true
    const blocking = false
    const tree = track.def.scenery === 'pine' ? '/assets/env/models/tree-pine.glb' : '/assets/env/models/tree-jacaranda.glb'
    const files = track.def.scenery === 'rock'
      ? [
          { url: '/assets/env/models/rock-boulder-1.glb', count: Math.round(48 * scale), height: 2.8, gap: 10 },
          { url: '/assets/env/models/rock-boulder-2.glb', count: Math.round(42 * scale), height: 3.2, gap: 11 },
          { url: '/assets/env/models/bush-fern.glb', count: Math.round(18 * scale), height: 1.2, gap: 12 },
        ]
      : [
          { url: tree, count: Math.round((track.def.scenery === 'pine' ? 70 : 86) * scale), height: track.def.scenery === 'pine' ? 11.5 : 9.8, gap: track.def.scenery === 'pine' ? 11 : 13 },
          { url: '/assets/env/models/bush-fern.glb', count: Math.round(78 * scale), height: 1.7, gap: 9 },
          { url: '/assets/env/models/rock-boulder-1.glb', count: Math.round(30 * scale), height: track.def.rockiness > 0.5 ? 2.6 : 1.6, gap: 12 },
          { url: '/assets/env/models/rock-boulder-2.glb', count: Math.round(26 * scale), height: track.def.rockiness > 0.5 ? 3 : 1.8, gap: 13 },
        ]
    Promise.all(files.map((file) => loadGltf(file.url))).then((gltfs) => {
      if (!live) return
      const root = new THREE.Group()
      gltfs.forEach((gltf, fileIndex) => {
        const spec = files[fileIndex]
        const box = new THREE.Box3().setFromObject(gltf.scene)
        const modelHeight = Math.max(0.2, box.max.y - box.min.y)
        const baseScale = spec.height / modelHeight
        gltf.scene.updateMatrixWorld(true)
        const prepared: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material; leafy: boolean }> = []
        let branchGeo: THREE.BufferGeometry | null = null
        gltf.scene.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return
          const geometry = child.geometry.clone()
          geometry.applyMatrix4(child.matrixWorld)
          geometry.translate(0, -box.min.y, 0)
          const sourceMat = Array.isArray(child.material) ? child.material[0] : child.material
          if (/branch/i.test(sourceMat.name || '')) branchGeo = geometry
          prepared.push({
            geometry,
            material: sourceMat,
            leafy: /leaves|leaf|twig|shrub|fern/i.test(sourceMat.name || '') || Boolean(sourceMat.transparent),
          })
        })
        prepared.forEach((part) => {
          const sourceMat = part.material
          const leafy = part.leafy
          const geometry = /leaves|leaf/i.test(sourceMat.name || '')
            ? buildLeafCanopy(part.geometry, branchGeo)
            : part.geometry
          const material = wrapFoliage(sourceMat)
          const inst = new THREE.InstancedMesh(geometry, material, spec.count)
          inst.castShadow = !leafy
          inst.receiveShadow = true
          inst.frustumCulled = false
          const dummy = new THREE.Object3D()
          for (let i = 0; i < spec.count; i += 1) {
            const sample = track.samples[Math.floor(((i + fileIndex * 3) / spec.count) * track.samples.length) % track.samples.length]
            const side = i % 2 === 0 ? 1 : -1
            const jitter = hash2(i + fileIndex * 17, sample.dist)
            const dist = spec.gap + 6 + jitter * 14
            const along = (hash2(i * 3.1, fileIndex + 2) - 0.5) * 8
            const x = sample.x + -sample.tz * side * dist + sample.tx * along
            const z = sample.z + sample.tx * side * dist + sample.tz * along
            const start = track.samples[0]
            const near = nearestSample(track, x, z)
            const tooClose = Math.hypot(x - start.x, z - start.z) < 26 || Math.abs(near.lateral) < track.def.width * 0.5 + 9
            if (tooClose) {
              dummy.scale.setScalar(0.001)
              dummy.position.set(x, -40, z)
              dummy.updateMatrix()
              inst.setMatrixAt(i, dummy.matrix)
              continue
            }
            dummy.position.set(x, terrainHeight(track, x, z), z)
            dummy.rotation.set(0, jitter * Math.PI * 2, 0)
            dummy.scale.setScalar(baseScale * (0.82 + jitter * 0.35))
            dummy.updateMatrix()
            inst.setMatrixAt(i, dummy.matrix)
          }
          inst.instanceMatrix.needsUpdate = true
          root.add(inst)
        })
      })
      setGroup(root)
      if (blocking) endLoadTask('Décor du circuit')
    }).catch(() => {
      if (blocking) endLoadTask('Décor indisponible')
    })
    return () => {
      live = false
    }
  }, [track, scale])
  return group ? <primitive object={group} /> : null
}

const bikePaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.22 })

function bakeBikePaint(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const material = Array.isArray(child.material) ? child.material[0] : child.material
    const color = (material as THREE.MeshStandardMaterial).color ?? new THREE.Color('#888888')
    const count = child.geometry.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
    }
    child.geometry = child.geometry.clone()
    child.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    child.material = bikePaint
  })
}

function mergeStaticMeshes(root: THREE.Object3D, skipAnimated = true): void {
  const keep = new Set(['Wheel_Front', 'Wheel_Rear', 'Fork'])
  const buckets = new Map<string, THREE.Mesh[]>()
  root.updateMatrixWorld(true)
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    if (skipAnimated) {
      let node: THREE.Object3D | null = child
      while (node && node !== root) {
        if (keep.has(node.name)) return
        node = node.parent
      }
    }
    const material = Array.isArray(child.material) ? child.material[0] : child.material
    const key = material.uuid
    const list = buckets.get(key) ?? []
    list.push(child)
    buckets.set(key, list)
  })
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue
    const positions: number[] = []
    const normals: number[] = []
    const uvs: number[] = []
    const colors: number[] = []
    for (const mesh of meshes) {
      const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
      const local = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld)
      geo.applyMatrix4(local)
      const pos = geo.getAttribute('position')
      const nor = geo.getAttribute('normal')
      const uv = geo.getAttribute('uv')
      const col = geo.getAttribute('color')
      for (let i = 0; i < pos.count; i += 1) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i))
        if (nor) normals.push(nor.getX(i), nor.getY(i), nor.getZ(i))
        if (uv) uvs.push(uv.getX(i), uv.getY(i))
        if (col) colors.push(col.getX(i), col.getY(i), col.getZ(i))
      }
      geo.dispose()
      mesh.parent?.remove(mesh)
    }
    const merged = new THREE.BufferGeometry()
    merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    if (normals.length) merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    if (uvs.length) merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    if (colors.length) merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const material = Array.isArray(meshes[0].material) ? meshes[0].material[0] : meshes[0].material
    const combined = new THREE.Mesh(merged, material)
    combined.castShadow = true
    combined.receiveShadow = true
    root.add(combined)
  }
}

function BikeActor({
  raceRef,
  index,
}: {
  raceRef: React.MutableRefObject<RaceState>
  index: number
}) {
  const group = useRef<THREE.Group>(null)
  const parts = useRef<{
    front?: THREE.Object3D
    rear?: THREE.Object3D
    fork?: THREE.Object3D
    frontBase?: THREE.Quaternion
    rearBase?: THREE.Quaternion
    forkBase?: THREE.Quaternion
  }>({})
  const [model, setModel] = useState<THREE.Group | null>(null)
  const bikeId = raceRef.current.racers[index]?.bike

  useEffect(() => {
    if (!bikeId) return
    const file = BIKE_CHOICES.find((bike) => bike.id === bikeId)?.file
    if (!file) return
    let live = true
    const playerBike = Boolean(raceRef.current.racers[index]?.player)
    const blocking = playerBike && !window.__SILLAGE_READY__
    if (blocking) beginLoadTask()
    loadGltf(file).then((gltf) => {
      if (!live) return
      const root = gltf.scene.clone(true)
      const box = new THREE.Box3().setFromObject(root)
      root.position.y -= box.min.y
      root.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return
        child.castShadow = Boolean(raceRef.current.racers[index]?.player)
        child.receiveShadow = true
        const tris = child.geometry.index ? child.geometry.index.count / 3 : child.geometry.attributes.position.count / 3
        child.userData.lodHide = tris < 180
        const mats = Array.isArray(child.material) ? child.material : [child.material]
        for (const mat of mats) {
          if (!(mat instanceof THREE.MeshStandardMaterial)) continue
          const name = `${child.name} ${mat.name}`.toLowerCase()
          if (name.includes('tyre') || name.includes('tread') || name.includes('sidewall') || name.includes('wheel')) {
            mat.roughness = Math.max(mat.roughness, 0.78)
            mat.metalness = Math.min(mat.metalness, 0.12)
          } else if (name.includes('paint') || name.includes('pilot')) {
            mat.roughness = Math.min(mat.roughness, 0.34)
            mat.envMapIntensity = 1.2
          }
        }
      })
      const front = root.getObjectByName('Wheel_Front')
      const rear = root.getObjectByName('Wheel_Rear')
      const fork = root.getObjectByName('Fork')
      parts.current = {
        front: front ?? undefined,
        rear: rear ?? undefined,
        fork: fork ?? undefined,
        frontBase: front?.quaternion.clone(),
        rearBase: rear?.quaternion.clone(),
        forkBase: fork?.quaternion.clone(),
      }
      if (!raceRef.current.racers[index]?.player) bakeBikePaint(root)
      mergeStaticMeshes(root)
      for (const name of ['Wheel_Front', 'Wheel_Rear', 'Fork']) {
        const node = root.getObjectByName(name)
        if (node) mergeStaticMeshes(node, false)
      }
      setModel(root)
      if (blocking) endLoadTask('Motos')
    }).catch(() => {
      if (blocking) endLoadTask('Moto indisponible')
    })
    return () => {
      live = false
    }
  }, [bikeId])

  useFrame(({ camera }) => {
    const racer = raceRef.current.racers[index]
    if (!group.current || !racer) return
    const far = !racer.player && camera.position.distanceTo(group.current.position) > 28
    group.current.traverse((child) => {
      if (child instanceof THREE.Mesh && child.userData.lodHide) child.visible = !far
    })
    const track = buildTrack(raceRef.current.trackId)
    const normal = terrainNormal(track, racer.x, racer.z)
    group.current.position.set(racer.x, racer.y, racer.z)
    const up = new THREE.Vector3(normal.x, normal.y, normal.z)
    const forward = new THREE.Vector3(Math.sin(racer.heading), 0, Math.cos(racer.heading))
    forward.addScaledVector(up, -forward.dot(up)).normalize()
    const right = new THREE.Vector3().crossVectors(up, forward).normalize()
    const basis = new THREE.Matrix4().makeBasis(right, up, forward)
    group.current.quaternion.setFromRotationMatrix(basis)
    group.current.rotateZ(-racer.steer * Math.min(0.46, racer.speed * 0.018))
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), racer.wheelSpin)
    if (parts.current.front && parts.current.frontBase) {
      parts.current.front.quaternion.copy(parts.current.frontBase).multiply(spin)
    }
    if (parts.current.rear && parts.current.rearBase) {
      parts.current.rear.quaternion.copy(parts.current.rearBase).multiply(spin)
    }
    if (parts.current.fork && parts.current.forkBase) {
      const steer = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), racer.steer * 0.32)
      parts.current.fork.quaternion.copy(parts.current.forkBase).multiply(steer)
    }
  })

  return (
    <group ref={group}>
      {model ? <primitive object={model} /> : null}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.85, 18]} />
        <meshBasicMaterial color="#1a1c1e" transparent opacity={0.32} depthWrite={false} />
      </mesh>
    </group>
  )
}

function NitroFx({ raceRef }: { raceRef: React.MutableRefObject<RaceState> }) {
  const flame = useRef<THREE.Mesh>(null)
  const trail = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const player = raceRef.current.racers[0]
    if (!player || !flame.current || !trail.current) return
    const on = player.nitroTier > 0
    flame.current.visible = on
    trail.current.visible = on
    if (!on) return
    const back = 1.7
    const perfect = player.nitroTier === 2
    const hx = Math.sin(player.heading)
    const hz = Math.cos(player.heading)
    flame.current.position.set(player.x - hx * back, player.y + 0.48, player.z - hz * back)
    flame.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-hx, 0.05, -hz).normalize())
    const pulse = 0.9 + Math.sin(clock.elapsedTime * 32) * 0.16
    flame.current.scale.set(perfect ? 1.25 : 0.9, pulse * (perfect ? 2.2 : 1.5), perfect ? 1.25 : 0.9)
    const mat = flame.current.material as THREE.MeshBasicMaterial
    mat.color.set(perfect ? '#d7c4ff' : '#7af0ff')
    const trailLen = perfect ? 6.4 : 4.2
    trail.current.position.set(player.x - hx * (back + trailLen * 0.45), player.y + 0.42, player.z - hz * (back + trailLen * 0.45))
    trail.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-hx, 0, -hz))
    trail.current.scale.set(perfect ? 0.42 : 0.28, trailLen, perfect ? 0.42 : 0.28)
    const trailMat = trail.current.material as THREE.MeshBasicMaterial
    trailMat.color.set(perfect ? '#b9a0ff' : '#67e7ff')
  })
  return (
    <group>
      <mesh ref={flame} visible={false}>
        <coneGeometry args={[0.28, 1.8, 8]} />
        <meshBasicMaterial color="#7af0ff" transparent opacity={0.92} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={trail} visible={false}>
        <cylinderGeometry args={[0.5, 0.08, 1, 8, 1, true]} />
        <meshBasicMaterial color="#67e7ff" transparent opacity={0.55} toneMapped={false} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function Roadside({ trackId, scale }: { trackId: TrackId; scale: number }) {
  const track = useMemo(() => buildTrack(trackId), [trackId])
  const mesh = useMemo(() => {
    const count = Math.round(track.samples.length * 0.28 * scale)
    const geo = new THREE.BoxGeometry(0.16, 1.15, 0.16)
    const mat = new THREE.MeshStandardMaterial({
      color: track.def.scenery === 'rock' ? '#c9844a' : track.def.scenery === 'pine' ? '#d9e2ea' : '#f2f5f7',
      roughness: 0.46,
    })
    const inst = new THREE.InstancedMesh(geo, mat, count)
    const dummy = new THREE.Object3D()
    const half = track.def.width * 0.5 + 1.7
    for (let i = 0; i < count; i += 1) {
      const sample = track.samples[Math.floor((i / count) * track.samples.length) % track.samples.length]
      const side = i % 2 === 0 ? 1 : -1
      dummy.position.set(sample.x + -sample.tz * side * half, sample.y + 0.55, sample.z + sample.tx * side * half)
      dummy.rotation.set(0, Math.atan2(sample.tx, sample.tz), 0)
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)
    }
    inst.instanceMatrix.needsUpdate = true
    inst.frustumCulled = false
    return inst
  }, [track, scale])
  return <primitive object={mesh} />
}

function Dust({ raceRef }: { raceRef: React.MutableRefObject<RaceState> }) {
  const dust = useRef<THREE.InstancedMesh>(null)
  const sparks = useRef<THREE.Points>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const sparkPos = useMemo(() => {
    const data = new Float32Array(24 * 3)
    for (let i = 0; i < 24; i += 1) data[i * 3 + 1] = -40
    return data
  }, [])
  const dustMap = useMemo(() => createSoftParticleTexture('rgba(232, 214, 176, 0.78)', 'rgba(206, 184, 146, 0.26)'), [])
  const sparkMap = useMemo(() => createSoftParticleTexture('rgba(255, 214, 132, 0.9)', 'rgba(255, 176, 72, 0.32)'), [])
  useEffect(() => {
    const mesh = dust.current
    if (!mesh) return
    dummy.scale.setScalar(0.001)
    dummy.position.set(0, -40, 0)
    dummy.updateMatrix()
    for (let i = 0; i < 72; i += 1) mesh.setMatrixAt(i, dummy.matrix)
    mesh.instanceMatrix.needsUpdate = true
  }, [dummy])
  useFrame(({ camera, clock }) => {
    const racers = raceRef.current.racers
    const player = racers[0]
    const mesh = dust.current
    if (!player || !mesh) return
    const t = clock.elapsedTime
    const playerCam = Math.hypot(
      player.x - camera.position.x,
      player.y - camera.position.y,
      player.z - camera.position.z,
    )
    let slot = 0
    for (const racer of racers) {
      if (slot >= 72) break
      if (racer.player || racer.id === 0) continue
      const away = Math.hypot(racer.x - player.x, racer.z - player.z)
      if (away > 38 || away < 7.5) continue
      const ahead =
        (racer.x - player.x) * Math.sin(player.heading) + (racer.z - player.z) * Math.cos(player.heading)
      if (ahead < 6.5) continue
      const emit = racer.speed > 7 ? 5 : 0
      for (let k = 0; k < emit && slot < 72; k += 1) {
        const back = 1.55 + k * 0.16
        const life = (t * 0.85 + k * 0.17 + racer.id * 0.31) % 1
        const side = (k % 2 === 0 ? -1 : 1) * (0.16 + (k % 3) * 0.05)
        const x =
          racer.x -
          Math.sin(racer.heading) * back +
          Math.cos(racer.heading) * side +
          Math.sin(k * 1.7 + t + racer.id) * 0.08
        const y = racer.y + 0.04 + life * 0.12
        const z =
          racer.z -
          Math.cos(racer.heading) * back -
          Math.sin(racer.heading) * side +
          Math.cos(k * 1.3 + racer.id) * 0.08
        const camDist = Math.hypot(x - camera.position.x, y - camera.position.y, z - camera.position.z)
        const behindPlayer =
          (x - player.x) * Math.sin(player.heading) + (z - player.z) * Math.cos(player.heading) < 1.2
        const hidden = camDist < 12 || camDist < playerCam + 3.4 || behindPlayer
        dummy.position.set(x, hidden ? -40 : y, z)
        dummy.quaternion.copy(camera.quaternion)
        const puff = hidden ? 0.001 : 0.07 + life * 0.035
        dummy.scale.setScalar(puff)
        dummy.updateMatrix()
        mesh.setMatrixAt(slot, dummy.matrix)
        slot += 1
      }
    }
    dummy.scale.setScalar(0.001)
    dummy.position.set(0, -40, 0)
    dummy.updateMatrix()
    for (; slot < 72; slot += 1) mesh.setMatrixAt(slot, dummy.matrix)
    mesh.instanceMatrix.needsUpdate = true
    const hard = Math.abs(player.steer) > 0.45 && player.speed > 14
    for (let i = 0; i < 24; i += 1) {
      sparkPos[i * 3] = 0
      sparkPos[i * 3 + 1] = -40
      sparkPos[i * 3 + 2] = 0
    }
    if (sparks.current) {
      sparks.current.geometry.attributes.position.needsUpdate = true
      sparks.current.visible = hard && playerCam > 9
    }
  })
  return (
    <group>
      <instancedMesh ref={dust} args={[undefined, undefined, 72]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          map={dustMap}
          color="#efe2c4"
          transparent
          opacity={0.38}
          depthWrite={false}
          blending={THREE.NormalBlending}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
      <points ref={sparks} frustumCulled={false} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={sparkMap}
          color="#ffd27a"
          size={0.045}
          transparent
          opacity={0.55}
          depthWrite={false}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  )
}

function SunRig({
  raceRef,
  shadows,
  shadowMap,
}: {
  raceRef: React.MutableRefObject<RaceState>
  shadows: boolean
  shadowMap: number
}) {
  const light = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const player = raceRef.current.racers[0]
    const sun = light.current
    if (!player || !sun) return
    sun.position.set(player.x + 32, player.y + 42, player.z + 18)
    sun.target.position.set(player.x, player.y, player.z)
    sun.target.updateMatrixWorld()
  })
  const map = shadowMap
  return (
    <directionalLight
      ref={light}
      castShadow={shadows}
      intensity={2.35}
      color="#fff3e0"
      shadow-mapSize={[map, map]}
      shadow-radius={shadows ? 2 : 1}
      shadow-bias={-0.0008}
      shadow-camera-near={2}
      shadow-camera-far={110}
      shadow-camera-left={-34}
      shadow-camera-right={34}
      shadow-camera-top={34}
      shadow-camera-bottom={-34}
    />
  )
}

function Chase({ raceRef, preview }: { raceRef: React.MutableRefObject<RaceState>; preview: boolean }) {
  const { camera } = useThree()
  const pos = useRef(new THREE.Vector3())
  useFrame((state, dt) => {
    const race = raceRef.current
    const player = race.racers[0]
    if (!player) return
    const start = buildTrack(race.trackId).samples[0]
    let desired: THREE.Vector3
    let look: THREE.Vector3
    if (preview) {
      const t = state.clock.elapsedTime * 0.08
      desired = new THREE.Vector3(start.x + Math.sin(t) * 10, start.y + 8.5, start.z - 26 + Math.cos(t) * 4)
      look = new THREE.Vector3(start.x, start.y + 1.4, start.z + 16)
    } else if (race.countdown > 0) {
      desired = new THREE.Vector3(
        player.x - Math.sin(player.heading) * 16,
        player.y + 8.1,
        player.z - Math.cos(player.heading) * 16,
      )
      look = new THREE.Vector3(player.x + Math.sin(player.heading) * 22, player.y + 3.2, player.z + Math.cos(player.heading) * 22)
    } else {
      const back = 5.5 + player.speed * 0.035 + (player.nitroTier > 0 ? 1.35 : 0)
      desired = new THREE.Vector3(
        player.x - Math.sin(player.heading) * back,
        player.y + 2.35 + player.speed * 0.008,
        player.z - Math.cos(player.heading) * back,
      )
      look = new THREE.Vector3(
        player.x + Math.sin(player.heading) * 18,
        player.y + 2.55,
        player.z + Math.cos(player.heading) * 18,
      )
    }
    if (pos.current.lengthSq() === 0) pos.current.copy(desired)
    pos.current.lerp(desired, 1 - Math.exp(-dt * 5))
    camera.position.copy(pos.current)
    camera.lookAt(look)
    if (camera instanceof THREE.PerspectiveCamera) {
      const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const fov = preview ? 58 : 58 + Math.min(12, player.speed * 0.28) + (player.nitroTier === 2 ? 12 : player.nitroTier === 1 ? 8 : 0)
      camera.rotateZ(-player.steer * 0.045)
      if (!reduced && race.hitstop <= 0 && player.nitroTier === 2) {
        camera.position.x += Math.sin(state.clock.elapsedTime * 40) * 0.03
      }
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5))
      camera.updateProjectionMatrix()
    }
  })
  return null
}

function Hdri({ light }: { light: boolean }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    let env: THREE.Texture | null = null
    let background: THREE.Texture | null = null
    beginLoadTask()
    if (light) {
      const jpg = new THREE.TextureLoader().load('/assets/env/hdri/pizzo_pernice_puresky_1k_tonemapped.jpg', (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping
        texture.colorSpace = THREE.SRGBColorSpace
        scene.background = texture
        scene.environment = texture
        background = texture
        endLoadTask('Ciel et lumière')
      }, undefined, () => endLoadTask('Ciel indisponible'))
      void jpg
      return () => {
        scene.environment = null
        scene.background = null
        background?.dispose()
      }
    }
    const loader = new HDRLoader()
    loader.load('/assets/env/hdri/pizzo_pernice_puresky_1k.hdr', (hdr) => {
      const pmrem = new THREE.PMREMGenerator(gl)
      env = pmrem.fromEquirectangular(hdr).texture
      scene.environment = env
      scene.background = hdr
      hdr.mapping = THREE.EquirectangularReflectionMapping
      pmrem.dispose()
      endLoadTask('Ciel et lumière')
    }, undefined, () => endLoadTask('Ciel indisponible'))
    return () => {
      scene.environment = null
      env?.dispose()
    }
  }, [gl, scene, light])
  return null
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uSpeed: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uSpeed;
    varying vec2 vUv;
    void main(){
      vec2 dir = (vUv - 0.5) * 0.028 * uSpeed;
      vec4 c = texture2D(tDiffuse, vUv) * 0.5;
      c += texture2D(tDiffuse, vUv + dir) * 0.25;
      c += texture2D(tDiffuse, vUv - dir) * 0.25;
      vec3 col = c.rgb;
      col = (col - 0.5) * 1.08 + 0.5;
      col.r *= 1.045;
      col.g *= 1.01;
      col.b *= 0.97;
      float vignette = smoothstep(1.15, 0.35, length(vUv - 0.5));
      col *= mix(0.78, 1.0, vignette);
      if (uSpeed > 0.72) col += vec3(0.04, 0.08, 0.16) * (uSpeed - 0.72);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
}

function RacePost({
  raceRef,
  compact,
  enabled,
  dpr,
}: {
  raceRef: React.MutableRefObject<RaceState>
  compact: boolean
  enabled: boolean
  dpr: number
}) {
  const { gl, scene, camera, size } = useThree()
  const composer = useMemo(() => {
    const pixel = Math.min(window.devicePixelRatio || 1, dpr)
    const target = new THREE.WebGLRenderTarget(size.width * pixel, size.height * pixel, {
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(size.width * pixel, size.height * pixel),
    })
    const next = new EffectComposer(gl, target)
    next.addPass(new RenderPass(scene, camera))
    next.addPass(new ShaderPass(GradeShader))
    next.addPass(new OutputPass())
    return next
  }, [gl, scene, camera, compact, dpr, size.width, size.height])

  useEffect(() => {
    composer.setSize(size.width, size.height)
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr))
  }, [composer, size, compact])

  useFrame(() => {
    if (!enabled) return
    const grade = composer.passes.find((pass) => pass instanceof ShaderPass && pass.uniforms.uSpeed) as ShaderPass | undefined
    const rider = raceRef.current.racers[0]
    const nitroBoost = rider?.nitroTier === 2 ? 0.45 : rider?.nitroTier === 1 ? 0.28 : 0
    if (grade) grade.uniforms.uSpeed.value = Math.min(1.15, (rider?.speed ?? 0) / 28 + nitroBoost)
    composer.render()
  }, enabled ? 1 : 0)
  return null
}

function RaceTelemetry() {
  const { gl } = useThree()
  useFrame(() => {
    gl.info.reset()
  })
  useFrame(() => {
    const previous = window.__SILLAGE__
    window.__SILLAGE__ = {
      getHud: previous?.getHud ?? (() => ({ screen: 'course', remaining: 0, scoreBleu: 0, scoreRouge: 0, ended: false })),
      getInfo: () => ({
        triangles: gl.info.render.triangles,
        calls: gl.info.render.calls,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        dpr: gl.getPixelRatio(),
      }),
    }
  })
  return null
}

function RaceLoop({
  raceRef,
  controlsRef,
  paused,
  preview,
  compact,
  onHud,
}: {
  raceRef: React.MutableRefObject<RaceState>
  controlsRef: React.MutableRefObject<ControlState>
  paused: boolean
  preview: boolean
  compact: boolean
  onHud: (hud: RaceHud) => void
}) {
  const acc = useRef(0)
  useFrame((_, dt) => {
    const race = raceRef.current
    if (!paused && !preview && !race.ended) {
      const c = controlsRef.current
      const playerDone = race.racers[0].finished
      const steer = playerDone ? 0 : steerFromSides(c.left, c.right)
      const throttle = playerDone ? 0 : c.throttle || (compact && !c.brake) ? 1 : 0
      const nitro = playerDone ? false : c.boost
      const drift = playerDone ? false : c.bouclier || (c.brake && Math.abs(steer) > 0.2)
      const frame = Math.min(dt, 0.25)
      const steps = Math.max(1, Math.ceil(frame / (1 / 60)))
      const step = frame / steps
      for (let i = 0; i < steps; i += 1) {
        stepRace(race, { steer, throttle, brake: c.brake ? 1 : 0, nitro, drift }, step)
      }
      const rider = race.racers[0]
      audioEngine.setEngine(rider.speed, rider.nitroTier > 0, !paused && race.countdown <= 0)
      if (race.events.some((event) => event.kind === 'perfect' || event.kind === 'nitro')) audioEngine.boost()
      if (race.events.some((event) => event.kind === 'takedown')) audioEngine.takedown()
    } else {
      audioEngine.setEngine(0, false, false)
    }
    acc.current += dt
    if (acc.current < 0.08) return
    acc.current = 0
    const order = raceOrder(race)
    const player = race.racers[0]
    window.__SILLAGE_RACE__ = {
      x: player.x,
      z: player.z,
      heading: player.heading,
      speed: player.speed,
      progress: player.progress,
      lap: player.lap,
      nitro: player.nitro,
      nitroTier: player.nitroTier,
    }
    onHud({
      place: order.findIndex((racer) => racer.player) + 1,
      total: race.racers.length,
      lap: Math.min(race.laps, Math.max(1, player.lap)),
      laps: race.laps,
      time: race.racers[0].finished ? race.racers[0].finishTime : race.time,
      speed: player.speed * 3.6,
      countdown: race.countdown,
      ended: race.racers[0].finished,
      playerFinished: race.racers[0].finished,
      order: raceResults(race).map((row) => ({
        name: row.name,
        time: row.time,
        gap: row.gap,
        finished: row.finished,
        player: row.player,
      })),
      map: race.racers.map((racer) => ({ x: racer.x, z: racer.z, player: racer.player })),
      heading: player.heading,
      nitro: player.nitro,
      nitroTier: player.nitroTier,
      drifting: player.drifting,
      toast: race.events.at(-1)?.text ?? null,
      perfectWindow: player.perfectWindow,
      perfects: player.perfects,
      driftMeters: player.driftMeters,
      offroadTime: player.offroadTime,
    })
    if (race.events.length) race.events = []
  })
  return null
}

export function RaceCanvas({
  trackId,
  bikeId,
  resetToken,
  paused,
  preview = false,
  controlsRef,
  quality,
  onHud,
}: {
  trackId: TrackId
  bikeId: BikeId
  resetToken: number
  paused: boolean
  preview?: boolean
  controlsRef: React.MutableRefObject<ControlState>
  quality: QualityProfile
  onHud: (hud: RaceHud) => void
}) {
  const compact =
    typeof window !== 'undefined' &&
    (window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches)
  const raceRef = useRef(createRace(trackId, bikeId, 4))
  const [detail, setDetail] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setDetail(true), 400)
    return () => window.clearTimeout(timer)
  }, [trackId, bikeId, resetToken])
  useEffect(() => {
    raceRef.current = createRace(trackId, bikeId, 4)
  }, [trackId, bikeId, resetToken])
  useEffect(() => {
    beginLoadTask()
    reportLoadProgress(0.28, 'Préparation du circuit')
    let frames = 0
    let raf = 0
    const tick = () => {
      frames += 1
      if (frames < 8) raf = requestAnimationFrame(tick)
      else endLoadTask('Premières images')
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [trackId, bikeId, quality.id])

  const racers = raceRef.current.racers

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={[1, quality.dpr]}
      camera={{ fov: 58, near: 0.1, far: 640, position: [0, 9, -140] }}
      gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.08
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.shadowMap.enabled = quality.shadows
        gl.shadowMap.type = THREE.PCFShadowMap
      gl.info.autoReset = false
        reportLoadProgress(0.34, 'Moteur 3D')
      }}
    >
      <Hdri light={quality.id === 'basse'} />
      <hemisphereLight args={['#f4f8fd', '#8ea56a', 0.95]} />
      <SunRig raceRef={raceRef} shadows={quality.shadows} shadowMap={quality.shadowMap} />
      <fog attach="fog" args={[buildTrack(trackId).def.fog, trackId === 'canyon' ? 120 : 170, trackId === 'cretes' ? 340 : 390]} />
      <Terrain trackId={trackId} segments={quality.terrainSeg} />
      <TrackRibbon trackId={trackId} />
      <Barriers trackId={trackId} compact={quality.id === 'basse'} />
      <StartMark trackId={trackId} />
      <WetPatch trackId={trackId} compact={quality.id !== 'haute'} />
      <Roadside trackId={trackId} scale={quality.scatterScale} />
      {detail ? <Scatter trackId={trackId} scale={quality.scatterScale} /> : null}
      {racers.map((racer) => (
        detail || racer.player ? <BikeActor key={`${bikeId}-${racer.id}`} raceRef={raceRef} index={racer.id} /> : null
      ))}
      <NitroFx raceRef={raceRef} />
      <Dust raceRef={raceRef} />
      <mesh position={[48, 52, -24]} rotation={[0.55, 0.15, 0.35]}>
        <planeGeometry args={[14, 80]} />
        <meshBasicMaterial color="#ffe7c2" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[20, 40, 10]} rotation={[0.2, -0.4, 0.2]}>
        <planeGeometry args={[10, 64]} />
        <meshBasicMaterial color="#fff1d2" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <Chase raceRef={raceRef} preview={preview} />
      <RaceLoop
        raceRef={raceRef}
        controlsRef={controlsRef}
        paused={paused}
        preview={preview}
        compact={compact}
        onHud={onHud}
      />
      <RacePost raceRef={raceRef} compact={compact} enabled={quality.post !== 'none'} dpr={quality.dpr} />
      <RaceTelemetry />
    </Canvas>
  )
}

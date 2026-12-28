import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  TRAIL_CAPACITY,
  TRAIL_TTL,
  headingForward,
  trailPoint,
  type MatchState,
  type Team,
} from '../game'
import {
  BIKE_SCALE,
  FRONT_WHEEL_Z,
  REAR_WHEEL_Z,
  WHEEL_RADIUS,
  createObsidianBike,
} from './bikeGeometry'
import {
  TRAIL_BACK,
  TRAIL_EMITTER_LOCAL,
  TRAIL_HALO_WIDTH,
  TRAIL_HALF_WIDTH,
  TRAIL_RIBBON_BOTTOM,
  emitterWorld,
  trailCrestHeight,
} from './layout'
import {
  floorFragment,
  floorVertex,
  haloFragment,
  haloVertex,
  skyFragment,
  skyVertex,
  trailFragment,
  trailVertex,
} from './shaders'
import { createFreePlatform } from './freePlatform'
import { buildStadiumLines, createStadiumShell } from './stadium'

const TEAM_COLOR: Record<Team, string> = {
  bleu: '#00eeff',
  rouge: '#ff7a00',
}

const reflectPass = { current: false }

const TRAIL_VERTS = 4
const MAX_TRAIL_SAMPLES = 6 * TRAIL_CAPACITY

function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [],
  )
  return (
    <mesh material={mat} frustumCulled={false}>
      <sphereGeometry args={[210, 16, 12]} />
    </mesh>
  )
}

function Floor({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const mesh = useRef<THREE.Mesh>(null)
  const { gl, scene, camera, size } = useThree()
  const target = useMemo(() => {
    const compact =
      typeof window !== 'undefined' &&
      (window.innerWidth < 900 || window.matchMedia('(pointer: coarse)').matches)
    return new THREE.WebGLRenderTarget(compact ? 384 : 640, compact ? 192 : 320, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      generateMipmaps: false,
    })
  }, [])
  const reflectCam = useMemo(() => new THREE.PerspectiveCamera(), [])
  const texMatrix = useMemo(() => new THREE.Matrix4(), [])
  const scratch = useMemo(
    () => ({
      reflector: new THREE.Vector3(0, 0.01, 0),
      normal: new THREE.Vector3(0, 1, 0),
      view: new THREE.Vector3(),
      look: new THREE.Vector3(),
      target: new THREE.Vector3(),
    }),
    [],
  )
  const frame = useRef(0)
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: floorVertex,
        fragmentShader: floorFragment,
        uniforms: {
          uReflect: { value: target.texture },
          uTexMatrix: { value: texMatrix },
          uTexel: { value: new THREE.Vector2(1 / target.width, 1 / target.height) },
        },
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 2,
      }),
    [target, texMatrix],
  )

  useFrame(() => {
    if (!mesh.current || !(camera instanceof THREE.PerspectiveCamera)) return
    const halfW = matchRef.current.halfW
    const halfD = matchRef.current.halfD
    mesh.current.scale.set(halfW / 46, halfD / 34, 1)
    frame.current += 1
    if (frame.current < 2 || frame.current % 6 !== 0) return
    const { reflector, normal, view, look, target: targetVec } = scratch
    view.subVectors(reflector, camera.position)
    if (view.dot(normal) > 0) return

    view.reflect(normal).negate()
    view.add(reflector)
    reflectCam.position.copy(view)

    look.set(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
    targetVec.copy(reflector).sub(look).reflect(normal).negate().add(reflector)
    reflectCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(normal)
    reflectCam.lookAt(targetVec)
    reflectCam.fov = camera.fov
    reflectCam.aspect = size.width / Math.max(1, size.height)
    reflectCam.near = camera.near
    reflectCam.far = camera.far
    reflectCam.updateProjectionMatrix()
    reflectCam.updateMatrixWorld()

    texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    texMatrix.multiply(reflectCam.projectionMatrix)
    texMatrix.multiply(reflectCam.matrixWorldInverse)

    mesh.current.visible = false
    const previous = gl.getRenderTarget()
    reflectPass.current = true
    gl.setRenderTarget(target)
    gl.render(scene, reflectCam)
    reflectPass.current = false
    gl.setRenderTarget(previous)
    mesh.current.visible = true
  })

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={[92, 68]} />
    </mesh>
  )
}

function FreeArena() {
  const shell = useMemo(() => createFreePlatform(), [])
  return <primitive object={shell} />
}

function Stadium() {
  const shell = useMemo(() => createStadiumShell(), [])
  const lines = useMemo(() => buildStadiumLines(), [])
  const lineMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#3ad7f0',
        transparent: true,
        opacity: 0.0,
      }),
    [],
  )
  return (
    <group>
      <primitive object={shell} />
      <lineSegments geometry={lines} material={lineMat} />
    </group>
  )
}

function makeTrailGeometry() {
  const geo = new THREE.BufferGeometry()
  const count = MAX_TRAIL_SAMPLES * TRAIL_VERTS
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('aLift', new THREE.BufferAttribute(new Float32Array(count), 1))
  geo.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(count), 1))
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(MAX_TRAIL_SAMPLES * 18), 1))
  geo.setDrawRange(0, 0)
  return geo
}

function makeHaloGeometry() {
  const geo = new THREE.BufferGeometry()
  const count = MAX_TRAIL_SAMPLES * TRAIL_VERTS
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geo.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(count), 1))
  geo.setAttribute('aAge', new THREE.BufferAttribute(new Float32Array(count), 1))
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(MAX_TRAIL_SAMPLES * 6), 1))
  geo.setDrawRange(0, 0)
  return geo
}

function fillTeamTrail(
  match: MatchState,
  team: Team,
  wall: THREE.BufferGeometry,
  halo: THREE.BufferGeometry,
) {
  const pos = wall.getAttribute('position') as THREE.BufferAttribute
  const lift = wall.getAttribute('aLift') as THREE.BufferAttribute
  const age = wall.getAttribute('aAge') as THREE.BufferAttribute
  const nrm = wall.getAttribute('normal') as THREE.BufferAttribute
  const hpos = halo.getAttribute('position') as THREE.BufferAttribute
  const hside = halo.getAttribute('aSide') as THREE.BufferAttribute
  const hage = halo.getAttribute('aAge') as THREE.BufferAttribute
  const wallIndex = wall.getIndex() as THREE.BufferAttribute
  const haloIndex = halo.getIndex() as THREE.BufferAttribute
  const wallData = wallIndex.array as Uint32Array
  const haloData = haloIndex.array as Uint32Array
  let wallCursor = 0
  let haloCursor = 0
  let cursor = 0

  for (const bike of match.bikes) {
    if (bike.team !== team) continue
    const count = bike.trail.count
    if (count < 2) continue
    const base = cursor
    const hx = Math.sin(bike.heading)
    const hz = Math.cos(bike.heading)
    const sampleX = scratchTrail(count)
    const sampleZ = scratchTrail(count + 8)
    const sampleTx = scratchTrail(count + 16)
    const sampleTz = scratchTrail(count + 24)
    const sampleAge = scratchTrail(count + 32)
    const sampleAlong = scratchTrail(count + 40)
    for (let i = 0; i < count; i += 1) {
      const p = trailPoint(bike.trail, i)
      const prev = trailPoint(bike.trail, Math.max(0, i - 1))
      const next = trailPoint(bike.trail, Math.min(count - 1, i + 1))
      let tx = next.x - prev.x
      let tz = next.z - prev.z
      if (i === count - 1) {
        tx = hx
        tz = hz
      } else if (i > 0 && i < count - 1) {
        const inX = p.x - prev.x
        const inZ = p.z - prev.z
        const outX = next.x - p.x
        const outZ = next.z - p.z
        const inLen = Math.hypot(inX, inZ) || 1
        const outLen = Math.hypot(outX, outZ) || 1
        const dot = (inX / inLen) * (outX / outLen) + (inZ / inLen) * (outZ / outLen)
        if (dot < 0.92) {
          tx = outX
          tz = outZ
        }
      }
      const len = Math.hypot(tx, tz) || 1
      tx /= len
      tz /= len
      const emit =
        i === count - 1
          ? emitterWorld(bike.x, bike.z, bike.heading, -bike.turnVisual * 0.22)
          : { x: p.x - tx * TRAIL_BACK, y: TRAIL_EMITTER_LOCAL.y, z: p.z - tz * TRAIL_BACK }
      sampleX[i] = emit.x
      sampleZ[i] = emit.z
      sampleTx[i] = tx
      sampleTz[i] = tz
      sampleAge[i] = 1 - Math.min(1, (match.time - p.t) / TRAIL_TTL)
    }
    sampleAlong[count - 1] = Math.hypot(sampleX[count - 1] - bike.x, sampleZ[count - 1] - bike.z)
    for (let i = count - 2; i >= 0; i -= 1) {
      sampleAlong[i] =
        sampleAlong[i + 1] + Math.hypot(sampleX[i] - sampleX[i + 1], sampleZ[i] - sampleZ[i + 1])
    }
    for (let i = 0; i < count; i += 1) {
      const x = sampleX[i]
      const z = sampleZ[i]
      const tx = sampleTx[i]
      const tz = sampleTz[i]
      const nx = -tz
      const nz = tx
      const a = sampleAge[i]
      const i0 = cursor * TRAIL_VERTS
      const crest = trailCrestHeight(sampleAlong[i])
      const y0 = TRAIL_RIBBON_BOTTOM
      const y1 = crest
      const lx = x - nx * TRAIL_HALF_WIDTH
      const lz = z - nz * TRAIL_HALF_WIDTH
      const rx = x + nx * TRAIL_HALF_WIDTH
      const rz = z + nz * TRAIL_HALF_WIDTH
      pos.setXYZ(i0, lx, y0, lz)
      pos.setXYZ(i0 + 1, rx, y0, rz)
      pos.setXYZ(i0 + 2, lx, y1, lz)
      pos.setXYZ(i0 + 3, rx, y1, rz)
      lift.setX(i0, 0)
      lift.setX(i0 + 1, 0)
      lift.setX(i0 + 2, 1)
      lift.setX(i0 + 3, 1)
      age.setX(i0, a)
      age.setX(i0 + 1, a)
      age.setX(i0 + 2, a)
      age.setX(i0 + 3, a)
      nrm.setXYZ(i0, -nx, 0, -nz)
      nrm.setXYZ(i0 + 1, nx, 0, nz)
      nrm.setXYZ(i0 + 2, -nx, 0, -nz)
      nrm.setXYZ(i0 + 3, nx, 0, nz)

      const hlx = x - nx * TRAIL_HALO_WIDTH
      const hlz = z - nz * TRAIL_HALO_WIDTH
      const hrx = x + nx * TRAIL_HALO_WIDTH
      const hrz = z + nz * TRAIL_HALO_WIDTH
      hpos.setXYZ(i0, hlx, 0.02, hlz)
      hpos.setXYZ(i0 + 1, hrx, 0.02, hrz)
      hpos.setXYZ(i0 + 2, hlx, 0.02, hlz)
      hpos.setXYZ(i0 + 3, hrx, 0.02, hrz)
      hside.setX(i0, -1)
      hside.setX(i0 + 1, 1)
      hside.setX(i0 + 2, -1)
      hside.setX(i0 + 3, 1)
      hage.setX(i0, a)
      hage.setX(i0 + 1, a)
      hage.setX(i0 + 2, a)
      hage.setX(i0 + 3, a)
      cursor += 1
    }
    for (let i = 0; i < count - 1; i += 1) {
      const a = (base + i) * TRAIL_VERTS
      const b = a + TRAIL_VERTS
      wallData[wallCursor++] = a
      wallData[wallCursor++] = a + 2
      wallData[wallCursor++] = b
      wallData[wallCursor++] = a + 2
      wallData[wallCursor++] = b + 2
      wallData[wallCursor++] = b
      wallData[wallCursor++] = a + 1
      wallData[wallCursor++] = b + 1
      wallData[wallCursor++] = a + 3
      wallData[wallCursor++] = a + 3
      wallData[wallCursor++] = b + 1
      wallData[wallCursor++] = b + 3
      wallData[wallCursor++] = a + 2
      wallData[wallCursor++] = a + 3
      wallData[wallCursor++] = b + 2
      wallData[wallCursor++] = a + 3
      wallData[wallCursor++] = b + 3
      wallData[wallCursor++] = b + 2
      haloData[haloCursor++] = a
      haloData[haloCursor++] = a + 1
      haloData[haloCursor++] = b
      haloData[haloCursor++] = a + 1
      haloData[haloCursor++] = b + 1
      haloData[haloCursor++] = b
    }
  }

  pos.needsUpdate = true
  lift.needsUpdate = true
  age.needsUpdate = true
  nrm.needsUpdate = true
  hpos.needsUpdate = true
  hside.needsUpdate = true
  hage.needsUpdate = true
  wallIndex.needsUpdate = true
  haloIndex.needsUpdate = true
  wall.setDrawRange(0, wallCursor)
  halo.setDrawRange(0, haloCursor)
}

const trailScratch: Float32Array[] = []
function scratchTrail(slot: number): Float32Array {
  const index = slot % 48
  const existing = trailScratch[index]
  if (existing && existing.length >= TRAIL_CAPACITY) return existing
  const next = new Float32Array(TRAIL_CAPACITY)
  trailScratch[index] = next
  return next
}

function trailMaterial(color: string) {
  return new THREE.ShaderMaterial({
    vertexShader: trailVertex,
    fragmentShader: trailFragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uBoost: { value: 0 },
      uMirror: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  })
}

function haloMaterial(color: string) {
  return new THREE.ShaderMaterial({
    vertexShader: haloVertex,
    fragmentShader: haloFragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uMirror: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
}

function Trails({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const { gl } = useThree()
  const drawSize = useMemo(() => new THREE.Vector2(), [])
  const bleu = useMemo(() => makeTrailGeometry(), [])
  const rouge = useMemo(() => makeTrailGeometry(), [])
  const bleuHalo = useMemo(() => makeHaloGeometry(), [])
  const rougeHalo = useMemo(() => makeHaloGeometry(), [])
  const bleuMat = useMemo(() => trailMaterial(TEAM_COLOR.bleu), [])
  const rougeMat = useMemo(() => trailMaterial(TEAM_COLOR.rouge), [])
  const bleuHaloMat = useMemo(() => haloMaterial(TEAM_COLOR.bleu), [])
  const rougeHaloMat = useMemo(() => haloMaterial(TEAM_COLOR.rouge), [])
  bleuMat.onBeforeRender = () => {
    bleuMat.uniforms.uMirror.value = reflectPass.current ? 1 : 0
  }
  rougeMat.onBeforeRender = () => {
    rougeMat.uniforms.uMirror.value = reflectPass.current ? 1 : 0
  }
  bleuHaloMat.onBeforeRender = () => {
    bleuHaloMat.uniforms.uMirror.value = reflectPass.current ? 1 : 0
  }
  rougeHaloMat.onBeforeRender = () => {
    rougeHaloMat.uniforms.uMirror.value = reflectPass.current ? 1 : 0
  }
  useFrame(() => {
    const match = matchRef.current
    fillTeamTrail(match, 'bleu', bleu, bleuHalo)
    fillTeamTrail(match, 'rouge', rouge, rougeHalo)
    gl.getDrawingBufferSize(drawSize)
    bleuMat.uniforms.uResolution.value.copy(drawSize)
    rougeMat.uniforms.uResolution.value.copy(drawSize)
    bleuHaloMat.uniforms.uResolution.value.copy(drawSize)
    rougeHaloMat.uniforms.uResolution.value.copy(drawSize)
    bleuMat.uniforms.uBoost.value = match.bikes.some((b) => b.team === 'bleu' && b.boostActive) ? 1 : 0
    rougeMat.uniforms.uBoost.value = match.bikes.some((b) => b.team === 'rouge' && b.boostActive) ? 1 : 0
  })

  return (
    <group>
      <mesh geometry={bleuHalo} material={bleuHaloMat} frustumCulled={false} renderOrder={1} />
      <mesh geometry={rougeHalo} material={rougeHaloMat} frustumCulled={false} renderOrder={1} />
      <mesh geometry={bleu} material={bleuMat} frustumCulled={false} renderOrder={2} />
      <mesh geometry={rouge} material={rougeMat} frustumCulled={false} renderOrder={2} />
    </group>
  )
}

function makeEnvTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const sky = ctx.createLinearGradient(0, 0, 0, 256)
  sky.addColorStop(0, '#102028')
  sky.addColorStop(0.38, '#070b10')
  sky.addColorStop(1, '#010203')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 512, 256)
  ctx.fillStyle = 'rgba(245, 252, 255, 1)'
  ctx.fillRect(20, 8, 220, 14)
  ctx.fillStyle = 'rgba(255, 214, 160, 0.95)'
  ctx.fillRect(280, 16, 180, 10)
  ctx.fillStyle = 'rgba(255, 255, 255, 1)'
  ctx.fillRect(90, 0, 140, 8)
  ctx.fillStyle = 'rgba(120, 220, 240, 0.75)'
  ctx.fillRect(0, 78, 512, 8)
  ctx.fillStyle = 'rgba(230, 248, 255, 0.9)'
  ctx.fillRect(36, 32, 80, 7)
  ctx.fillStyle = 'rgba(180, 230, 245, 0.7)'
  ctx.fillRect(360, 40, 90, 6)
  const texture = new THREE.CanvasTexture(canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.needsUpdate = true
  return texture
}

function BikeModel({
  bike,
  geos,
  env,
}: {
  bike: MatchState['bikes'][number]
  geos: ReturnType<typeof createObsidianBike>
  env: THREE.Texture | null
}) {
  const group = useRef<THREE.Group>(null)
  const color = TEAM_COLOR[bike.team]
  useFrame(() => {
    if (!group.current) return
    group.current.visible = bike.alive
    group.current.position.set(bike.x, 0, bike.z)
    group.current.rotation.set(0, bike.heading, -bike.turnVisual * 0.16)
  })
  return (
    <group ref={group} scale={BIKE_SCALE}>
      <mesh geometry={geos.body} frustumCulled={false}>
        <meshPhysicalMaterial
          color="#070b10"
          roughness={0.08}
          metalness={0.92}
          clearcoat={1}
          clearcoatRoughness={0.03}
          envMap={env ?? undefined}
          envMapIntensity={2.4}
        />
      </mesh>
      <mesh geometry={geos.accents}>
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {[REAR_WHEEL_Z, FRONT_WHEEL_Z].map((z) => (
        <group key={z} position={[0, WHEEL_RADIUS, z]}>
          <mesh geometry={geos.wheel}>
            <meshStandardMaterial
              color="#121820"
              roughness={0.42}
              metalness={0.35}
              envMap={env ?? undefined}
              envMapIntensity={0.55}
            />
          </mesh>
          <mesh geometry={geos.rings} frustumCulled={false}>
            <meshBasicMaterial color={color} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function BikeFleet({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const { gl } = useThree()
  const geos = useMemo(() => createObsidianBike(), [])
  const env = useMemo(() => {
    const raw = makeEnvTexture()
    if (!raw) return null
    const pmrem = new THREE.PMREMGenerator(gl)
    const target = pmrem.fromEquirectangular(raw)
    pmrem.dispose()
    raw.dispose()
    return target.texture
  }, [gl])
  const bikes = matchRef.current.bikes
  return (
    <group>
      {bikes.map((bike) => (
        <BikeModel key={bike.id} bike={bike} geos={geos} env={env} />
      ))}
    </group>
  )
}

function Pickups({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const eclair = useRef<THREE.InstancedMesh>(null)
  const anneau = useRef<THREE.InstancedMesh>(null)
  const eclairMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#7af0ff', transparent: true, opacity: 0.9, toneMapped: false }),
    [],
  )
  const anneauMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffb15a', transparent: true, opacity: 0.9, toneMapped: false }),
    [],
  )

  useFrame(({ clock }) => {
    const match = matchRef.current
    if (!eclair.current || !anneau.current) return
    for (let i = 0; i < 4; i += 1) {
      const p = match.pickups[i]
      const bob = 0.18 + Math.sin(clock.elapsedTime * 2.4 + i) * 0.04
      dummy.rotation.set(-Math.PI / 2, 0, clock.elapsedTime * 0.8)
      if (p?.alive && p.kind === 'eclair') {
        dummy.position.set(p.x, bob, p.z)
        dummy.scale.setScalar(1)
      } else {
        dummy.position.set(0, -20, 0)
        dummy.scale.setScalar(0.0001)
      }
      dummy.updateMatrix()
      eclair.current.setMatrixAt(i, dummy.matrix)
      if (p?.alive && p.kind === 'anneau') {
        dummy.position.set(p.x, bob, p.z)
        dummy.scale.setScalar(1)
      } else {
        dummy.position.set(0, -20, 0)
        dummy.scale.setScalar(0.0001)
      }
      dummy.updateMatrix()
      anneau.current.setMatrixAt(i, dummy.matrix)
    }
    eclair.current.instanceMatrix.needsUpdate = true
    anneau.current.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={eclair} args={[new THREE.TorusGeometry(0.55, 0.045, 8, 20), eclairMat, 4]} frustumCulled={false} />
      <instancedMesh ref={anneau} args={[new THREE.TorusGeometry(0.62, 0.05, 8, 6), anneauMat, 4]} frustumCulled={false} />
    </group>
  )
}

function Sparks({
  burstRef,
}: {
  burstRef: React.MutableRefObject<{ x: number; z: number; t: number } | null>
}) {
  const points = useRef<THREE.Points>(null)
  const positions = useMemo(() => new Float32Array(48 * 3), [])
  const velocities = useMemo(() => new Float32Array(48 * 3), [])
  useFrame((_, dt) => {
    const burst = burstRef.current
    const geo = points.current?.geometry
    if (!geo) return
    if (burst && burst.t > 0.45) {
      for (let i = 0; i < 48; i += 1) {
        positions[i * 3] = burst.x
        positions[i * 3 + 1] = 0.6
        positions[i * 3 + 2] = burst.z
        velocities[i * 3] = (Math.random() - 0.5) * 10
        velocities[i * 3 + 1] = 2 + Math.random() * 6
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 10
      }
      burst.t = 0.45
    }
    if (burst) {
      burst.t -= dt
      for (let i = 0; i < 48; i += 1) {
        positions[i * 3] += velocities[i * 3] * dt
        positions[i * 3 + 1] += velocities[i * 3 + 1] * dt
        positions[i * 3 + 2] += velocities[i * 3 + 2] * dt
        velocities[i * 3 + 1] -= 12 * dt
      }
      geo.attributes.position.needsUpdate = true
      if (points.current) points.current.visible = burst.t > 0
    }
  })
  return (
    <points ref={points} visible={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#9ef6ff" size={0.18} transparent opacity={0.9} depthWrite={false} />
    </points>
  )
}

function ChaseCamera({
  matchRef,
  mode,
  shakeRef,
}: {
  matchRef: React.MutableRefObject<MatchState>
  mode: 'menu' | 'match'
  shakeRef: React.MutableRefObject<number>
}) {
  const { camera } = useThree()
  const pos = useRef(new THREE.Vector3(0, 8, 22))
  const look = useRef(new THREE.Vector3(0, 1.4, 0))
  const lastMode = useRef(mode)
  const rim = useRef<THREE.PointLight>(null)
  useFrame(({ clock }, dt) => {
    const match = matchRef.current
    const player = match.bikes[0]
    if (lastMode.current !== mode) {
      lastMode.current = mode
      if (mode === 'match') {
        const fwd = headingForward(player.heading)
        pos.current.set(player.x - fwd.x * 8.6 + fwd.z * 1.85, 3.15, player.z - fwd.z * 8.6 - fwd.x * 1.85)
        look.current.set(player.x + fwd.x * 5.8, 0.72, player.z + fwd.z * 5.8)
      }
    }
    if (mode === 'menu') {
      const t = clock.elapsedTime * 0.06
        const desired = new THREE.Vector3(-22 + Math.sin(t) * 2.4, 4.4, 11.5)
      pos.current.lerp(desired, 1 - Math.exp(-dt * 1.2))
      look.current.lerp(new THREE.Vector3(16, 2.2, 0), 0.06)
      camera.position.copy(pos.current)
      camera.lookAt(look.current)
      if (rim.current) rim.current.position.set(camera.position.x, camera.position.y + 1.4, camera.position.z)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 50
        camera.updateProjectionMatrix()
      }
      return
    }
    const fwd = headingForward(player.heading)
    const back = player.alive ? 8.6 : 10.6
    const height = player.alive ? 3.15 : 5.2
    const side = player.alive ? 1.85 : 0.6
    const desired = new THREE.Vector3(
      player.x - fwd.x * back + fwd.z * side,
      height,
      player.z - fwd.z * back - fwd.x * side,
    )
    pos.current.lerp(desired, 1 - Math.exp(-dt * 9))
    const target = new THREE.Vector3(player.x + fwd.x * 5.8, 0.72, player.z + fwd.z * 5.8)
    look.current.lerp(target, 1 - Math.exp(-dt * 10))
    const shake = shakeRef.current
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.28 : 0
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.16 : 0
    camera.position.set(pos.current.x + sx, pos.current.y + sy, pos.current.z)
    camera.lookAt(look.current)
    if (rim.current) rim.current.position.set(camera.position.x, camera.position.y + 1.05, camera.position.z)
    camera.rotateZ(-player.turnVisual * 0.07)
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = player.boostActive || player.dashTimer > 0 ? 58 : 50
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 8))
      camera.updateProjectionMatrix()
    }
    if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 2.4)
  })
  return <pointLight ref={rim} intensity={42} distance={22} decay={2} color="#f4fcff" />
}

export function Scene({
  matchRef,
  mode,
  playMode,
  shakeRef,
  burstRef,
}: {
  matchRef: React.MutableRefObject<MatchState>
  mode: 'menu' | 'match'
  playMode: 'match' | 'libre'
  shakeRef: React.MutableRefObject<number>
  burstRef: React.MutableRefObject<{ x: number; z: number; t: number } | null>
}) {
  return (
    <>
      <color attach="background" args={['#02060a']} />
      <fogExp2 attach="fog" args={['#030810', 0.011]} />
      <hemisphereLight args={['#6d93a4', '#04070b', 0.34]} />
      <ambientLight intensity={0.06} color="#1c3038" />
      <directionalLight position={[-10, 18, 8]} intensity={0.85} color="#e8f4ff" />
      <directionalLight position={[12, 7, -8]} intensity={0.28} color="#7ad4e4" />
      <directionalLight position={[0, 4.2, 12]} intensity={0.32} color="#f4fbff" />
      <directionalLight position={[0, 3.2, -16]} intensity={0.42} color="#d4f2ff" />
      <pointLight position={[0, 6.2, -28]} intensity={18} distance={46} color="#4ad4e8" />
      <pointLight position={[0, 6.2, 28]} intensity={14} distance={42} color="#3ab8cc" />
      <SkyDome />
      <Floor matchRef={matchRef} />
      {playMode === 'libre' ? <FreeArena /> : <Stadium />}
      <BikeFleet matchRef={matchRef} />
      <Trails matchRef={matchRef} />
      <Pickups matchRef={matchRef} />
      <Sparks burstRef={burstRef} />
      <ChaseCamera matchRef={matchRef} mode={mode} shakeRef={shakeRef} />
    </>
  )
}

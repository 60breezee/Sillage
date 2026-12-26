import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  TRAIL_CAPACITY,
  TRAIL_TTL,
  headingForward,
  trailPoint,
  type MatchState,
  type Team,
} from '../game'
import { createObsidianBike, FRONT_WHEEL_Z, REAR_WHEEL_Z, WHEEL_RADIUS } from './bikeGeometry'
import {
  TRAIL_BACK,
  TRAIL_EMITTER_LOCAL,
  TRAIL_HALF_WIDTH,
  TRAIL_RIBBON_BOTTOM,
  emitterWorld,
  trailCrestHeight,
} from './layout'
import {
  floorFragment,
  floorVertex,
  reflectFragment,
  reflectVertex,
  skyFragment,
  skyVertex,
  trailFragment,
  trailVertex,
} from './shaders'
import { buildStadiumLines, createStadiumShell } from './stadium'

const TEAM_COLOR: Record<Team, string> = {
  bleu: '#2ee9ff',
  rouge: '#ff8a22',
}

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

function Floor() {
  const mesh = useRef<THREE.Mesh>(null)
  const { gl, scene, camera, size } = useThree()
  const target = useMemo(
    () =>
      new THREE.WebGLRenderTarget(1024, 512, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      }),
    [],
  )
  const reflectCam = useMemo(() => new THREE.PerspectiveCamera(), [])
  const texMatrix = useMemo(() => new THREE.Matrix4(), [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: floorVertex,
        fragmentShader: floorFragment,
        uniforms: {
          uReflect: { value: target.texture },
          uTexMatrix: { value: texMatrix },
        },
      }),
    [target, texMatrix],
  )

  useFrame(() => {
    if (!mesh.current || !(camera instanceof THREE.PerspectiveCamera)) return
    const reflectorPosition = new THREE.Vector3(0, 0.01, 0)
    const normal = new THREE.Vector3(0, 1, 0)
    const view = new THREE.Vector3().subVectors(reflectorPosition, camera.position)
    if (view.dot(normal) > 0) return

    view.reflect(normal).negate()
    view.add(reflectorPosition)
    reflectCam.position.copy(view)

    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position)
    const targetVec = reflectorPosition.clone().sub(look).reflect(normal).negate().add(reflectorPosition)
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
    gl.setRenderTarget(target)
    gl.render(scene, reflectCam)
    gl.setRenderTarget(previous)
    mesh.current.visible = true
  })

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={[ARENA_HALF_W * 2, ARENA_HALF_D * 2]} />
    </mesh>
  )
}

function Stadium() {
  const shell = useMemo(() => createStadiumShell(), [])
  const lines = useMemo(() => buildStadiumLines(), [])
  const lineMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#3ad7f0',
        transparent: true,
        opacity: 0.22,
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
  geo.setIndex([])
  return geo
}

function fillTeamTrail(
  match: MatchState,
  team: Team,
  wall: THREE.BufferGeometry,
  reflect: THREE.BufferGeometry,
) {
  const pos = wall.getAttribute('position') as THREE.BufferAttribute
  const lift = wall.getAttribute('aLift') as THREE.BufferAttribute
  const age = wall.getAttribute('aAge') as THREE.BufferAttribute
  const nrm = wall.getAttribute('normal') as THREE.BufferAttribute
  const rPos = reflect.getAttribute('position') as THREE.BufferAttribute
  const rLift = reflect.getAttribute('aLift') as THREE.BufferAttribute
  const rAge = reflect.getAttribute('aAge') as THREE.BufferAttribute
  const indices: number[] = []
  const rIndices: number[] = []
  let cursor = 0

  for (const bike of match.bikes) {
    if (bike.team !== team) continue
    const count = bike.trail.count
    if (count < 2) continue
    const base = cursor
    const hx = Math.sin(bike.heading)
    const hz = Math.cos(bike.heading)
    const sampleX = new Float32Array(count)
    const sampleZ = new Float32Array(count)
    const sampleTx = new Float32Array(count)
    const sampleTz = new Float32Array(count)
    const sampleAge = new Float32Array(count)
    const sampleAlong = new Float32Array(count)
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
      nrm.setXYZ(i0 + 2, 0, 1, 0)
      nrm.setXYZ(i0 + 3, 0, 1, 0)

      const glow = 0.34
      rPos.setXYZ(i0, x - nx * glow, 0.03, z - nz * glow)
      rPos.setXYZ(i0 + 1, x + nx * glow, 0.03, z + nz * glow)
      rPos.setXYZ(i0 + 2, x - nx * glow * 0.18, 0.03, z - nz * glow * 0.18)
      rPos.setXYZ(i0 + 3, x + nx * glow * 0.18, 0.03, z + nz * glow * 0.18)
      rLift.setX(i0, 0)
      rLift.setX(i0 + 1, 0)
      rLift.setX(i0 + 2, 1)
      rLift.setX(i0 + 3, 1)
      rAge.setX(i0, a)
      rAge.setX(i0 + 1, a)
      rAge.setX(i0 + 2, a)
      rAge.setX(i0 + 3, a)
      cursor += 1
    }
    for (let i = 0; i < count - 1; i += 1) {
      const a = (base + i) * TRAIL_VERTS
      const b = a + TRAIL_VERTS
      indices.push(a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2)
      rIndices.push(a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3)
    }
    const head = (base + count - 1) * TRAIL_VERTS
    indices.push(head, head + 1, head + 2, head + 1, head + 3, head + 2)
  }

  pos.needsUpdate = true
  lift.needsUpdate = true
  age.needsUpdate = true
  nrm.needsUpdate = true
  rPos.needsUpdate = true
  rLift.needsUpdate = true
  rAge.needsUpdate = true
  wall.setIndex(indices)
  wall.setDrawRange(0, indices.length)
  reflect.setIndex(rIndices)
  reflect.setDrawRange(0, rIndices.length)
}

function Trails({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const bleu = useMemo(() => makeTrailGeometry(), [])
  const rouge = useMemo(() => makeTrailGeometry(), [])
  const bleuGlow = useMemo(() => makeTrailGeometry(), [])
  const rougeGlow = useMemo(() => makeTrailGeometry(), [])
  const bleuMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        uniforms: { uColor: { value: new THREE.Color(TEAM_COLOR.bleu) }, uBoost: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      }),
    [],
  )
  const rougeMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        uniforms: { uColor: { value: new THREE.Color(TEAM_COLOR.rouge) }, uBoost: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      }),
    [],
  )
  const bleuReflect = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: reflectVertex,
        fragmentShader: reflectFragment,
        uniforms: { uColor: { value: new THREE.Color(TEAM_COLOR.bleu) } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  const rougeReflect = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: reflectVertex,
        fragmentShader: reflectFragment,
        uniforms: { uColor: { value: new THREE.Color(TEAM_COLOR.rouge) } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  useFrame(() => {
    const match = matchRef.current
    fillTeamTrail(match, 'bleu', bleu, bleuGlow)
    fillTeamTrail(match, 'rouge', rouge, rougeGlow)
    bleuMat.uniforms.uBoost.value = match.bikes.some((b) => b.team === 'bleu' && b.boostActive) ? 1 : 0
    rougeMat.uniforms.uBoost.value = match.bikes.some((b) => b.team === 'rouge' && b.boostActive) ? 1 : 0
  })

  return (
    <group>
      <mesh geometry={bleuGlow} material={bleuReflect} frustumCulled={false} renderOrder={1} />
      <mesh geometry={rougeGlow} material={rougeReflect} frustumCulled={false} renderOrder={1} />
      <mesh geometry={bleu} material={bleuMat} frustumCulled={false} renderOrder={2} />
      <mesh geometry={rouge} material={rougeMat} frustumCulled={false} renderOrder={2} />
    </group>
  )
}

function makeHaloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
  gradient.addColorStop(0.28, 'rgba(255,255,255,0.32)')
  gradient.addColorStop(0.62, 'rgba(255,255,255,0.08)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function makeEnvTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const sky = ctx.createLinearGradient(0, 0, 0, 128)
  sky.addColorStop(0, '#163040')
  sky.addColorStop(0.42, '#0a1218')
  sky.addColorStop(1, '#030507')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 256, 128)
  ctx.fillStyle = 'rgba(90, 220, 245, 0.55)'
  ctx.fillRect(28, 18, 70, 6)
  ctx.fillStyle = 'rgba(255, 170, 70, 0.28)'
  ctx.fillRect(150, 36, 54, 5)
  ctx.fillStyle = 'rgba(230, 245, 255, 0.4)'
  ctx.fillRect(90, 8, 36, 4)
  const texture = new THREE.CanvasTexture(canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.needsUpdate = true
  return texture
}

function BikeModel({
  bike,
  geos,
  halo,
  env,
}: {
  bike: MatchState['bikes'][number]
  geos: ReturnType<typeof createObsidianBike>
  halo: THREE.Texture | null
  env: THREE.Texture | null
}) {
  const group = useRef<THREE.Group>(null)
  const color = TEAM_COLOR[bike.team]
  useFrame(() => {
    if (!group.current) return
    group.current.visible = bike.alive
    group.current.position.set(bike.x, 0, bike.z)
    group.current.rotation.set(0, bike.heading, -bike.turnVisual * 0.18)
  })
  return (
    <group ref={group} scale={1.55}>
      <mesh geometry={geos.body} castShadow={false} frustumCulled={false}>
        <meshPhysicalMaterial
          color="#243140"
          roughness={0.12}
          metalness={0.88}
          clearcoat={1}
          clearcoatRoughness={0.05}
          envMap={env ?? undefined}
          envMapIntensity={1.15}
        />
      </mesh>
      <mesh geometry={geos.rider}>
        <meshStandardMaterial color="#0a0d11" roughness={0.34} metalness={0.35} envMap={env ?? undefined} envMapIntensity={0.4} />
      </mesh>
      <mesh geometry={geos.accents}>
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {[REAR_WHEEL_Z, FRONT_WHEEL_Z].map((z) => (
        <group key={z} position={[0, WHEEL_RADIUS, z]}>
          <mesh geometry={geos.wheel}>
            <meshStandardMaterial color="#10161d" roughness={0.24} metalness={0.62} envMap={env ?? undefined} envMapIntensity={0.7} />
          </mesh>
          <mesh geometry={geos.rings} frustumCulled={false}>
            <meshBasicMaterial color={color} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -WHEEL_RADIUS + 0.025, 0]}>
            <planeGeometry args={[1.7, 1.7]} />
            <meshBasicMaterial
              map={halo ?? undefined}
              color={color}
              transparent
              opacity={0.55}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function BikeFleet({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const geos = useMemo(() => createObsidianBike(), [])
  const halo = useMemo(() => makeHaloTexture(), [])
  const env = useMemo(() => makeEnvTexture(), [])
  const bikes = matchRef.current.bikes
  return (
    <group>
      {bikes.map((bike) => (
        <BikeModel key={bike.id} bike={bike} geos={geos} halo={halo} env={env} />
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
  const pos = useRef(new THREE.Vector3(0, 12, 24))
  const look = useRef(new THREE.Vector3(0, 1.2, 0))
  const lastMode = useRef(mode)
  useFrame(({ clock }, dt) => {
    const match = matchRef.current
    const player = match.bikes[0]
    if (lastMode.current !== mode) {
      lastMode.current = mode
      if (mode === 'match') {
        const fwd = headingForward(player.heading)
        pos.current.set(player.x - fwd.x * 6.9 + fwd.z * 1.45, 3.55, player.z - fwd.z * 6.9 - fwd.x * 1.45)
        look.current.set(player.x + fwd.x * 5.2, 0.95, player.z + fwd.z * 5.2)
      }
    }
    if (mode === 'menu') {
      const t = clock.elapsedTime * 0.08
      const desired = new THREE.Vector3(Math.sin(t) * 10, 5.4, 18)
      pos.current.lerp(desired, 1 - Math.exp(-dt * 1.4))
      look.current.lerp(new THREE.Vector3(8, 2.2, 0), 0.08)
      camera.position.copy(pos.current)
      camera.lookAt(look.current)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 48
        camera.updateProjectionMatrix()
      }
      return
    }
    const fwd = headingForward(player.heading)
    const back = player.alive ? 6.9 : 9.4
    const height = player.alive ? 3.55 : 5.6
    const side = player.alive ? 1.45 : 0.5
    const desired = new THREE.Vector3(
      player.x - fwd.x * back + fwd.z * side,
      height,
      player.z - fwd.z * back - fwd.x * side,
    )
    pos.current.lerp(desired, 1 - Math.exp(-dt * 10))
    const target = new THREE.Vector3(player.x + fwd.x * 5.2, 0.95, player.z + fwd.z * 5.2)
    look.current.lerp(target, 1 - Math.exp(-dt * 11))
    const shake = shakeRef.current
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.28 : 0
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.16 : 0
    camera.position.set(pos.current.x + sx, pos.current.y + sy, pos.current.z)
    camera.lookAt(look.current)
    camera.rotateZ(-player.turnVisual * 0.08)
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = player.boostActive || player.dashTimer > 0 ? 56 : 48
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 8))
      camera.updateProjectionMatrix()
    }
    if (shakeRef.current > 0) shakeRef.current = Math.max(0, shakeRef.current - dt * 2.4)
  })
  return null
}

export function Scene({
  matchRef,
  mode,
  shakeRef,
  burstRef,
}: {
  matchRef: React.MutableRefObject<MatchState>
  mode: 'menu' | 'match'
  shakeRef: React.MutableRefObject<number>
  burstRef: React.MutableRefObject<{ x: number; z: number; t: number } | null>
}) {
  return (
    <>
      <color attach="background" args={['#02060a']} />
      <fog attach="fog" args={['#02060a', 62, 150]} />
      <hemisphereLight args={['#8eb8c8', '#04070a', 0.55]} />
      <ambientLight intensity={0.22} color="#7aa0b0" />
      <directionalLight position={[-10, 18, 6]} intensity={1.55} color="#e7f6ff" />
      <directionalLight position={[8, 7, -12]} intensity={0.55} color="#7ad7ea" />
      <directionalLight position={[0, 4, 10]} intensity={0.35} color="#d7f4ff" />
      <pointLight position={[0, 6, 0]} intensity={18} distance={90} color="#6aa8b8" />
      <SkyDome />
      <Floor />
      <Stadium />
      <BikeFleet matchRef={matchRef} />
      <Trails matchRef={matchRef} />
      <Pickups matchRef={matchRef} />
      <Sparks burstRef={burstRef} />
      <ChaseCamera matchRef={matchRef} mode={mode} shakeRef={shakeRef} />
    </>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import {
  BASE_SPEED,
  TRAIL_CAPACITY,
  TRAIL_TTL,
  headingForward,
  trailPoint,
  type MatchState,
  type Team,
} from '../game'
import type { ControlState } from '../input/controls'
import {
  BIKE_SCALE,
  FRONT_WHEEL_Z,
  REAR_WHEEL_Z,
  WHEEL_RADIUS,
  createDaylightBike,
} from './bikeGeometry'
import { cloneBikeForTeam, loadBikeSilhouette } from './bikeLoader'
import {
  TRAIL_BACK,
  TRAIL_EMITTER_LOCAL,
  TRAIL_HALF_WIDTH,
  TRAIL_RIBBON_BOTTOM,
  emitterWorld,
  trailCrestHeight,
} from './layout'
import { skyFragment, skyVertex, trailFragment, trailVertex } from './shaders'
import { createFreePlatform } from './freePlatform'
import { createStadiumShell } from './stadium'

const TEAM_COLOR: Record<Team, string> = {
  bleu: '#146CFF',
  rouge: '#FF3B1F',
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
      <sphereGeometry args={[280, 20, 12]} />
    </mesh>
  )
}

function makeFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#e6e3dc'
    ctx.fillRect(0, 0, 512, 512)
    ctx.strokeStyle = '#b7c0c8'
    ctx.lineWidth = 2
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath()
      ctx.moveTo(i + 0.5, 0)
      ctx.lineTo(i + 0.5, 512)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i + 0.5)
      ctx.lineTo(512, i + 0.5)
      ctx.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function Floor({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const mesh = useRef<THREE.Mesh>(null)
  const texture = useMemo(() => makeFloorTexture(), [])
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: texture,
        color: '#e6e3dc',
        roughness: 0.85,
        metalness: 0.02,
      }),
    [texture],
  )

  useFrame(() => {
    if (!mesh.current) return
    const halfW = matchRef.current.halfW
    const halfD = matchRef.current.halfD
    mesh.current.scale.set(halfW / 46, halfD / 34, 1)
    texture.repeat.set((halfW * 2) / 1.55, (halfD * 2) / 1.55)
  })

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} material={material} receiveShadow>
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
  return <primitive object={shell} />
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

function fillTeamTrail(match: MatchState, team: Team, wall: THREE.BufferGeometry) {
  const pos = wall.getAttribute('position') as THREE.BufferAttribute
  const lift = wall.getAttribute('aLift') as THREE.BufferAttribute
  const age = wall.getAttribute('aAge') as THREE.BufferAttribute
  const nrm = wall.getAttribute('normal') as THREE.BufferAttribute
  const wallIndex = wall.getIndex() as THREE.BufferAttribute
  const wallData = wallIndex.array as Uint32Array
  let wallCursor = 0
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
      const lx = x - nx * TRAIL_HALF_WIDTH
      const lz = z - nz * TRAIL_HALF_WIDTH
      const rx = x + nx * TRAIL_HALF_WIDTH
      const rz = z + nz * TRAIL_HALF_WIDTH
      pos.setXYZ(i0, lx, TRAIL_RIBBON_BOTTOM, lz)
      pos.setXYZ(i0 + 1, rx, TRAIL_RIBBON_BOTTOM, rz)
      pos.setXYZ(i0 + 2, lx, crest, lz)
      pos.setXYZ(i0 + 3, rx, crest, rz)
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
    }
  }

  pos.needsUpdate = true
  lift.needsUpdate = true
  age.needsUpdate = true
  nrm.needsUpdate = true
  wallIndex.needsUpdate = true
  wall.setDrawRange(0, wallCursor)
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
    },
    side: THREE.DoubleSide,
    toneMapped: true,
  })
}

function Trails({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const bleu = useMemo(() => makeTrailGeometry(), [])
  const rouge = useMemo(() => makeTrailGeometry(), [])
  const bleuMat = useMemo(() => trailMaterial(TEAM_COLOR.bleu), [])
  const rougeMat = useMemo(() => trailMaterial(TEAM_COLOR.rouge), [])
  useFrame(() => {
    const match = matchRef.current
    fillTeamTrail(match, 'bleu', bleu)
    fillTeamTrail(match, 'rouge', rouge)
    bleuMat.uniforms.uBoost.value = match.bikes.some((b) => b.team === 'bleu' && b.boostActive) ? 1 : 0
    rougeMat.uniforms.uBoost.value = match.bikes.some((b) => b.team === 'rouge' && b.boostActive) ? 1 : 0
  })
  return (
    <group>
      <mesh geometry={bleu} material={bleuMat} frustumCulled={false} castShadow />
      <mesh geometry={rouge} material={rougeMat} frustumCulled={false} castShadow />
    </group>
  )
}

function BikeModel({
  bike,
  geos,
  glb,
}: {
  bike: MatchState['bikes'][number]
  geos: ReturnType<typeof createDaylightBike>
  glb: THREE.Group | null
}) {
  const group = useRef<THREE.Group>(null)
  const color = TEAM_COLOR[bike.team]
  const model = useMemo(() => (glb ? cloneBikeForTeam(glb, bike.team) : null), [glb, bike.team])
  useFrame(() => {
    if (!group.current) return
    group.current.visible = bike.alive
    group.current.position.set(bike.x, 0, bike.z)
    group.current.rotation.set(0, bike.heading, -bike.turnVisual * 0.38)
  })
  if (model) {
    return (
      <group ref={group} scale={BIKE_SCALE}>
        <primitive object={model} />
      </group>
    )
  }
  return (
    <group ref={group} scale={BIKE_SCALE}>
      <mesh geometry={geos.body} castShadow receiveShadow>
        <meshStandardMaterial color="#f7f4ee" roughness={0.38} metalness={0.12} />
      </mesh>
      <mesh geometry={geos.rider} castShadow>
        <meshStandardMaterial color="#f3efe8" roughness={0.48} metalness={0.06} />
      </mesh>
      <mesh geometry={geos.stripe}>
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.1} />
      </mesh>
      {[REAR_WHEEL_Z, FRONT_WHEEL_Z].map((z) => (
        <mesh key={z} geometry={geos.wheel} position={[0, WHEEL_RADIUS, z]} castShadow>
          <meshStandardMaterial color="#1c2128" roughness={0.62} metalness={0.18} />
        </mesh>
      ))}
    </group>
  )
}

function BikeFleet({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const geos = useMemo(() => createDaylightBike(), [])
  const [glb, setGlb] = useState<THREE.Group | null>(null)
  const bikes = matchRef.current.bikes
  useEffect(() => {
    let live = true
    loadBikeSilhouette('sport').then((loaded) => {
      if (live && loaded) setGlb(loaded)
    })
    return () => {
      live = false
    }
  }, [])
  return (
    <group>
      {bikes.map((bike) => (
        <BikeModel key={bike.id} bike={bike} geos={geos} glb={glb} />
      ))}
    </group>
  )
}

function Pickups({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const eclair = useRef<THREE.InstancedMesh>(null)
  const anneau = useRef<THREE.InstancedMesh>(null)
  const eclairMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#146cff', roughness: 0.35, metalness: 0.15 }),
    [],
  )
  const anneauMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#ff3b1f', roughness: 0.35, metalness: 0.15 }),
    [],
  )

  useFrame(({ clock }) => {
    const match = matchRef.current
    if (!eclair.current || !anneau.current) return
    for (let i = 0; i < 4; i += 1) {
      const p = match.pickups[i]
      const bob = 0.55 + Math.sin(clock.elapsedTime * 2.4 + i) * 0.08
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
      <instancedMesh ref={eclair} args={[new THREE.TorusGeometry(0.55, 0.07, 8, 20), eclairMat, 4]} frustumCulled={false} />
      <instancedMesh ref={anneau} args={[new THREE.TorusGeometry(0.62, 0.08, 8, 6), anneauMat, 4]} frustumCulled={false} />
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
      <pointsMaterial color="#146cff" size={0.16} transparent opacity={0.85} depthWrite={false} />
    </points>
  )
}

function ChaseCamera({
  matchRef,
  mode,
  controlsRef,
}: {
  matchRef: React.MutableRefObject<MatchState>
  mode: 'menu' | 'match'
  controlsRef: React.MutableRefObject<ControlState>
}) {
  const { camera } = useThree()
  const pos = useRef(new THREE.Vector3(0, 8, 22))
  const look = useRef(new THREE.Vector3(0, 1.4, 0))
  const lastMode = useRef(mode)
  useFrame(({ clock }, dt) => {
    const match = matchRef.current
    const player = match.bikes[0]
    if (mode === 'menu') {
      const t = clock.elapsedTime * 0.05
      const desired = new THREE.Vector3(-18 + Math.sin(t) * 2, 8.5, 16)
      pos.current.lerp(desired, 1 - Math.exp(-dt * 1.1))
      look.current.lerp(new THREE.Vector3(8, 1.6, 0), 0.05)
      camera.position.copy(pos.current)
      camera.lookAt(look.current)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 58
        camera.updateProjectionMatrix()
      }
      return
    }
    if (lastMode.current !== mode) {
      lastMode.current = mode
      const fwd = headingForward(player.heading)
      pos.current.set(player.x - fwd.x * 12, 7.2, player.z - fwd.z * 12)
      look.current.set(player.x + fwd.x * 14, 1.1, player.z + fwd.z * 14)
    }
    const controls = controlsRef.current
    const glance = controls.lookLeft ? -0.9 : controls.lookRight ? 0.9 : 0
    const viewHeading = player.heading + glance
    const fwd = headingForward(viewHeading)
    const speedT = Math.max(0, Math.min(1, (player.speed - BASE_SPEED) / 10))
    const back = (player.alive ? 12 : 13) + speedT * 1.1
    const height = (player.alive ? 7.2 : 8) + speedT * 0.55
    const desired = new THREE.Vector3(player.x - fwd.x * back, height, player.z - fwd.z * back)
    pos.current.lerp(desired, 1 - Math.exp(-dt * 8))
    const target = new THREE.Vector3(player.x + fwd.x * 14, 1.15, player.z + fwd.z * 14)
    look.current.lerp(target, 1 - Math.exp(-dt * 9))
    camera.position.copy(pos.current)
    camera.lookAt(look.current)
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = player.boostActive || player.dashTimer > 0 ? 67 : 62
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 7))
      camera.updateProjectionMatrix()
    }
  })
  return null
}

function Sun() {
  const light = useRef<THREE.DirectionalLight>(null)
  useEffect(() => {
    const sun = light.current
    if (!sun) return
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.near = 2
    sun.shadow.camera.far = 80
    sun.shadow.camera.left = -36
    sun.shadow.camera.right = 36
    sun.shadow.camera.top = 36
    sun.shadow.camera.bottom = -36
    sun.shadow.bias = -0.0008
    sun.shadow.radius = 3
  }, [])
  return <directionalLight ref={light} position={[18, 28, 12]} intensity={1.35} color="#fff6ea" />
}

export function Scene({
  matchRef,
  mode,
  playMode,
  burstRef,
  controlsRef,
}: {
  matchRef: React.MutableRefObject<MatchState>
  mode: 'menu' | 'match'
  playMode: 'match' | 'libre'
  burstRef: React.MutableRefObject<{ x: number; z: number; t: number } | null>
  controlsRef: React.MutableRefObject<ControlState>
}) {
  return (
    <>
      <color attach="background" args={['#eaf3fb']} />
      <hemisphereLight args={['#bfd9f2', '#e6e3dc', 0.72]} />
      <ambientLight intensity={0.16} color="#f4f7fb" />
      <Sun />
      <SkyDome />
      <Floor matchRef={matchRef} />
      {playMode === 'libre' ? <FreeArena /> : <Stadium />}
      <BikeFleet matchRef={matchRef} />
      <Trails matchRef={matchRef} />
      <Pickups matchRef={matchRef} />
      <Sparks burstRef={burstRef} />
      <ChaseCamera matchRef={matchRef} mode={mode} controlsRef={controlsRef} />
    </>
  )
}

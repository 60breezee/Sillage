import { useEffect, useMemo, useRef, useState } from 'react'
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
import {
  createInstancedPrims,
  createMaterialBatches,
  loadAssetKit,
  type AssetKit,
} from './kit'
import {
  TRAIL_BACK,
  TRAIL_EMITTER_LOCAL,
  TRAIL_HALF_WIDTH,
  TRAIL_RIBBON_BOTTOM,
  buildVillageLayout,
  emitterWorld,
  trailCrestHeight,
} from './layout'
import { skyFragment, skyVertex, trailFragment, trailVertex } from './shaders'

const TEAM_COLOR: Record<Team, string> = {
  bleu: '#1DA1FF',
  rouge: '#FF3B5C',
}

const LAYOUT = buildVillageLayout()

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
      <sphereGeometry args={[210, 24, 16]} />
    </mesh>
  )
}

function HdriEnvironment({ kit }: { kit: AssetKit }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const env = pmrem.fromEquirectangular(kit.hdri).texture
    scene.environment = env
    scene.environmentIntensity = 0.74
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
    }
  }, [gl, scene, kit])
  return null
}

function Ground({ kit }: { kit: AssetKit }) {
  const ice = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: kit.iceAlbedo,
        roughnessMap: kit.iceRoughness,
        normalMap: kit.iceNormal,
        roughness: 0.42,
        metalness: 0.04,
        envMapIntensity: 0.7,
      }),
    [kit],
  )
  const snow = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: kit.snowAlbedo,
        normalMap: kit.snowNormal,
        roughnessMap: kit.snowRoughness,
        roughness: 0.9,
        metalness: 0,
        envMapIntensity: 0.42,
      }),
    [kit],
  )
  const line = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d7e7f4' }), [])
  const w = ARENA_HALF_W
  const d = ARENA_HALF_D
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} material={snow}>
        <planeGeometry args={[300, 300]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ice}>
        <planeGeometry args={[w * 2, d * 2]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={line}>
        <ringGeometry args={[7.6, 7.85, 48]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.021, 0]} material={line}>
        <planeGeometry args={[0.12, d * 2 - 1.2]} />
      </mesh>
    </group>
  )
}

function InstancedGroup({ meshes }: { meshes: THREE.InstancedMesh[] }) {
  return (
    <group>
      {meshes.map((mesh, i) => (
        <primitive key={i} object={mesh} />
      ))}
    </group>
  )
}

function Village({ kit }: { kit: AssetKit }) {
  const batches = useMemo(() => {
    return createMaterialBatches([
      { prims: kit.prims.barrier_post, placements: LAYOUT.barriers },
      { prims: kit.prims.chalet_a, placements: LAYOUT.chalets.chalet_a },
      { prims: kit.prims.chalet_b, placements: LAYOUT.chalets.chalet_b },
      { prims: kit.prims.chalet_c, placements: LAYOUT.chalets.chalet_c },
      { prims: kit.prims.pine_snow, placements: LAYOUT.pines },
      { prims: kit.prims.streetlamp, placements: LAYOUT.lamps },
      { prims: kit.prims.snow_drift, placements: LAYOUT.drifts },
      { prims: kit.prims.ice_crystal, placements: LAYOUT.crystals },
      { prims: kit.prims.mountain_ring, placements: [{ x: 0, z: 0 }] },
    ])
  }, [kit])
  return (
    <group>
      {batches.map((batch, i) => (
        <primitive key={i} object={batch} />
      ))}
    </group>
  )
}

function makeShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
    gradient.addColorStop(0, 'rgba(10, 18, 34, 0.62)')
    gradient.addColorStop(0.38, 'rgba(12, 22, 40, 0.4)')
    gradient.addColorStop(0.74, 'rgba(16, 28, 48, 0.14)')
    gradient.addColorStop(1, 'rgba(16, 28, 48, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function ContactShadows({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const mesh = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1.42, 2.72)
    const mat = new THREE.MeshBasicMaterial({
      map: makeShadowTexture(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    })
    const inst = new THREE.InstancedMesh(geo, mat, 6)
    inst.frustumCulled = false
    inst.castShadow = false
    inst.receiveShadow = false
    return inst
  }, [])

  useFrame(() => {
    matchRef.current.bikes.forEach((bike) => {
      const visible = bike.alive || bike.respawnTimer > 0.9
      dummy.position.set(bike.x, 0.016, bike.z)
      dummy.rotation.set(-Math.PI / 2, 0, bike.heading)
      dummy.scale.setScalar(visible ? 1 : 0.0001)
      dummy.updateMatrix()
      mesh.setMatrixAt(bike.id, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return <primitive object={mesh} />
}

function BikeFleet({
  kit,
  matchRef,
}: {
  kit: AssetKit
  matchRef: React.MutableRefObject<MatchState>
}) {
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const fleet = useMemo(() => {
    const shared = kit.prims.light_bike_blue.filter(
      (prim) => prim.materialName !== 'Mat_TeamNeon' && prim.materialName !== 'Mat_TeamAccent',
    )
    const teamPrims = kit.prims.light_bike_blue.filter(
      (prim) => prim.materialName === 'Mat_TeamNeon' || prim.materialName === 'Mat_TeamAccent',
    )
    const slots = Array.from({ length: 6 }, () => ({ x: 0, z: 0 }))
    return {
      shared: createInstancedPrims(shared, slots),
      bleu: createInstancedPrims(
        teamPrims.map((prim) => {
          const source = kit.prims.light_bike_blue.find((item) => item.materialName === prim.materialName) ?? prim
          return source
        }),
        slots.slice(0, 3),
      ),
      rouge: createInstancedPrims(
        kit.prims.light_bike_red.filter(
          (prim) => prim.materialName === 'Mat_TeamNeon' || prim.materialName === 'Mat_TeamAccent',
        ),
        slots.slice(0, 3),
      ),
    }
  }, [kit])
  const shields = useMemo(() => {
    const geo = new THREE.SphereGeometry(1.15, 12, 10)
    const mat = new THREE.MeshBasicMaterial({
      color: '#9fe7ff',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    })
    const mesh = new THREE.InstancedMesh(geo, mat, 6)
    mesh.frustumCulled = false
    return mesh
  }, [])

  useFrame(() => {
    const match = matchRef.current
    match.bikes.forEach((bike) => {
      const visible = bike.alive || bike.respawnTimer > 0.9
      const blink = bike.invulnTimer > 0 && Math.floor(bike.invulnTimer * 10) % 2 === 0
      const scale = !visible ? 0.0001 : blink ? 0.92 : 1
      dummy.position.set(bike.x, 0, bike.z)
      dummy.rotation.set(0, bike.heading, -bike.turnVisual * 0.28)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      fleet.shared.forEach((mesh) => {
        mesh.setMatrixAt(bike.id, dummy.matrix)
        mesh.instanceMatrix.needsUpdate = true
      })
      const teamMeshes = bike.team === 'bleu' ? fleet.bleu : fleet.rouge
      const index = bike.id % 3
      teamMeshes.forEach((mesh) => {
        mesh.setMatrixAt(index, dummy.matrix)
        mesh.instanceMatrix.needsUpdate = true
      })
      dummy.position.set(bike.x, 0.7, bike.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(bike.alive && bike.shieldTimer > 0 ? 1 : 0.0001)
      dummy.updateMatrix()
      shields.setMatrixAt(bike.id, dummy.matrix)
    })
    shields.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <InstancedGroup meshes={fleet.shared} />
      <InstancedGroup meshes={fleet.bleu} />
      <InstancedGroup meshes={fleet.rouge} />
      <primitive object={shields} />
    </group>
  )
}

const TRAIL_VERTS = 4

function createTrailGeometry(): THREE.BufferGeometry {
  const maxPoints = TRAIL_CAPACITY * 6
  const positions = new Float32Array(maxPoints * TRAIL_VERTS * 3)
  const lifts = new Float32Array(maxPoints * TRAIL_VERTS)
  const ages = new Float32Array(maxPoints * TRAIL_VERTS)
  const normals = new Float32Array(maxPoints * TRAIL_VERTS * 3)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('aLift', new THREE.BufferAttribute(lifts, 1))
  geo.setAttribute('aAge', new THREE.BufferAttribute(ages, 1))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setIndex([])
  geo.setDrawRange(0, 0)
  return geo
}

function Trails({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const blueMesh = useRef<THREE.Mesh>(null)
  const redMesh = useRef<THREE.Mesh>(null)
  const blueGeo = useMemo(() => createTrailGeometry(), [])
  const redGeo = useMemo(() => createTrailGeometry(), [])
  const blueMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        uniforms: { uColor: { value: new THREE.Color(TEAM_COLOR.bleu) }, uBoost: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  )
  const redMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        uniforms: { uColor: { value: new THREE.Color(TEAM_COLOR.rouge) }, uBoost: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  )

  useFrame(() => {
    const match = matchRef.current
    fillTeamTrail(match, 'bleu', blueGeo)
    fillTeamTrail(match, 'rouge', redGeo)
    const player = match.bikes[0]
    blueMat.uniforms.uBoost.value = player.boostActive || player.dashTimer > 0 ? 1 : 0
  })

  return (
    <group>
      <mesh ref={blueMesh} geometry={blueGeo} material={blueMat} frustumCulled={false} />
      <mesh ref={redMesh} geometry={redGeo} material={redMat} frustumCulled={false} />
    </group>
  )
}

function fillTeamTrail(match: MatchState, team: Team, geo: THREE.BufferGeometry) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const lift = geo.getAttribute('aLift') as THREE.BufferAttribute
  const age = geo.getAttribute('aAge') as THREE.BufferAttribute
  const nrm = geo.getAttribute('normal') as THREE.BufferAttribute
  const indices: number[] = []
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
    const sampleY = new Float32Array(count)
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
      } else if (i === count - 2) {
        tx = tx * 0.4 + hx * 0.6
        tz = tz * 0.4 + hz * 0.6
      }
      const len = Math.hypot(tx, tz) || 1
      tx /= len
      tz /= len
      const emit =
        i === count - 1
          ? emitterWorld(bike.x, bike.z, bike.heading, -bike.turnVisual * 0.28)
          : { x: p.x - tx * TRAIL_BACK, y: TRAIL_EMITTER_LOCAL.y, z: p.z - tz * TRAIL_BACK }
      sampleX[i] = emit.x
      sampleZ[i] = emit.z
      sampleTx[i] = tx
      sampleTz[i] = tz
      sampleAge[i] = 1 - Math.min(1, (match.time - p.t) / TRAIL_TTL)
      sampleY[i] = i === count - 1 ? emit.y : TRAIL_EMITTER_LOCAL.y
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
      const yBase = sampleY[i] - TRAIL_EMITTER_LOCAL.y
      const y0 = yBase + TRAIL_RIBBON_BOTTOM
      const y1 = yBase + crest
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
      cursor += 1
    }
    for (let i = 0; i < count - 1; i += 1) {
      const a = (base + i) * TRAIL_VERTS
      const b = a + TRAIL_VERTS
      indices.push(
        a,
        a + 2,
        b,
        a + 2,
        b + 2,
        b,
        a + 1,
        b + 1,
        a + 3,
        a + 3,
        b + 1,
        b + 3,
        a + 2,
        a + 3,
        b + 2,
        a + 3,
        b + 3,
        b + 2,
      )
    }
    const head = (base + count - 1) * TRAIL_VERTS
    indices.push(head, head + 1, head + 2, head + 1, head + 3, head + 2)
  }

  pos.needsUpdate = true
  lift.needsUpdate = true
  age.needsUpdate = true
  nrm.needsUpdate = true
  geo.setIndex(indices)
  geo.setDrawRange(0, indices.length)
}

function PickupFleet({
  kit,
  matchRef,
}: {
  kit: AssetKit
  matchRef: React.MutableRefObject<MatchState>
}) {
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const lightning = useMemo(
    () => createInstancedPrims(kit.prims.pickup_lightning, Array.from({ length: 6 }, () => ({ x: 0, z: 0 }))),
    [kit],
  )
  const shield = useMemo(
    () => createInstancedPrims(kit.prims.pickup_shield, Array.from({ length: 6 }, () => ({ x: 0, z: 0 }))),
    [kit],
  )

  useFrame(({ clock }) => {
    const match = matchRef.current
    for (let i = 0; i < 6; i += 1) {
      const p = match.pickups[i]
      const bob = 0.95 + Math.sin(clock.elapsedTime * 2.3 + i) * 0.12
      dummy.rotation.set(0, clock.elapsedTime * 1.3, 0)
      if (p?.alive && p.kind === 'eclair') {
        dummy.position.set(p.x, bob, p.z)
        dummy.scale.setScalar(1)
      } else {
        dummy.position.set(0, -20, 0)
        dummy.scale.setScalar(0.0001)
      }
      dummy.updateMatrix()
      lightning.forEach((mesh) => {
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.instanceMatrix.needsUpdate = true
      })
      if (p?.alive && p.kind === 'anneau') {
        dummy.position.set(p.x, bob, p.z)
        dummy.scale.setScalar(1)
      } else {
        dummy.position.set(0, -20, 0)
        dummy.scale.setScalar(0.0001)
      }
      dummy.updateMatrix()
      shield.forEach((mesh) => {
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.instanceMatrix.needsUpdate = true
      })
    }
  })

  return (
    <group>
      <InstancedGroup meshes={lightning} />
      <InstancedGroup meshes={shield} />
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
      <pointsMaterial color="#ffe08a" size={0.22} transparent opacity={0.95} depthWrite={false} />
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
  const pos = useRef(new THREE.Vector3(0, 14, 26))
  const look = useRef(new THREE.Vector3(0, 0, 0))
  const lastMode = useRef(mode)
  useFrame(({ clock }, dt) => {
    const match = matchRef.current
    const player = match.bikes[0]
    if (lastMode.current !== mode) {
      lastMode.current = mode
      if (mode === 'match') {
        const fwd = headingForward(player.heading)
        pos.current.set(player.x - fwd.x * 6.05 + fwd.z * 0.18, 2.72, player.z - fwd.z * 6.05 - fwd.x * 0.18)
        look.current.set(player.x + fwd.x * 3.15, 0.7, player.z + fwd.z * 3.15)
      }
    }
    if (mode === 'menu') {
      const t = clock.elapsedTime * 0.1
      const desired = new THREE.Vector3(Math.sin(t) * 33, 9.8, Math.cos(t) * 27)
      pos.current.lerp(desired, 1 - Math.exp(-dt * 1.5))
      look.current.lerp(new THREE.Vector3(0, 3.4, 0), 0.08)
      camera.position.copy(pos.current)
      camera.lookAt(look.current)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 50
        camera.updateProjectionMatrix()
      }
      return
    }
    const fwd = headingForward(player.heading)
    const back = player.alive ? 6.05 : 8.4
    const height = player.alive ? 2.72 : 4.6
    const desired = new THREE.Vector3(
      player.x - fwd.x * back + fwd.z * 0.18,
      height,
      player.z - fwd.z * back - fwd.x * 0.18,
    )
    pos.current.lerp(desired, 1 - Math.exp(-dt * 12.5))
    const target = new THREE.Vector3(player.x + fwd.x * 3.15, 0.7, player.z + fwd.z * 3.15)
    look.current.lerp(target, 1 - Math.exp(-dt * 13))
    const shake = shakeRef.current
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.35 : 0
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.22 : 0
    camera.position.set(pos.current.x + sx, pos.current.y + sy, pos.current.z)
    camera.lookAt(look.current)
    camera.rotateZ(-player.turnVisual * 0.1)
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = player.boostActive || player.dashTimer > 0 ? 64 : 56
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
  const [kit, setKit] = useState<AssetKit | null>(null)
  useEffect(() => {
    let alive = true
    loadAssetKit()
      .then((loaded) => {
        if (!alive) return
        const tris = (name: string, count: number) => {
          const prims = loaded.prims[name] ?? []
          const one = prims.reduce((sum, prim) => {
            const geo = prim.geometry
            return sum + (geo.index ? geo.index.count : geo.getAttribute('position').count) / 3
          }, 0)
          return Math.round(one * count)
        }
        console.info('[Sillage] triangles before trim', {
          bikes: 58620,
          barriers: 40448,
          chalets: 33186,
          pines: 24472,
          lamps: 6304,
          drifts: 3276,
          crystals: 3864,
          mountain: 1120,
          note: 'v2 baseline ~187.8k rendered with trails/pickups/fx',
        })
        console.info('[Sillage] triangles after trim', {
          bikes: tris('light_bike_blue', 3) + tris('light_bike_red', 3),
          railSegments: LAYOUT.barriers.length,
          chalets:
            tris('chalet_a', LAYOUT.chalets.chalet_a.length) +
            tris('chalet_b', LAYOUT.chalets.chalet_b.length) +
            tris('chalet_c', LAYOUT.chalets.chalet_c.length),
          pines: tris('pine_snow', LAYOUT.pines.length),
          lamps: tris('streetlamp', LAYOUT.lamps.length),
          drifts: tris('snow_drift', LAYOUT.drifts.length),
          crystals: tris('ice_crystal', LAYOUT.crystals.length),
          mountain: tris('mountain_ring', 1),
        })
        setKit(loaded)
      })
      .catch((err) => {
        console.error(err)
      })
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <color attach="background" args={['#c9b7c8']} />
      <fog attach="fog" args={['#d8b7b4', 62, 158]} />
      <hemisphereLight args={['#e7f0ff', '#d7c2ae', 0.72]} />
      <directionalLight position={[-16, 20, -12]} intensity={1.05} color="#ffe4c8" castShadow={false} />
      <SkyDome />
      {kit ? (
        <>
          <HdriEnvironment kit={kit} />
          <Ground kit={kit} />
          <Village kit={kit} />
          <BikeFleet kit={kit} matchRef={matchRef} />
          <ContactShadows matchRef={matchRef} />
          <Trails matchRef={matchRef} />
          <PickupFleet kit={kit} matchRef={matchRef} />
        </>
      ) : null}
      <Sparks burstRef={burstRef} />
      <ChaseCamera matchRef={matchRef} mode={mode} shakeRef={shakeRef} />
    </>
  )
}


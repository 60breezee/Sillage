import { useLayoutEffect, useMemo, useRef } from 'react'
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
import { createBikeGeometries } from './bikeGeometry'
import { buildHouses } from './houses'
import { iceFragment, iceVertex, skyFragment, skyVertex, trailFragment, trailVertex } from './shaders'

const TEAM_COLOR: Record<Team, string> = {
  bleu: '#1DA1FF',
  rouge: '#FF3B5C',
}

const HOUSES = buildHouses()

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
      <sphereGeometry args={[140, 24, 16]} />
    </mesh>
  )
}

function IceGround() {
  const ice = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: iceVertex,
        fragmentShader: iceFragment,
      }),
    [],
  )
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow={false}>
        <planeGeometry args={[150, 130]} />
        <meshLambertMaterial color="#d9e4ee" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ice}>
        <planeGeometry args={[ARENA_HALF_W * 2, ARENA_HALF_D * 2, 1, 1]} />
      </mesh>
    </group>
  )
}

function ArenaCurbs() {
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: '#c5d5e4' }), [])
  const glow = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#9fd4ff', transparent: true, opacity: 0.55 }),
    [],
  )
  const w = ARENA_HALF_W
  const d = ARENA_HALF_D
  return (
    <group>
      <mesh material={mat} position={[0, 0.18, -d]}>
        <boxGeometry args={[w * 2 + 0.6, 0.36, 0.45]} />
      </mesh>
      <mesh material={mat} position={[0, 0.18, d]}>
        <boxGeometry args={[w * 2 + 0.6, 0.36, 0.45]} />
      </mesh>
      <mesh material={mat} position={[-w, 0.18, 0]}>
        <boxGeometry args={[0.45, 0.36, d * 2]} />
      </mesh>
      <mesh material={mat} position={[w, 0.18, 0]}>
        <boxGeometry args={[0.45, 0.36, d * 2]} />
      </mesh>
      <mesh material={glow} position={[0, 0.38, -d]}>
        <boxGeometry args={[w * 2 + 0.6, 0.04, 0.08]} />
      </mesh>
      <mesh material={glow} position={[0, 0.38, d]}>
        <boxGeometry args={[w * 2 + 0.6, 0.04, 0.08]} />
      </mesh>
    </group>
  )
}

function Houses() {
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const roofRef = useRef<THREE.InstancedMesh>(null)
  const snowRef = useRef<THREE.InstancedMesh>(null)
  const winRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const roofGeo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-2.9, 0)
    shape.lineTo(2.9, 0)
    shape.lineTo(0, 1.85)
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 4.8, bevelEnabled: false })
    geo.translate(0, 0, -2.4)
    geo.computeVertexNormals()
    return geo
  }, [])

  useLayoutEffect(() => {
    const body = bodyRef.current
    const roof = roofRef.current
    const snow = snowRef.current
    const win = winRef.current
    if (!body || !roof || !snow || !win) return
    HOUSES.forEach((h, i) => {
      dummy.position.set(h.x, 1.7 * h.scale, h.z)
      dummy.rotation.set(0, h.rot, 0)
      dummy.scale.setScalar(h.scale)
      dummy.updateMatrix()
      body.setMatrixAt(i, dummy.matrix)
      body.setColorAt(i, new THREE.Color(h.color))

      dummy.position.set(h.x, 3.35 * h.scale, h.z)
      dummy.updateMatrix()
      roof.setMatrixAt(i, dummy.matrix)

      dummy.position.set(h.x, 3.48 * h.scale, h.z)
      dummy.scale.setScalar(h.scale * 1.04)
      dummy.updateMatrix()
      snow.setMatrixAt(i, dummy.matrix)

      dummy.scale.setScalar(h.scale)
    })
    let w = 0
    HOUSES.forEach((h) => {
      const fx = Math.sin(h.rot)
      const fz = Math.cos(h.rot)
      const rx = Math.cos(h.rot)
      const rz = -Math.sin(h.rot)
      for (const side of [-1.15, 1.15]) {
        dummy.position.set(h.x + rx * side + fx * 2.25 * h.scale, 1.85 * h.scale, h.z + rz * side + fz * 2.25 * h.scale)
        dummy.rotation.set(0, h.rot, 0)
        dummy.scale.set(0.7 * h.scale, 0.85 * h.scale, 0.08)
        dummy.updateMatrix()
        win.setMatrixAt(w, dummy.matrix)
        w += 1
      }
    })
    body.instanceMatrix.needsUpdate = true
    roof.instanceMatrix.needsUpdate = true
    snow.instanceMatrix.needsUpdate = true
    win.instanceMatrix.needsUpdate = true
    if (body.instanceColor) body.instanceColor.needsUpdate = true
  }, [dummy])

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, HOUSES.length]}>
        <boxGeometry args={[5.2, 3.4, 4.4]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={roofRef} args={[roofGeo, undefined, HOUSES.length]}>
        <meshLambertMaterial color="#8d6a58" />
      </instancedMesh>
      <instancedMesh ref={snowRef} args={[roofGeo, undefined, HOUSES.length]}>
        <meshLambertMaterial color="#f4f7fb" />
      </instancedMesh>
      <instancedMesh ref={winRef} args={[undefined, undefined, HOUSES.length * 2]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ffd9a0" />
      </instancedMesh>
    </group>
  )
}

function Obstacles({ match }: { match: MatchState }) {
  return (
    <group>
      {match.obstacles.map((o, i) => (
        <mesh key={i} position={[(o.minX + o.maxX) / 2, 0.7, (o.minZ + o.maxZ) / 2]}>
          <octahedronGeometry args={[0.95, 0]} />
          <meshLambertMaterial color="#c5e4f6" />
        </mesh>
      ))}
    </group>
  )
}

function BikeModel({ team }: { team: Team }) {
  const color = TEAM_COLOR[team]
  const g = useMemo(() => createBikeGeometries(), [])
  return (
    <group>
      <mesh geometry={g.chassis}>
        <meshLambertMaterial color="#151b27" />
      </mesh>
      <mesh geometry={g.belly}>
        <meshLambertMaterial color="#222b3c" />
      </mesh>
      <mesh geometry={g.nose}>
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh geometry={g.tail}>
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh geometry={g.canopy}>
        <meshBasicMaterial color={color} transparent opacity={0.82} />
      </mesh>
      <mesh geometry={g.seat}>
        <meshLambertMaterial color="#0f141d" />
      </mesh>
      <mesh geometry={g.fork} position={[0.12, 0, 0]}>
        <meshLambertMaterial color="#2c3648" />
      </mesh>
      <mesh geometry={g.fork} position={[-0.12, 0, 0]}>
        <meshLambertMaterial color="#2c3648" />
      </mesh>
      {[0.64, -0.66].map((z) => (
        <group key={z} position={[0, 0.28, z]}>
          <mesh geometry={g.wheel}>
            <meshLambertMaterial color="#0c1018" />
          </mesh>
          <mesh geometry={g.rim} rotation={[0, Math.PI / 2, 0]}>
            <meshBasicMaterial color={color} />
          </mesh>
        </group>
      ))}
      <mesh geometry={g.torso}>
        <meshLambertMaterial color="#1c2433" />
      </mesh>
      <mesh geometry={g.arm} position={[0.02, 0, 0]}>
        <meshLambertMaterial color="#1c2433" />
      </mesh>
      <mesh geometry={g.arm} position={[-0.34, 0, 0]}>
        <meshLambertMaterial color="#1c2433" />
      </mesh>
      <mesh geometry={g.helmet}>
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh geometry={g.visor}>
        <meshBasicMaterial color="#d7f4ff" />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.62, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0.2} />
      </mesh>
    </group>
  )
}

function Bikes({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const refs = useRef<Array<THREE.Group | null>>([null, null, null, null, null, null])
  const shields = useRef<Array<THREE.Mesh | null>>([null, null, null, null, null, null])
  useFrame(() => {
    const match = matchRef.current
    match.bikes.forEach((bike, i) => {
      const g = refs.current[i]
      if (!g) return
      g.visible = bike.alive || bike.respawnTimer > 0.9
      g.position.set(bike.x, 0, bike.z)
      g.rotation.y = bike.heading
      g.rotation.z = -bike.turnVisual * 0.18
      g.scale.setScalar(bike.invulnTimer > 0 && Math.floor(bike.invulnTimer * 10) % 2 === 0 ? 1.28 : 1.42)
      const shield = shields.current[i]
      if (shield) {
        shield.visible = bike.alive && bike.shieldTimer > 0
        shield.rotation.y += 0.04
      }
    })
  })
  const match = matchRef.current
  return (
    <group>
      {match.bikes.map((bike, i) => (
        <group
          key={bike.id}
          ref={(el) => {
            refs.current[i] = el
          }}
        >
          <BikeModel team={bike.team} />
          <mesh
            ref={(el) => {
              shields.current[i] = el
            }}
            visible={false}
          >
            <sphereGeometry args={[1.15, 12, 10]} />
            <meshBasicMaterial color={TEAM_COLOR[bike.team]} transparent opacity={0.22} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function createTrailMesh(color: string): THREE.Mesh {
  const maxPoints = TRAIL_CAPACITY
  const positions = new Float32Array(maxPoints * 2 * 3)
  const lifts = new Float32Array(maxPoints * 2)
  const ages = new Float32Array(maxPoints * 2)
  const normals = new Float32Array(maxPoints * 2 * 3)
  const indices: number[] = []
  for (let i = 0; i < maxPoints - 1; i += 1) {
    const a = i * 2
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('aLift', new THREE.BufferAttribute(lifts, 1))
  geo.setAttribute('aAge', new THREE.BufferAttribute(ages, 1))
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3))
  geo.setIndex(indices)
  geo.setDrawRange(0, 0)
  const mat = new THREE.ShaderMaterial({
    vertexShader: trailVertex,
    fragmentShader: trailFragment,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uBoost: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

function Trails({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const group = useRef<THREE.Group>(null)
  const meshes = useMemo(
    () => matchRef.current.bikes.map((b) => createTrailMesh(TEAM_COLOR[b.team])),
    [matchRef],
  )

  useLayoutEffect(() => {
    const g = group.current
    if (!g) return
    meshes.forEach((m) => g.add(m))
    return () => {
      meshes.forEach((m) => {
        g.remove(m)
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
      })
    }
  }, [meshes])

  useFrame(() => {
    const match = matchRef.current
    match.bikes.forEach((bike, bi) => {
      const mesh = meshes[bi]
      const geo = mesh.geometry
      const pos = geo.getAttribute('position') as THREE.BufferAttribute
      const lift = geo.getAttribute('aLift') as THREE.BufferAttribute
      const age = geo.getAttribute('aAge') as THREE.BufferAttribute
      const nrm = geo.getAttribute('normal') as THREE.BufferAttribute
      const count = bike.trail.count
      const visible = Math.max(0, count - 2)
      for (let i = 0; i < visible; i += 1) {
        const p = trailPoint(bike.trail, i)
        const prev = trailPoint(bike.trail, Math.max(0, i - 1))
        const next = trailPoint(bike.trail, Math.min(visible - 1, i + 1))
        let tx = next.x - prev.x
        let tz = next.z - prev.z
        const len = Math.hypot(tx, tz) || 1
        tx /= len
        tz /= len
        const nx = -tz
        const nz = tx
        const a = 1 - Math.min(1, (match.time - p.t) / TRAIL_TTL)
        const i0 = i * 2
        const i1 = i0 + 1
        pos.setXYZ(i0, p.x, 0.04, p.z)
        pos.setXYZ(i1, p.x, 1.95, p.z)
        lift.setX(i0, 0)
        lift.setX(i1, 1)
        age.setX(i0, a)
        age.setX(i1, a)
        nrm.setXYZ(i0, nx, 0, nz)
        nrm.setXYZ(i1, nx, 0, nz)
      }
      pos.needsUpdate = true
      lift.needsUpdate = true
      age.needsUpdate = true
      nrm.needsUpdate = true
      geo.setDrawRange(0, Math.max(0, (visible - 1) * 6))
      const mat = mesh.material as THREE.ShaderMaterial
      mat.uniforms.uBoost.value = bike.boostActive || bike.dashTimer > 0 ? 1 : 0
    })
  })

  return <group ref={group} />
}

function Pickups({ matchRef }: { matchRef: React.MutableRefObject<MatchState> }) {
  const refs = useRef<Array<THREE.Group | null>>([])
  const boltRefs = useRef<Array<THREE.Object3D | null>>([])
  const ringRefs = useRef<Array<THREE.Object3D | null>>([])
  useFrame(({ clock }) => {
    const match = matchRef.current
    match.pickups.forEach((p, i) => {
      const g = refs.current[i]
      if (!g) return
      g.visible = p.alive
      g.position.set(p.x, 0.85 + Math.sin(clock.elapsedTime * 2.4 + i) * 0.16, p.z)
      g.rotation.y = clock.elapsedTime * 1.4
      const bolt = boltRefs.current[i]
      const ring = ringRefs.current[i]
      if (bolt) bolt.visible = p.kind === 'eclair'
      if (ring) ring.visible = p.kind === 'anneau'
    })
    for (let i = match.pickups.length; i < 6; i += 1) {
      const g = refs.current[i]
      if (g) g.visible = false
    }
  })
  return (
    <group>
      {Array.from({ length: 6 }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
        >
          <mesh
            ref={(el) => {
              boltRefs.current[i] = el
            }}
          >
            <octahedronGeometry args={[0.42, 0]} />
            <meshBasicMaterial color="#f0c14a" />
          </mesh>
          <mesh
            ref={(el) => {
              ringRefs.current[i] = el
            }}
          >
            <torusGeometry args={[0.62, 0.07, 8, 18]} />
            <meshBasicMaterial color="#7af0ff" />
          </mesh>
        </group>
      ))}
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
  const pos = useRef(new THREE.Vector3(0, 18, 28))
  const look = useRef(new THREE.Vector3(0, 0, 0))
  const lastMode = useRef(mode)
  useFrame(({ clock }, dt) => {
    const match = matchRef.current
    const player = match.bikes[0]
    if (lastMode.current !== mode) {
      lastMode.current = mode
      if (mode === 'match') {
        const fwd = headingForward(player.heading)
        pos.current.set(player.x - fwd.x * 9.1 + fwd.z * 2.1, 5.3, player.z - fwd.z * 9.1 - fwd.x * 2.1)
        look.current.set(player.x + fwd.x * 3.4, 1.1, player.z + fwd.z * 3.4)
      }
    }
    if (mode === 'menu') {
      const t = clock.elapsedTime * 0.12
      const desired = new THREE.Vector3(Math.sin(t) * 38, 16, Math.cos(t) * 32)
      pos.current.lerp(desired, 1 - Math.exp(-dt * 1.6))
      look.current.lerp(new THREE.Vector3(0, 1.2, 0), 0.08)
      camera.position.copy(pos.current)
      camera.lookAt(look.current)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 52
        camera.updateProjectionMatrix()
      }
      return
    }
    const fwd = headingForward(player.heading)
    const back = player.alive ? 9.6 : 12
    const height = player.alive ? 6.0 : 7.4
    const desired = new THREE.Vector3(
      player.x - fwd.x * back + fwd.z * 2.1,
      height,
      player.z - fwd.z * back - fwd.x * 2.1,
    )
    pos.current.lerp(desired, 1 - Math.exp(-dt * 8.2))
    const target = new THREE.Vector3(player.x + fwd.x * 3.4, 1.1, player.z + fwd.z * 3.4)
    look.current.lerp(target, 1 - Math.exp(-dt * 9))
    const shake = shakeRef.current
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.45 : 0
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.3 : 0
    camera.position.set(pos.current.x + sx, pos.current.y + sy, pos.current.z)
    camera.lookAt(look.current)
    camera.rotateZ(-player.turnVisual * 0.08)
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = player.boostActive || player.dashTimer > 0 ? 66 : 58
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
      <color attach="background" args={['#c9b7c8']} />
      <fog attach="fog" args={['#cbb8c6', 48, 120]} />
      <hemisphereLight args={['#d7e6ff', '#c9b39a', 0.95]} />
      <directionalLight position={[-18, 22, -10]} intensity={1.15} color="#ffe2c4" />
      <SkyDome />
      <IceGround />
      <ArenaCurbs />
      <Houses />
      <Obstacles match={matchRef.current} />
      <Bikes matchRef={matchRef} />
      <Trails matchRef={matchRef} />
      <Pickups matchRef={matchRef} />
      <Sparks burstRef={burstRef} />
      <ChaseCamera matchRef={matchRef} mode={mode} shakeRef={shakeRef} />
    </>
  )
}

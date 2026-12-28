import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import {
  EMPTY_INPUT,
  consumeSteps,
  createClock,
  createMatch,
  stepMatch,
  type Difficulty,
  type GameEvent,
  type MatchState,
  type PlayMode,
} from '../game'
import { audioEngine } from '../audio/AudioEngine'
import { readBikeInput, type ControlState } from '../input/controls'
import { Scene } from './Scene'

export interface HudSnapshot {
  remaining: number
  scoreBleu: number
  scoreRouge: number
  energy: number
  shieldCooldown: number
  empCooldown: number
  dashCooldown: number
  boostActive: boolean
  ended: boolean
  winner: MatchState['winner']
  toast: string | null
  playerAlive: boolean
  playerHeading: number
  countdown: number
  playMode: PlayMode
}

function PostFX() {
  const { gl, scene, camera, size } = useThree()
  const bundle = useMemo(() => {
    const composer = new EffectComposer(gl)
    const renderPass = new RenderPass(scene, camera)
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.22, 0.94)
    const output = new OutputPass()
    composer.addPass(renderPass)
    composer.addPass(bloom)
    composer.addPass(output)
    return { composer, bloom }
  }, [gl, scene, camera])

  useEffect(() => {
    const compact = size.width < 900
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1 : 1.15)
    bundle.composer.setPixelRatio(ratio)
    bundle.composer.setSize(size.width, size.height)
    bundle.bloom.setSize(Math.max(1, size.width * 0.5), Math.max(1, size.height * 0.5))
    bundle.bloom.threshold = 0.94
    bundle.bloom.strength = compact ? 0.22 : 0.28
    bundle.bloom.radius = 0.22
  }, [bundle, size])

  useEffect(() => {
    return () => {
      bundle.composer.dispose()
    }
  }, [bundle])

  useFrame(() => {
    bundle.composer.render()
  }, 1)

  return null
}

function Telemetry() {
  const { gl } = useThree()
  useFrame(() => {
    const previous = window.__SILLAGE__
    window.__SILLAGE__ = {
      getHud:
        previous?.getHud ??
        (() => ({
          screen: 'inconnu',
          remaining: 0,
          scoreBleu: 0,
          scoreRouge: 0,
          ended: false,
        })),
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

function SimLoop({
  matchRef,
  controlsRef,
  paused,
  mode,
  onHud,
  shakeRef,
  burstRef,
}: {
  matchRef: React.MutableRefObject<MatchState>
  controlsRef: React.MutableRefObject<ControlState>
  paused: boolean
  mode: 'menu' | 'match'
  onHud: (hud: HudSnapshot) => void
  shakeRef: React.MutableRefObject<number>
  burstRef: React.MutableRefObject<{ x: number; z: number; t: number } | null>
}) {
  const clock = useRef(createClock())
  const hudAcc = useRef(0)
  const toast = useRef<string | null>(null)
  const toastTime = useRef(0)
  const hitstop = useRef(0)
  const prevBoost = useRef(false)

  useFrame((_, dt) => {
    const match = matchRef.current
    if (mode === 'match' && !paused && !match.ended) {
      if (match.countdown > 0) {
        stepMatch(match, EMPTY_INPUT, Math.min(dt, 0.1))
      } else if (hitstop.current > 0) {
        hitstop.current -= dt
      } else {
        const steps = consumeSteps(clock.current, dt)
        const input = readBikeInput(controlsRef.current)
        for (let i = 0; i < steps; i += 1) {
          stepMatch(match, input, 1 / 60)
          handleEvents(match.events)
          match.events = []
        }
      }
    } else if (mode === 'menu') {
      const steps = consumeSteps(clock.current, dt)
      for (let i = 0; i < steps; i += 1) {
        stepMatch(match, EMPTY_INPUT, 1 / 60)
        match.events = []
      }
    }

    const player = match.bikes[0]
    audioEngine.setEngine(player.speed, player.boostActive, player.alive && mode === 'match' && !paused)
    if (player.boostActive && !prevBoost.current) audioEngine.boost()
    prevBoost.current = player.boostActive

    if (toastTime.current > 0) {
      toastTime.current -= dt
      if (toastTime.current <= 0) toast.current = null
    }

    hudAcc.current += dt
    if (hudAcc.current >= 0.08) {
      hudAcc.current = 0
      onHud({
        remaining: match.remaining,
        scoreBleu: match.scoreBleu,
        scoreRouge: match.scoreRouge,
        energy: player.energy,
        shieldCooldown: player.shieldCooldown,
        empCooldown: player.empCooldown,
        dashCooldown: player.dashCooldown,
        boostActive: player.boostActive,
        ended: match.ended,
        winner: match.winner,
        toast: toast.current,
        playerAlive: player.alive,
        playerHeading: player.heading,
        countdown: match.countdown,
        playMode: match.playMode,
      })
    }
  })

  function handleEvents(events: GameEvent[]) {
    for (const event of events) {
      if (event.type === 'takedown') {
        toast.current =
          event.cause === 'mur'
            ? `Hors piste : ${event.victimName}`
            : event.cause === 'borne'
              ? `Borne : ${event.victimName}`
              : event.cause === 'propre'
                ? `Sillage : ${event.victimName}`
                : `${event.killerName} élimine ${event.victimName}`
        toastTime.current = 1.8
        shakeRef.current = 1
        hitstop.current = 0.08
        burstRef.current = { x: event.x, z: event.z, t: 1 }
        audioEngine.takedown()
      } else if (event.type === 'pickup' && event.bikeId === 0) {
        audioEngine.pickup()
      } else if (event.type === 'ability' && event.bikeId === 0 && event.ability !== 'boost') {
        audioEngine.ability()
      } else if (event.type === 'fin') {
        if (event.winner === 'bleu') audioEngine.victory()
        else audioEngine.defeat()
      }
    }
  }

  return null
}

export function GameCanvas({
  difficulty,
  seed,
  mode,
  playMode,
  withBots,
  paused,
  controlsRef,
  onHud,
  resetToken,
}: {
  difficulty: Difficulty
  seed: number
  mode: 'menu' | 'match'
  playMode: PlayMode
  withBots: boolean
  paused: boolean
  controlsRef: React.MutableRefObject<ControlState>
  onHud: (hud: HudSnapshot) => void
  resetToken: number
}) {
  const matchRef = useRef(
    createMatch({
      difficulty,
      seed,
      openingCountdown: mode === 'match',
      playMode: mode === 'match' ? playMode : 'match',
      withBots,
    }),
  )
  const shakeRef = useRef(0)
  const burstRef = useRef<{ x: number; z: number; t: number } | null>(null)

  useEffect(() => {
    matchRef.current = createMatch({
      difficulty,
      seed,
      openingCountdown: mode === 'match',
      playMode: mode === 'match' ? playMode : 'match',
      withBots,
    })
  }, [difficulty, seed, resetToken, mode, playMode, withBots])

  return (
    <Canvas
      dpr={[1, 1.15]}
      gl={{ antialias: false, powerPreference: 'high-performance', alpha: false }}
      camera={{ fov: 56, near: 0.1, far: 420, position: [0, 14, 26] }}
      onCreated={({ gl }) => {
        gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.15))
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.outputColorSpace = THREE.SRGBColorSpace
      }}
    >
      <SimLoop
        matchRef={matchRef}
        controlsRef={controlsRef}
        paused={paused}
        mode={mode}
        onHud={onHud}
        shakeRef={shakeRef}
        burstRef={burstRef}
      />
      <Scene
        matchRef={matchRef}
        mode={mode}
        playMode={mode === 'match' ? playMode : 'match'}
        shakeRef={shakeRef}
        burstRef={burstRef}
      />
      <PostFX />
      <Telemetry />
    </Canvas>
  )
}

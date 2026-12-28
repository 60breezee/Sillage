import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty, PlayMode } from './game'
import { audioEngine } from './audio/AudioEngine'
import { bindKeyboard, createControlState } from './input/controls'
import { EMPTY_MINIMAP, GameCanvas, type HudSnapshot } from './render/GameCanvas'
import { RaceCanvas, type RaceHud as RaceHudState } from './race/RaceCanvas'
import type { BikeId, TrackId } from './race/tracks'
import { EndModal } from './ui/EndModal'
import { MatchHud } from './ui/Hud'
import { MobileControls } from './ui/MobileControls'
import { RaceHud, RacePodium } from './ui/RaceHud'
import { Welcome } from './ui/Welcome'

const INITIAL_HUD: HudSnapshot = {
  remaining: 210,
  scoreBleu: 0,
  scoreRouge: 0,
  energy: 100,
  shieldCooldown: 0,
  empCooldown: 0,
  dashCooldown: 0,
  boostActive: false,
  ended: false,
  winner: null,
  toast: null,
  playerAlive: true,
  playerHeading: 0,
  countdown: 0,
  playMode: 'match',
  bonusCount: 0,
  danger: { left: 0, right: 0, front: 0 },
  minimap: EMPTY_MINIMAP,
}

export default function App() {
  const [screen, setScreen] = useState<'menu' | 'match' | 'race'>('menu')
  const [playMode, setPlayMode] = useState<PlayMode | 'course'>('course')
  const [trackId, setTrackId] = useState<TrackId>('solaire')
  const [bikeId, setBikeId] = useState<BikeId>('sport')
  const [raceHud, setRaceHud] = useState<RaceHudState | null>(null)
  const [withBots, setWithBots] = useState(false)
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [muted, setMuted] = useState(false)
  const [paused, setPaused] = useState(false)
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD)
  const [resetToken, setResetToken] = useState(1)
  const [seed, setSeed] = useState(2026)
  const controlsRef = useRef(createControlState())
  const screenRef = useRef(screen)
  screenRef.current = screen

  const unlock = useCallback(() => {
    audioEngine.unlock()
    audioEngine.setMuted(muted)
  }, [muted])

  useEffect(() => {
    const onFirst = () => unlock()
    window.addEventListener('pointerdown', onFirst, { once: true })
    window.addEventListener('keydown', onFirst, { once: true })
    return () => {
      window.removeEventListener('pointerdown', onFirst)
      window.removeEventListener('keydown', onFirst)
    }
  }, [unlock])

  useEffect(() => {
    audioEngine.setMuted(muted)
  }, [muted])

  useEffect(() => {
    return bindKeyboard(controlsRef.current, () => {
      if (screenRef.current === 'match' || screenRef.current === 'race') setPaused((p) => !p)
    })
  }, [])

  useEffect(() => {
    const previous = window.__SILLAGE__
    window.__SILLAGE__ = {
      getInfo: () =>
        previous?.getInfo() ?? {
          triangles: 0,
          calls: 0,
          geometries: 0,
          textures: 0,
          dpr: 1,
        },
      getHud: () => ({
        screen,
        remaining: hud.remaining,
        scoreBleu: hud.scoreBleu,
        scoreRouge: hud.scoreRouge,
        ended: hud.ended,
        playerAlive: hud.playerAlive,
        playerHeading: hud.playerHeading,
      }),
    }
  }, [screen, hud])

  const startMatch = (mode: PlayMode | 'course' = playMode) => {
    unlock()
    setPlayMode(mode)
    setSeed((s) => s + 17)
    setResetToken((n) => n + 1)
    setPaused(false)
    if (mode === 'course') {
      const controls = controlsRef.current
      controls.left = false
      controls.right = false
      controls.throttle = false
      controls.brake = false
      controls.boost = false
      setRaceHud(null)
      setScreen('race')
      return
    }
    setHud({ ...INITIAL_HUD, countdown: 3, playMode: mode })
    setScreen('match')
  }

  const mobile = useMemo(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(pointer: coarse), (max-width: 900px)').matches
  }, [])
  const [isMobile, setIsMobile] = useState(mobile)

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse), (max-width: 900px)')
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])

  return (
    <div className="app">
      {screen === 'race' || (screen === 'menu' && playMode === 'course') ? (
        <RaceCanvas
          trackId={trackId}
          bikeId={bikeId}
          resetToken={resetToken}
          paused={paused || screen === 'menu'}
          preview={screen === 'menu'}
          controlsRef={controlsRef}
          onHud={screen === 'race' ? setRaceHud : () => undefined}
        />
      ) : (
        <GameCanvas
          difficulty={difficulty}
          seed={seed}
          mode={screen === 'match' ? 'match' : 'menu'}
          playMode={playMode === 'libre' ? 'libre' : 'match'}
          withBots={withBots}
          paused={paused}
          controlsRef={controlsRef}
          onHud={setHud}
          resetToken={resetToken}
        />
      )}

      {screen === 'menu' ? (
        <Welcome
          difficulty={difficulty}
          playMode={playMode}
          withBots={withBots}
          trackId={trackId}
          bikeId={bikeId}
          muted={muted}
          onDifficulty={setDifficulty}
          onPlayMode={setPlayMode}
          onWithBots={setWithBots}
          onTrack={setTrackId}
          onBike={setBikeId}
          onPlay={() => startMatch(playMode)}
          onToggleMute={() => {
            unlock()
            setMuted((m) => !m)
          }}
        />
      ) : screen === 'race' ? (
        <>
          {raceHud ? <RaceHud hud={raceHud} trackId={trackId} paused={paused} onPause={() => setPaused((p) => !p)} /> : null}
          {isMobile ? <MobileControls controls={controlsRef.current} energy={100} race /> : null}
          {raceHud?.ended ? (
            <RacePodium
              hud={raceHud}
              onReplay={() => startMatch('course')}
              onTrack={() => {
                setScreen('menu')
                setPaused(false)
              }}
              onBike={() => {
                setScreen('menu')
                setPaused(false)
              }}
            />
          ) : null}
        </>
      ) : (
        <>
          <MatchHud hud={hud} paused={paused} onPause={() => setPaused((p) => !p)} />
          {isMobile ? <MobileControls controls={controlsRef.current} energy={hud.energy} /> : null}
          {hud.ended && hud.winner ? (
            <EndModal
              winner={hud.winner}
              scoreBleu={hud.scoreBleu}
              scoreRouge={hud.scoreRouge}
              onReplay={startMatch}
              onChangeDifficulty={() => {
                setScreen('menu')
                setPaused(false)
                setResetToken((n) => n + 1)
                setHud(INITIAL_HUD)
              }}
            />
          ) : null}
        </>
      )}
    </div>
  )
}

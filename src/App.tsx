import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LIBRE_DURATION, MATCH_DURATION, type Difficulty, type PlayMode } from './game'
import { audioEngine } from './audio/AudioEngine'
import { bindKeyboard, createControlState } from './input/controls'
import { reportLoadProgress } from './load/progress'
import { readQualityPreference, resolveQuality, writeQualityPreference, type QualityId } from './perf/quality'
import type { BikeId, TrackId } from './race/tracks'
import { readProgress, recordRace, type RaceProgress } from './race/progress'
import { EMPTY_MINIMAP, type HudSnapshot } from './ui/hudTypes'
import type { RaceHud as RaceHudState } from './race/RaceCanvas'
import { EndModal } from './ui/EndModal'
import { GameMenu } from './ui/GameMenu'
import { MatchHud } from './ui/Hud'
import { LoadingScreen } from './ui/LoadingScreen'
import { MobileControls } from './ui/MobileControls'
import { RaceHud, RacePodium } from './ui/RaceHud'
import { Welcome } from './ui/Welcome'

const GameCanvas = lazy(() => import('./render/GameCanvas').then((mod) => ({ default: mod.GameCanvas })))
const RaceCanvas = lazy(() => import('./race/RaceCanvas').then((mod) => ({ default: mod.RaceCanvas })))

const INITIAL_HUD: HudSnapshot = {
  remaining: MATCH_DURATION,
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
  const [progress, setProgress] = useState<RaceProgress>(() => readProgress())
  const [resultStars, setResultStars] = useState(0)
  const [withBots, setWithBots] = useState(false)
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [muted, setMuted] = useState(false)
  const [paused, setPaused] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [qualityPref, setQualityPref] = useState<QualityId>(() => readQualityPreference())
  const [ready, setReady] = useState(false)
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD)
  const [resetToken, setResetToken] = useState(1)
  const [seed, setSeed] = useState(2026)
  const recordedRef = useRef(false)
  const controlsRef = useRef(createControlState())
  const screenRef = useRef(screen)
  const menuRef = useRef(menuOpen)
  screenRef.current = screen
  menuRef.current = menuOpen
  const quality = useMemo(() => resolveQuality(qualityPref), [qualityPref])

  const unlock = useCallback(() => {
    audioEngine.unlock()
    audioEngine.setMuted(muted)
  }, [muted])

  useEffect(() => {
    reportLoadProgress(0.12, 'Interface')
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
      if (menuRef.current) {
        setMenuOpen(false)
        return
      }
      if (screenRef.current === 'match' || screenRef.current === 'race') setPaused((p) => !p)
    })
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (window.__SILLAGE_READY__) setReady(true)
    }, 120)
    return () => window.clearInterval(id)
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
    setMenuOpen(false)
    setPlayMode(mode)
    setSeed((s) => s + 17)
    setPaused(false)
    if (mode === 'course') {
      const controls = controlsRef.current
      controls.left = false
      controls.right = false
      controls.throttle = false
      controls.brake = false
      controls.boost = false
      setRaceHud(null)
      recordedRef.current = false
      setResetToken((n) => n + 1)
      setScreen('race')
      return
    }
    setResetToken((n) => n + 1)
    setHud({
      ...INITIAL_HUD,
      remaining: mode === 'libre' ? LIBRE_DURATION : MATCH_DURATION,
      countdown: 3,
      playMode: mode,
    })
    setScreen('match')
  }

  const quitToMenu = () => {
    setScreen('menu')
    setPaused(false)
    setMenuOpen(false)
    setResetToken((n) => n + 1)
    setHud(INITIAL_HUD)
    setRaceHud(null)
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

  const racing = screen === 'race' || (screen === 'menu' && playMode === 'course')

  return (
    <div className="app">
      <Suspense fallback={null}>
        {racing ? (
          <RaceCanvas
            trackId={trackId}
            bikeId={bikeId}
            resetToken={resetToken}
            paused={paused || screen === 'menu' || menuOpen}
            preview={screen === 'menu'}
            controlsRef={controlsRef}
            quality={quality}
            onHud={screen === 'race' ? (hud) => {
              setRaceHud(hud)
              if (hud.ended && !recordedRef.current) {
                recordedRef.current = true
                const place = hud.order.findIndex((rider) => rider.player) + 1
                const next = recordRace(trackId, place, hud.time, {
                  perfects: hud.perfects,
                  driftMeters: hud.driftMeters,
                  offroadTime: hud.offroadTime,
                })
                setProgress(next)
                setResultStars(next.stars[trackId] ?? 0)
              }
            } : () => undefined}
          />
        ) : (
          <GameCanvas
            difficulty={difficulty}
            seed={seed}
            mode={screen === 'match' ? 'match' : 'menu'}
            playMode={playMode === 'libre' ? 'libre' : 'match'}
            withBots={withBots}
            paused={paused || menuOpen}
            controlsRef={controlsRef}
            onHud={setHud}
            resetToken={resetToken}
          />
        )}
      </Suspense>

      <LoadingScreen visible={!ready} />

      <GameMenu
        open={menuOpen}
        screen={screen}
        paused={paused}
        muted={muted}
        playMode={playMode}
        trackId={trackId}
        bikeId={bikeId}
        difficulty={difficulty}
        withBots={withBots}
        quality={qualityPref}
        onOpen={() => setMenuOpen(true)}
        onClose={() => setMenuOpen(false)}
        onPlayMode={setPlayMode}
        onTrack={setTrackId}
        onBike={setBikeId}
        onDifficulty={setDifficulty}
        onWithBots={setWithBots}
        onQuality={(next) => {
          setQualityPref(next)
          writeQualityPreference(next)
        }}
        onToggleMute={() => {
          unlock()
          setMuted((m) => !m)
        }}
        onTogglePause={() => setPaused((p) => !p)}
        onQuit={quitToMenu}
      />

      {screen === 'menu' ? (
        <Welcome playMode={playMode} trackId={trackId} ready={ready} onPlay={() => startMatch(playMode)} />
      ) : screen === 'race' ? (
        <>
          {raceHud ? <RaceHud hud={raceHud} trackId={trackId} paused={paused} /> : null}
          {isMobile ? <MobileControls controls={controlsRef.current} energy={100} race /> : null}
          {raceHud?.ended ? (
            <RacePodium
              hud={raceHud}
              stars={resultStars}
              best={progress.best[trackId] ?? null}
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
          <MatchHud hud={hud} paused={paused} />
          {isMobile ? <MobileControls controls={controlsRef.current} energy={hud.energy} /> : null}
          {hud.ended && hud.winner ? (
            <EndModal
              winner={hud.winner}
              scoreBleu={hud.scoreBleu}
              scoreRouge={hud.scoreRouge}
              onReplay={() => startMatch(playMode === 'libre' ? 'libre' : 'match')}
              onChangeDifficulty={quitToMenu}
            />
          ) : null}
        </>
      )}
    </div>
  )
}

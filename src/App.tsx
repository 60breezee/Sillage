import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Difficulty } from './game'
import { audioEngine } from './audio/AudioEngine'
import { bindKeyboard, createControlState } from './input/controls'
import { GameCanvas, type HudSnapshot } from './render/GameCanvas'
import { EndModal } from './ui/EndModal'
import { MatchHud } from './ui/Hud'
import { MobileControls } from './ui/MobileControls'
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
}

export default function App() {
  const [screen, setScreen] = useState<'menu' | 'match'>('menu')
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
      if (screenRef.current === 'match') setPaused((p) => !p)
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

  const startMatch = () => {
    unlock()
    setSeed((s) => s + 17)
    setResetToken((n) => n + 1)
    setPaused(false)
    setHud({ ...INITIAL_HUD, countdown: 3 })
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
      <GameCanvas
        difficulty={difficulty}
        seed={seed}
        mode={screen}
        paused={paused}
        controlsRef={controlsRef}
        onHud={setHud}
        resetToken={resetToken}
      />

      {screen === 'menu' ? (
        <Welcome
          difficulty={difficulty}
          muted={muted}
          onDifficulty={setDifficulty}
          onPlay={startMatch}
          onToggleMute={() => {
            unlock()
            setMuted((m) => !m)
          }}
        />
      ) : (
        <>
          <MatchHud
            hud={hud}
            difficulty={difficulty}
            paused={paused}
            onPause={() => setPaused((p) => !p)}
            onRestart={startMatch}
          />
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

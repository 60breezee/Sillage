import { useEffect, useId, useRef } from 'react'
import type { Difficulty, PlayMode } from '../game'
import { QUALITY_CHOICES, type QualityId } from '../perf/quality'
import { BIKE_CHOICES, TRACKS, type BikeId, type TrackId } from '../race/tracks'

const PILLS: Array<{ id: Difficulty; label: string }> = [
  { id: 'detente', label: 'Détente' },
  { id: 'normal', label: 'Normal' },
  { id: 'feroce', label: 'Féroce' },
]

export function GameMenu({
  open,
  screen,
  paused,
  muted,
  playMode,
  trackId,
  bikeId,
  difficulty,
  withBots,
  quality,
  onOpen,
  onClose,
  onPlayMode,
  onTrack,
  onBike,
  onDifficulty,
  onWithBots,
  onQuality,
  onToggleMute,
  onTogglePause,
  onQuit,
}: {
  open: boolean
  screen: 'menu' | 'match' | 'race'
  paused: boolean
  muted: boolean
  playMode: PlayMode | 'course'
  trackId: TrackId
  bikeId: BikeId
  difficulty: Difficulty
  withBots: boolean
  quality: QualityId
  onOpen: () => void
  onClose: () => void
  onPlayMode: (mode: PlayMode | 'course') => void
  onTrack: (id: TrackId) => void
  onBike: (id: BikeId) => void
  onDifficulty: (difficulty: Difficulty) => void
  onWithBots: (value: boolean) => void
  onQuality: (quality: QualityId) => void
  onToggleMute: () => void
  onTogglePause: () => void
  onQuit: () => void
}) {
  const panelId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <div className="menu-root">
      <button
        type="button"
        className="menu-toggle"
        data-action="menu"
        aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? onClose() : onOpen())}
      >
        <span />
        <span />
        <span />
      </button>

      {open ? (
        <div className="menu-layer">
          <button type="button" className="menu-scrim" aria-label="Fermer le menu" onClick={onClose} />
          <aside className="menu-panel" id={panelId} role="dialog" aria-modal="true" aria-label="Menu Sillage">
            <div className="menu-head">
              <div>
                <p className="menu-kicker">Sillage</p>
                <h2>Menu</h2>
              </div>
              <button ref={closeRef} type="button" className="menu-close" onClick={onClose}>
                Fermer
              </button>
            </div>

            {screen !== 'menu' ? (
              <div className="menu-actions">
                <button type="button" className="menu-row" onClick={onTogglePause}>
                  {paused ? 'Reprendre' : 'Pause'}
                </button>
                <button type="button" className="menu-row" onClick={onQuit}>
                  Retour à l’accueil
                </button>
              </div>
            ) : null}

            <section>
              <h3>Mode</h3>
              <div className="menu-pills" role="group" aria-label="Mode de jeu">
                {(
                  [
                    ['course', 'Course'],
                    ['match', 'Match 3v3'],
                    ['libre', 'Jeu libre'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={playMode === id ? 'pill active' : 'pill'}
                    data-action={`mode-${id}`}
                    onClick={() => onPlayMode(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {playMode === 'course' ? (
              <>
                <section>
                  <h3>Circuit</h3>
                  <div className="menu-pills" role="group" aria-label="Circuit">
                    {TRACKS.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        className={trackId === track.id ? 'pill active' : 'pill'}
                        data-action={`circuit-${track.id}`}
                        onClick={() => onTrack(track.id)}
                      >
                        {track.name}
                      </button>
                    ))}
                  </div>
                </section>
                <section>
                  <h3>Moto</h3>
                  <div className="menu-pills" role="group" aria-label="Moto">
                    {BIKE_CHOICES.map((bike) => (
                      <button
                        key={bike.id}
                        type="button"
                        className={bikeId === bike.id ? 'pill active' : 'pill'}
                        data-action={`moto-${bike.id}`}
                        onClick={() => onBike(bike.id)}
                      >
                        {bike.name}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            ) : playMode === 'libre' ? (
              <section>
                <h3>Jeu libre</h3>
                <div className="menu-pills" role="group" aria-label="Présence des bots">
                  <button type="button" className={!withBots ? 'pill active' : 'pill'} data-action="libre-solo" onClick={() => onWithBots(false)}>
                    Solo
                  </button>
                  <button type="button" className={withBots ? 'pill active' : 'pill'} data-action="libre-bots" onClick={() => onWithBots(true)}>
                    Avec bots
                  </button>
                </div>
              </section>
            ) : (
              <section>
                <h3>Difficulté</h3>
                <div className="menu-pills" role="group" aria-label="Difficulté">
                  {PILLS.map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      className={difficulty === pill.id ? 'pill active' : 'pill'}
                      onClick={() => onDifficulty(pill.id)}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h3>Qualité</h3>
              <div className="menu-pills" role="group" aria-label="Qualité graphique">
                {QUALITY_CHOICES.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    className={quality === choice.id ? 'pill active' : 'pill'}
                    data-action={`qualite-${choice.id}`}
                    onClick={() => onQuality(choice.id)}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3>Son</h3>
              <button type="button" className="menu-row" data-action="son" onClick={onToggleMute}>
                {muted ? 'Son coupé' : 'Son activé'}
              </button>
            </section>

            <section>
              <h3>Commandes</h3>
              <ul className="menu-help">
                <li>Flèches ou A / D : virer</li>
                <li>Course : haut pour accélérer, bas pour freiner, espace pour le boost</li>
                <li>Match : espace boost, Q bouclier, E onde, F dash</li>
                <li>Échap ou P : pause</li>
                <li>Mobile : moitié gauche pour la gauche, moitié droite pour la droite</li>
              </ul>
            </section>
          </aside>
        </div>
      ) : null}
    </div>
  )
}

import { useState } from 'react'
import type { Difficulty, PlayMode } from '../game'
import { BIKE_CHOICES, TRACKS, type BikeId, type TrackId } from '../race/tracks'

const PILLS: Array<{ id: Difficulty; label: string }> = [
  { id: 'detente', label: 'Détente' },
  { id: 'normal', label: 'Normal' },
  { id: 'feroce', label: 'Féroce' },
]

export function Welcome({
  difficulty,
  playMode,
  withBots,
  trackId,
  bikeId,
  muted,
  onDifficulty,
  onPlayMode,
  onWithBots,
  onTrack,
  onBike,
  onPlay,
  onToggleMute,
}: {
  difficulty: Difficulty
  playMode: PlayMode | 'course'
  withBots: boolean
  trackId: TrackId
  bikeId: BikeId
  muted: boolean
  onDifficulty: (d: Difficulty) => void
  onPlayMode: (mode: PlayMode | 'course') => void
  onWithBots: (value: boolean) => void
  onTrack: (id: TrackId) => void
  onBike: (id: BikeId) => void
  onPlay: () => void
  onToggleMute: () => void
}) {
  const [commands, setCommands] = useState(false)
  const [about, setAbout] = useState(false)
  return (
    <div className="welcome">
      <div className="welcome-top">
        <button
          type="button"
          className="icon-quiet"
          data-action="son"
          aria-label={muted ? 'Activer le son' : 'Couper le son'}
          onClick={onToggleMute}
        >
          {muted ? 'Son coupé' : 'Son'}
        </button>
        <button type="button" className="icon-quiet" data-action="commandes" onClick={() => setCommands((v) => !v)}>
          Commandes
        </button>
        <button type="button" className="icon-quiet" data-action="apropos" onClick={() => setAbout((v) => !v)}>
          À propos
        </button>
      </div>

      <div className="welcome-hero">
        <h1>SILLAGE</h1>
      </div>

      <div className="welcome-dock">
        <button type="button" className="primary" data-action="jouer" onClick={onPlay}>
          JOUER
        </button>
        <div className="pills" role="group" aria-label="Mode de jeu">
          <button
            type="button"
            className={playMode === 'course' ? 'pill active' : 'pill'}
            data-action="mode-course"
            onClick={() => onPlayMode('course')}
          >
            Course
          </button>
          <button
            type="button"
            className={playMode === 'match' ? 'pill active' : 'pill'}
            data-action="mode-match"
            onClick={() => onPlayMode('match')}
          >
            Match 3v3
          </button>
          <button
            type="button"
            className={playMode === 'libre' ? 'pill active' : 'pill'}
            data-action="mode-libre"
            onClick={() => onPlayMode('libre')}
          >
            Jeu libre
          </button>
        </div>
        {playMode === 'course' ? (
          <>
            <div className="pills" role="group" aria-label="Circuit">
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
            <div className="pills" role="group" aria-label="Moto">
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
          </>
        ) : playMode === 'libre' ? (
          <div className="pills" role="group" aria-label="Présence des bots">
            <button
              type="button"
              className={!withBots ? 'pill active' : 'pill'}
              data-action="libre-solo"
              onClick={() => onWithBots(false)}
            >
              Solo
            </button>
            <button
              type="button"
              className={withBots ? 'pill active' : 'pill'}
              data-action="libre-bots"
              onClick={() => onWithBots(true)}
            >
              Avec bots
            </button>
          </div>
        ) : (
          <div className="pills" role="group" aria-label="Difficulté">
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
        )}
      </div>

      {commands ? (
        <div className="commands" role="dialog" aria-label="Commandes">
          <p>Course : flèches, ZQSD ou WASD. Haut pour accélérer, bas pour freiner.</p>
          <p>Match : flèches ou A / D pour virer, espace pour le boost.</p>
          <p>Q bouclier · E onde · F dash</p>
          <p>Sur mobile, le pouce gauche dirige. La moto accélère seule, Frein pour ralentir.</p>
        </div>
      ) : null}

      {about ? (
        <div className="commands" role="dialog" aria-label="À propos">
          <p>Motos et pilotes : vinish.dev, licence CC BY 4.0.</p>
          <p>Ciel, textures et végétation : Poly Haven, CC0.</p>
        </div>
      ) : null}
    </div>
  )
}

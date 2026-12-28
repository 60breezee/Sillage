import { useState } from 'react'
import type { Difficulty, PlayMode } from '../game'

const PILLS: Array<{ id: Difficulty; label: string }> = [
  { id: 'detente', label: 'Détente' },
  { id: 'normal', label: 'Normal' },
  { id: 'feroce', label: 'Féroce' },
]

export function Welcome({
  difficulty,
  playMode,
  withBots,
  muted,
  onDifficulty,
  onPlayMode,
  onWithBots,
  onPlay,
  onToggleMute,
}: {
  difficulty: Difficulty
  playMode: PlayMode
  withBots: boolean
  muted: boolean
  onDifficulty: (d: Difficulty) => void
  onPlayMode: (mode: PlayMode) => void
  onWithBots: (value: boolean) => void
  onPlay: () => void
  onToggleMute: () => void
}) {
  const [commands, setCommands] = useState(false)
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
        {playMode === 'libre' ? (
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
          <p>Flèches ou A / D pour virer</p>
          <p>Z regard à gauche · C regard à droite</p>
          <p>Espace pour le boost</p>
          <p>Q bouclier · E onde · F dash</p>
          <p>Sur mobile, le pouce gauche dirige, le pouce droit active le boost.</p>
        </div>
      ) : null}
    </div>
  )
}

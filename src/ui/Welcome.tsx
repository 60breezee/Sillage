import { difficultyHint, type Difficulty } from '../game'

const PILLS: Array<{ id: Difficulty; label: string }> = [
  { id: 'detente', label: 'Détente' },
  { id: 'normal', label: 'Normal' },
  { id: 'feroce', label: 'Féroce' },
]

export function Welcome({
  difficulty,
  muted,
  onDifficulty,
  onPlay,
  onToggleMute,
}: {
  difficulty: Difficulty
  muted: boolean
  onDifficulty: (d: Difficulty) => void
  onPlay: () => void
  onToggleMute: () => void
}) {
  return (
    <div className="welcome">
      <div className="welcome-hero">
        <p className="eyebrow">Arène 3 contre 3</p>
        <h1>Sillage</h1>
        <p className="tagline">Tracez la glace. Coupez le sillage adverse.</p>
        <p className="mode-line">3 contre 3 · premier à 30 · 3:30</p>
      </div>
      <div className="welcome-dock">
        <div className="welcome-row">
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
          <div className="welcome-actions">
            <button type="button" className="primary" data-action="jouer" onClick={onPlay}>
              Jouer
            </button>
            <button type="button" className="ghost" data-action="son" onClick={onToggleMute}>
              Son {muted ? 'coupé' : 'actif'}
            </button>
          </div>
        </div>
        <p className="hint">{difficultyHint(difficulty)}</p>
        <p className="hint desktop-hint">Flèches ou A / D pour virer · Espace boost · Q bouclier · E onde · F dash</p>
      </div>
    </div>
  )
}

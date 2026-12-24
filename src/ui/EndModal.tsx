import type { Winner } from '../game'

export function EndModal({
  winner,
  scoreBleu,
  scoreRouge,
  onReplay,
  onChangeDifficulty,
}: {
  winner: Winner
  scoreBleu: number
  scoreRouge: number
  onReplay: () => void
  onChangeDifficulty: () => void
}) {
  const title = winner === 'bleu' ? 'Victoire' : winner === 'rouge' ? 'Défaite' : 'Match nul'
  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-labelledby="fin-titre">
        <p className="eyebrow">Fin du match</p>
        <h2 id="fin-titre">{title}</h2>
        <p className="modal-score">
          Bleu {scoreBleu} — {scoreRouge} Rouge
        </p>
        <div className="welcome-actions">
          <button type="button" className="primary" onClick={onReplay}>
            Rejouer
          </button>
          <button type="button" className="ghost" onClick={onChangeDifficulty}>
            Changer de difficulté
          </button>
        </div>
      </div>
    </div>
  )
}

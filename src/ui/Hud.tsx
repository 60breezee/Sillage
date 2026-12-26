import { formatClock } from '../game'
import type { HudSnapshot } from '../render/GameCanvas'

export function MatchHud({
  hud,
  paused,
  onPause,
}: {
  hud: HudSnapshot
  paused: boolean
  onPause: () => void
}) {
  const countdownLabel =
    hud.countdown > 0.05 ? String(Math.max(1, Math.ceil(hud.countdown))) : hud.countdown > 0 ? 'GO' : null
  return (
    <div className="hud">
      <div className="scoreline" data-hud="scoreboard">
        <span className="filament bleu outer" />
        <span className="team bleu">BLEU {hud.scoreBleu}</span>
        <span className="filament bleu" />
        <span className="clock">{formatClock(hud.remaining)}</span>
        <span className="filament rouge" />
        <span className="team rouge">{hud.scoreRouge} ROUGE</span>
        <span className="filament rouge outer" />
      </div>

      <button
        type="button"
        className="pause-btn"
        onClick={onPause}
        aria-label={paused ? 'Reprendre' : 'Pause'}
      >
        <span />
        <span />
      </button>

      <div className="boost-hud" data-hud="energy">
        <div className="boost-track">
          <i style={{ width: `${Math.max(0, Math.min(100, hud.energy))}%` }} />
        </div>
        <span>BOOST</span>
      </div>

      {hud.toast ? (
        <div className="toast" data-hud="toast">
          {hud.toast}
        </div>
      ) : null}

      {countdownLabel ? <div className="countdown-banner">{countdownLabel}</div> : null}
      {paused ? <div className="pause-banner">Pause</div> : null}
    </div>
  )
}

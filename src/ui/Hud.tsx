import { DASH_COOLDOWN, EMP_COOLDOWN, SHIELD_COOLDOWN, formatClock } from '../game'
import type { HudSnapshot } from '../render/GameCanvas'

function Power({
  label,
  cooldown,
  max,
}: {
  label: string
  cooldown: number
  max: number
}) {
  const ready = cooldown <= 0.02
  const fill = ready ? 1 : 1 - cooldown / max
  return (
    <div className={`power ${ready ? 'ready' : ''}`} aria-label={label}>
      <span>{label}</span>
      <i style={{ transform: `scaleX(${fill})` }} />
    </div>
  )
}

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
        {hud.playMode === 'libre' ? (
          <>
            <span className="filament bleu outer" />
            <span className="team bleu">JEU LIBRE</span>
            <span className="filament bleu" />
            <span className="clock">{formatClock(hud.remaining)}</span>
            <span className="filament rouge" />
          </>
        ) : (
          <>
            <span className="filament bleu outer" />
            <span className="team bleu">BLEU {hud.scoreBleu}</span>
            <span className="filament bleu" />
            <span className="clock">{formatClock(hud.remaining)}</span>
            <span className="filament rouge" />
            <span className="team rouge">{hud.scoreRouge} ROUGE</span>
            <span className="filament rouge outer" />
          </>
        )}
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
        <span>B O O S T</span>
      </div>

      <div className="powers" data-hud="abilities">
        <Power label="Bouclier" cooldown={hud.shieldCooldown} max={SHIELD_COOLDOWN} />
        <Power label="Onde" cooldown={hud.empCooldown} max={EMP_COOLDOWN} />
        <Power label="Dash" cooldown={hud.dashCooldown} max={DASH_COOLDOWN} />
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

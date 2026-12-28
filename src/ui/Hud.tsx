import { DASH_COOLDOWN, EMP_COOLDOWN, SHIELD_COOLDOWN, formatClock } from '../game'
import type { HudSnapshot } from '../render/GameCanvas'
import { Minimap } from './Minimap'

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
            <span className="team bleu">SURVIE {formatClock(hud.remaining)}</span>
            <span className="clock">BONUS {hud.bonusCount}</span>
          </>
        ) : (
          <>
            <span className="team bleu">BLEU {hud.scoreBleu}</span>
            <span className="clock">{formatClock(hud.remaining)}</span>
            <span className="team rouge">{hud.scoreRouge} ROUGE</span>
          </>
        )}
      </div>

      <Minimap map={hud.minimap} />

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

      <div className="powers" data-hud="abilities">
        <Power label="Bouclier" cooldown={hud.shieldCooldown} max={SHIELD_COOLDOWN} />
        <Power label="Onde" cooldown={hud.empCooldown} max={EMP_COOLDOWN} />
        <Power label="Dash" cooldown={hud.dashCooldown} max={DASH_COOLDOWN} />
      </div>

      <div className={`danger left ${hud.danger.left > 0.15 ? 'on' : ''}`} style={{ opacity: hud.danger.left }} />
      <div className={`danger right ${hud.danger.right > 0.15 ? 'on' : ''}`} style={{ opacity: hud.danger.right }} />
      <div className={`danger front ${hud.danger.front > 0.2 ? 'on' : ''}`} style={{ opacity: hud.danger.front * 0.85 }} />

      {hud.boostActive ? <div className="speed-lines" aria-hidden="true" /> : null}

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

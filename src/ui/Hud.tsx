import { SHIELD_COOLDOWN, EMP_COOLDOWN, DASH_COOLDOWN, difficultyLabel, formatClock, type Difficulty } from '../game'
import type { HudSnapshot } from '../render/GameCanvas'

function Ability({
  label,
  keyName,
  cooldown,
  max,
  active,
}: {
  label: string
  keyName: string
  cooldown: number
  max: number
  active?: boolean
}) {
  const ready = cooldown <= 0.02
  const fill = ready ? 1 : 1 - cooldown / max
  return (
    <div className={`ability ${ready ? 'ready' : ''} ${active ? 'active' : ''}`} data-ability={keyName}>
      <span className="ability-key">{keyName}</span>
      <span className="ability-label">{label}</span>
      <span className="ability-fill" style={{ transform: `scaleY(${fill})` }} />
    </div>
  )
}

export function MatchHud({
  hud,
  difficulty,
  paused,
  onPause,
  onRestart,
}: {
  hud: HudSnapshot
  difficulty: Difficulty
  paused: boolean
  onPause: () => void
  onRestart: () => void
}) {
  const countdownLabel =
    hud.countdown > 0.05 ? String(Math.max(1, Math.ceil(hud.countdown))) : hud.countdown > 0 ? 'GO' : null
  return (
    <div className="hud">
      <div className="scoreboard" data-hud="scoreboard">
        <div className="score bleu">
          <span className="pill-team">BLEU</span>
          <strong>{hud.scoreBleu}</strong>
        </div>
        <div className="clock">
          <strong>{formatClock(hud.remaining)}</strong>
          <span>PREMIER À 30 · {difficultyLabel(difficulty).toUpperCase()}</span>
        </div>
        <div className="score rouge">
          <strong>{hud.scoreRouge}</strong>
          <span className="pill-team">ROUGE</span>
        </div>
      </div>

      <div className="hud-tools">
        <button type="button" className="icon-btn" onClick={onPause} aria-label={paused ? 'Reprendre' : 'Pause'}>
          {paused ? '▶' : '❚❚'}
        </button>
        <button type="button" className="icon-btn" onClick={onRestart} aria-label="Recommencer">
          ↺
        </button>
      </div>

      <div className="energy" data-hud="energy">
        <span>Énergie</span>
        <div className="energy-bar">
          <i style={{ width: `${Math.max(0, Math.min(100, hud.energy))}%` }} />
        </div>
      </div>

      <div className="abilities" data-hud="abilities">
        <Ability label="Bouclier" keyName="Q" cooldown={hud.shieldCooldown} max={SHIELD_COOLDOWN} />
        <Ability label="Onde" keyName="E" cooldown={hud.empCooldown} max={EMP_COOLDOWN} />
        <Ability label="Dash" keyName="F" cooldown={hud.dashCooldown} max={DASH_COOLDOWN} />
        <Ability label="Boost" keyName="Espace" cooldown={0} max={1} active={hud.boostActive} />
      </div>

      {hud.toast ? (
        <div className="toast" data-hud="toast">
          <strong>ÉLIMINATION !</strong>
          <span>{hud.toast}</span>
        </div>
      ) : null}

      {countdownLabel ? <div className="countdown-banner">{countdownLabel}</div> : null}
      {paused ? <div className="pause-banner">Pause</div> : null}
    </div>
  )
}

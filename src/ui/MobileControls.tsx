import type { ControlState } from '../input/controls'

function hold(
  controls: ControlState,
  key: keyof ControlState,
  value: boolean,
): void {
  if (key === 'pausePressed') return
  controls[key] = value
}

export function MobileControls({ controls }: { controls: ControlState }) {
  const bind = (key: keyof ControlState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      hold(controls, key, true)
    },
    onPointerUp: () => hold(controls, key, false),
    onPointerCancel: () => hold(controls, key, false),
    onPointerLeave: () => hold(controls, key, false),
  })

  return (
    <div className="mobile-controls">
      <div className="steer">
        <button type="button" className="touch-btn" data-mobile-control="gauche" {...bind('left')}>
          ◀
        </button>
        <button type="button" className="touch-btn" data-mobile-control="droite" {...bind('right')}>
          ▶
        </button>
      </div>
      <div className="mobile-abilities">
        <button type="button" className="touch-btn small" data-mobile-control="q" {...bind('bouclier')}>
          Q
        </button>
        <button type="button" className="touch-btn small" data-mobile-control="e" {...bind('emp')}>
          E
        </button>
        <button type="button" className="touch-btn small" data-mobile-control="f" {...bind('dash')}>
          F
        </button>
        <button type="button" className="touch-btn boost" data-mobile-control="boost" {...bind('boost')}>
          Boost
        </button>
      </div>
    </div>
  )
}

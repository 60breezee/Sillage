import { useEffect, useRef, useState } from 'react'
import { touchSide, type ControlState } from '../input/controls'

function hold(controls: ControlState, key: keyof ControlState, value: boolean): void {
  if (key === 'pausePressed') return
  controls[key] = value
}

export function MobileControls({
  controls,
  energy,
  race = false,
}: {
  controls: ControlState
  energy: number
  race?: boolean
}) {
  const pointers = useRef(new Map<number, 'left' | 'right'>())
  const [hint, setHint] = useState(true)
  const hintGone = useRef(false)

  const hideHint = () => {
    if (hintGone.current) return
    hintGone.current = true
    setHint(false)
  }

  const syncSteer = () => {
    let left = false
    let right = false
    for (const side of pointers.current.values()) {
      if (side === 'left') left = true
      if (side === 'right') right = true
    }
    controls.left = left
    controls.right = right
  }

  useEffect(() => {
    const timer = window.setTimeout(hideHint, 2400)
    return () => window.clearTimeout(timer)
  }, [])

  const onSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-mobile-control]')) return
    e.preventDefault()
    pointers.current.set(e.pointerId, touchSide(e.clientX, window.innerWidth))
    e.currentTarget.setPointerCapture(e.pointerId)
    syncSteer()
    hideHint()
  }

  const onSteerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, touchSide(e.clientX, window.innerWidth))
    syncSteer()
  }

  const onSteerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    syncSteer()
  }

  const bind = (key: keyof ControlState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault()
      e.stopPropagation()
      hold(controls, key, true)
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation()
      hold(controls, key, false)
    },
    onPointerCancel: () => hold(controls, key, false),
  })

  const fill = Math.max(0, Math.min(100, energy))

  return (
    <div
      className="mobile-controls"
      data-touch-steer="1"
      onPointerDown={onSteerDown}
      onPointerMove={onSteerMove}
      onPointerUp={onSteerUp}
      onPointerCancel={onSteerUp}
    >
      <div className="touch-zone left" data-touch-zone="left" aria-hidden="true">
        <span>‹ Gauche</span>
      </div>
      <div className="touch-zone right" data-touch-zone="right" aria-hidden="true">
        <span>Droite ›</span>
      </div>
      {hint ? <div className="steer-hint">Moitié gauche : virer à gauche. Moitié droite : virer à droite.</div> : null}
      <div className="mobile-abilities">
        {race ? (
          <>
            <button type="button" className="touch-btn small" data-mobile-control="drift" aria-label="Drift" {...bind('bouclier')}>
              Drift
            </button>
            <button type="button" className="touch-btn small" data-mobile-control="brake" aria-label="Frein" {...bind('brake')}>
              Frein
            </button>
            <button type="button" className="touch-btn small" data-mobile-control="nitro" aria-label="Nitro" {...bind('boost')}>
              Nitro
            </button>
            <button type="button" className="touch-btn boost" data-mobile-control="throttle" {...bind('throttle')}>
              <span>Gaz</span>
            </button>
          </>
        ) : (
          <>
            <button type="button" className="touch-btn small" data-mobile-control="q" aria-label="Bouclier" {...bind('bouclier')}>
              Bouclier
            </button>
            <button type="button" className="touch-btn small" data-mobile-control="e" aria-label="Onde" {...bind('emp')}>
              Onde
            </button>
            <button type="button" className="touch-btn small" data-mobile-control="f" aria-label="Dash" {...bind('dash')}>
              Dash
            </button>
            <button type="button" className="touch-btn boost" data-mobile-control="boost" {...bind('boost')}>
              <i className="boost-fill" style={{ width: `${fill}%` }} />
              <span>Boost</span>
            </button>
          </>
        )}
      </div>
    </div>
  )
}

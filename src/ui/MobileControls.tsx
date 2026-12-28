import { useEffect, useRef, useState } from 'react'
import type { ControlState } from '../input/controls'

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
  const pointers = useRef(new Map<number, { side: 'left' | 'right'; startX: number }>())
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
    for (const pointer of pointers.current.values()) {
      if (pointer.side === 'left') left = true
      if (pointer.side === 'right') right = true
    }
    controls.left = left
    controls.right = right
  }

  useEffect(() => {
    const timer = window.setTimeout(hideHint, 2200)
    return () => window.clearTimeout(timer)
  }, [])

  const zone = window.innerWidth * 0.46
  const sideFor = (clientX: number, startX: number): 'left' | 'right' => {
    const delta = clientX - startX
    if (Math.abs(delta) > 16) return delta < 0 ? 'left' : 'right'
    return clientX < zone / 2 ? 'left' : 'right'
  }

  const onSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-mobile-control]')) return
    if (e.clientX > zone) return
    e.preventDefault()
    pointers.current.set(e.pointerId, {
      side: e.clientX < zone / 2 ? 'left' : 'right',
      startX: e.clientX,
    })
    e.currentTarget.setPointerCapture(e.pointerId)
    syncSteer()
    hideHint()
  }

  const onSteerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pointer = pointers.current.get(e.pointerId)
    if (!pointer) return
    pointer.side = sideFor(e.clientX, pointer.startX)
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
      <div className="steer-pad" aria-hidden="true">
        <span className="steer-arrow">‹</span>
        <span className="steer-ring" />
        <span className="steer-arrow">›</span>
      </div>
      {hint ? <div className="steer-hint">Pouce gauche pour diriger</div> : null}
      <div className="mobile-abilities">
        {race ? (
          <>
            <button type="button" className="touch-btn small" data-mobile-control="brake" aria-label="Frein" {...bind('brake')}>
              Frein
            </button>
            <button type="button" className="touch-btn boost" data-mobile-control="throttle" {...bind('throttle')}>
              <span>Gaz</span>
            </button>
          </>
        ) : (
          <>
        <button type="button" className="touch-btn small" data-mobile-control="look-left" aria-label="Regard gauche" {...bind('lookLeft')}>
          Regard G
        </button>
        <button type="button" className="touch-btn small" data-mobile-control="look-right" aria-label="Regard droite" {...bind('lookRight')}>
          Regard D
        </button>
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

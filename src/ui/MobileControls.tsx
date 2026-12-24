import { useEffect, useRef, useState } from 'react'
import type { ControlState } from '../input/controls'

function hold(controls: ControlState, key: keyof ControlState, value: boolean): void {
  if (key === 'pausePressed') return
  controls[key] = value
}

export function MobileControls({ controls, energy }: { controls: ControlState; energy: number }) {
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
    const timer = window.setTimeout(hideHint, 2400)
    return () => window.clearTimeout(timer)
  }, [])

  const sideFor = (clientX: number, startX: number): 'left' | 'right' => {
    const delta = clientX - startX
    if (Math.abs(delta) > 18) return delta < 0 ? 'left' : 'right'
    return clientX < window.innerWidth / 2 ? 'left' : 'right'
  }

  const onSteerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-mobile-control]')) return
    e.preventDefault()
    pointers.current.set(e.pointerId, {
      side: e.clientX < window.innerWidth / 2 ? 'left' : 'right',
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
      {hint ? <div className="steer-hint">Touchez gauche ou droite</div> : null}
      <div className="mobile-abilities">
        <button type="button" className="touch-btn small" data-mobile-control="q" aria-label="Bouclier Q" {...bind('bouclier')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3.2 19 6v5.1c0 4.3-2.8 7.4-7 8.7-4.2-1.3-7-4.4-7-8.7V6l7-2.8Z" />
          </svg>
          <span>Q</span>
        </button>
        <button type="button" className="touch-btn small" data-mobile-control="e" aria-label="Onde E" {...bind('emp')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 12.8a1.4 1.4 0 1 0 0-2.8 1.4 1.4 0 0 0 0 2.8Z" />
            <path d="M7.4 8.2a6.2 6.2 0 0 0 0 7.6M16.6 8.2a6.2 6.2 0 0 1 0 7.6M4.6 5.6a10 10 0 0 0 0 12.8M19.4 5.6a10 10 0 0 1 0 12.8" />
          </svg>
          <span>E</span>
        </button>
        <button type="button" className="touch-btn small" data-mobile-control="f" aria-label="Dash F" {...bind('dash')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h11.2M12.2 6.8 18.8 12l-6.6 5.2" />
          </svg>
          <span>F</span>
        </button>
        <button type="button" className="touch-btn boost" data-mobile-control="boost" {...bind('boost')}>
          <i className="boost-fill" style={{ width: `${fill}%` }} />
          <span>Boost</span>
        </button>
      </div>
    </div>
  )
}

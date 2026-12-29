import { useEffect, useState } from 'react'
import { getLoadProgress, subscribeLoadProgress, type LoadProgress } from '../load/progress'

export function LoadingScreen({ visible }: { visible: boolean }) {
  const [progress, setProgress] = useState<LoadProgress>(getLoadProgress)
  useEffect(() => subscribeLoadProgress(setProgress), [])
  if (!visible) return null
  const pct = Math.round(progress.ratio * 100)
  return (
    <div className="loader" data-loading="1" role="status" aria-live="polite" aria-label="Chargement de Sillage">
      <div className="loader-card">
        <p className="loader-kicker">Sillage</p>
        <h2>Préparation de la piste</h2>
        <div className="loader-track" aria-hidden="true">
          <i style={{ width: `${pct}%` }} />
        </div>
        <p className="loader-meta">
          <span>{progress.label}</span>
          <strong>{pct}%</strong>
        </p>
      </div>
    </div>
  )
}

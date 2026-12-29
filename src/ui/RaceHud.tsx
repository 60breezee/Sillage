import { useEffect, useRef, useState } from 'react'
import type { RaceHud as RaceHudState } from '../race/RaceCanvas'
import { formatRaceTime } from '../race/sim'
import { buildTrack, type TrackId } from '../race/tracks'

export function RaceHud({
  hud,
  trackId,
  paused,
}: {
  hud: RaceHudState
  trackId: TrackId
  paused: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const track = buildTrack(trackId)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    for (const sample of track.samples) {
      minX = Math.min(minX, sample.x)
      maxX = Math.max(maxX, sample.x)
      minZ = Math.min(minZ, sample.z)
      maxZ = Math.max(maxZ, sample.z)
    }
    const pad = 10
    const sx = (canvas.width - pad * 2) / Math.max(1, maxX - minX)
    const sz = (canvas.height - pad * 2) / Math.max(1, maxZ - minZ)
    const scale = Math.min(sx, sz)
    const px = (x: number) => pad + (x - minX) * scale
    const py = (z: number) => canvas.height - pad - (z - minZ) * scale
    ctx.strokeStyle = '#8b97a3'
    ctx.lineWidth = 3
    ctx.beginPath()
    track.samples.forEach((sample, index) => {
      if (index === 0) ctx.moveTo(px(sample.x), py(sample.z))
      else ctx.lineTo(px(sample.x), py(sample.z))
    })
    ctx.closePath()
    ctx.stroke()
    for (const rider of hud.map) {
      ctx.fillStyle = rider.player ? '#146cff' : '#ff3b1f'
      ctx.beginPath()
      ctx.arc(px(rider.x), py(rider.z), rider.player ? 4 : 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }, [hud, trackId])

  const countdown = hud.countdown > 0.05 ? String(Math.ceil(hud.countdown)) : null

  return (
    <div className={`hud ${hud.nitroTier === 2 ? 'nitro-perfect' : hud.nitroTier === 1 ? 'nitro-on' : ''}`}>
      <div className="race-board" data-hud="race">
        <strong>{hud.place}<small>/{hud.total}</small></strong>
        <span>Tour {Math.max(1, hud.lap)}/{hud.laps}</span>
        <span>{formatRaceTime(hud.time)}</span>
        <b className="speed-readout">{Math.round(hud.speed)}<small> km/h</small></b>
      </div>
      <canvas ref={canvasRef} className="minimap" width={148} height={112} aria-label="Carte du circuit" />
      <div className={`nitro-gauge ${hud.nitroTier === 2 ? 'perfect' : hud.nitroTier === 1 ? 'on' : ''}`} data-hud="nitro">
        <i style={{ width: `${Math.max(0, Math.min(100, hud.nitro))}%` }} />
        <b className="perfect-zone" />
        <span>{hud.nitroTier === 2 ? 'PERFECT' : 'NITRO'}</span>
      </div>
      {hud.drifting ? <div className="race-toast">DRIFT</div> : null}
      {hud.toast ? <div className="race-toast" data-hud="toast">{hud.toast}</div> : null}
      {hud.nitroTier > 0 || hud.speed > 70 ? <div className={`speed-lines ${hud.nitroTier === 2 ? 'perfect' : ''}`} aria-hidden="true" /> : null}
      {hud.nitroTier === 2 ? <div className="nitro-flash" aria-hidden="true" /> : null}
      {countdown ? <div className="countdown-banner">{countdown}</div> : null}
      {paused ? <div className="pause-banner">Pause</div> : null}
    </div>
  )
}

export function RacePodium({
  hud,
  stars,
  best,
  onReplay,
  onTrack,
  onBike,
}: {
  hud: RaceHudState
  stars: number
  best: number | null
  onReplay: () => void
  onTrack: () => void
  onBike: () => void
}) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    setShown(0)
    const timer = window.setInterval(() => {
      setShown((value) => {
        if (value >= stars) {
          window.clearInterval(timer)
          return value
        }
        return value + 1
      })
    }, 280)
    return () => window.clearInterval(timer)
  }, [stars])
  return (
    <div className="modal-backdrop">
      <div className="modal results" role="dialog" aria-labelledby="podium-titre">
        <h2 id="podium-titre">Résultats</h2>
        <p className="result-stars" aria-label={`${stars} étoiles`}>
          {Array.from({ length: 5 }, (_, index) => (
            <span key={index} className={index < shown ? 'star on' : 'star'}>★</span>
          ))}
        </p>
        <ol className="podium-list">
          {hud.order.map((rider) => (
            <li key={rider.name} className={rider.player ? 'me' : ''}>
              <span>{rider.name}</span>
              <span>{rider.finished ? formatRaceTime(rider.time) : `+${rider.gap.toFixed(2)} s`}</span>
            </li>
          ))}
        </ol>
        {best !== null ? <p className="modal-score">Record {formatRaceTime(best)}</p> : null}
        <button type="button" className="primary" onClick={onReplay}>Course suivante</button>
        <button type="button" className="ghost" onClick={onTrack}>Changer de circuit</button>
        <button type="button" className="ghost" onClick={onBike}>Changer de moto</button>
      </div>
    </div>
  )
}

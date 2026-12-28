import { useEffect, useRef } from 'react'
import type { RaceHud as RaceHudState } from '../race/RaceCanvas'
import { formatRaceTime } from '../race/sim'
import { buildTrack, type TrackId } from '../race/tracks'

export function RaceHud({
  hud,
  trackId,
  paused,
  onPause,
}: {
  hud: RaceHudState
  trackId: TrackId
  paused: boolean
  onPause: () => void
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
    <div className="hud">
      <div className="race-board" data-hud="race">
        <strong>{hud.place}/{hud.total}</strong>
        <span>Tour {Math.max(1, hud.lap)}/{hud.laps}</span>
        <span>{formatRaceTime(hud.time)}</span>
        <span>{Math.round(hud.speed)} km/h</span>
      </div>
      <canvas ref={canvasRef} className="minimap" width={148} height={112} aria-label="Carte du circuit" />
      <button type="button" className="pause-btn" onClick={onPause} aria-label={paused ? 'Reprendre' : 'Pause'}>
        <span />
        <span />
      </button>
      {countdown ? <div className="countdown-banner">{countdown}</div> : null}
      {paused ? <div className="pause-banner">Pause</div> : null}
    </div>
  )
}

export function RacePodium({
  hud,
  onReplay,
  onTrack,
  onBike,
}: {
  hud: RaceHudState
  onReplay: () => void
  onTrack: () => void
  onBike: () => void
}) {
  return (
    <div className="modal-backdrop">
      <div className="modal" role="dialog" aria-labelledby="podium-titre">
        <h2 id="podium-titre">Podium</h2>
        <ol className="podium-list">
          {hud.order.map((rider, index) => (
            <li key={rider.name}>
              {index + 1}. {rider.name} · {formatRaceTime(rider.time)}
            </li>
          ))}
        </ol>
        <button type="button" className="primary" onClick={onReplay}>Rejouer</button>
        <button type="button" className="ghost" onClick={onTrack}>Changer de circuit</button>
        <button type="button" className="ghost" onClick={onBike}>Changer de moto</button>
      </div>
    </div>
  )
}

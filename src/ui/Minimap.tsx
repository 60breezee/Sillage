import { useEffect, useRef } from 'react'
import type { MinimapSnapshot } from '../render/GameCanvas'

export function Minimap({ map }: { map: MinimapSnapshot }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#c5ced6'
    ctx.lineWidth = 2
    ctx.strokeRect(6, 6, w - 12, h - 12)

    const toX = (x: number) => 8 + ((x + map.halfW) / (map.halfW * 2)) * (w - 16)
    const toY = (z: number) => 8 + ((map.halfD - z) / (map.halfD * 2)) * (h - 16)

    ctx.fillStyle = '#d5dbe1'
    for (const obstacle of map.obstacles) {
      const x = toX(obstacle.minX)
      const y = toY(obstacle.maxZ)
      ctx.fillRect(x, y, Math.max(2, toX(obstacle.maxX) - x), Math.max(2, toY(obstacle.minZ) - y))
    }

    for (const trail of map.trails) {
      ctx.fillStyle = trail.team === 'bleu' ? '#146cff' : '#ff3b1f'
      ctx.fillRect(toX(trail.x) - 1, toY(trail.z) - 1, 2.2, 2.2)
    }

    for (const pickup of map.pickups) {
      ctx.fillStyle = pickup.kind === 'eclair' ? '#146cff' : '#ff3b1f'
      ctx.beginPath()
      ctx.arc(toX(pickup.x), toY(pickup.z), 3, 0, Math.PI * 2)
      ctx.fill()
    }

    for (const bike of map.bikes) {
      if (!bike.alive) continue
      ctx.fillStyle = bike.team === 'bleu' ? '#0b3f9c' : '#9d1d0c'
      ctx.beginPath()
      ctx.arc(toX(bike.x), toY(bike.z), bike.player ? 4.2 : 3, 0, Math.PI * 2)
      ctx.fill()
    }
  }, [map])

  return <canvas ref={canvasRef} className="minimap" width={148} height={112} aria-label="Mini-carte" />
}

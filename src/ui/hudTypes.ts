import type { MatchState, PlayMode } from '../game'

export interface MinimapSnapshot {
  halfW: number
  halfD: number
  bikes: Array<{ x: number; z: number; team: 'bleu' | 'rouge'; alive: boolean; player: boolean }>
  trails: Array<{ x: number; z: number; team: 'bleu' | 'rouge' }>
  pickups: Array<{ x: number; z: number; kind: 'eclair' | 'anneau' }>
  obstacles: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>
}

export interface HudSnapshot {
  remaining: number
  scoreBleu: number
  scoreRouge: number
  energy: number
  shieldCooldown: number
  empCooldown: number
  dashCooldown: number
  boostActive: boolean
  ended: boolean
  winner: MatchState['winner']
  toast: string | null
  playerAlive: boolean
  playerHeading: number
  countdown: number
  playMode: PlayMode
  bonusCount: number
  danger: { left: number; right: number; front: number }
  minimap: MinimapSnapshot
}

export const EMPTY_MINIMAP: MinimapSnapshot = {
  halfW: 46,
  halfD: 34,
  bikes: [],
  trails: [],
  pickups: [],
  obstacles: [],
}

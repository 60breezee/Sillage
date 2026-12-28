export type Team = 'bleu' | 'rouge'
export type Difficulty = 'detente' | 'normal' | 'feroce'
export type PlayMode = 'match' | 'libre'
export type PickupKind = 'eclair' | 'anneau'
export type Winner = Team | 'nul'

export interface BikeInput {
  turn: number
  boost: boolean
  bouclier: boolean
  emp: boolean
  dash: boolean
}

export interface Obstacle {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

export interface Pickup {
  id: number
  kind: PickupKind
  x: number
  z: number
  alive: boolean
}

export interface TrailBuffer {
  xs: Float32Array
  zs: Float32Array
  ts: Float32Array
  head: number
  count: number
  lastX: number
  lastZ: number
  hasLast: boolean
}

export interface Bike {
  id: number
  team: Team
  isPlayer: boolean
  name: string
  x: number
  z: number
  heading: number
  speed: number
  alive: boolean
  respawnTimer: number
  invulnTimer: number
  energy: number
  shieldTimer: number
  shieldCooldown: number
  empCooldown: number
  dashCooldown: number
  dashTimer: number
  boostActive: boolean
  speedBuffTimer: number
  grinding: boolean
  trail: TrailBuffer
  spawnX: number
  spawnZ: number
  spawnHeading: number
  turnVisual: number
}

export type GameEvent =
  | {
      type: 'takedown'
      victimId: number
      victimName: string
      victimTeam: Team
      killerName: string
      killerTeam: Team
      cause: 'mur' | 'borne' | 'sillage' | 'propre'
      x: number
      z: number
    }
  | { type: 'pickup'; bikeId: number; kind: PickupKind; x: number; z: number }
  | { type: 'ability'; bikeId: number; ability: 'bouclier' | 'emp' | 'dash' | 'boost' }
  | { type: 'fin'; winner: Winner }

export interface MatchState {
  tick: number
  time: number
  remaining: number
  scoreBleu: number
  scoreRouge: number
  bikes: Bike[]
  pickups: Pickup[]
  obstacles: Obstacle[]
  events: GameEvent[]
  ended: boolean
  winner: Winner | null
  rngState: number
  nextPickupAt: number
  pickupSerial: number
  difficulty: Difficulty
  seed: number
  countdown: number
  playMode: PlayMode
  halfW: number
  halfD: number
  bonusCount: number
}

export interface MatchConfig {
  seed?: number
  difficulty?: Difficulty
  openingCountdown?: boolean
  playMode?: PlayMode
  withBots?: boolean
}

export const EMPTY_INPUT: BikeInput = {
  turn: 0,
  boost: false,
  bouclier: false,
  emp: false,
  dash: false,
}

export const FIXED_DT = 1 / 60
export const MAX_FRAME_DT = 0.1
export const MAX_STEPS_PER_FRAME = 6

export const ARENA_HALF_W = 46
export const ARENA_HALF_D = 34
export const FREE_HALF_W = 92
export const FREE_HALF_D = 70
export const BIKE_RADIUS = 0.82
export const TRAIL_RADIUS = 0.38

export const BASE_SPEED = 15.2
export const BOOST_MULT = 1.48
export const DASH_MULT = 1.72
export const SPEED_BUFF_MULT = 1.14
export const TURN_RATE = 4.35

export const TRAIL_TTL = 5.2
export const TRAIL_SAMPLE = 0.48
export const TRAIL_CAPACITY = 220
export const OWN_TRAIL_GRACE = 1.05
export const OWN_TRAIL_SKIP = 8

export const MATCH_DURATION = 180
export const LIBRE_DURATION = 240
export const MATCH_COUNTDOWN = 3
export const WIN_SCORE = 30
export const RESPAWN_DELAY = 2
export const INVULN_DURATION = 1.65

export const ENERGY_MAX = 100
export const ENERGY_REGEN = 7.5
export const BOOST_DRAIN = 24
export const LIGHTNING_ENERGY = 52
export const RING_ENERGY = 22

export const SHIELD_DURATION = 2.4
export const SHIELD_COOLDOWN = 9
export const EMP_COOLDOWN = 11
export const EMP_RADIUS = 11.5
export const EMP_PUSH = 2.4
export const DASH_DURATION = 0.3
export const DASH_COOLDOWN = 5.6
export const SPEED_BUFF_DURATION = 1.8
export const GRIND_GAP = 0.78
export const GRIND_MULT = 1.14
export const GRIND_ENERGY = 16
export const GRIND_PARALLEL = 0.42

export const PICKUP_RADIUS = 1.35
export const MAX_PICKUPS = 4
export const PICKUP_INTERVAL = 3.4

export const TEAM_BLEU = 'bleu' as const
export const TEAM_ROUGE = 'rouge' as const

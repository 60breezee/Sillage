import { describe, expect, it } from 'vitest'
import {
  ARENA_HALF_W,
  BIKE_RADIUS,
  EMPTY_INPUT,
  GRIND_MULT,
  BASE_SPEED,
  FIXED_DT,
  OWN_TRAIL_GRACE,
  WIN_SCORE,
  applySteps,
  consumeSteps,
  createClock,
  createMatch,
  createTrail,
  distPointToSegment,
  findTrailHit,
  hashMatch,
  hitsArenaWall,
  isGrinding,
  pushTrailPoint,
  stepMatch,
  thinkBot,
  trailHitsBike,
} from '../src/game'
import type { BikeInput } from '../src/game'

const idle: BikeInput = { ...EMPTY_INPUT }

function disarmInvuln(match: ReturnType<typeof createMatch>): void {
  for (const bike of match.bikes) bike.invulnTimer = 0
}

describe('collisions de traînée', () => {
  it('mesure la distance point-segment', () => {
    expect(distPointToSegment(0, 1, -2, 0, 2, 0)).toBeCloseTo(1, 5)
    expect(distPointToSegment(3, 0, -2, 0, 2, 0)).toBeCloseTo(1, 5)
  })

  it('ignore le sillage d’un coéquipier', () => {
    const match = createMatch({ seed: 7 })
    disarmInvuln(match)
    const victim = match.bikes[0]
    const ally = match.bikes[1]
    victim.x = 0
    victim.z = 0
    victim.heading = 0
    victim.trail = createTrail()
    ally.trail = createTrail()
    pushTrailPoint(ally.trail, -2, 0.1, match.time)
    pushTrailPoint(ally.trail, 2, 0.1, match.time)
    expect(findTrailHit(match, victim)).toBeNull()
    stepMatch(match, idle, FIXED_DT)
    expect(victim.alive).toBe(true)
  })

  it('détecte un impact contre une traînée adverse', () => {
    const match = createMatch({ seed: 7 })
    disarmInvuln(match)
    const victim = match.bikes[0]
    const foe = match.bikes[3]
    victim.x = 0
    victim.z = 0
    victim.heading = 0
    foe.trail = createTrail()
    pushTrailPoint(foe.trail, -2, 0.1, match.time)
    pushTrailPoint(foe.trail, 2, 0.1, match.time)
    expect(trailHitsBike(foe.trail, victim, match.time, false)).toBe(true)
    const hit = findTrailHit(match, victim)
    expect(hit?.ownerId).toBe(3)
    expect(hit?.own).toBe(false)
  })
})

describe('fenêtre de grâce sur sa propre traînée', () => {
  it('ignore la traînée récente du pilote', () => {
    const match = createMatch({ seed: 3 })
    const bike = match.bikes[0]
    bike.trail = createTrail()
    bike.x = 0
    bike.z = 0
    for (let i = 0; i < 10; i += 1) {
      pushTrailPoint(bike.trail, -4 + i * 0.5, 0, match.time)
    }
    bike.x = 0.2
    bike.z = 0.05
    expect(trailHitsBike(bike.trail, bike, match.time, true)).toBe(false)
  })

  it('redevient mortelle après la grâce', () => {
    const match = createMatch({ seed: 3 })
    const bike = match.bikes[0]
    bike.trail = createTrail()
    for (let i = 0; i < 20; i += 1) {
      pushTrailPoint(bike.trail, -8 + i * 0.5, 0, 0)
    }
    bike.x = -6.2
    bike.z = 0.05
    const later = OWN_TRAIL_GRACE + 0.2
    expect(trailHitsBike(bike.trail, bike, later, true)).toBe(true)
  })

  it('survit à un virage serré immédiat', () => {
    const match = createMatch({ seed: 11, difficulty: 'detente' })
    disarmInvuln(match)
    const bike = match.bikes[0]
    bike.x = 0
    bike.z = 0
    bike.heading = 0
    bike.trail = createTrail()
    const turnLeft: BikeInput = { ...EMPTY_INPUT, turn: -1 }
    for (let i = 0; i < 18; i += 1) stepMatch(match, turnLeft, FIXED_DT)
    expect(bike.alive).toBe(true)
  })
})

describe('murs et score', () => {
  it('élimine une moto qui percute le mur', () => {
    const match = createMatch({ seed: 5 })
    disarmInvuln(match)
    const bike = match.bikes[0]
    bike.x = ARENA_HALF_W - BIKE_RADIUS - 0.05
    bike.z = 0
    bike.heading = Math.PI / 2
    bike.trail = createTrail()
    expect(hitsArenaWall(ARENA_HALF_W, 0)).toBe(true)
    stepMatch(match, idle, FIXED_DT)
    expect(bike.alive).toBe(false)
    expect(match.scoreRouge).toBe(1)
    expect(match.events.some((e) => e.type === 'takedown' && e.cause === 'mur')).toBe(true)
  })

  it('attribue le point à l’équipe adverse lors d’un takedown', () => {
    const match = createMatch({ seed: 9 })
    disarmInvuln(match)
    const victim = match.bikes[0]
    const foe = match.bikes[3]
    victim.x = 0
    victim.z = 0
    victim.heading = 0
    victim.trail = createTrail()
    foe.trail = createTrail()
    pushTrailPoint(foe.trail, -3, 0, match.time - 1)
    pushTrailPoint(foe.trail, 3, 0, match.time - 1)
    victim.x = 0
    victim.z = 0.9
    victim.heading = Math.PI
    stepMatch(match, idle, FIXED_DT)
    expect(victim.alive).toBe(false)
    expect(match.scoreRouge).toBeGreaterThanOrEqual(1)
  })

  it('termine le match au premier à 30', () => {
    const match = createMatch({ seed: 2 })
    disarmInvuln(match)
    match.scoreRouge = WIN_SCORE - 1
    const bike = match.bikes[0]
    bike.x = ARENA_HALF_W - BIKE_RADIUS - 0.02
    bike.z = 4
    bike.heading = Math.PI / 2
    bike.trail = createTrail()
    stepMatch(match, idle, FIXED_DT)
    expect(match.scoreRouge).toBe(WIN_SCORE)
    expect(match.ended).toBe(true)
    expect(match.winner).toBe('rouge')
  })
})

describe('compétences et délais', () => {
  it('active le bouclier puis impose un temps de recharge', () => {
    const match = createMatch({ seed: 4 })
    const bike = match.bikes[0]
    stepMatch(match, { ...EMPTY_INPUT, bouclier: true }, FIXED_DT)
    expect(bike.shieldTimer).toBeGreaterThan(2)
    expect(bike.shieldCooldown).toBeGreaterThan(8)
    const cd = bike.shieldCooldown
    stepMatch(match, { ...EMPTY_INPUT, bouclier: true }, FIXED_DT)
    expect(bike.shieldCooldown).toBeLessThan(cd)
    expect(bike.shieldTimer).toBeGreaterThan(1.9)
  })

  it('le bouclier absorbe un impact de traînée adverse', () => {
    const match = createMatch({ seed: 8 })
    disarmInvuln(match)
    const victim = match.bikes[0]
    const foe = match.bikes[3]
    victim.x = 0
    victim.z = 0
    victim.heading = 0
    victim.trail = createTrail()
    victim.shieldTimer = 2
    foe.trail = createTrail()
    pushTrailPoint(foe.trail, -3, 0, match.time - 1)
    pushTrailPoint(foe.trail, 3, 0, match.time - 1)
    stepMatch(match, idle, FIXED_DT)
    expect(victim.alive).toBe(true)
    expect(victim.shieldTimer).toBe(0)
  })

  it('le dash et l’EMP respectent leurs cooldowns', () => {
    const match = createMatch({ seed: 6 })
    const bike = match.bikes[0]
    stepMatch(match, { ...EMPTY_INPUT, dash: true, emp: true }, FIXED_DT)
    expect(bike.dashTimer).toBeGreaterThan(0)
    expect(bike.dashCooldown).toBeGreaterThan(5)
    expect(bike.empCooldown).toBeGreaterThan(10)
    const dashCd = bike.dashCooldown
    stepMatch(match, { ...EMPTY_INPUT, dash: true, emp: true }, FIXED_DT)
    expect(bike.dashCooldown).toBeLessThan(dashCd)
  })

  it('le boost consomme l’énergie', () => {
    const match = createMatch({ seed: 6 })
    const bike = match.bikes[0]
    const before = bike.energy
    applySteps(match, { ...EMPTY_INPUT, boost: true }, 20)
    expect(bike.energy).toBeLessThan(before)
    expect(bike.boostActive).toBe(true)
  })
})

describe('mode de match', () => {
  it('bloque les motos pendant le compte à rebours', () => {
    const match = createMatch({ seed: 4, openingCountdown: true })
    const start = match.bikes.map((bike) => ({ x: bike.x, z: bike.z }))
    for (let i = 0; i < 30; i += 1) stepMatch(match, idle, FIXED_DT)
    expect(match.countdown).toBeGreaterThan(2)
    expect(match.time).toBe(0)
    expect(match.remaining).toBe(210)
    match.bikes.forEach((bike, index) => {
      expect(bike.x).toBe(start[index].x)
      expect(bike.z).toBe(start[index].z)
    })
  })

  it('laisse un match normal ouvert après 40 secondes', () => {
    const match = createMatch({ seed: 7, difficulty: 'normal' })
    for (let i = 0; i < 60 * 40; i += 1) stepMatch(match, idle, FIXED_DT)
    expect(match.ended).toBe(false)
    expect(match.scoreBleu).toBeLessThan(30)
    expect(match.scoreRouge).toBeLessThan(30)
  })
})

describe('pilotage des bots', () => {
  it('fait virer un bot face au mur', () => {
    const match = createMatch({ seed: 12, difficulty: 'feroce' })
    const bot = match.bikes[1]
    bot.x = ARENA_HALF_W - 8.5
    bot.z = 0
    bot.heading = Math.PI / 2
    bot.invulnTimer = 0
    const input = thinkBot(match, bot)
    expect(Math.abs(input.turn)).toBeGreaterThan(0.2)
    const headingBefore = bot.heading
    for (let i = 0; i < 36; i += 1) stepMatch(match, idle, FIXED_DT)
    expect(bot.alive).toBe(true)
    expect(Math.abs(bot.heading - headingBefore)).toBeGreaterThan(0.15)
  })
})

describe('grinding le long d’un mur', () => {
  it('accélère et recharge le boost près d’un mur parallèle', () => {
    const match = createMatch({ seed: 11, openingCountdown: false })
    match.countdown = 0
    const bike = match.bikes[0]
    bike.x = ARENA_HALF_W - BIKE_RADIUS - 0.35
    bike.z = 0
    bike.heading = 0
    bike.energy = 40
    bike.invulnTimer = 2
    expect(isGrinding(match, bike)).toBe(true)
    stepMatch(match, idle, FIXED_DT)
    expect(bike.grinding).toBe(true)
    expect(bike.speed).toBeCloseTo(BASE_SPEED * GRIND_MULT, 5)
    expect(bike.energy).toBeGreaterThan(40)
  })
})

describe('jeu libre', () => {
  it('lance une session solo sans fin de match', () => {
    const match = createMatch({ seed: 4, playMode: 'libre' })
    expect(match.playMode).toBe('libre')
    expect(match.bikes).toHaveLength(1)
    expect(match.halfW).toBeGreaterThan(46)
    expect(match.obstacles.length).toBeGreaterThan(8)
    for (let i = 0; i < 60 * 8; i += 1) stepMatch(match, idle, FIXED_DT)
    expect(match.ended).toBe(false)
    expect(match.bikes[0].alive).toBe(true)
  })

  it('ajoute des bots quand le mode libre le demande', () => {
    const match = createMatch({ seed: 4, playMode: 'libre', withBots: true })
    expect(match.bikes.length).toBe(4)
    expect(match.bikes.filter((bike) => !bike.isPlayer)).toHaveLength(3)
  })
})

describe('pas fixe déterministe', () => {
  it('produit le même état pour la même graine et les mêmes entrées', () => {
    const a = createMatch({ seed: 42, difficulty: 'normal' })
    const b = createMatch({ seed: 42, difficulty: 'normal' })
    const inputs: BikeInput[] = []
    for (let i = 0; i < 180; i += 1) {
      inputs.push({
        turn: i % 40 < 12 ? -1 : i % 40 < 24 ? 1 : 0,
        boost: i % 50 < 10,
        bouclier: i === 30,
        emp: i === 80,
        dash: i === 110,
      })
    }
    for (const input of inputs) {
      stepMatch(a, input, FIXED_DT)
      stepMatch(b, input, FIXED_DT)
    }
    expect(hashMatch(a)).toBe(hashMatch(b))
  })

  it('accumule le temps réel en pas de 1/60 s', () => {
    const clock = createClock()
    expect(consumeSteps(clock, 1 / 30)).toBe(2)
    expect(consumeSteps(clock, 1 / 120)).toBe(0)
    expect(consumeSteps(clock, 1 / 120)).toBe(1)
    const clamped = createClock()
    expect(consumeSteps(clamped, 1)).toBe(6)
  })
})

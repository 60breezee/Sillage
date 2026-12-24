import { FIXED_DT, MAX_FRAME_DT, MAX_STEPS_PER_FRAME } from './constants'

export interface SimClock {
  acc: number
}

export function createClock(): SimClock {
  return { acc: 0 }
}

export function consumeSteps(clock: SimClock, frameDt: number): number {
  const dt = Math.min(Math.max(frameDt, 0), MAX_FRAME_DT)
  clock.acc += dt
  let steps = 0
  while (clock.acc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
    clock.acc -= FIXED_DT
    steps += 1
  }
  if (clock.acc > FIXED_DT * MAX_STEPS_PER_FRAME) {
    clock.acc = 0
  }
  return steps
}

import type { BikeInput } from '../game'

export interface ControlState {
  left: boolean
  right: boolean
  boost: boolean
  bouclier: boolean
  emp: boolean
  dash: boolean
  lookLeft: boolean
  lookRight: boolean
  throttle: boolean
  brake: boolean
  pausePressed: boolean
}

export function createControlState(): ControlState {
  return {
    left: false,
    right: false,
    boost: false,
    bouclier: false,
    emp: false,
    dash: false,
    lookLeft: false,
    lookRight: false,
    throttle: false,
    brake: false,
    pausePressed: false,
  }
}

/**
 * Cap 0 regarde +Z. La caméra de poursuite regarde dans le même sens :
 * la gauche de l’écran est alors +X, ce qui correspond à une hausse de cap.
 * Gauche doit donc produire un virage positif pour coller à ce que voit le joueur.
 */
export function steerFromSides(left: boolean, right: boolean): number {
  let steer = 0
  if (left) steer += 1
  if (right) steer -= 1
  return steer
}

export function readBikeInput(state: ControlState): BikeInput {
  return {
    turn: steerFromSides(state.left, state.right),
    boost: state.boost,
    bouclier: state.bouclier,
    emp: state.emp,
    dash: state.dash,
  }
}

/** Moitié gauche de l’écran = gauche, moitié droite = droite. */
export function touchSide(clientX: number, width: number): 'left' | 'right' {
  return clientX < width * 0.5 ? 'left' : 'right'
}

export function bindKeyboard(state: ControlState, onPause: () => void): () => void {
  const down = (e: KeyboardEvent) => {
    if (e.repeat) return
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.left = true
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.right = true
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ') state.throttle = true
    if (e.code === 'ArrowDown' || e.code === 'KeyS') state.brake = true
    if (e.code === 'Space') {
      e.preventDefault()
      state.boost = true
    }
    if (e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.bouclier = true
    if (e.code === 'KeyE') state.emp = true
    if (e.code === 'KeyF') state.dash = true
    if (e.code === 'KeyC') state.lookRight = true
    if (e.code === 'Escape' || e.code === 'KeyP') {
      state.pausePressed = true
      onPause()
    }
  }
  const up = (e: KeyboardEvent) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.left = false
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.right = false
    if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ') state.throttle = false
    if (e.code === 'ArrowDown' || e.code === 'KeyS') state.brake = false
    if (e.code === 'Space') state.boost = false
    if (e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') state.bouclier = false
    if (e.code === 'KeyE') state.emp = false
    if (e.code === 'KeyF') state.dash = false
    if (e.code === 'KeyC') state.lookRight = false
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
  }
}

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

export function readBikeInput(state: ControlState): BikeInput {
  let turn = 0
  if (state.left) turn -= 1
  if (state.right) turn += 1
  return {
    turn,
    boost: state.boost,
    bouclier: state.bouclier,
    emp: state.emp,
    dash: state.dash,
  }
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
    if (e.code === 'KeyQ') state.bouclier = true
    if (e.code === 'KeyE') state.emp = true
    if (e.code === 'KeyF') state.dash = true
    if (e.code === 'KeyZ') state.lookLeft = true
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
    if (e.code === 'KeyQ') state.bouclier = false
    if (e.code === 'KeyE') state.emp = false
    if (e.code === 'KeyF') state.dash = false
    if (e.code === 'KeyZ') state.lookLeft = false
    if (e.code === 'KeyC') state.lookRight = false
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
  }
}

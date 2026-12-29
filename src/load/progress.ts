export interface LoadProgress {
  ratio: number
  label: string
  ready: boolean
}

type Listener = (progress: LoadProgress) => void

const listeners = new Set<Listener>()
let current: LoadProgress = { ratio: 0.04, label: 'Ouverture de Sillage', ready: false }

export function getLoadProgress(): LoadProgress {
  return current
}

export function subscribeLoadProgress(listener: Listener): () => void {
  listeners.add(listener)
  listener(current)
  return () => listeners.delete(listener)
}

export function reportLoadProgress(ratio: number, label: string, ready = false): void {
  const capped = ready ? 1 : Math.min(0.96, ratio)
  const next = Math.max(current.ratio > 0.96 && !ready ? 0.96 : current.ratio, capped)
  current = { ratio: ready ? 1 : Math.min(0.96, next), label, ready: ready || current.ready }
  if (typeof window !== 'undefined') {
    window.__SILLAGE_READY__ = current.ready
  }
  for (const listener of listeners) listener(current)
}

export function resetLoadProgress(): void {
  current = { ratio: 0.04, label: 'Ouverture de Sillage', ready: false }
  if (typeof window !== 'undefined') window.__SILLAGE_READY__ = false
  for (const listener of listeners) listener(current)
}

let pending = 0
let armed = false

export function beginLoadTask(): void {
  pending += 1
  armed = true
  if (typeof window !== 'undefined') window.__SILLAGE_PENDING__ = pending
  if (current.ready) {
    current = { ...current, ready: false, ratio: Math.min(current.ratio, 0.9) }
    if (typeof window !== 'undefined') window.__SILLAGE_READY__ = false
    for (const listener of listeners) listener(current)
  }
}

export function endLoadTask(label: string): void {
  pending = Math.max(0, pending - 1)
  if (typeof window !== 'undefined') window.__SILLAGE_PENDING__ = pending
  const ratio = pending === 0 ? 0.96 : Math.min(0.92, 0.4 + (1 - pending / (pending + 3)) * 0.5)
  reportLoadProgress(ratio, label, false)
  if (armed && pending === 0) {
    reportLoadProgress(1, 'Prêt à jouer', true)
  }
}

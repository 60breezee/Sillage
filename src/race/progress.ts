import type { TrackId } from './tracks'
import type { BikeId } from './tracks'

export interface RaceProgress {
  stars: Partial<Record<TrackId, number>>
  best: Partial<Record<TrackId, number>>
  unlockedTracks: TrackId[]
  unlockedBikes: BikeId[]
}

const KEY = 'sillage-progress'

const EMPTY: RaceProgress = {
  stars: {},
  best: {},
  unlockedTracks: ['solaire'],
  unlockedBikes: ['sport'],
}

export function readProgress(): RaceProgress {
  if (typeof window === 'undefined') return { ...EMPTY, unlockedTracks: ['solaire'], unlockedBikes: ['sport'] }
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return { ...EMPTY, stars: {}, best: {}, unlockedTracks: ['solaire'], unlockedBikes: ['sport'] }
    const parsed = JSON.parse(raw) as RaceProgress
    return {
      stars: parsed.stars ?? {},
      best: parsed.best ?? {},
      unlockedTracks: parsed.unlockedTracks?.length ? parsed.unlockedTracks : ['solaire'],
      unlockedBikes: parsed.unlockedBikes?.length ? parsed.unlockedBikes : ['sport'],
    }
  } catch {
    return { ...EMPTY, stars: {}, best: {}, unlockedTracks: ['solaire'], unlockedBikes: ['sport'] }
  }
}

export function recordRace(trackId: TrackId, place: number, time: number, bonus: { perfects: number; driftMeters: number; offroadTime: number }): RaceProgress {
  const progress = readProgress()
  const positionStars = place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0
  const bonusStars = (bonus.perfects >= 2 ? 1 : 0) + (bonus.driftMeters >= 180 || bonus.offroadTime < 1.2 ? 1 : 0)
  const stars = Math.min(5, positionStars + bonusStars)
  progress.stars[trackId] = Math.max(progress.stars[trackId] ?? 0, stars)
  const previous = progress.best[trackId]
  if (previous === undefined || time < previous) progress.best[trackId] = time
  if (place <= 3 && trackId === 'solaire' && !progress.unlockedTracks.includes('cretes')) progress.unlockedTracks.push('cretes')
  if (place <= 3 && trackId === 'cretes' && !progress.unlockedTracks.includes('canyon')) progress.unlockedTracks.push('canyon')
  if ((progress.stars.solaire ?? 0) >= 3 && !progress.unlockedBikes.includes('roadster')) progress.unlockedBikes.push('roadster')
  if ((progress.stars.cretes ?? 0) >= 3 && !progress.unlockedBikes.includes('cross')) progress.unlockedBikes.push('cross')
  window.localStorage.setItem(KEY, JSON.stringify(progress))
  return progress
}

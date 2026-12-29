import type { PlayMode } from '../game'
import { LIBRE_DURATION, MATCH_DURATION, formatClock } from '../game'
import { TRACKS, type TrackId } from '../race/tracks'

export function Welcome({
  playMode,
  trackId,
  ready,
  onPlay,
}: {
  playMode: PlayMode | 'course'
  trackId: TrackId
  ready: boolean
  onPlay: () => void
}) {
  const track = TRACKS.find((item) => item.id === trackId) ?? TRACKS[0]
  const summary =
    playMode === 'course'
      ? `${track.name} · ${track.laps} tours`
      : playMode === 'libre'
        ? `Jeu libre · ${formatClock(LIBRE_DURATION)}`
        : `Match 3v3 · ${formatClock(MATCH_DURATION)}`

  return (
    <div className="welcome">
      <div className="welcome-hero">
        <p className="welcome-kicker">Course de motos</p>
        <h1>SILLAGE</h1>
        <p className="welcome-summary" data-duration="1">
          {summary}
        </p>
      </div>

      <div className="welcome-dock">
        <button type="button" className="primary" data-action="jouer" onClick={onPlay} disabled={!ready}>
          {ready ? 'JOUER' : 'CHARGEMENT'}
        </button>
      </div>
    </div>
  )
}

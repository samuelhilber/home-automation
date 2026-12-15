import { useMemo, type CSSProperties } from 'react'
import IconSprite from './components/IconSprite'
import Sky from './components/Sky'
import Seasons from './components/Seasons'
import Guests from './components/Guests'
import { ChristmasBack, ChristmasFront } from './components/Christmas'
import { SeasonContext } from './hooks/season'
import { isChristmas, pinnedSeason, seasonOf } from './lib/season'
import WeatherPanel from './components/WeatherPanel'
import CalendarPanel from './components/CalendarPanel'
import TodayPanel from './components/TodayPanel'
import ClockPanel from './components/ClockPanel'
import PlayerPanel from './components/PlayerPanel'
import { usePolling } from './hooks/usePolling'
import { statusApi } from './lib/api'
import { useNow } from './hooks/useNow'
import { useScene } from './hooks/useScene'
import { useStage } from './hooks/useStage'
import './App.css'

export default function App() {
  const now = useNow()
  // One poll feeds both calendar panels. Events switched out in the admin app are not shown.
  const events = usePolling(statusApi.calendar, 5 * 60 * 1000)?.events.filter((e) => e.shown) ?? null
  const scene = useScene(now)
  const { scale, dx, dy } = useStage()
  const christmas = isChristmas(now.m, now.d)
  const season = christmas ? 'winter' : (pinnedSeason() ?? seasonOf(now.m)) // Christmas sits on top of winter
  const day = scene !== 'midnight'
  const info = useMemo(() => ({ season, day, christmas }), [season, day, christmas])

  return (
    <SeasonContext.Provider value={info}>
      <IconSprite />
      <Sky scene={scene} />
      <Seasons />
      <ChristmasBack />
      <Guests scene={scene} christmas={christmas} scale={scale} dx={dx} dy={dy} />
      <div className="screen">
        <main
          className="stage"
          style={{ '--s': scale.toFixed(4), '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties}
        >
          <WeatherPanel />
          <CalendarPanel now={now} events={events} />
          <TodayPanel now={now} events={events} />
          <ClockPanel now={now} />
          <PlayerPanel />
        </main>
      </div>
      <ChristmasFront scale={scale} dx={dx} dy={dy} />
    </SeasonContext.Provider>
  )
}

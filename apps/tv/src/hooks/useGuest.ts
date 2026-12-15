import { useCallback, useEffect, useRef, useState } from 'react'
import { allowedIn, FORCEABLE, KINDS, nextDelay, QUIET_MS, type GuestKind } from '../lib/guests'
import { zurichNow } from '../lib/time'
import type { Scene } from '../lib/sun'

// Decides which guest (if any) is on screen. The timing comes from the page's own clock, no API.
// One guest at a time, none in the first 15 minutes after the page loaded. /tv/?guest=fox (or
// owl, star) shows that guest at once and then every 20 s, whatever the time, for review.
export function useGuest(scene: Scene, christmas: boolean): { guest: GuestKind | null; done: () => void } {
  const [guest, setGuest] = useState<GuestKind | null>(null)
  const busy = useRef(false)
  const sceneRef = useRef(scene)
  const christmasRef = useRef(christmas)
  useEffect(() => {
    sceneRef.current = scene
    christmasRef.current = christmas
  }, [scene, christmas])

  useEffect(() => {
    const forced = new URLSearchParams(location.search).get('guest') as GuestKind | null
    if (forced && FORCEABLE.includes(forced)) {
      const show = () => {
        if (busy.current) return
        busy.current = true
        setGuest(forced)
      }
      show()
      const id = setInterval(show, 20000)
      return () => clearInterval(id)
    }
    const start = Date.now()
    // Every guest gets a first random due time, so none shows right at the page load.
    const due = Object.fromEntries(KINDS.map((k) => [k, start + nextDelay(k)])) as Record<GuestKind, number>
    // Sleigh (Christmas only): evenings 17:00 to 23:00, about once per evening; on 24 Dec about
    // once an hour. A small chance per check spreads it over the evening.
    let lastSleigh = 0
    let sleighDay = ''
    const sleighDue = (now: number) => {
      if (!christmasRef.current) return false
      const z = zurichNow(new Date(now))
      if (z.h < 17 || z.h >= 23) return false
      const day = `${z.m}-${z.d}`
      const eve = z.m === 12 && z.d === 24
      const waited = eve ? now - lastSleigh >= 55 * 60000 : sleighDay !== day
      if (!waited || Math.random() > 0.1) return false
      lastSleigh = now
      sleighDay = day
      return true
    }
    const id = setInterval(() => {
      const now = Date.now()
      if (busy.current || now - start < QUIET_MS) return
      if (sleighDue(now)) {
        busy.current = true
        setGuest('sleigh')
        return
      }
      const kind = KINDS.find((k) => due[k] <= now && allowedIn(k, sceneRef.current))
      if (!kind) return
      due[kind] = now + nextDelay(kind)
      busy.current = true
      setGuest(kind)
    }, 30000)
    return () => clearInterval(id)
  }, [])

  const done = useCallback(() => {
    busy.current = false
    setGuest(null)
  }, [])
  return { guest, done }
}

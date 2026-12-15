import { useCallback, useEffect, useRef, useState } from 'react'
import { allowedIn, KINDS, nextDelay, QUIET_MS, type GuestKind } from '../lib/guests'
import type { Scene } from '../lib/sun'

// Decides which guest (if any) is on screen. The timing comes from the page's own clock, no API.
// One guest at a time, none in the first 15 minutes after the page loaded. /tv/?guest=fox (or
// owl, star) shows that guest at once and then every 20 s, whatever the time, for review.
export function useGuest(scene: Scene): { guest: GuestKind | null; done: () => void } {
  const [guest, setGuest] = useState<GuestKind | null>(null)
  const busy = useRef(false)
  const sceneRef = useRef(scene)
  useEffect(() => {
    sceneRef.current = scene
  }, [scene])

  useEffect(() => {
    const forced = new URLSearchParams(location.search).get('guest') as GuestKind | null
    if (forced && KINDS.includes(forced)) {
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
    const id = setInterval(() => {
      const now = Date.now()
      if (busy.current || now - start < QUIET_MS) return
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

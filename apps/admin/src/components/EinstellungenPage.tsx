import { useState } from 'react'
import Icon from './Icon'
import { calendarApi, describeError, settingsApi, statusApi, type CalendarInfo, type Settings, type WatchdogStatus } from '../api'
import { useStatus } from '../useStatus'
import './EinstellungenPage.css'

// Status only, never addresses, keys or passwords.
type Connection = {
  id: string
  name: string
  state: 'ok' | 'down' | 'none'
  detail?: string
  value?: string // shown on the right
}

// The lines Home Assistant knows about; their state comes from the api.
const LIVE: Record<string, Pick<Connection, 'name' | 'detail' | 'value'> & { down?: string }> = {
  spotify: { name: 'Spotify', detail: 'Quelle für die Wecker' },
  sonos: { name: 'Sonos', value: 'verbunden' },
  tv: { name: 'Sony-TV (Bravia)', down: 'Nicht erreichbar' },
  ha: { name: 'Home Assistant', value: 'läuft' },
}
// Display order after the calendars.
const ORDER = ['spotify', 'sonos', 'tv', 'ha', 'watchdog']

// The calendars the api actually loads (ADR-028). A calendar whose last download failed counts as down.
function calendarLines(calendars: CalendarInfo[] | undefined): Connection[] {
  return (calendars ?? []).map((c) => ({
    id: `cal-${c.id}`,
    name: c.source,
    state: c.ok ? 'ok' : 'down',
    detail: c.ok ? c.name : `${c.name} · Download klappt nicht`,
    value: c.on ? undefined : 'ausgeblendet',
  }))
}

// The watchdog line comes from Healthchecks.io (ADR-032). Only a check that answers and is up counts as fine.
function watchdogLine(w: WatchdogStatus | undefined): Connection {
  const base = { id: 'watchdog', name: 'Watchdog-Dienst' }
  if (!w) return { ...base, state: 'none', detail: 'Status unbekannt' }
  if (!w.configured) return { ...base, state: 'none', detail: 'Nicht eingerichtet' }
  if (!w.reached) return { ...base, state: 'down', detail: 'Externer Dienst nicht erreichbar' }
  if (w.state !== 'up') return { ...base, state: 'down', detail: 'Externer Dienst', value: 'keine Meldung' }
  return { ...base, state: 'ok', detail: 'Externer Dienst', value: 'erreicht' }
}

function mergeConnections(
  live: { id: string; state: Connection['state'] }[] | undefined,
  watchdog: WatchdogStatus | undefined,
  calendars: CalendarInfo[] | undefined,
): Connection[] {
  const byId = new Map<string, Connection>()
  byId.set('watchdog', watchdogLine(watchdog))
  // Until the api answers (or if it cannot), the live lines show as unknown rather than vanish.
  for (const id of Object.keys(LIVE)) byId.set(id, { id, name: LIVE[id].name, state: 'none', detail: 'Status unbekannt' })
  for (const l of live ?? []) {
    const meta = LIVE[l.id]
    if (!meta) continue
    byId.set(l.id, {
      id: l.id,
      name: meta.name,
      state: l.state,
      detail: l.state === 'down' ? (meta.down ?? 'Nicht erreichbar') : l.state === 'none' ? 'Nicht eingerichtet' : meta.detail,
      value: l.state === 'ok' ? meta.value : undefined,
    })
  }
  return [...calendarLines(calendars), ...ORDER.flatMap((id) => byId.get(id) ?? [])]
}

export default function EinstellungenPage() {
  const { data: live } = useStatus(statusApi.connections)
  const { data: watchdog } = useStatus(statusApi.watchdog)
  const { data: calendar } = useStatus(() => calendarApi.status(1))
  const connections = mergeConnections(live, watchdog, calendar?.calendars)
  const { data: liveSettings } = useStatus(settingsApi.get)
  // The answer to our own change, shown until the next refresh brings the same values.
  const [saved, setSaved] = useState<{ base: Settings | undefined; value: Settings } | undefined>()
  const [saveError, setSaveError] = useState<string | null>(null)
  const s = saved && saved.base === liveSettings ? saved.value : liveSettings
  const dash = '–' // Home Assistant does not answer or the helper is missing

  async function toggleHolidays() {
    if (s?.skipHolidays == null) return
    setSaveError(null)
    try {
      setSaved({ base: liveSettings, value: await settingsApi.update({ skipHolidays: !s.skipHolidays }) })
    } catch (err) {
      setSaveError(describeError(err))
    }
  }

  return (
    <main className="content">
      <div className="title-row">
        <div>
          <div className="eyebrow-path">Kontrollzentrum / Einstellungen</div>
          <h1>Alles eingestellt.</h1>
          <p className="lede">Nur Status, keine Passwörter, Schlüssel oder Adressen.</p>
        </div>
      </div>

      <div className="set-stack">
        <section className="card">
          <div className="card-head">
            <span className="label">
              <Icon name="sliders" />
              Verbundene Konten und Geräte
            </span>
          </div>
          <p className="set-desc">Die Kalender-Schalter bleiben unter „Kalender-Import“.</p>
          {connections.map((c) => (
            <div key={c.id} className="set-line">
              <span>
                <i className={`dot ${c.state}`} aria-hidden="true" />
                {c.name}
                {c.detail && <small>{c.detail}</small>}
              </span>
              {c.value && <span className="val">{c.value}</span>}
            </div>
          ))}
        </section>

        <section className="card">
          <div className="card-head">
            <span className="label">Standardwerte</span>
          </div>
          {saveError && (
            <p className="set-desc" role="alert">
              {saveError}
            </p>
          )}
          <div className="set-line">
            <span>Zeitzone</span>
            <span className="val">{s?.timeZone ?? 'Europe/Zurich'}</span>
          </div>
          <div className="set-line">
            <span>Feiertage St. Gallen überspringen</span>
            <button
              type="button"
              className="switch"
              role="switch"
              aria-checked={s?.skipHolidays ?? false}
              aria-label="Feiertage St. Gallen überspringen"
              disabled={s?.skipHolidays == null}
              onClick={toggleHolidays}
            >
              <i />
            </button>
          </div>
          <div className="set-line">
            <span>Standard-Lautstärke für neue Wecker</span>
            <span className="val">{s?.defaultVolume ?? dash}</span>
          </div>
          <div className="set-line">
            <span>
              Morgenbildschirm höchstens
              <small>Weniger, wenn du das Haus verlässt</small>
            </span>
            <span className="val">{s?.morningScreenMaxMinutes == null ? dash : `${s.morningScreenMaxMinutes} Min.`}</span>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <span className="label">Benachrichtigungen und Updates</span>
          </div>
          <div className="set-line">
            <span>
              Tägliche Meldung über wartende Updates
              <small>aufs Handy</small>
            </span>
            <span className="val">{s?.updateNotice ?? dash}</span>
          </div>
          <div className="set-line">
            <span>
              Sperrzeit für Installationen <span className="tag">nur lesen</span>
              <small>Ab 21:00 bis 2 Std. nach dem letzten Wecker</small>
            </span>
            <span className="val">{s ? `${s.installWindow.from}–${s.installWindow.to}` : dash}</span>
          </div>
        </section>
      </div>
    </main>
  )
}

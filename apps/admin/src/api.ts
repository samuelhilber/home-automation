import type { Alarm } from './mockData'

// Talks to apps/api. In dev, vite forwards /api to it (see vite.config.ts).
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'api_unreachable')
  }
  if (!res.ok) {
    const error = await res.json().then((j: { error?: string }) => j.error).catch(() => undefined)
    throw new ApiError(res.status, error ?? 'request_failed')
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T)
}

export const alarmsApi = {
  list: () => request<Alarm[]>('GET', '/api/alarms'),
  create: (alarm: Omit<Alarm, 'id'>) => request<Alarm>('POST', '/api/alarms', alarm),
  update: (alarm: Alarm) => request<Alarm>('PUT', `/api/alarms/${alarm.id}`, alarm),
  setOn: (id: string, on: boolean) => request<Alarm>('PATCH', `/api/alarms/${id}`, { on }),
  remove: (id: string) => request<void>('DELETE', `/api/alarms/${id}`),
}

export type NextAlarm = { time: string; date: string; weekday: number; inDays: number; kind: 'weekday' | 'app'; alarmId?: string }
export type BackupAlarm = { found: boolean; on: boolean; time: string | null; minutesAfter: number; syncEnabled: boolean; lastSync: string | null }
export type TvStatus = { name: string | null; state: string; reachable: boolean; remote: string | null }
export type LastBackup = { ok: boolean | null; lastSuccess: string | null; lastAttempt: string | null; next: string | null; running: boolean }
export type Connection = { id: string; state: 'ok' | 'down' | 'none' }
export type SystemStatus = {
  probe: boolean // false: the probe on the Pi does not answer, so there is no reading
  homeAssistant: boolean
  reading: {
    cpuPercent: number
    tempC: number | null
    memory: { totalMb: number; usedMb: number; percent: number }
    disk: { totalGb: number; usedGb: number; percent: number }
    uptimeSeconds: number
    load1: number
    internet: { reachable: boolean; latencyMs: number | null }
  } | null
}

// Watchdog at Healthchecks.io (ADR-032). `reached` false: the service did not answer, never read that as OK.
export type WatchdogStatus = {
  configured: boolean
  reached: boolean
  state: 'new' | 'up' | 'grace' | 'down' | 'paused' | null
  lastPing: string | null // ISO time of the last check-in
}

export type CalendarInfo = { id: string; source: string; name: string; on: boolean; ok: boolean; lastSuccess: string | null }
export type CalendarEvent = {
  uid: string
  calendarId: string
  title: string
  date: string // YYYY-MM-DD, Zurich
  start: string | null
  end: string | null // "24:00" when the event goes on after midnight
  day: number // 1-based position of this entry within a multi-day event
  days: number // how many days the event covers
  allDay: boolean
  series: boolean
  shown: boolean
}
export type CalendarStatus = { calendars: CalendarInfo[]; events: CalendarEvent[] }

// Calendars imported by the api (ADR-028). The api never returns a link.
export const calendarApi = {
  status: (days = 2) => request<CalendarStatus>('GET', `/api/status/calendar?days=${days}`),
  setCalendarOn: (id: string, on: boolean) => request<CalendarInfo>('PATCH', `/api/calendar/calendars/${encodeURIComponent(id)}`, { on }),
  // Applies to a single event or to every occurrence of a series (same UID).
  setEventShown: (calendarId: string, uid: string, shown: boolean) =>
    request<void>('PATCH', '/api/calendar/events', { calendarId, uid, shown }),
}

export type ActivityEntry = { date: string; time: string; title: string; detail: string }

// Read-only status from Home Assistant (apps/api, /api/status).
export const statusApi = {
  nextAlarm: () => request<{ alarm: NextAlarm | null }>('GET', '/api/status/next-alarm').then((r) => r.alarm),
  backupAlarm: () => request<BackupAlarm>('GET', '/api/status/backup-alarm'),
  tv: () => request<TvStatus>('GET', '/api/status/tv'),
  lastBackup: () => request<LastBackup>('GET', '/api/status/last-backup'),
  system: () => request<SystemStatus>('GET', '/api/status/system'),
  watchdog: () => request<WatchdogStatus>('GET', '/api/status/watchdog'),
  activity: (limit = 3) => request<{ entries: ActivityEntry[] }>('GET', `/api/status/activity?limit=${limit}`).then((r) => r.entries),
  connections: () => request<{ connections: Connection[] }>('GET', '/api/status/connections').then((r) => r.connections),
}

// Updates (ADR-018, ADR-019): Home Assistant's update entities. `blockedUntil` (HH:MM) is set while
// the night window is closed; an update confirmed then is queued until `nextInstall` (ADR-033).
export type PendingUpdate = { id: string; name: string; from: string; to: string; notesUrl: string | null; inProgress: boolean }
export type QueuedUpdate = { id: string; name: string; from: string; to: string }
export type UpdateResult = QueuedUpdate & { outcome: 'ok' | 'failed' | 'skipped' | 'not_run'; at: string }
export type UpdatesStatus = {
  updates: PendingUpdate[]
  blockedUntil: string | null
  nextInstall: { date: string; time: string } | null
  queue: QueuedUpdate[]
  running: QueuedUpdate | null
  history: UpdateResult[] // newest first
}
export const updatesApi = {
  list: () => request<UpdatesStatus>('GET', '/api/status/updates'),
  install: (id: string, to: string) => request<{ started: boolean }>('POST', `/api/updates/${encodeURIComponent(id)}/install`, { to }),
  queue: (id: string, to: string) => request<{ queued: boolean }>('POST', `/api/updates/${encodeURIComponent(id)}/queue`, { to }),
  unqueue: (id: string) => request<void>('DELETE', `/api/updates/${encodeURIComponent(id)}/queue`),
}

// Settings (ADR-029). null means Home Assistant does not answer or the helper is missing.
export type Settings = {
  timeZone: string
  skipHolidays: boolean | null
  defaultVolume: number
  morningScreenMaxMinutes: number | null
  updateNotice: string | null // HH:MM
  installWindow: { from: string; to: string }
}
export const settingsApi = {
  get: () => request<Settings>('GET', '/api/settings'),
  update: (patch: Partial<Pick<Settings, 'skipHolidays' | 'defaultVolume' | 'morningScreenMaxMinutes' | 'updateNotice'>>) =>
    request<Settings>('PATCH', '/api/settings', patch),
}

// Text for the user; 502 means the api works but Home Assistant does not answer.
export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 502) return 'Home Assistant antwortet nicht. Der Pi ist vermutlich nicht erreichbar.'
    if (err.status === 0) return 'Die Verwaltung (API) ist nicht erreichbar.'
    if (err.status === 404) return 'Dieser Eintrag existiert nicht mehr. Seite neu laden.'
    if (err.message === 'version_changed') return 'Inzwischen gibt es eine neuere Version. Bitte neu bestätigen.'
    if (err.status === 409) return 'Das geht gerade nicht: ein Update läuft schon oder die Nachtsperre gilt.'
    if (err.status === 400) return `Eingabe nicht gültig: ${err.message}`
  }
  return 'Das hat nicht geklappt. Bitte nochmal versuchen.'
}

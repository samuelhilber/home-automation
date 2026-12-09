import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { listAlarms } from './automation.ts'
import { HaUnreachableError, type HaClient, type HaState } from './ha.ts'
import { PHONE_NOTIFY } from './mapping.ts'
import { installBlockedUntil } from './settings.ts'
import { pendingUpdates, type PendingUpdate } from './updates.ts'

// Update queue and history (ADR-033). The rule numbers below are the ones in that ADR.

export type QueueEntry = { id: string; name: string; from: string; to: string; queuedAt: string }
export type Running = QueueEntry & { startedAt: string }
export type Outcome = 'ok' | 'failed' | 'skipped' | 'not_run'
export type Result = { id: string; name: string; from: string; to: string; outcome: Outcome; at: string }
// A message that still has to reach the phone and the activity feed (rule 8).
type Notice = { title: string; message: string; phone: boolean; feed: boolean }
type State = { queue: QueueEntry[]; running: Running | null; history: Result[]; notices: Notice[] }

const HISTORY_MAX = 50
const TIMEOUT_MS = 60 * 60 * 1000

export type Refusal = 'not_found' | 'already_running' | 'install_window' | 'window_open' | 'version_changed'
export type Answer = { ok: true } | { ok: false; error: Refusal; until?: string }

const empty = (): State => ({ queue: [], running: null, history: [], notices: [] })

// A missing or broken file means an empty queue: nothing installs by mistake.
function load(file: string | undefined): State {
  if (!file) return empty()
  try {
    const s = JSON.parse(readFileSync(file, 'utf8')) as Partial<State>
    return {
      queue: Array.isArray(s.queue) ? s.queue : [],
      running: s.running ?? null,
      history: Array.isArray(s.history) ? s.history : [],
      notices: Array.isArray(s.notices) ? s.notices : [],
    }
  } catch {
    return empty()
  }
}

export class UpdateQueue {
  private ha: HaClient
  private now: () => Date
  private file: string | undefined
  private state: State
  private last: Promise<unknown> = Promise.resolve()

  constructor(ha: HaClient, now: () => Date = () => new Date(), file?: string) {
    this.ha = ha
    this.now = now
    this.file = file
    this.state = load(file)
  }

  view() {
    const { queue, running, history } = this.state
    return { queue, running, history }
  }

  // Installs at once; only outside the night window (ADR-019). `to` is the version the page showed.
  install(id: string, to?: string): Promise<Answer> {
    return this.serial(async () => {
      const { states, until, update } = await this.look(id)
      if (!update) return { ok: false, error: 'not_found' }
      if (this.state.running || pendingUpdates(states).some((u) => u.inProgress)) return { ok: false, error: 'already_running' }
      if (to !== undefined && to !== update.to) return { ok: false, error: 'version_changed' }
      if (until) return { ok: false, error: 'install_window', until }
      await this.start(this.entry(update))
      return { ok: true }
    })
  }

  // Confirms an update inside the night window; it runs once the window is open.
  add(id: string, to: string): Promise<Answer> {
    return this.serial(async () => {
      const { until, update } = await this.look(id)
      if (!update) return { ok: false, error: 'not_found' }
      if (update.inProgress || this.state.running?.id === id) return { ok: false, error: 'already_running' }
      if (to !== update.to) return { ok: false, error: 'version_changed' }
      if (!until) return { ok: false, error: 'window_open' }
      this.state.queue = [...this.state.queue.filter((q) => q.id !== id), this.entry(update)]
      this.save()
      return { ok: true }
    })
  }

  remove(id: string): Promise<boolean> {
    return this.serial(async () => {
      const before = this.state.queue.length
      this.state.queue = this.state.queue.filter((q) => q.id !== id)
      if (this.state.queue.length === before) return false
      this.save()
      return true
    })
  }

  // Called once a minute. If Home Assistant cannot be read this throws and nothing starts (rule 3).
  tick(): Promise<void> {
    return this.serial(async () => {
      if (this.state.running) await this.check(this.state.running)
      else await this.startNext()
      await this.sendNotices()
    })
  }

  // One change at a time, so the timer and a click can never start two installs.
  private serial<T>(job: () => Promise<T>): Promise<T> {
    const next = this.last.then(job, job)
    this.last = next.catch(() => undefined)
    return next
  }

  private async blockedUntil(states: HaState[]) {
    return installBlockedUntil(await listAlarms(this.ha), states, this.now())
  }

  private async look(id: string) {
    const states = await this.ha.getStates()
    return { states, until: await this.blockedUntil(states), update: pendingUpdates(states).find((u) => u.id === id) }
  }

  private entry(u: PendingUpdate): QueueEntry {
    return { id: u.id, name: u.name, from: u.from, to: u.to, queuedAt: this.now().toISOString() }
  }

  private async startNext() {
    if (this.state.queue.length === 0) return
    const states = await this.ha.getStates()
    if (pendingUpdates(states).some((u) => u.inProgress)) return
    if (await this.blockedUntil(states)) return

    for (const q of [...this.state.queue]) {
      const s = states.find((x) => x.entity_id === q.id)
      // Not readable right now (e.g. Home Assistant just started): keep it and look at the next.
      if (!s || (s.state !== 'on' && s.state !== 'off')) continue
      // Installed by hand in the meantime: nothing left to do.
      if (s.attributes.installed_version === q.to) {
        this.drop(q.id)
        continue
      }
      // Rule 4: only the confirmed version is installed.
      if (s.attributes.latest_version !== q.to) {
        this.drop(q.id)
        this.record(q, 'skipped')
        this.notice('Update nicht installiert', `${q.name} ${q.to} ist nicht mehr die neueste Version. Bitte neu bestätigen.`)
        this.save()
        continue
      }
      await this.start(q)
      return
    }
  }

  // Rule 7: "running" is on disk before the call, so a restart never installs a second time.
  private async start(q: QueueEntry) {
    const running: Running = { ...q, startedAt: this.now().toISOString() }
    this.state.running = running
    this.state.queue = this.state.queue.filter((x) => x.id !== q.id)
    this.save()
    try {
      await this.ha.callService('update', 'install', { entity_id: q.id })
    } catch (err) {
      // No answer is normal: an install takes longer than the call waits. check() finds the result.
      if (err instanceof HaUnreachableError) return
      this.finish(running, 'failed')
      throw err
    }
  }

  // Rule 5: success is the confirmed version being installed; no result after 60 minutes is a failure.
  private async check(running: Running) {
    const states = await this.ha.getStates()
    const installed = states.find((s) => s.entity_id === running.id)?.attributes.installed_version
    if (installed === running.to) this.finish(running, 'ok')
    else if (this.now().getTime() - Date.parse(running.startedAt) >= TIMEOUT_MS) this.finish(running, 'failed')
  }

  private finish(running: Running, outcome: 'ok' | 'failed') {
    this.state.running = null
    this.record(running, outcome)
    if (outcome === 'ok') {
      this.notice('Update installiert', `${running.name} ist jetzt auf ${running.to}.`)
    } else {
      // Rule 6: after a failure the rest does not run.
      const rest = this.state.queue
      this.state.queue = []
      for (const q of rest) this.record(q, 'not_run')
      const skipped =
        rest.length === 0 ? '' : rest.length === 1 ? ' 1 geplantes Update wurde nicht ausgeführt.' : ` ${rest.length} geplante Updates wurden nicht ausgeführt.`
      this.notice('Update fehlgeschlagen', `${running.name} blieb auf ${running.from}.${skipped}`)
    }
    this.save()
  }

  private drop(id: string) {
    this.state.queue = this.state.queue.filter((q) => q.id !== id)
    this.save()
  }

  private record({ id, name, from, to }: QueueEntry, outcome: Outcome) {
    this.state.history = [{ id, name, from, to, outcome, at: this.now().toISOString() }, ...this.state.history].slice(0, HISTORY_MAX)
  }

  private notice(title: string, message: string) {
    this.state.notices.push({ title, message, phone: true, feed: true })
  }

  // Kept until Home Assistant answers. If it answers with an error, trying again would not help.
  private async sendNotices() {
    for (const n of [...this.state.notices]) {
      if (n.phone) {
        await this.deliver('notify', PHONE_NOTIFY, { title: n.title, message: n.message })
        n.phone = false
        this.save()
      }
      if (n.feed) {
        await this.deliver('logbook', 'log', { name: `App: ${n.title}`, message: n.message })
        n.feed = false
      }
      this.state.notices = this.state.notices.filter((x) => x !== n)
      this.save()
    }
  }

  private async deliver(domain: string, service: string, data: Record<string, unknown>) {
    try {
      await this.ha.callService(domain, service, data)
    } catch (err) {
      if (err instanceof HaUnreachableError) throw err
      console.error(err)
    }
  }

  private save() {
    if (!this.file) return
    mkdirSync(dirname(this.file), { recursive: true })
    const tmp = this.file + '.tmp'
    writeFileSync(tmp, JSON.stringify(this.state, null, 2))
    renameSync(tmp, this.file)
  }
}

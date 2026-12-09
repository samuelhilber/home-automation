import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'
import { HaUnreachableError } from '../src/ha.ts'
import { WEEKDAY_ALARM } from '../src/mapping.ts'
import { UpdateQueue } from '../src/updateQueue.ts'
import { FakeHa, state } from './fakeHa.ts'

// Thursday 26 Nov 2026; Zurich is UTC+1 then.
const at = (zurich: string) => new Date(`2026-11-26T${zurich}:00+01:00`)
const CORE = 'update.home_assistant_core_update'

let ha: FakeHa
const appAt = (zurich: string) => buildApp(ha, () => at(zurich))

beforeEach(() => {
  ha = new FakeHa()
  ha.states = [
    state(CORE, 'on', {
      title: 'Home Assistant Core',
      installed_version: '2026.10.3',
      latest_version: '2026.11.0',
      release_url: 'https://www.home-assistant.io/blog/',
      in_progress: false,
    }),
    state('update.sonos_helper', 'on', {
      friendly_name: 'Sonos Helper update',
      installed_version: '1.4.2',
      latest_version: '1.5.0',
      release_url: 'javascript:alert(1)',
    }),
    state('update.up_to_date', 'off', { installed_version: '1', latest_version: '1' }),
    state(WEEKDAY_ALARM.entity, 'on'),
  ]
})

describe('updates', () => {
  it('lists only pending updates and keeps only web addresses as release notes', async () => {
    const res = await appAt('12:00').inject({ method: 'GET', url: '/api/status/updates' })
    const { updates, blockedUntil } = res.json()
    expect(blockedUntil).toBeNull()
    expect(updates.map((u: any) => u.id)).toEqual([CORE, 'update.sonos_helper'])
    expect(updates[0]).toMatchObject({ name: 'Home Assistant Core', from: '2026.10.3', to: '2026.11.0', inProgress: false })
    expect(updates[1].notesUrl).toBeNull()
  })

  it('installs a pending update outside the night window', async () => {
    const res = await appAt('12:00').inject({ method: 'POST', url: `/api/updates/${CORE}/install` })
    expect(res.statusCode).toBe(202)
    expect(ha.calls).toEqual([{ domain: 'update', service: 'install', data: { entity_id: CORE } }])
  })

  it('refuses in the evening and says when the window closes', async () => {
    const app = appAt('21:30')
    expect((await app.inject({ method: 'GET', url: '/api/status/updates' })).json().blockedUntil).toBe('08:30')
    const res = await app.inject({ method: 'POST', url: `/api/updates/${CORE}/install` })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toEqual({ error: 'install_window', until: '08:30' })
    expect(ha.calls).toEqual([])
  })

  it('refuses in the early morning until two hours after the alarm, then allows it', async () => {
    expect((await appAt('07:00').inject({ method: 'POST', url: `/api/updates/${CORE}/install` })).statusCode).toBe(409)
    expect((await appAt('08:29').inject({ method: 'POST', url: `/api/updates/${CORE}/install` })).statusCode).toBe(409)
    expect((await appAt('08:30').inject({ method: 'POST', url: `/api/updates/${CORE}/install` })).statusCode).toBe(202)
  })

  it('refuses without an alarm until 10:00', async () => {
    ha.states = ha.states.filter((s) => s.entity_id !== WEEKDAY_ALARM.entity)
    expect((await appAt('09:00').inject({ method: 'POST', url: `/api/updates/${CORE}/install` })).statusCode).toBe(409)
    expect((await appAt('10:00').inject({ method: 'POST', url: `/api/updates/${CORE}/install` })).statusCode).toBe(202)
  })

  it('answers 404 for an update that is not pending and 409 while one is running', async () => {
    const app = appAt('12:00')
    expect((await app.inject({ method: 'POST', url: '/api/updates/update.up_to_date/install' })).statusCode).toBe(404)
    expect((await app.inject({ method: 'POST', url: '/api/updates/update.nope/install' })).statusCode).toBe(404)
    ha.states = ha.states.map((s) => (s.entity_id === CORE ? { ...s, attributes: { ...s.attributes, in_progress: true } } : s))
    const res = await app.inject({ method: 'POST', url: `/api/updates/${CORE}/install` })
    expect(res.statusCode).toBe(409)
    expect(res.json().error).toBe('already_running')
  })

  it('answers 502 when Home Assistant is not reachable', async () => {
    ha.down = true
    expect((await appAt('12:00').inject({ method: 'GET', url: '/api/status/updates' })).statusCode).toBe(502)
  })
})

describe('update queue (ADR-033)', () => {
  const HELPER = 'update.sonos_helper'
  let clock: Date
  const now = () => clock
  const set = (zurich: string, day = '26') => (clock = new Date(`2026-11-${day}T${zurich}:00+01:00`))
  const patch = (id: string, s: string, attributes: Record<string, unknown>) => {
    ha.states = ha.states.map((x) => (x.entity_id === id ? { ...x, state: s, attributes: { ...x.attributes, ...attributes } } : x))
  }
  const installs = () => ha.calls.filter((c) => c.domain === 'update').map((c) => c.data.entity_id)
  const messages = () => ha.calls.filter((c) => c.domain === 'notify').map((c) => c.data.title)
  const outcomes = (q: UpdateQueue) => q.view().history.map((h) => [h.id, h.outcome])

  // Both confirmed on Thursday evening; the window opens on Friday at 08:30.
  async function queued() {
    set('22:00')
    const queue = new UpdateQueue(ha, now)
    expect(await queue.add(CORE, '2026.11.0')).toEqual({ ok: true })
    expect(await queue.add(HELPER, '1.5.0')).toEqual({ ok: true })
    return queue
  }

  it('waits for the window, then installs one at a time and reports each result', async () => {
    const queue = await queued()
    await queue.tick()
    set('08:29', '27')
    await queue.tick()
    expect(installs()).toEqual([])

    set('08:30', '27')
    await queue.tick()
    await queue.tick()
    expect(installs()).toEqual([CORE])

    patch(CORE, 'off', { installed_version: '2026.11.0' })
    await queue.tick()
    await queue.tick()
    expect(installs()).toEqual([CORE, HELPER])
    patch(HELPER, 'off', { installed_version: '1.5.0' })
    await queue.tick()

    expect(outcomes(queue)).toEqual([[HELPER, 'ok'], [CORE, 'ok']])
    expect(messages()).toEqual(['Update installiert', 'Update installiert'])
    expect(ha.calls.filter((c) => c.domain === 'logbook').map((c) => c.data.name)).toEqual(['App: Update installiert', 'App: Update installiert'])
  })

  it('does not install a version that is no longer the newest, but carries on', async () => {
    const queue = await queued()
    patch(CORE, 'on', { latest_version: '2026.11.1' })
    set('09:00', '27')
    await queue.tick()
    expect(installs()).toEqual([HELPER])
    expect(outcomes(queue)).toEqual([[CORE, 'skipped']])
    expect(messages()).toEqual(['Update nicht installiert'])
  })

  it('drops the rest after 60 minutes without a result', async () => {
    const queue = await queued()
    set('09:00', '27')
    await queue.tick()
    set('09:59', '27')
    await queue.tick()
    expect(queue.view().running?.id).toBe(CORE)
    set('10:00', '27')
    await queue.tick()
    await queue.tick()
    expect(installs()).toEqual([CORE])
    expect(queue.view().queue).toEqual([])
    expect(outcomes(queue)).toEqual([[HELPER, 'not_run'], [CORE, 'failed']])
    expect(ha.calls.find((c) => c.domain === 'notify')?.data.message).toBe(
      'Home Assistant Core blieb auf 2026.10.3. 1 geplantes Update wurde nicht ausgeführt.',
    )
  })

  it('counts an error from Home Assistant as failed at once', async () => {
    const queue = await queued()
    const call = ha.callService.bind(ha)
    ha.callService = async (domain, service, data) => {
      if (domain === 'update') throw new Error('refused')
      return call(domain, service, data)
    }
    set('09:00', '27')
    await expect(queue.tick()).rejects.toThrow('refused')
    expect(outcomes(queue)).toEqual([[HELPER, 'not_run'], [CORE, 'failed']])
  })

  it('starts nothing while Home Assistant is unreachable', async () => {
    const queue = await queued()
    set('09:00', '27')
    ha.down = true
    await expect(queue.tick()).rejects.toThrow(HaUnreachableError)
    expect(queue.view().queue).toHaveLength(2)
  })

  it('keeps the queue over a restart and never installs the same one twice', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'updates-'))
    const file = join(dir, 'updates.json')
    try {
      set('22:00')
      await new UpdateQueue(ha, now, file).add(CORE, '2026.11.0')
      set('09:00', '27')
      await new UpdateQueue(ha, now, file).tick()
      const restarted = new UpdateQueue(ha, now, file)
      await restarted.tick()
      expect(installs()).toEqual([CORE])
      expect(restarted.view().running?.id).toBe(CORE)

      writeFileSync(file, 'broken')
      expect(new UpdateQueue(ha, now, file).view()).toEqual({ queue: [], running: null, history: [] })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('queues and removes through the routes, only inside the window and for the shown version', async () => {
    const post = (app: ReturnType<typeof appAt>, to?: string) =>
      app.inject({ method: 'POST', url: `/api/updates/${CORE}/queue`, payload: to ? { to } : {} })
    expect((await post(appAt('12:00'), '2026.11.0')).json().error).toBe('window_open')

    const app = appAt('22:00')
    expect((await post(app)).statusCode).toBe(400)
    expect((await post(app, '2026.9.0')).json().error).toBe('version_changed')
    expect((await post(app, '2026.11.0')).statusCode).toBe(201)
    const body = (await app.inject({ method: 'GET', url: '/api/status/updates' })).json()
    expect(body.nextInstall).toEqual({ date: '2026-11-27', time: '08:30' })
    expect(body.queue.map((q: any) => q.id)).toEqual([CORE])

    expect((await app.inject({ method: 'DELETE', url: `/api/updates/${CORE}/queue` })).statusCode).toBe(204)
    expect((await app.inject({ method: 'DELETE', url: `/api/updates/${CORE}/queue` })).statusCode).toBe(404)
    expect(ha.calls).toEqual([])
  })
})

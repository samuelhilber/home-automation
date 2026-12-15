import { beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.ts'
import type { Alarm } from '../src/alarm.ts'
import { buildSchedule, refreshBackup } from '../src/schedule.ts'
import { FakeHa } from './fakeHa.ts'

const alarm = (id: string, time: string, days: number[], on = true): Alarm => ({
  id, time, days, zone: 'Wohnzimmer-Gruppe', source: 'Discover Weekly', volume: 5, wakeTv: false, on,
})
const body = { time: '07:30', days: [0], zone: 'Wohnzimmer-Gruppe', source: 'Discover Weekly', volume: 5, wakeTv: false, on: true }

describe('buildSchedule', () => {
  it('takes the earliest enabled alarm per weekday and leaves empty days empty', () => {
    const json = JSON.parse(buildSchedule([alarm('a', '06:30', [1, 2, 3, 4]), alarm('b', '07:30', [0, 5]), alarm('c', '05:00', [1], false), alarm('d', '06:00', [2])]))
    expect(json).toEqual({ mon: '07:30', tue: '06:30', wed: '06:00', thu: '06:30', fri: '06:30', sat: '07:30', sun: '' })
  })

  it('stays inside the 255 characters of an input_text', () => {
    expect(buildSchedule([alarm('a', '06:30', [0, 1, 2, 3, 4, 5, 6])]).length).toBeLessThan(255)
  })
})

describe('refreshBackup', () => {
  let ha: FakeHa
  beforeEach(() => {
    ha = new FakeHa()
  })

  it('writes the helper and triggers the sync from noon on', async () => {
    await refreshBackup(ha, [alarm('a', '06:30', [1])], new Date('2026-11-06T19:00:00Z'))
    expect(ha.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(['input_text.set_value', 'automation.trigger'])
    expect(ha.calls[0].data.entity_id).toBe('input_text.alarm_schedule')
  })

  it('only writes the helper in the morning, so today\'s backup is not re-timed', async () => {
    await refreshBackup(ha, [alarm('a', '06:30', [1])], new Date('2026-11-06T04:00:00Z'))
    expect(ha.calls.map((c) => `${c.domain}.${c.service}`)).toEqual(['input_text.set_value'])
  })

  it('logs instead of throwing when Home Assistant is down', async () => {
    ha.down = true
    const logged: string[] = []
    await refreshBackup(ha, [], new Date('2026-11-06T19:00:00Z'), (m) => logged.push(m))
    expect(logged).toHaveLength(1)
  })
})

describe('alarm routes keep the backup schedule current', () => {
  it('publishes after create, switch and delete', async () => {
    const ha = new FakeHa()
    const app = buildApp(ha, () => new Date('2026-11-06T19:00:00Z'))
    const value = () => JSON.parse(String(ha.calls.filter((c) => c.service === 'set_value').at(-1)!.data.value))
    const { id } = (await app.inject({ method: 'POST', url: '/api/alarms', payload: body })).json()
    expect(value().mon).toBe('07:30')
    await app.inject({ method: 'PATCH', url: `/api/alarms/${id}`, payload: { on: false } })
    expect(value().mon).toBe('')
    await app.inject({ method: 'PATCH', url: `/api/alarms/${id}`, payload: { on: true } })
    expect(value().mon).toBe('07:30')
    await app.inject({ method: 'DELETE', url: `/api/alarms/${id}` })
    expect(value().mon).toBe('')
  })

  it('still saves the alarm when the helper cannot be written', async () => {
    const ha = new FakeHa()
    ha.callService = async () => {
      throw new Error('no helper')
    }
    const res = await buildApp(ha).inject({ method: 'POST', url: '/api/alarms', payload: body })
    expect(res.statusCode).toBe(201)
  })
})

import type { Alarm } from './alarm.ts'
import { BACKUP_ALARM, ENTITIES } from './mapping.ts'
import type { HaClient } from './ha.ts'
import { zurichClock } from './time.ts'

// The evening backup sync (alarm_backup_sync, ADR-020) lives in Home Assistant and cannot read an
// app alarm's time from its state. So after every alarm change the API writes the earliest enabled
// alarm per weekday into one helper; the sync only reads it (ADR-035). Home Assistant keeps working
// without the API: the helper keeps its last value.
const KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

// {"mon":"07:30","tue":"06:30",...,"sun":""}; "" means no alarm that day. Fits the 255 characters of input_text.
export function buildSchedule(alarms: Alarm[]): string {
  const out: Record<string, string> = {}
  KEYS.forEach((key, day) => {
    const times = alarms.filter((a) => a.on && a.days.includes(day)).map((a) => a.time)
    out[key] = times.sort()[0] ?? ''
  })
  return JSON.stringify(out)
}

export async function publishSchedule(ha: HaClient, alarms: Alarm[]): Promise<void> {
  await ha.callService('input_text', 'set_value', { entity_id: ENTITIES.alarmSchedule, value: buildSchedule(alarms) })
}

// From noon on, a change should reach the backup at once instead of waiting for 21:00. The sync always
// plans for tomorrow, so in the morning it would re-time today's backup before today's alarm has rung.
export const SYNC_FROM = '12:00'

export async function syncBackupNow(ha: HaClient, at: Date): Promise<boolean> {
  if (zurichClock(at).time < SYNC_FROM) return false
  await ha.callService('automation', 'trigger', { entity_id: BACKUP_ALARM.syncAutomation })
  return true
}

// Never fails the alarm save: the 21:00 sync and the next change still catch up.
export async function refreshBackup(ha: HaClient, alarms: Alarm[], at: Date, log: (msg: string) => void = console.error): Promise<void> {
  try {
    await publishSchedule(ha, alarms)
    await syncBackupNow(ha, at)
  } catch (err) {
    log(`backup schedule: ${(err as Error).message}`)
  }
}

// Placeholder values for what the backend cannot deliver yet (zones and sources for the alarm editor). Everything else comes from apps/api (see api.ts, statusApi).

// Wecker page. Weekdays are 0 = Mo ... 6 = So.
export const DAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export type Alarm = {
  id: string
  time: string
  days: number[]
  zone: string
  source: string
  volume: number
  wakeTv: boolean
  on: boolean
}

export const alarmZones = ['Wohnzimmer-Gruppe', 'Schlafzimmer']
export const alarmSources = ['Discover Weekly']

export const initialAlarms: Alarm[] = [
  {
    id: 'a1',
    time: '06:30',
    days: [0, 1, 2, 3, 4],
    zone: 'Wohnzimmer-Gruppe',
    source: 'Discover Weekly',
    volume: 5,
    wakeTv: true,
    on: true,
  },
  {
    id: 'a2',
    time: '08:30',
    days: [5, 6],
    zone: 'Schlafzimmer',
    source: 'Discover Weekly',
    volume: 5,
    wakeTv: false,
    on: false,
  },
]

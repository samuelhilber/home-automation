// Alarm shape shared by the api calls and the Wecker pages. Weekdays are 0 = Mo ... 6 = So.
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

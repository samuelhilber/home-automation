import type { SystemStatus } from './api'
import type { Loaded } from './useStatus'

// What the footer and the sidebar show about the line to the Pi. Never "online" before an answer.
export type LinkState = 'checking' | 'online' | 'offline' | 'api_down'

export function linkState(sys: Loaded<SystemStatus>): LinkState {
  if (sys.failed) return 'api_down' // the api does not answer (the last refresh failed)
  if (!sys.loaded || !sys.data) return 'checking'
  // The Pi counts as online when its probe or Home Assistant answers.
  return sys.data.probe || sys.data.homeAssistant ? 'online' : 'offline'
}

export const LINK_TEXT: Record<LinkState, string> = {
  checking: 'Prüft …',
  online: 'Verbunden',
  offline: 'Pi nicht erreichbar',
  api_down: 'Keine Verbindung zur Verwaltung',
}

export const linkDot = (s: LinkState) => (s === 'online' ? '' : s === 'checking' ? 'none' : 'down')

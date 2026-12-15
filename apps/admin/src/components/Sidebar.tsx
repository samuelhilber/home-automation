import Icon from './Icon'
import type { PageId } from '../App'
import { LINK_TEXT, linkDot, type LinkState } from '../connection'
import './Sidebar.css'

// The morning screen is its own app (apps/tv). In dev it is the vite dev server; in the build the api serves it
// at /tv/ on the same address as this app (ADR-026), so the link works from the LAN and the tailnet alike.
const TV_URL = import.meta.env.VITE_TV_URL ?? (import.meta.env.DEV ? 'http://localhost:5176' : '/tv/')

// Items with an `id` switch the page, items with an `href` open in a new tab.
const NAV_ITEMS: { label: string; icon: string; id?: PageId; href?: string; desktopOnly?: boolean }[] = [
  { label: 'Übersicht', icon: 'dashboard', id: 'overview' },
  { label: 'Wecker', icon: 'alarm', id: 'wecker' },
  { label: 'TV-Anzeige', icon: 'monitor', href: TV_URL, desktopOnly: true },
  { label: 'System', icon: 'cpu', id: 'system' },
  { label: 'Einstellungen', icon: 'sliders', id: 'einstellungen' },
  { label: 'Kalender-Import', icon: 'calendar-import', id: 'kalender' },
]

export default function Sidebar({ page, onNavigate, link }: { page: PageId; onNavigate: (page: PageId) => void; link: LinkState }) {
  return (
    <aside className="sidebar">
      <div className="side-nav">
        <div className="brand">
          <span className="mark">
            <Icon name="sunrise" />
          </span>
          <span>
            <b>morgen_</b>
            <small>Verwaltung</small>
          </span>
        </div>
        <div className="nav-label">Arbeitsbereich</div>
        <nav className="nav" aria-label="Verwaltung">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.label}
              type="button"
              className={item.desktopOnly ? 'desktop-only' : undefined}
              aria-current={item.id === page ? 'page' : undefined}
              aria-label={item.href ? `${item.label} (öffnet in neuem Tab)` : undefined}
              onClick={
                item.id
                  ? () => onNavigate(item.id!)
                  : item.href
                    ? () => window.open(item.href, '_blank', 'noopener')
                    : undefined
              }
            >
              <Icon name={item.icon} />
              {item.label}
            </button>
          ))}
        </nav>
      </div>
      <div className="device">
        <div className="forest">
          <span>
            // Ein guter Morgen
            <br />
            beginnt am Abend.
          </span>
          <img className="egg" src="/assets/egg-tanjiro.png" alt="" />
        </div>
        <div className="device-row">
          <Icon name="cpu" />
          <span>
            <b>Raspberry Pi</b>
            <small>{LINK_TEXT[link]}</small>
          </span>
          <i className={`online ${linkDot(link)}`.trim()} title={LINK_TEXT[link]} />
        </div>
      </div>
    </aside>
  )
}

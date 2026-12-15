import Icon from './Icon'
import { statusApi } from '../api'
import { useStatus } from '../useStatus'
import { TV_URL } from '../tvUrl'
import './TvCallToActionCard.css'

const TV_DETAIL: Record<string, string> = { on: 'Eingeschaltet', off: 'Standby' }

export default function TvCallToActionCard() {
  const { data: tv, loaded } = useStatus(statusApi.tv)
  return (
    <section className="card cta">
      <div className="cta-copy">
        <span className="label">
          <Icon name="monitor-play" />
          Dein TV, dein Morgen
        </span>
        <h2>Die Anzeige ansehen.</h2>
        <p>Der Morgenbildschirm startet mit dem Wecker auf dem TV. Hier siehst du ihn vorab.</p>
        <button type="button" className="cta-btn" onClick={() => window.open(TV_URL, '_blank', 'noopener')}>
          <Icon name="play" />
          <span>Morgenbildschirm ansehen (neuer Tab)</span>
          <Icon name="arrow-up-right" />
        </button>
      </div>
      <div className="cta-art forest">
        <div className="ready">
          <Icon name="sunrise" />
          {!loaded ? 'PRÜFT_' : tv?.reachable ? 'BEREIT_' : 'NICHT BEREIT_'}
        </div>
        <div className="tv-line">
          <i />
          {tv?.name ?? 'TV'} · {!loaded ? 'prüft …' : tv?.reachable ? 'verbunden' : 'nicht verbunden'}
          {tv?.reachable && <small>{TV_DETAIL[tv.state] ?? tv.state}</small>}
        </div>
        <img className="egg" src="/assets/egg-ruffy.png" alt="" />
      </div>
    </section>
  )
}

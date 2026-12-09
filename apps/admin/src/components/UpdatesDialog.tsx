import { useEffect, useState } from 'react'
import type { PendingUpdate, UpdateResult, UpdatesStatus } from '../api'
import './UpdatesDialog.css'

type Props = {
  status: UpdatesStatus | null // null until the first answer
  busyId: string | null // the update whose request is on its way
  error: string | null
  onInstall: (u: PendingUpdate) => void
  onQueue: (u: PendingUpdate) => void
  onRemove: (id: string) => void
  onClose: () => void
}

const HISTORY_SHOWN = 5
const OUTCOMES: Record<UpdateResult['outcome'], { label: string; tone: string }> = {
  ok: { label: 'Erfolgreich', tone: 'ok' },
  failed: { label: 'Fehlgeschlagen', tone: 'bad' },
  skipped: { label: 'Übersprungen', tone: 'warn' },
  not_run: { label: 'Nicht ausgeführt', tone: 'warn' },
}

const day = new Intl.DateTimeFormat('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'Europe/Zurich' })
const clock = new Intl.DateTimeFormat('de-CH', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' })
// "Do 10.12." from a date or a moment.
const dayLabel = (at: Date) => day.format(at).replace('.,', '').replace(',', '')

export default function UpdatesDialog({ status, busyId, error, onInstall, onQueue, onRemove, onClose }: Props) {
  // "Später" only hides the item for this opening of the dialog.
  const [later, setLater] = useState<string[]>([])
  const updates = status?.updates ?? []
  const queue = status?.queue ?? []
  const history = status?.history ?? []
  const running = status?.running ?? null
  const blocked = status?.blockedUntil != null
  const when = status?.nextInstall
    ? `${dayLabel(new Date(`${status.nextInstall.date}T12:00:00Z`))} um ${status.nextInstall.time}`
    : null
  // A planned update is listed under "Geplant", not a second time above.
  const shown = updates.filter((u) => !later.includes(u.id) && !queue.some((q) => q.id === u.id && q.to === u.to))
  const anyRunning = running !== null || updates.some((u) => u.inProgress)
  // While Home Assistant restarts, the running update may be missing from the list.
  const hidden = running && !updates.some((u) => u.id === running.id) ? running : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="dlg-backdrop" onClick={onClose}>
      <div className="dlg card" role="dialog" aria-modal="true" aria-label="Updates" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <span className="label">Updates</span>
          <button type="button" className="btn ghost small" onClick={onClose}>
            Schliessen
          </button>
        </div>

        {!status && <p className="dlg-empty">Lädt …</p>}
        {status && shown.length === 0 && queue.length === 0 && !hidden && <p className="dlg-empty">Keine Updates warten.</p>}
        {error && <p className="dlg-error">{error}</p>}

        {hidden && (
          <div className="upd">
            <b>{hidden.name}</b>
            <div className="ver tabular">
              <s>{hidden.from}</s> → <span>{hidden.to}</span>
            </div>
            <div className="dlg-hint">Wird installiert …</div>
          </div>
        )}
        {shown.map((u) => {
          const installing = u.inProgress || running?.id === u.id
          // The last thing that happened to it: was a planned version overtaken by a newer one?
          const last = history.find((h) => h.id === u.id)
          const overtaken = last?.outcome === 'skipped' && last.to !== u.to ? last.to : null
          return (
            <div key={u.id} className="upd">
              <b>{u.name}</b>
              <div className="ver tabular">
                <s>{u.from}</s> → <span>{u.to}</span>
                {u.notesUrl && (
                  <>
                    {' · '}
                    <a href={u.notesUrl} target="_blank" rel="noreferrer">
                      Versionshinweise ↗
                    </a>
                  </>
                )}
              </div>
              {installing && <div className="dlg-hint">Wird installiert …</div>}
              {overtaken && !installing && (
                <div className="dlg-hint warn">
                  Geplant war {overtaken}. Inzwischen gibt es {u.to}, bitte neu bestätigen.
                </div>
              )}
              {blocked && !installing && <div className="dlg-hint">Nachtsperre: wird am {when} installiert.</div>}
              {!installing && (
                <div className="dlg-acts">
                  <button type="button" className="btn ghost" onClick={() => setLater((l) => [...l, u.id])}>
                    Später
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={busyId !== null || (!blocked && anyRunning)}
                    onClick={() => (blocked ? onQueue(u) : onInstall(u))}
                  >
                    {blocked ? 'Einplanen' : 'Installieren'}
                  </button>
                </div>
              )}
            </div>
          )
        })}

        {queue.length > 0 && (
          <>
            <b className="q-title">Geplant</b>
            {queue.map((q, i) => (
              <div key={q.id} className="q-line">
                <span>
                  {q.name}
                  <small className="tabular">
                    {q.from} → {q.to} · {i > 0 || anyRunning ? 'danach' : (when ?? 'gleich')}
                  </small>
                </span>
                <button type="button" className="btn ghost small" disabled={busyId !== null} onClick={() => onRemove(q.id)}>
                  Entfernen
                </button>
              </div>
            ))}
          </>
        )}

        {status && (
          <>
            <b className="q-title">Verlauf</b>
            {history.length === 0 && <p className="dlg-empty">Noch nichts installiert.</p>}
            {history.slice(0, HISTORY_SHOWN).map((h) => (
              <div key={`${h.id} ${h.at} ${h.outcome}`} className="q-line">
                <span>
                  {h.name}
                  <small className="tabular">
                    {h.from} → {h.to}
                  </small>
                </span>
                <span className={OUTCOMES[h.outcome].tone}>
                  {OUTCOMES[h.outcome].label}
                  <small className="tabular">
                    {dayLabel(new Date(h.at))} · {clock.format(new Date(h.at))}
                  </small>
                </span>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

# ADR-033: The API keeps the update queue and history in a small file

- Status: Accepted (Samuel, 9 Dec 2026)
- Date: 2026-12-09

## Context

ADR-018 and ADR-019 (requirement R17) want: an update confirmed during the night window is queued and runs 2 hours after the last alarm; results are shown in the management web app and sent to the phone; waiting updates are announced at 21:00. Today the app only lists Home Assistant's `update.*` entities and installs one at once, outside the window. The queue and the history need to be stored somewhere.

**Checked on the Pi on 9 Dec 2026: there is nothing to update this way yet.** Home Assistant 2026.11.0 has no `update.*` entity and HACS is not installed. The Container image (ADR-024) has no update entity for Home Assistant itself or for the operating system. A queue built on `update.*` therefore stays empty until HACS or a device that reports updates is added, or a separate decision lets the app update the container and the OS.

## Options for the store

| Option | Good | Bad |
| --- | --- | --- |
| **A. JSON file in the API's volume (chosen)** | Same pattern as ADR-028 and ADR-029; no new dependency; the API already computes the install window and stays up while Home Assistant restarts | The queue only runs while the API container runs |
| B. SQLite in the same volume (`node:sqlite`) | Proper queries and transactions | More code and schema care for a few rows a month |
| C. Home Assistant: helpers, an automation, the logbook | No state in the API | Templates cannot read the alarm times out of the app-made automations, so the window cannot be computed there; a restart kills the running automation; the logbook keeps only 10 days |

## Decision

**Option A.** One file, `UPDATES_FILE` (`/data/state/updates.json`), written atomically, holding the queue, the running install and the last 50 results. This is not alarm data, so ADR-025 still holds.

How the queue behaves:

1. An entry holds the entity, name, old and new version and when it was confirmed. No run time is stored: once a minute the API starts the oldest entry if the window is open and nothing is running. The time shown in the app is computed when read, so it follows changed alarms.
2. An update confirmed in the early morning runs at the end of that same window, not a day later (as the window check behaves today).
3. If Home Assistant or the alarms cannot be read, nothing starts.
4. The confirmed version is fixed. If a newer one has appeared by then, the entry is not installed and the app asks again (ADR-018: the release notes read were for that version).
5. One install at a time. Success means the installed version equals the confirmed one. An error, or no result after 60 minutes, counts as failed. Nothing is retried by itself.
6. After a failure the rest of the queue is dropped and listed as "not run".
7. "Running" is written before the install call. After a restart the API only checks the result and never calls install a second time.
8. Installs started during the day go into the same history. Every result goes to the phone and to the activity feed (ADR-030).

The 21:00 notice is **not** part of the API: as ADR-029 already says, a Home Assistant automation reads `input_datetime.update_notice_time` and notifies the phone if any `update.*` entity is on. It stays silent when there is nothing, and it works with the API down. The helper reads 00:00 on the Pi today and has to be set to 21:00 once.

## Consequences

- New routes: queue an update and remove it from the queue; `GET /api/status/updates` also returns queue and history.
- If the API is off at the planned time, the entry runs the next time the window is open.
- Updates installed outside the app are not in the history.
- Losing the file empties queue and history; nothing installs by mistake.
- A daytime install started shortly before 21:00 may still be running after 21:00.
- Installing has never been tried on the real system. The first real one is done by hand, in daytime, before the queue is trusted.

## Review, 9 Dec 2026

Samuel approved the file store and the sketch (`prototypes/admin/updates-sketch.html`), rule 4 (skip when a newer version appears) and rule 6 (drop the rest after a failure). Samuel also decided that 1.0 gets no way to install Home Assistant or OS updates from the app. The queue stays empty until HACS or a device reports updates. Still open: whether the app announces new Home Assistant versions without installing them; that needs its own ADR.

# ADR-035: The Sonos backup alarm follows the earliest alarm of the next day

- Status: Proposed (Samuel asked for it on 15 Dec 2026; to be accepted with the pull request)
- Date: 2026-12-15

## Context

ADR-020 says the Sonos backup alarm is synced every evening to 10 minutes after the next alarm. ADR-025 left this open: the sync hard-coded 06:30, the time of the hand-written weekday alarm. That alarm is gone (the app owns all alarms now), so the backup rang at a wrong time, for example 06:40 before a 07:30 alarm on Monday, and a day with a different alarm had no matching backup.

Home Assistant cannot read the time of an app alarm: an automation's state has no trigger time, only the config API returns it, and only the API calls that.

## Options

| Option | Good | Bad |
| --- | --- | --- |
| **A. The API writes a schedule into a helper; the Home Assistant sync reads it (chosen)** | The sync and the backup stay in Home Assistant and work with the API down (ADR-002, ADR-020); one small helper | One more helper to declare by hand in `configuration.yaml` |
| B. The API sets the Sonos backup itself | Least code | The backup depends on the API running; against ADR-002 and ADR-020 |
| C. One helper per alarm, created by the API | No JSON | Helpers cannot be created through the config API the way automations can |

## Decision

**Option A.**

- `input_text.alarm_schedule` (declared in `configuration.yaml`) holds `{"mon":"07:30",...,"sun":""}`: the earliest enabled app alarm per weekday, `""` for none.
- `apps/api` rewrites it after every alarm create, edit, switch and delete, and once at start. A failed write is logged and never fails the alarm save.
- `alarm_backup_sync` (21:00) reads tomorrow's entry. A time: backup on, 10 minutes later. No alarm, or not a working day (ADR-012, ADR-029): backup off. Helper empty or unreadable: backup stays on with its current time (fail-safe, rings when in doubt).
- From 12:00 Zurich time an alarm change also triggers the sync at once. Before noon it does not: the sync plans for tomorrow and would re-time today's backup before today's alarm has rung.

## Consequences

- With several alarms on one day the backup follows only the earliest.
- A change made before noon, or after 21:00 for the same morning, reaches the backup only at the next 21:00 run.
- If the API is down while alarms change, the helper is stale until the API is back (it publishes at start); the real alarms are not affected.
- The helper must be added by hand on the Pi (configuration.yaml is not deployed, see HANDOFF) and Home Assistant restarted once, before the new sync is deployed.

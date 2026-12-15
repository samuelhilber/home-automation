# ADR-036: The pixel characters on the TV show live state, and only as decoration

- Status: Proposed (Samuel reviewed the sketches on 15 Dec 2026; to be accepted with the pull request)
- Date: 2026-12-15

## Context

The TV page has two pixel characters, Asta and Ichigo (`egg-asta.png`, `egg-ichigo.png`, 32x40 grid). Samuel signed off four sketches that give them small jobs: Spotify and watchdog (`prototypes/tv-kiosk/eggs-sketch.html`), rare guests, seasons and Christmas. The first one reads live data, so it needs a rule: a character must never hide or soften a real status (ADR-032).

## Decision

- **Asta in the Musik panel** wears headphones and nods while the player route says `playing`; headphones off on pause. Asta also stays in the Weather panel.
- **Ichigo in the Heute panel** shows the watchdog from `GET /api/status/watchdog` (ADR-032), polled every 30 s like the admin app: a heart for a few seconds after the last ping changed (`up`), "!" with a sweat drop and shaking (`grace`), a sign "NO PING since HH:MM" (Zurich time) and a sparking cable (`down`), a grey "?" for everything else: not configured, service not reached, `new`, `paused`. `unknown` is never drawn as OK.
- **Plain Ichigo until the first answer.** If the page never gets an answer, Ichigo stays plain and the last good reading stays (the screen hangs on a wall, usePolling).
- **Drawing:** overlays are canvas pixels on the same 32x40 grid as the pictures, drawn by the page; no new image files, no new API route.
- **Reduced motion:** no nodding, shaking or blinking; the overlay is still drawn (one still note, still "!"), so a state is never lost to the setting.
- **Decoration only:** a character never carries information that is not also in the admin app. The watchdog stays the real alarm (ADR-021).
- **Rare guests** (built): fox (dusk and night, every 3 to 5 h), owl (night, every 4 to 6 h), shooting star (night, every 6 to 10 h), drawn behind the panels so they never cover text. One at a time. The page cannot know the alarm time, so "not in the first 15 minutes of the alarm morning screen" is built as "not in the first 15 minutes after the page loaded" (the kiosk loads it when the screen comes up). Timing comes from the page's own clock and a random due time per guest; no API. Reduced motion: the fox or owl sits still for 10 s, no shooting star. `/tv/?guest=fox` (or `owl`, `star`) shows one at once, then every 20 s, for review.
- **Seasons** (built): from the page's own date in Zurich time (Mar-May spring, Jun-Aug summer, Sep-Nov autumn, Dec-Feb winter). Falling petals, fireflies, leaves or snow behind the panels (about 40 to 90 particles, 20 frames a second), and an accessory on the characters in every panel: flower on Asta (spring), sunglasses on Asta by day (summer), red scarf on Ichigo (autumn), blue scarf on both (winter). Reduced motion: particles stand still. `/tv/?season=spring` (or `summer`, `autumn`, `winter`) pins one for review.
- **Christmas** (built): 1 to 26 December from the page's own date, on top of winter. Santa hats on all four characters (above the scarf; Ichigo's heart moves beside the hat), a lit tree with presents and a snow bank on the forest floor behind the panels, a light chain on the top border of every panel (measured from the page, drawn above the panels but only on the borders), and a sleigh with two reindeer across the strip above the panels. The sleigh is a rare guest (one at a time, not in the first 15 minutes after load): evenings 17:00 to 23:00, about once per evening, about once an hour on 24 December. Reduced motion: lights stay lit without blinking, no sleigh. `/tv/?christmas` pins it on, `?christmas=off` pins it off, `?guest=sleigh` shows the sleigh.
- **Decoration is complete** with this topic; further looks need a new sketch.

## Consequences

- The TV page now asks two more routes on a timer (`player` was already polled).
- A broken watchdog reading is visible on the wall (grey "?"), which was not the case before.
- Sprites are small strings in the code; a new look needs code, not a picture, but a picture-based sprite sheet can replace them later.

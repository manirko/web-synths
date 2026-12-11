# Amplitude events on synth.playtronica.com

Amplitude loads only after the visitor presses **Allow** (`components/AmplitudeConsent.vue`), and only when
`VITE_AMPLITUDE_KEY` is set at build time. Same EU project and naming style as the Playtronica device apps
(play / biotron / touchme): `Object Verb-ed` names, snake_case properties.

Every event also carries `site=synth`, `host`, `environment` (`production` / `preview` / `local`), `build`,
`schema_version=1`, `event_origin=browser_sdk`.

Never sent: e-mail, name, search text, suggestion text, audio, MIDI notes, a user ID.

Synths run on other sites (frame or new tab), so what happens inside a synth is not visible. `Synth Frame
Interacted` (first click into the frame) and the time on the page are the closest signals; they are not "sound".

`synth` below = `synth_slug`, `synth_id`, `synth_title`, `synth_author`, `open_mode` (`frame` / `new_tab` / `archive`),
`is_promo`, `is_public`, `playtronica_compatible`, `is_new`, `tags`.

## Catalogue

| Event | When | Properties |
|---|---|---|
| `Page Viewed` | every page | `page_url`, `page_path` |
| `Synth Opened` | a synth is opened from a card, the card icon, or by landing on `/<slug>/` from elsewhere | `synth`, `list_position`, `list_source` (`all` / `search` / `favourites` / `direct`), `control` (`card` / `icon` / `direct`) |
| `Catalog Depth Reached` | card 5 / 10 / 20 / 40 / last of the full list scrolled into view, once each | `depth`, `depth_cards`, `total_cards` |
| `Search Used` | 1.5 s after typing stops | `query_length`, `results_count`, `zero_results` |
| `Favourite Toggled` | star on a card or synth page | `synth_slug`, `state`, `place` (`card` / `page`), `favourites_count` |
| `Favourites Filter Toggled` | "only favourites" button | `state`, `favourites_count` |
| `Suggest Form Opened` | "+" button | — |
| `Synth Suggested` | suggestion sent | `suggested_host`, `description_length`, `ok` |
| `Theme Toggled` | light / dark | `theme` |
| `Collection Shared` | Share button | `result` (`shared` / `cancelled` / `error`), `page` |
| `Shop Link Clicked` | link to shop.playtronica.com / playtronica.com | `target_host`, `target_path`, `placement` |
| `App Link Clicked` | link or promo card to play / biotron / touchme | `target_host`, `target_path`, `placement` |
| `Outbound Link Clicked` | any other external link | `target_host`, `placement` |
| `Contact Link Clicked` | mailto / tel | `contact_channel` |

`placement` comes from the nearest `data-analytics-placement` attribute: `bf_banner`, `footer`, `about`,
`ios_midi_banner`, `author`, `synth_url`, `promo_card`, else `unknown`.

## E-mail access form

| Event | When | Properties |
|---|---|---|
| `Access Gate Shown` | locked card clicked without access | `synth_slug`, `list_position` |
| `Signup Form Opened` | form opened | `trigger` (`gate` / `profile_button`) |
| `Signup Submitted` | form sent | `ok`, `name_given`, `via` (`button` / `enter`), `trigger` |
| `Signup Closed` | closed without joining | `stage` (`empty` / `invalid` / `valid_not_sent`), `trigger` |
| `Signed Out` | "Log out" | — |

## Synth page and new tabs

| Event | When | Properties |
|---|---|---|
| `Synth Frame Loaded` | the frame finished loading | `synth_slug`, `load_ms`, `early` (loaded before the app started) |
| `Synth Frame Stuck` | not loaded after 15 s | `synth_slug`, `waited_s` |
| `Synth Frame Interacted` | first click into the frame | `synth_slug`, `seconds_since_load` |
| `Synth Session Ended` | leaving the synth page | `synth_slug`, `visible_seconds`, `interacted` |
| `Synth Returned` | back on the catalogue tab after a synth opened in a new tab (within 1 h) | `synth_slug`, `away_seconds` |

## Technical

| Event | When | Properties |
|---|---|---|
| `App Installed` | PWA installed | — |
| `Data Load Failed` | a request to Directus failed | `what` (`items` / `item` / `views` / `star` / `count` / `signup` / `suggest`), `collection` |
| `JS Error` | uncaught error, max 5 per page | `message`, `where` |

## User properties

`community_member`, `favourites_count`, `theme`, `display_mode` (`standalone` / `browser`),
`midi_permission` (read with `navigator.permissions.query`, never requests MIDI access), `first_build` (set once).

## Code

- `composables/amplitude-client.mjs` — consent, SDK loading, allowed event list, link clicks, queue until ready.
- `composables/analytics.js` — `track()` / `identify()` for components; no-op without Allow.
- Tests: `node --test tests/amplitude-client.test.mjs`.

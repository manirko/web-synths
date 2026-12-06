# WEB SYNTHS

## TO DO

- SEO proof texts
- Logos
- save state
- favourites
- ranks + reviews

## Optional Amplitude foundation candidate (not deployed)

Source base: canonical `chromatone/web-synths` main `722632f1e6cf8006c6696980eb2d47f0faae4547`. This is a source branch, **not an attested deployed SHA**. DNS points `synth.playtronica.com` to `chromatone.github.io`; GitHub Pages configuration confirms the canonical upstream project. The local `manirko/web-synths` atlas branch and `synth-concept-review` Site are different prototypes. Changes here do not grant upstream push/deploy rights.

Set `VITE_AMPLITUDE_KEY` to the existing Playtronica EU project's public browser key and `VITE_ANALYTICS_BUILD` to the exact source revision at build time. An absent/invalid key leaves the new adapter and consent UI off. Never put a server secret here. This candidate adds no npm dependencies and does not change the deployment workflow.

The new Amplitude control defaults off and uses the existing apps' browser-local consent contract `playtronica:analytics-consent:v1` (`yes`/`no`). The pinned SDK2.52.0 only loads after explicit Allow. Revocation opts the old named instance out, resets identity and clears only this project's `AMP_` local storage; reallow creates a fresh isolated instance. Blocked storage keeps the choice for this page only. This is an **Amplitude-only control**: the existing Umami and GA4 scripts in `.vitepress/config.js` are unchanged and have their own legacy behavior.

Metadata follows the common contract: `site=synth`, actual `host`, `environment=production|preview|local`, `build`, `schema_version=1`, `event_origin=browser_sdk`. Only `synth.playtronica.com` is a production host for this adapter. Browser SDK settings: EU, remote config/diagnostics/autocapture/replay disabled, identity local to this hostname. No takeover of an existing global default SDK instance.

This foundation records Page Viewed and selected Shop/App/Contact Link Clicked events after consent. It records no raw text/search queries/form values/audio/MIDI notes and never calls a click a successful form, subscription, first sound or purchase. Incoming identity URL overrides are stripped before SDK init; no outbound Synth→shop ID bridge is added. URL/path normalization is the same byte-for-byte helper used by the apps/Help candidates.

Actual first audible sound, MIDI success, player readiness, community subscription acknowledgement and approved catalogue actions need integration at their real verified success callbacks, not at arbitrary DOM clicks or route visits. Those are outside this first adapter and remain explicitly unmeasured.

Checks: `node --test tests/amplitude-client.test.mjs`. Full VitePress/Vue/Pug build and browser/real ingestion verification are required before rollout; not performed in the constrained preparation environment. No published website or deployment was changed.

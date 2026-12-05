# Amplitude frontend candidates: isolated compilation

This branch checks public frontend code only. It is not a release or a deployed revision.

- Synth base: chromatone/web-synths `722632f1e6cf8006c6696980eb2d47f0faae4547`.
- Applied Synth patch SHA256: `108ac716545ac28bf5c9c111fdbd475cc9c428ceac29ca7704d9f47343328cb3`.
- Help/Education public source: Playtronica/help `685cfd21bff93aceeb8af1f4be94302eb472cb78`, patch SHA256 `fb5dc2b4f4b4259d4e128abe37177c0ad5a2d479e0c2100c5d9d1ac03e4232ec`.
- Settings public source: Playtronica/WebMidiVue `fd78c168d5f2ff5c121791cb24873f1199611688`, patch SHA256 `66a29db4c6022c7775e2931115f0e2d25466e6da130dd62941422f803da166f8`.

Only this branch's exact push trigger can start the workflow. It uses standard ubuntu-latest runners, contents:read permission, no secrets, no cache upload, no deployment, no publishing, and no repository-setting changes. The inherited Pages workflow is absent on this candidate branch only. Public canonical Help/Settings source is fetched by exact SHA on the disposable runner; their repositories are not modified.

Synth uses Node24/pnpm11.14.0 with its frozen lock. Help uses canonical Node20/npm-ci and Next14.2.35/React18.3.1 lock. Settings has no checked-in lock/Node version; Node20 with its canonical npm dependency ranges is recorded explicitly, so dependency resolution is not bit-reproducible. Builds use an inert zero browser key. Adapter tests inject fake SDKs; no synthetic analytics is sent to production.

A successful build does not verify physical devices, browser/consent behavior, live ingestion or authorize merging/publishing. Existing ownership, freeze and release gates still apply.


Compiled UI verification follow-up: the original green run retained no bundles, so this exact branch rebuilds once to retain public compiled outputs for **one day**. Synth's actual configured output is `dist` (fallback `.vitepress/dist`); Help is `out`, Settings is `dist`. Each artifact is capped at300MiB. If a build exceeds that, staging retains only HTML/CSS/JS/JSON/fonts and small images, explicitly excluding audio/large media; the included manifest lists omissions. No source patches, dependencies, deploy permissions or repo settings change. Preview uses an inert dummy browser key and must block non-localhost network, including canonical pre-existing GA4/Clarity tags. This is inspection material, not publication.

Shared normalizer revision: SHA256 `2c8f2b559fd265475446d8122ae586540aa5ff07c076edc5d0f593566e87761e`; encoded-PII detection regression included in all three candidates. These are source candidates pending compiled UI and browser/consent verification, not deployed builds.

Measured mobile privacy-control/PWA-toast overlap: only the new consent control receives max-width640px margin-bottom8rem; desktop default is unchanged. Rebuilt outputs require fresh compiled hit-test proof.

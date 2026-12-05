# Amplitude frontend candidates: isolated compilation

This branch checks public frontend code only. It is not a release or a deployed revision.

- Synth base: chromatone/web-synths `722632f1e6cf8006c6696980eb2d47f0faae4547`.
- Applied Synth patch SHA256: `0ac1526d3e68ffef35636d010bf4b4f3b6b11a5e4292e3cca2503ca8e226970c`.
- Help/Education public source: Playtronica/help `685cfd21bff93aceeb8af1f4be94302eb472cb78`, patch SHA256 `697a7a486c2bbbc5177a234179aa2001d999aff1f0b631efeee66b5d06b8feae`.
- Settings public source: Playtronica/WebMidiVue `fd78c168d5f2ff5c121791cb24873f1199611688`, patch SHA256 `ba5b598036a4f2fb82d2035b71860ecd9eebcb461702c714719df252b2baeaa5`.

Only this branch's exact push trigger can start the workflow. It uses standard ubuntu-latest runners, contents:read permission, no secrets, no cache upload, no deployment, no publishing, and no repository-setting changes. The inherited Pages workflow is absent on this candidate branch only. Public canonical Help/Settings source is fetched by exact SHA on the disposable runner; their repositories are not modified.

Synth uses Node24/pnpm11.14.0 with its frozen lock. Help uses canonical Node20/npm-ci and Next14.2.35/React18.3.1 lock. Settings has no checked-in lock/Node version; Node20 with its canonical npm dependency ranges is recorded explicitly, so dependency resolution is not bit-reproducible. Builds use an inert zero browser key. Adapter tests inject fake SDKs; no synthetic analytics is sent to production.

A successful build does not verify physical devices, browser/consent behavior, live ingestion or authorize merging/publishing. Existing ownership, freeze and release gates still apply.


Compiled UI verification follow-up: the original green run retained no bundles, so this exact branch rebuilds once to retain public compiled outputs for **one day**. Synth's actual configured output is `dist` (fallback `.vitepress/dist`); Help is `out`, Settings is `dist`. Each artifact is capped at300MiB. If a build exceeds that, staging retains only HTML/CSS/JS/JSON/fonts and small images, explicitly excluding audio/large media; the included manifest lists omissions. No source patches, dependencies, deploy permissions or repo settings change. Preview uses an inert dummy browser key and must block non-localhost network, including canonical pre-existing GA4/Clarity tags. This is inspection material, not publication.

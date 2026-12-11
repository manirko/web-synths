// Thin bridge between components and the Amplitude controller (components/AmplitudeConsent.vue).
// Every call is a no-op until the visitor pressed Allow and the key is set; nothing here throws.
// Event names and properties are listed in ANALYTICS.md.

let controller = null
const once = new Set()
let away = null
let signupTrigger = 'profile_button'
let errors = 0

// Page content mounts before the consent component, so calls made before the controller exists wait here.
// The controller itself drops them if the visitor has not allowed analytics.
let early = []
const EARLY_MAX = 30

export function setAnalyticsController(next) {
  controller = next
  if (!next) { early = []; return }
  const calls = early
  early = []
  for (const [kind, args] of calls) kind === 'track' ? track(...args) : identify(...args)
}

export function track(name, props = {}, options) {
  if (!controller) {
    if (early.length < EARLY_MAX) early.push(['track', [name, props, options]])
    return false
  }
  try { return controller.track(name, props, options) || false } catch { return false }
}

export function identify(set = {}, setOnce = {}) {
  if (!controller) {
    if (early.length < EARLY_MAX) early.push(['identify', [set, setOnce]])
    return false
  }
  try { return controller.identify(set, setOnce) || false } catch { return false }
}

// Send an event at most once per page load for the given key.
export function trackOnce(key, name, props, options) {
  if (once.has(key)) return false
  const sent = track(name, props, options)
  if (sent) once.add(key)
  return sent
}

export function openMode(synth = {}) {
  return synth.iframe ? 'frame' : synth.archive ? 'archive' : 'new_tab'
}

// Synth fields shared by all synth events. Title/author are public catalogue data.
export function synthProps(synth = {}) {
  return {
    synth_slug: synth.slug || '',
    synth_id: Number(synth.id) || 0,
    synth_title: String(synth.title || '').slice(0, 80),
    synth_author: String(synth.author || '').slice(0, 80),
    open_mode: openMode(synth),
    is_promo: Number(synth.id) < 0,
    is_public: Boolean(synth.public),
    playtronica_compatible: Boolean(synth.playtronica_compatible),
    is_new: Boolean(synth.is_new),
    tags: Array.isArray(synth.tags) ? synth.tags.slice(0, 10).map(t => String(t).slice(0, 40)) : [],
  }
}

export function favouritesCount(favourites = {}) {
  return Object.values(favourites).filter(Boolean).length
}

export function hostOf(value) {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value)
    return url.hostname.toLowerCase()
  } catch { return '' }
}

// The synth page skips its own «direct» Synth Opened when the catalogue already reported this open.
let lastOpened = ''
export function markOpened(slug) { lastOpened = slug }
export function wasOpenedFromCatalog(slug, win = globalThis) {
  if (lastOpened === slug) return true
  try { return new URL(win.document.referrer).hostname === win.location.hostname } catch { return false }
}

// Who opened the signup form: the gate on a locked card or the profile button.
export function setSignupTrigger(trigger) { signupTrigger = trigger }
export function getSignupTrigger() { return signupTrigger }

// A synth opened in a new tab: report the first return to this tab within an hour.
export function markAway(slug, win = globalThis) {
  away = { slug, at: Date.now() }
  installReturnWatcher(win)
}

let returnWatcher = false
function installReturnWatcher(win) {
  if (returnWatcher || !win?.document) return
  returnWatcher = true
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.visibilityState !== 'visible' || !away) return
    const seconds = Math.round((Date.now() - away.at) / 1000)
    if (seconds <= 3600) track('Synth Returned', { synth_slug: away.slug, away_seconds: seconds })
    away = null
  })
}

// Page-wide listeners and user properties, once per page load (called from AmplitudeConsent.vue).
export async function startPageSignals(win = globalThis, build = 'unknown') {
  if (once.has('page-signals')) return
  once.add('page-signals')
  win.addEventListener?.('appinstalled', () => track('App Installed', {}))
  const report = (message, where) => {
    if (errors >= 5) return
    errors++
    track('JS Error', { message: String(message || 'unknown').slice(0, 120), where: String(where || '').replace(/^https?:\/\/[^/]+/, '').slice(0, 120) })
  }
  win.addEventListener?.('error', e => report(e?.message, e?.filename))
  win.addEventListener?.('unhandledrejection', e => report(e?.reason?.message || e?.reason, 'promise'))
  let midi = 'unsupported'
  try {
    if (typeof win.navigator?.requestMIDIAccess === 'function') {
      // Reads the permission state only; never asks for MIDI access.
      midi = (await win.navigator.permissions?.query({ name: 'midi' }))?.state || 'unknown'
    }
  } catch { midi = 'unknown' }
  let standalone = false
  try { standalone = Boolean(win.matchMedia?.('(display-mode: standalone)')?.matches) } catch {}
  identify({
    theme: win.document?.documentElement?.classList?.contains('dark') ? 'dark' : 'light',
    display_mode: standalone ? 'standalone' : 'browser',
    midi_permission: midi,
  }, { first_build: build })
}

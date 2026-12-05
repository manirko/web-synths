import {sanitizeAnalyticsUrl, sanitizeAnalyticsPath, sanitizeAnalyticsProperties,
  clearAnalyticsHandoff} from './analytics-normalize.mjs';

export const CONSENT_KEY = 'playtronica:analytics-consent:v1';
export const SDK_URL = 'https://cdn.amplitude.com/libs/analytics-browser-2.52.0-min.js.gz';
const EVENTS = new Set(['Page Viewed', 'Shop Link Clicked', 'App Link Clicked', 'Contact Link Clicked']);
const APPS = new Set(['play.playtronica.com', 'biotron.playtronica.com', 'touchme.playtronica.com']);
let namespacePromise;

export async function loadAmplitudeInstance(win, doc) {
  if (!namespacePromise) {
    namespacePromise = win.amplitude?.createInstance ? Promise.resolve(win.amplitude) : new Promise((resolve, reject) => {
      const script = doc.createElement('script');
      script.src = SDK_URL; script.async = true;
      script.onload = () => win.amplitude?.createInstance ? resolve(win.amplitude) : reject(new Error('SDK unavailable'));
      script.onerror = () => {script.remove(); reject(new Error('SDK unavailable'));};
      doc.head.append(script);
    });
    namespacePromise.catch(() => {namespacePromise = undefined;});
  }
  // An isolated instance never re-enables an instance that the visitor revoked.
  return (await namespacePromise).createInstance('playtronica-synth');
}

export function createAmplitudeController({apiKey, build = 'unknown', win = globalThis, doc = win.document,
  loadInstance = () => loadAmplitudeInstance(win, doc)} = {}) {
  const configured = /^[0-9a-f]{32}$/.test(apiKey || '');
  let choice = null, sdk = null, ready = false, generation = 0, pending = null, lastPage = '';
  try {const saved = win.localStorage.getItem(CONSENT_KEY); if (['yes', 'no'].includes(saved)) choice = saved;} catch {}
  const allowed = () => configured && choice === 'yes';
  const context = () => {
    const host = String(win.location.hostname).toLowerCase();
    return {site: 'synth', host,
      environment: host === 'synth.playtronica.com' ? 'production'
        : /^(localhost|127(?:\.\d+){3}|\[?::1\]?)$/.test(host) ? 'local' : 'preview',
      build, schema_version: 1, event_origin: 'browser_sdk'};
  };
  const track = (name, properties) => {
    if (!allowed() || !ready || !EVENTS.has(name)) return false;
    try {
      sdk.track(name, sanitizeAnalyticsProperties({...properties, ...context()}));
      if (name !== 'Page Viewed') sdk.flush?.();
      return true;
    } catch {return false;}
  };
  const pageView = () => {
    const url = sanitizeAnalyticsUrl(win.location.href);
    if (!url || url === lastPage || !allowed() || !ready) return false;
    if (track('Page Viewed', {page_url: url, page_path: sanitizeAnalyticsPath(win.location.pathname)})) {
      lastPage = url; return true;
    }
    return false;
  };
  const start = () => {
    if (!allowed()) return Promise.resolve(false);
    if (ready) return Promise.resolve(pageView());
    if (pending) return pending;
    const current = ++generation;
    if (clearAnalyticsHandoff(win, doc) === null) return Promise.resolve(false);
    pending = (async () => {
      try {
        const instance = await loadInstance();
        if (!allowed() || current !== generation) return false;
        sdk = instance;
        await instance.init(apiKey, {serverZone: 'EU', fetchRemoteConfig: false, enableDiagnostics: false,
          autocapture: false, defaultTracking: false, identityStorage: 'localStorage', optOut: false,
          trackingOptions: {ipAddress: false}, appVersion: String(build)}).promise;
        if (!allowed() || current !== generation) {instance.setOptOut(true); return false;}
        ready = true; return pageView();
      } catch {return false;}
      finally {if (current === generation) pending = null;}
    })();
    return pending;
  };
  const stop = (erase) => {
    ++generation; ready = false; pending = null; lastPage = '';
    try {sdk?.setOptOut(true); if (erase) sdk?.reset();} catch {}
    sdk = null;
    if (erase) {
      // Only this EU project's local identity/event storage is removed, not other analytics.
      try {
        const names = Object.keys(win.localStorage);
        for (const key of names) if (key.startsWith('AMP_') && key.toLowerCase().includes(apiKey.slice(0, 10).toLowerCase())) win.localStorage.removeItem(key);
      } catch {}
    }
  };
  const setChoice = (next) => {
    if (!['yes', 'no'].includes(next)) return Promise.resolve(false);
    choice = next;
    try {win.localStorage.setItem(CONSENT_KEY, next);} catch {}
    if (next === 'no') {stop(true); return Promise.resolve(false);}
    return start();
  };
  const onClick = (event) => {
    if (!allowed() || !ready) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;
    let target;
    try {target = new URL(link.href, win.location.href);} catch {return;}
    if (['mailto:', 'tel:'].includes(target.protocol)) {
      track('Contact Link Clicked', {contact_channel: target.protocol === 'mailto:' ? 'email' : 'phone'}); return;
    }
    if (!['http:', 'https:'].includes(target.protocol)) return;
    const isShop = ['shop.playtronica.com', 'playtronica.com', 'www.playtronica.com'].includes(target.hostname);
    const eventName = isShop ? 'Shop Link Clicked' : APPS.has(target.hostname) ? 'App Link Clicked' : null;
    if (eventName) track(eventName, {target_host: target.hostname, target_path: sanitizeAnalyticsPath(target.pathname)});
  };
  return {configured, getChoice: () => choice, start, setChoice, pageView, onClick, dispose: () => stop(false)};
}

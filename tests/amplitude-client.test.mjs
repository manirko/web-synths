import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAmplitudeController, CONSENT_KEY} from '../composables/amplitude-client.mjs';
import {sanitizeAnalyticsProperties, sanitizeAnalyticsUrl} from '../composables/analytics-normalize.mjs';

const KEY = '00000000000000000000000000000000';
function fixture({host = 'synth.playtronica.com', saved, blocked = false, delayed, initDelayed} = {}) {
  const values = {[`AMP_${KEY.slice(0, 10)}`]: 'identity', 'AMP_other-project': 'keep'};
  if (saved) values[CONSENT_KEY] = saved;
  const storage = new Proxy(values, {get(target, prop) {
    if (prop === 'getItem') return key => {if (blocked) throw Error(); return target[key] ?? null;};
    if (prop === 'setItem') return (key, value) => {if (blocked) throw Error(); target[key] = value;};
    if (prop === 'removeItem') return key => {if (blocked) throw Error(); delete target[key];};
    return target[prop];
  }});
  const location = new URL(`https://${host}/devices/biotron/?email=person%40example.com&utm_source=test#private`);
  const win = {location, localStorage: storage, history: {state: null, replaceState(_state, _title, url) {win.location = new URL(url);}}};
  const doc = {get location() {return win.location;}};
  const instances = [], records = [];
  let loads = 0;
  const loadInstance = async () => {
    ++loads;
    if (delayed) await delayed;
    const instance = {options: null, optedOut: null, resetCount: 0,
      init(key, options) {this.key = key; this.options = options; return {promise: initDelayed || Promise.resolve()};},
      track(name, props) {records.push({name, props});},
      setOptOut(value) {this.optedOut = value;}, reset() {++this.resetCount;}};
    instances.push(instance); return instance;
  };
  const controller = createAmplitudeController({apiKey: KEY, build: 'candidate123', win, doc, loadInstance});
  return {controller, win, values, instances, records, loads: () => loads};
}
const click = href => ({target: {closest: () => ({href})}});

test('no initialization or data before explicit choice, including No thanks', async () => {
  const f = fixture();
  await f.controller.start();
  f.controller.pageView(); f.controller.onClick(click('https://shop.playtronica.com'));
  await f.controller.setChoice('no'); await f.controller.start();
  assert.equal(f.loads(), 0); assert.deepEqual(f.records, []);
});
test('allow initializes existing EU key, no autocapture/replay and normalized metadata', async () => {
  const f = fixture({host: 'synth.playtronica.com'});
  await f.controller.setChoice('yes'); await f.controller.start(); f.controller.pageView();
  assert.equal(f.loads(), 1); assert.equal(f.records.length, 1);
  const o = f.instances[0].options;
  assert.equal(o.serverZone, 'EU'); assert.equal(o.autocapture, false); assert.equal(o.fetchRemoteConfig, false);
  assert.equal(o.identityStorage, 'localStorage'); assert.equal(o.defaultTracking, false);
  const r = f.records[0]; assert.equal(r.name, 'Page Viewed');
  assert.deepEqual(Object.fromEntries(['site', 'host', 'environment', 'build', 'schema_version', 'event_origin'].map(k => [k, r.props[k]])), {
    site: 'synth', host: 'synth.playtronica.com', environment: 'production', build: 'candidate123', schema_version: 1, event_origin: 'browser_sdk'});
  assert.equal(r.props.page_url, 'https://synth.playtronica.com/devices/biotron/?utm_source=test');
  assert.equal(f.values[CONSENT_KEY], 'yes');
});
test('revoke stops old instance, clears this project storage and later allows a fresh one', async () => {
  const f = fixture({saved: 'yes'}); await f.controller.start(); const old = f.instances[0];
  await f.controller.setChoice('no'); f.controller.pageView(); f.controller.onClick(click('https://shop.playtronica.com/products/a'));
  assert.equal(f.records.length, 1); assert.equal(old.optedOut, true); assert.equal(old.resetCount, 1);
  assert.equal(f.values[`AMP_${KEY.slice(0, 10)}`], undefined); assert.equal(f.values['AMP_other-project'], 'keep');
  await f.controller.setChoice('yes'); assert.equal(f.instances.length, 2);
  assert.equal(old.optedOut, true); assert.equal(f.records.length, 2);
});
test('revoke while SDK script is loading never initializes or records', async () => {
  let release; const gate = new Promise(resolve => {release = resolve;});
  const f = fixture({delayed: gate}); const pending = f.controller.setChoice('yes');
  await f.controller.setChoice('no'); release(); await pending;
  assert.equal(f.instances[0].options, null); assert.deepEqual(f.records, []);
});
test('blocked storage keeps consent only in memory and default off remains safe', async () => {
  const f = fixture({blocked: true}); await f.controller.start(); assert.equal(f.loads(), 0);
  await f.controller.setChoice('yes'); assert.equal(f.records.length, 1);
  await f.controller.setChoice('no'); f.controller.pageView(); assert.equal(f.records.length, 1);
  assert.equal(f.values[CONSENT_KEY], undefined);
});
test('CTA events never claim success and contain no mail address or raw checkout token', async () => {
  const f = fixture(); await f.controller.setChoice('yes');
  f.controller.onClick(click('mailto:private@example.com?subject=private'));
  f.controller.onClick(click('https://shop.playtronica.com/checkouts/cn/secret?token=secret#personal'));
  f.controller.onClick(click('https://play.playtronica.com/?amp_did=secret'));
  f.controller.onClick(click('javascript:alert(1)'));
  f.controller.onClick(click('https://unrelated.example/path'));
  assert.deepEqual(f.records.map(r => r.name), ['Page Viewed', 'Contact Link Clicked', 'Shop Link Clicked', 'App Link Clicked', 'Outbound Link Clicked']);
  assert.deepEqual(Object.keys(f.records[4].props).filter(k => k.startsWith('target')), ['target_host']);
  const json = JSON.stringify(f.records); assert.ok(!json.includes('private@example.com')); assert.ok(!json.includes('secret'));
  assert.equal(f.records[1].props.contact_channel, 'email'); assert.equal(f.records[2].props.target_path, '/checkouts/:redacted');
});
test('untrusted incoming handoff is removed before initialization without a Help handoff', async () => {
  const f = fixture(); f.win.location = new URL('https://help.playtronica.com/?ampDeviceId=poison&deviceId=poison&amp_did=poison&amp_ts=9999999999999&utm_source=ok');
  await f.controller.setChoice('yes');
  assert.equal(f.win.location.search, '?utm_source=ok'); assert.ok(!JSON.stringify(f.records).includes('poison'));
});
test('bad key is fail-closed and preview/local environments are not production', async () => {
  const f = fixture(); const invalid = createAmplitudeController({apiKey: 'bad', win: f.win, doc: {location: f.win.location}, loadInstance: () => {throw Error('must not load');}});
  await invalid.setChoice('yes'); assert.equal(invalid.configured, false);
  for (const [host, env] of [['preview.pages.dev', 'preview'], ['localhost', 'local']]) {
    const x = fixture({host}); await x.controller.setChoice('yes'); assert.equal(x.records[0].props.environment, env);
  }
});
test('shared normalizer strips direct identifiers and unsafe URLs', () => {
  assert.equal(sanitizeAnalyticsUrl('javascript:alert(1)'), undefined);
  const clean = sanitizeAnalyticsProperties({email: 'private@example.com', page_url: 'https://help.playtronica.com/auth/token?email=a@b.com', note: 'private@example.com'});
  assert.equal(clean.email, undefined); assert.equal(clean.page_url, 'https://help.playtronica.com/auth/:redacted'); assert.equal(clean.note, ':redacted');
});

test('incoming ID overrides that cannot be removed fail closed before SDK load', async () => {
  const f = fixture(); f.win.location = new URL('https://help.playtronica.com/?ampDeviceId=poison');
  f.win.history.replaceState = () => {throw Error('blocked');};
  await f.controller.setChoice('yes');
  assert.equal(f.loads(), 0); assert.deepEqual(f.records, []);
});

test('revoke during SDK initialization keeps the retired instance opted out', async () => {
  let release; const gate = new Promise(resolve => {release = resolve;});
  const f = fixture({initDelayed: gate}); const pending = f.controller.setChoice('yes');
  await Promise.resolve(); await Promise.resolve();
  assert.equal(f.instances.length, 1);
  await f.controller.setChoice('no'); release(); await pending;
  assert.equal(f.instances[0].optedOut, true); assert.deepEqual(f.records, []);
});

test('double-encoded email is rejected from campaign URLs and redacted in nested text', () => {
  const url = new URL(sanitizeAnalyticsUrl('https://example.test/?utm_source=person%2540example.test&utm_campaign=summer+sale'));
  assert.equal(url.searchParams.has('utm_source'), false);
  assert.equal(url.searchParams.get('utm_campaign'), 'summer sale');
  const clean = sanitizeAnalyticsProperties({utm_source: 'person%2540example.test', nested: {labels: ['person%2540example.test']}, ordinary_label: 'summer%20sale'});
  assert.equal(clean.utm_source, ':redacted');
  assert.equal(clean.nested.labels[0], ':redacted');
  assert.equal(clean.ordinary_label, 'summer%20sale');
});

test('events before the SDK is ready are queued, then sent in order; unknown names are dropped', async () => {
  let release; const f = fixture({delayed: new Promise(r => {release = r;})});
  const started = f.controller.setChoice('yes');
  assert.equal(f.controller.track('Synth Opened', {synth_slug: 'a'}), true);
  assert.equal(f.controller.track('Made Up Event', {}), false);
  release(); await started;
  assert.deepEqual(f.records.map(r => r.name), ['Page Viewed', 'Synth Opened']);
  assert.equal(f.records[1].props.site, 'synth');
});
test('nothing is queued or sent without Allow, and revoke drops the queue', async () => {
  const f = fixture();
  assert.equal(f.controller.track('Synth Opened', {}), false);
  let release; const g = fixture({delayed: new Promise(r => {release = r;})});
  const started = g.controller.setChoice('yes'); g.controller.track('Synth Opened', {});
  await g.controller.setChoice('no'); release(); await started;
  assert.deepEqual(g.records, []); assert.deepEqual(f.records, []);
});
test('beacon events switch transport and back; identify sets only sanitized user properties', async () => {
  const f = fixture({saved: 'yes'});
  const calls = []; const ids = [];
  f.win.amplitude = {Identify: class {constructor() {this.ops = []; ids.push(this);} set(k, v) {this.ops.push(['set', k, v]);} setOnce(k, v) {this.ops.push(['setOnce', k, v]);}}};
  await f.controller.start();
  const sdk = f.instances[0]; sdk.setTransport = t => calls.push(t); sdk.identify = () => calls.push('identify');
  f.controller.track('Synth Session Ended', {synth_slug: 'a', visible_seconds: 5}, {beacon: true});
  assert.deepEqual(calls, ['beacon', 'fetch']);
  f.controller.identify({community_member: true, email: 'x@y.com', favourites_count: 2}, {first_build: 'b1'});
  assert.deepEqual(ids[0].ops, [['set', 'community_member', true], ['set', 'favourites_count', 2], ['setOnce', 'first_build', 'b1']]);
});
test('outbound links carry the placement from the nearest marked parent; same-host links are ignored', async () => {
  const f = fixture({saved: 'yes'}); await f.controller.start();
  const marked = href => ({target: {closest: sel => sel === 'a[href]' ? {href, closest: () => ({getAttribute: () => 'author'})} : null}});
  f.controller.onClick(marked('https://someone.example/synth'));
  f.controller.onClick(marked('https://synth.playtronica.com/other/'));
  assert.deepEqual(f.records.slice(1).map(r => [r.name, r.props.placement]), [['Outbound Link Clicked', 'author']]);
});

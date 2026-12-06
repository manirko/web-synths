// Shared event context and URL hygiene; navigation URLs themselves keep their functional parameters.
export const ANALYTICS_SCHEMA_VERSION = 1;
export const HANDOFF_TTL_MS = 60_000;
export const HANDOFF_PARAMS = ['amp_did', 'amp_sid', 'amp_ts', 'ampDeviceId', 'ampSessionId', 'ampTimestamp', 'deviceId', 'amp_device_id'];
export const PRODUCTION_APP_HOSTS = ['play.playtronica.com', 'touchme.playtronica.com', 'biotron.playtronica.com'];
const CAMPAIGN_PARAMS = /^(utm_(source|medium|campaign|content|term|id)|gclid|fbclid|ttclid|dclid|msclkid|wbraid|gbraid)$/;
const EMAIL = /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/gi;
const PRIVATE_KEY = /^(email|password|authorization|token|secret|api_key|auth_token|access_token|refresh_token|checkout_token|session_token)$/i;

// Decode only to detect email; ordinary encoded campaign labels keep their original bytes.
function sanitizeText(value) {
  let decoded = value;
  for (let n = 0; n < 2; n++) {try {decoded = decodeURIComponent(decoded);} catch {break;}}
  const redacted = decoded.replace(EMAIL, ':redacted');
  return redacted !== decoded ? redacted : value.replace(EMAIL, ':redacted');
}

export function analyticsEnvironment(host) {
  if (/^(localhost|127(?:\.\d+){3}|\[?::1\]?)$/.test(host)) return 'local';
  return PRODUCTION_APP_HOSTS.includes(host) ? 'production' : 'preview';
}

export function sanitizeAnalyticsPath(value) {
  if (typeof value !== 'string') return undefined;
  let path = value.split(/[?#]/, 1)[0];
  if (!path.startsWith('/')) return undefined;
  try {for (let n = 0; n < 2 && /%[0-9a-f]{2}/i.test(path); n++) path = decodeURIComponent(path);} catch {return '/:redacted';}
  path = path.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  // Checkout/auth/account paths can contain private opaque IDs, including locale-prefixed checkouts.
  path = path.replace(/\/(checkouts?|auth|authentication|customer_authentication|account|reset(?:[-_]password)?|password[-_]reset|invite|verify|verification|oauth|sso|magic-link)(?:\/.*)?$/i, '/$1/:redacted');
  return path.split('/').map(segment => /[@%?&#=]/.test(segment) || /^(?=.*[a-z])(?=.*\d)[\da-z_]{24,}$/i.test(segment) ? ':redacted' : segment).join('/');
}

export function sanitizeAnalyticsUrl(value) {
  if (typeof value !== 'string' || !value) return undefined;
  if (value.startsWith('/') && !value.startsWith('//')) return sanitizeAnalyticsPath(value);
  let url;
  try {url = new URL(value);} catch {return undefined;}
  if (!['https:', 'http:'].includes(url.protocol)) return undefined;
  const path = sanitizeAnalyticsPath(url.pathname);
  const query = new URLSearchParams();
  for (const [key, val] of url.searchParams) {
    if (CAMPAIGN_PARAMS.test(key) && val.length <= 256 && /^[\p{L}\p{N}_. :+~-]*$/u.test(val)) query.append(key, val);
  }
  return url.origin + path + (query.size ? '?' + query.toString() : '');
}

export function sanitizeAnalyticsProperties(properties, depth = 0) {
  if (!properties || typeof properties !== 'object' || depth > 4) return {};
  const clean = {};
  for (const [key, value] of Object.entries(properties)) {
    if (PRIVATE_KEY.test(key)) continue;
    if (/(?:url|href|referrer|location|(?:^|[_ ])path)$/.test(key.toLowerCase()) && typeof value !== 'string') continue;
    if (typeof value === 'string') {
      const lower = key.toLowerCase();
      const next = /(?:url|href|referrer|location)$/.test(lower) ? sanitizeAnalyticsUrl(value)
        : /(?:^|[_ ])path$/.test(lower) ? sanitizeAnalyticsPath(value) : sanitizeText(value);
      if (next !== undefined) clean[key] = next;
    } else if (Array.isArray(value)) {
      clean[key] = value.map(item => typeof item === 'object' ? sanitizeAnalyticsProperties(item, depth + 1)
        : typeof item === 'string' ? sanitizeText(item) : item);
    } else if (value && typeof value === 'object') clean[key] = sanitizeAnalyticsProperties(value, depth + 1);
    else clean[key] = value;
  }
  return clean;
}

export function analyticsContext(site, build, host) {
  host = String(host || '').toLowerCase();
  return {site: String(site || 'unknown'), host, environment: analyticsEnvironment(host), build: String(build || 'unknown'),
    schema_version: ANALYTICS_SCHEMA_VERSION, event_origin: 'browser_sdk'};
}

// Apps are not ID-handoff destinations. Remove custom and SDK-native overrides before analytics starts.
export function clearAnalyticsHandoff(win, doc = win.document) {
  try {
    const url = new URL(doc.location?.href || win.location?.href);
    let changed = false;
    for (const key of HANDOFF_PARAMS) if (url.searchParams.has(key)) {url.searchParams.delete(key); changed = true;}
    if (!changed) return false;
    if (!win.history?.replaceState) return null;
    try {win.history.replaceState(win.history.state, '', url.href);} catch {return null;}
    const actual = new URL(doc.location?.href || win.location?.href);
    return HANDOFF_PARAMS.some(key => actual.searchParams.has(key)) ? null : true;
  } catch {return false;}
}

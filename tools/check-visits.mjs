import fs from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = await fs.readFile(new URL('../visits.js', import.meta.url), 'utf8');
const key = 'museum:anonymous-visit-v1';
const idle = 30 * 60 * 1000;
function storage({blocked = false, writeBlocked = false} = {}) {
  const values = new Map();
  return {
    getItem(name) { if (blocked) throw Error('Storage blocked'); return values.get(name) ?? null; },
    setItem(name, value) { if (blocked || writeBlocked) throw Error('Storage blocked'); values.set(name, String(value)); },
    values,
  };
}
let nextId = 1;
function id() { return '12345678-1234-4abc-8abc-' + String(nextId++).padStart(12, '0'); }
const flush = () => new Promise(resolve => setImmediate(resolve));
function browser(options = {}) {
  const local = options.local ?? storage();
  const session = options.session ?? storage();
  const clock = options.clock ?? {now: 1797033600000};
  const listeners = {document: new Map(), window: new Map()};
  const calls = [];
  const document = {
    visibilityState: options.hidden ? 'hidden' : 'visible',
    addEventListener(name, fn) { listeners.document.set(name, fn); },
  };
  const window = {
    localStorage: local, sessionStorage: session,
    addEventListener(name, fn) { listeners.window.set(name, fn); },
  };
  if (options.storageGetterBlocked) for (const name of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(window, name, {get() { throw Error('Storage disabled'); }});
  }
  const navigator = {
    onLine: options.offline ? false : true, webdriver: options.webdriver ?? false,
    userAgent: options.userAgent ?? 'Mozilla/5.0 Chrome/158.0 Safari/537.36',
    ...(options.locks ? {locks: options.locks} : {}),
  };
  const context = {
    window, document, navigator,
    location: {protocol: 'https:', hostname: 'central-regional-museum.github.io', pathname: '/museum/index.html', ...options.location},
    crypto: {randomUUID: id}, Date: {now: () => clock.now}, AbortController,
    setTimeout: () => 1, clearTimeout() {},
    fetch: async (url, request) => {
      calls.push({url, request, data: JSON.parse(request.body)});
      if (options.fetch) return options.fetch(url, request);
      return {ok: true, status: 204};
    },
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return {
    calls, local, session, clock, document, navigator,
    event(name, target = 'window') { return listeners[target].get(name)?.(); },
  };
}

const first = browser();
await flush();
assert.equal(first.calls.length, 1);
assert.deepEqual(Object.keys(first.calls[0].data), ['visitId'], 'Only an anonymous visit token is sent.');
assert.equal(first.calls[0].url, 'https://central-regional-museum-trophy.ninameisterpro.chatgpt.site/api/visits');
assert.equal(first.calls[0].request.credentials, 'omit');
assert.equal(first.calls[0].request.referrerPolicy, 'no-referrer');
const original = first.calls[0].data.visitId;
assert(JSON.parse(first.local.getItem(key)).sent);
const navigation = browser({local: first.local, clock: first.clock, location: {pathname: '/museum/journey.html'}});
await flush();
assert.equal(navigation.calls.length, 0, 'Refreshes and another museum page do not add visits.');

first.clock.now += 10 * 60 * 1000;
navigation.document.visibilityState = 'hidden';
navigation.event('visibilitychange', 'document');
first.clock.now += idle - 1;
navigation.document.visibilityState = 'visible';
navigation.event('visibilitychange', 'document');
await flush();
assert.equal(navigation.calls.length, 0, 'Returning within thirty minutes keeps the existing visit.');
navigation.document.visibilityState = 'hidden';
navigation.event('visibilitychange', 'document');
first.clock.now += idle;
navigation.document.visibilityState = 'visible';
navigation.event('visibilitychange', 'document');
await flush();
assert.equal(navigation.calls.length, 1);
assert.notEqual(navigation.calls[0].data.visitId, original, 'A later visit gets an unrelated random token.');
navigation.document.visibilityState = 'hidden';
navigation.event('visibilitychange', 'document');
const leftAt = JSON.parse(navigation.local.getItem(key)).lastSeen;
navigation.clock.now += idle;
navigation.event('pagehide');
assert.equal(JSON.parse(navigation.local.getItem(key)).lastSeen, leftAt, 'Closing a tab that was already hidden does not create activity.');

const failed = browser({fetch: async () => { throw Error('Offline'); }});
await flush();
assert.equal(failed.calls.length, 1);
assert.equal(JSON.parse(failed.local.getItem(key)).sent, false);
const retry = browser({local: failed.local, clock: failed.clock});
await flush();
assert.equal(retry.calls.length, 1);
assert.equal(retry.calls[0].data.visitId, failed.calls[0].data.visitId, 'A failed request retries the same receipt.');
retry.event('online');
await flush();
assert.equal(retry.calls.length, 1, 'An acknowledged receipt is never resent on reconnect.');

const previousVisit = browser();
await flush();
const previousId = previousVisit.calls[0].data.visitId;
previousVisit.clock.now += idle;
const offlineReturn = browser({local: previousVisit.local, clock: previousVisit.clock, offline: true});
await flush();
assert.equal(offlineReturn.calls.length, 0);
const pendingId = JSON.parse(offlineReturn.local.getItem(key)).id;
assert.notEqual(pendingId, previousId, 'An offline return renews an expired receipt before waiting for connection.');
offlineReturn.document.visibilityState = 'hidden';
offlineReturn.event('visibilitychange', 'document');
offlineReturn.navigator.onLine = true;
offlineReturn.document.visibilityState = 'visible';
offlineReturn.event('visibilitychange', 'document');
await flush();
assert.equal(offlineReturn.calls.length, 1);
assert.equal(offlineReturn.calls[0].data.visitId, pendingId, 'Hiding and reconnecting must deliver the new pending visit.');

const rejected = browser({fetch: async () => ({ok: false, status: 503})});
await flush();
assert.equal(JSON.parse(rejected.local.getItem(key)).sent, false);
const fallback = browser({local: storage({blocked: true})});
await flush();
assert(JSON.parse(fallback.session.getItem(key)).sent, 'Session storage works when local storage is unavailable.');
const fallbackReload = browser({local: fallback.local, session: fallback.session});
await flush();
assert.equal(fallbackReload.calls.length, 0);
const disabled = browser({storageGetterBlocked: true});
await flush();
disabled.event('online');
await flush();
assert.equal(disabled.calls.length, 1, 'Memory keeps one count on a page when all storage access throws.');

let chain = Promise.resolve();
const locks = {request(name, fn) { const next = chain.then(fn); chain = next.catch(() => {}); return next; }};
const shared = storage();
const one = browser({local: shared, locks});
const two = browser({local: shared, locks});
await flush();
assert.equal(one.calls.length + two.calls.length, 1, 'Simultaneous tabs share the same acknowledged visit.');

const hidden = browser({hidden: true});
await flush();
assert.equal(hidden.calls.length, 0);
assert.equal(hidden.local.values.size, 0);
hidden.document.visibilityState = 'visible';
hidden.event('visibilitychange', 'document');
await flush();
assert.equal(hidden.calls.length, 1);
for (const options of [
  {location: {protocol: 'http:', hostname: '127.0.0.1'}},
  {location: {pathname: '/museum/placards.html'}},
  {location: {pathname: '/museum/admin.html'}},
  {location: {pathname: '/other/index.html'}},
  {webdriver: true}, {userAgent: 'Googlebot/2.1'}, {userAgent: 'HeadlessChrome'},
]) {
  const ignored = browser(options);
  await flush();
  assert.equal(ignored.calls.length, 0);
  assert.equal(ignored.local.values.size, 0);
}

for (const page of ['index.html', 'journey.html', 'explorer.html', 'color-break.html', 'passport-help.html', 'puzzle.html']) {
  const html = await fs.readFile(new URL('../' + page, import.meta.url), 'utf8');
  assert.equal((html.match(/src="visits\.js"/g) || []).length, 1, page + ' must include one visit client.');
}
console.log('PASS: anonymous receipts, thirty-minute visits, navigation/tab deduplication, failed-send retries, blocked storage, hidden pages and preview/bot exclusion.');

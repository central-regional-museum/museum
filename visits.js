// Anonymous visit receipts. Counts are available only in the authenticated Teacher Desk.
(() => {
  'use strict';
  const pages = new Set(['', 'index.html', 'journey.html', 'explorer.html', 'color-break.html', 'passport-help.html', 'puzzle.html']);
  const path = location.pathname;
  if (location.protocol !== 'https:' || location.hostname !== 'central-regional-museum.github.io' ||
      !path.startsWith('/museum/') || !pages.has(path.slice('/museum/'.length)) ||
      navigator.webdriver || /bot\b|crawler|spider|headless|preview|slurp/i.test(navigator.userAgent || '')) return;

  const endpoint = 'https://central-regional-museum-trophy.ninameisterpro.chatgpt.site/api/visits';
  const key = 'museum:anonymous-visit-v1';
  const idle = 30 * 60 * 1000;
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  let memory = null;
  let pending = false;

  function stores() {
    const result = [];
    for (const name of ['localStorage', 'sessionStorage']) {
      try { if (window[name]) result.push(window[name]); } catch {}
    }
    return result;
  }
  function read() {
    let latest = memory;
    for (const storage of stores()) {
      try {
        const value = JSON.parse(storage.getItem(key) || 'null');
        if (value && validId.test(value.id) && Number.isFinite(value.lastSeen) && typeof value.sent === 'boolean' &&
            (!latest || value.lastSeen > latest.lastSeen ||
             (value.id === latest.id && value.lastSeen === latest.lastSeen && value.sent))) latest = value;
      } catch {}
    }
    return latest;
  }
  function write(value) {
    memory = value;
    for (const storage of stores()) {
      try { storage.setItem(key, JSON.stringify(value)); return; } catch {}
    }
  }
  function randomId() {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }
  async function count() {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    let visit = read();
    if (!visit || now < visit.lastSeen || now - visit.lastSeen >= idle) {
      visit = {id: randomId(), lastSeen: now, sent: false};
    } else visit.lastSeen = now;
    write(visit);
    if (visit.sent || navigator.onLine === false) return;

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeout = controller ? setTimeout(() => controller.abort(), 8000) : null;
    try {
      const response = await fetch(endpoint, {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
        headers: {'Content-Type': 'application/json'}, body: JSON.stringify({visitId: visit.id}),
        ...(controller ? {signal: controller.signal} : {}),
      });
      if (response.ok) {
        const latest = read();
        if (latest?.id === visit.id) write({...latest, sent: true});
      }
    } catch {
      // A later page opening or online event retries this receipt, without creating another visit.
    } finally {
      if (timeout !== null) clearTimeout(timeout);
    }
  }
  async function requestCount() {
    if (pending) return;
    pending = true;
    try {
      if (navigator.locks?.request) await navigator.locks.request('museum-anonymous-visit', count);
      else await count();
    } catch {
      // Counting never interrupts the museum when browser storage, locks or the network are unavailable.
    } finally { pending = false; }
  }
  function rememberPage() {
    const visit = read();
    if (visit) write({...visit, lastSeen: Date.now()});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void requestCount();
    else rememberPage();
  });
  window.addEventListener('pagehide', () => {
    if (document.visibilityState === 'visible') rememberPage();
  });
  window.addEventListener('pageshow', () => { void requestCount(); });
  window.addEventListener('online', () => { void requestCount(); });
  void requestCount();
})();

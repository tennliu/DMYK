/* DMYK Redirect Module v1.0 | plain JavaScript; no external dependencies. */
(function () {
  'use strict';

  const page = document.documentElement;
  const routeId = page.getAttribute('data-redirect-id');
  const fallback = page.getAttribute('data-fallback');
  const experienceId = page.getAttribute('data-experience-id');
  const link = document.getElementById('destination-link');
  const status = document.getElementById('status');
  const scriptUrl = document.currentScript && document.currentScript.src;
  const TRANSITION_MS = 280;
  const CONFIG_TIMEOUT_MS = 3000;
  const SAFE_FALLBACK_HOSTS = ['www.taipeiyongkang.com.tw', 'youtube.com', 'www.youtube.com'];

  // A user-supplied ?to= or ?url= is intentionally never read.
  // Only checked-in routes.json may control the destination.
  function checkedUrl(value, hosts) {
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
      if (!Array.isArray(hosts) || !hosts.includes(url.hostname)) return null;
      if (url.hostname !== url.hostname.toLowerCase()) return null;
      return url.href;
    } catch (_) {
      return null;
    }
  }

  const safeFallback = checkedUrl(fallback, SAFE_FALLBACK_HOSTS);

  function setLink(url) {
    if (url && link) link.href = url;
  }

  function languageGroup() {
    const value = String(navigator.languages?.[0] || navigator.language || '').toLowerCase();
    if (/^zh(?:-|$)/.test(value)) return 'zh';
    if (/^en(?:-|$)/.test(value)) return 'en';
    return 'other';
  }

  function recordVisit() {
    try {
      if (typeof window.gtag !== 'function') return;
      // Names match existing GoMap GA4 data contract; new experience ID separates this entry.
      window.gtag('event', 'experience_visit', {
        district_id: 'DMYK',
        experience_id: experienceId || 'dmyk_website_redirect',
        entry_point: 'qr',
        browser_language_group: languageGroup()
      });
    } catch (_) {
      // Analytics must never block the route.
    }
  }

  function navigate(destination, message) {
    if (!destination) {
      if (status) status.textContent = '無法開啟目的地。';
      return;
    }
    setLink(destination);
    if (status && message) status.textContent = message;
    // Small fixed interval for best-effort analytics without indefinite waiting.
    window.setTimeout(function () { window.location.replace(destination); }, TRANSITION_MS);
  }

  async function run() {
    recordVisit();
    if (!routeId || !safeFallback || !scriptUrl) {
      if (status) status.textContent = '轉址設定不完整，請使用下方連結。';
      return;
    }
    setLink(safeFallback);

    const controller = new AbortController();
    const timeout = window.setTimeout(function () { controller.abort(); }, CONFIG_TIMEOUT_MS);
    try {
      const configUrl = new URL('routes.json', scriptUrl);
      // Ensure browsers don't retain an outdated destination after a change.
      configUrl.searchParams.set('v', String(Date.now()));
      const response = await fetch(configUrl.href, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Route configuration unavailable');
      const config = await response.json();
      if (config.schema_version !== 1 || !config.routes || typeof config.routes !== 'object') {
        throw new Error('Unsupported route configuration');
      }
      const route = config.routes[routeId];
      if (!route || typeof route !== 'object') throw new Error('Unknown route');
      if (route.enabled === false) {
        if (status) status.textContent = '此 QR Code 暫時停止自動轉址，請使用下方連結。';
        return;
      }
      if (route.enabled !== true) throw new Error('Invalid enabled flag');
      const destination = checkedUrl(route.destination, config.allowed_hosts);
      if (!destination) throw new Error('Destination not allowed');
      if (destination === window.location.href || destination === window.location.origin + window.location.pathname) {
        throw new Error('Redirect loop detected');
      }
      navigate(destination, '正在開啟商圈官方網站…');
    } catch (_) {
      // Fail *to the pinned official website*, not an untrusted config/query URL.
      navigate(safeFallback, '連線暫時不穩定，正在開啟商圈官方網站…');
    } finally {
      window.clearTimeout(timeout);
    }
  }

  run();
})();

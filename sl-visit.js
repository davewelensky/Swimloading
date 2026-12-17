/* sl-visit.js — who is this visit, for our own analytics.
 *
 * Every page that writes to analytics_events passes its properties through slVisit.props() so the admin dashboard can tell
 * a person from a crawler, and a swimmer from us testing:
 *   vid       the random anonymous id this browser already keeps for itself (localStorage 'sl_vid', first used on the
 *             partner pages). It is not derived from anything about the person and is never sent to anyone else.
 *   bot       the name of a declared crawler, or 'automation' for a driven browser. Only ever the matched name: the
 *             user agent itself is not stored.
 *   internal  true when this browser has been marked as ours, by opening any page that loads this script with ?sl_test=1
 *             (and ?sl_test=0 to undo it), or with the button in /admin. Nobody is marked by guesswork.
 * Rows are always written; the dashboard decides what to count. Nothing here may throw: a page must work without it.
 */
(function (root) {
  'use strict';
  var VID = 'sl_vid', INTERNAL = 'sl_internal';

  // Declared crawlers and automation, most specific first. The last rule catches anything else that calls itself a bot.
  var BOTS = [
    [/meta-webindexer|meta-externalagent|meta-externalfetcher|facebookexternalhit|facebot/i, 'meta'],
    [/googlebot|google-inspectiontool|googleother|adsbot-google|storebot-google|apis-google/i, 'google'],
    [/bingbot|bingpreview|adidxbot/i, 'bing'],
    [/applebot/i, 'apple'], [/yandex(bot|images|render)/i, 'yandex'], [/baiduspider/i, 'baidu'], [/duckduckbot/i, 'duckduckgo'],
    [/gptbot|oai-searchbot|chatgpt-user/i, 'openai'], [/claudebot|claude-web|claude-user|anthropic-ai/i, 'anthropic'],
    [/perplexity/i, 'perplexity'], [/bytespider/i, 'bytedance'], [/amazonbot/i, 'amazon'],
    [/ahrefs/i, 'ahrefs'], [/semrush/i, 'semrush'], [/mj12bot/i, 'majestic'],
    [/lightpanda/i, 'lightpanda'], [/headlesschrome|phantomjs|puppeteer|playwright|selenium|lighthouse|pagespeed/i, 'automation'],
    // "cubot" is a phone maker, so a bare "bot" has to stand at the end of a word that is not that one.
    [/(^|[^a-z])(?!cubot)[a-z0-9_-]*bot([^a-z]|$)|crawler|spider|crawling/i, 'other bot']
  ];

  function botName(ua, webdriver) {
    ua = String(ua || '');
    for (var i = 0; i < BOTS.length; i++) if (BOTS[i][0].test(ua)) return BOTS[i][1];
    return webdriver ? 'automation' : null;
  }

  function read(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { if (v === null) root.localStorage.removeItem(k); else root.localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function newId() {
    var c = root.crypto;
    return (c && c.randomUUID) ? c.randomUUID() : String(Math.random()).slice(2) + Date.now();
  }

  // Null when storage is blocked: the visit is still recorded, it just cannot be recognised again.
  function visitorId() {
    var v = read(VID);
    if (v) return v;
    v = newId();
    return write(VID, v) ? v : null;
  }

  function isInternal() { return read(INTERNAL) === '1'; }
  function setInternal(on) { return write(INTERNAL, on ? '1' : null); }

  // A copy of `extra` plus this visit's marks. Marks are left out rather than sent as false, to keep rows small.
  function props(extra) {
    var out = {}, k;
    for (k in (extra || {})) if (Object.prototype.hasOwnProperty.call(extra, k)) out[k] = extra[k];
    try {
      var nav = root.navigator || {};
      var v = visitorId(); if (v) out.vid = v;
      var b = botName(nav.userAgent, nav.webdriver); if (b) out.bot = b;
      if (isInternal()) out.internal = true;
    } catch (e) { /* never lose the event over a mark */ }
    return out;
  }

  // ?sl_test=1 / ?sl_test=0 — says what it did, so nobody has to wonder whether it worked.
  function applyLink() {
    var m = /[?&]sl_test=([01])(&|$)/.exec((root.location && root.location.search) || '');
    if (!m) return null;
    var on = m[1] === '1', ok = setInternal(on);
    var text = !ok ? 'This browser blocks saved settings, so its visits cannot be marked as testing.'
      : on ? 'Testing mode is on in this browser. Its visits are left out of the SwimLoading visitor numbers.'
      : 'Testing mode is off. Visits from this browser count again.';
    function show() {
      var d = root.document, el = d.createElement('div');
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;max-width:520px;margin:0 auto;z-index:100000;background:#0d1728;color:#f1f5f9;'
        + 'border:1px solid #38bdf8;border-radius:14px;padding:14px 18px;font:500 15px/1.45 "DM Sans",sans-serif;text-align:center';
      el.textContent = text;
      d.body.appendChild(el);
      root.setTimeout(function () { el.remove(); }, 7000);
    }
    try { if (root.document.body) show(); else root.document.addEventListener('DOMContentLoaded', show); } catch (e) {}
    return on;
  }

  // Runs fn once when a link is opened by tap, click, keyboard or middle-click. A double tap, or opening the same link again
  // within three seconds, is one visit to the organiser and is recorded once.
  var recent = new Map();
  function onOpen(el, fn) {
    function go(e) {
      if (e.type === 'auxclick' && e.button !== 1) return;
      var k = el.href || el, now = Date.now();
      if (recent.has(k) && now - recent.get(k) < 3000) return;
      recent.set(k, now);
      fn(e);
    }
    el.addEventListener('click', go);
    el.addEventListener('auxclick', go);
  }

  root.slVisit = { props: props, botName: botName, visitorId: visitorId, isInternal: isInternal, setInternal: setInternal, onOpen: onOpen };
  try { applyLink(); } catch (e) {}
})(typeof window !== 'undefined' ? window : globalThis);

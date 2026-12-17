/* explore-search.js — matching what a swimmer types on /explore to places and swims we actually list.
 *
 * Pure text handling, shared by explore.html (suggestions) and api/explore/events.js (the town filter) so the two can
 * never disagree about whether two spellings are the same town. Tested in test/explore-search.test.js.
 */
(function (root) {
  'use strict';

  // Case, accents, punctuation and spacing are not differences: "são paulo", "Sao  Paulo" and "SAO-PAULO" are one place.
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/ß/g, 'ss').replace(/[øØ]/g, 'o').replace(/[æÆ]/g, 'ae').replace(/[œŒ]/g, 'oe').replace(/[łŁ]/g, 'l').replace(/[ıİ]/g, 'i').replace(/[đĐð]/g, 'd')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/['’`´]/g, '').replace(/&/g, ' and ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function squash(s) { return norm(s).replace(/ /g, ''); }

  // Names people use that are not the name on the list. Only true equivalents.
  var ALIASES = {
    GB: ['uk', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'],
    US: ['usa', 'us', 'america', 'united states of america', 'the states'],
    AE: ['uae', 'emirates', 'dubai', 'abu dhabi'],
    NL: ['holland', 'the netherlands'], CZ: ['czech republic'], TR: ['turkey', 'turkiye'], ZA: ['rsa', 'sa'],
    CH: ['schweiz', 'suisse', 'svizzera'], DE: ['deutschland'], ES: ['espana'], IT: ['italia'], AT: ['osterreich'], HR: ['hrvatska'],
    GR: ['hellas'], BR: ['brasil'], KR: ['korea'], PH: ['phillipines'], IE: ['eire', 'republic of ireland'], TC: ['turks and caicos']
  };

  // Typo distance (insert, delete, replace, swap neighbours). Stops early past `max`.
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var prev2 = null, prev = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i], best = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (prev2 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  // Short words are too easily one letter from something unrelated ("Cuba", "Cuma"), so they get no tolerance.
  function allowance(len) { return len < 5 ? 0 : len < 8 ? 1 : 2; }

  // item: { label, name?, alt?: [other names], ... }. `name` is the part a person would type ("Vermont" of
  // "Vermont, United States"); the label is searched too, so "cape town south africa" still lands.
  function index(item) {
    if (item._ix) return item._ix;
    var names = [item.name || String(item.label).split(',')[0]].concat(item.alt || []);
    var all = norm([item.label].concat(names).join(' '));
    item._ix = { names: names.map(norm), squashed: names.map(squash), all: all, words: all.split(' ') };
    return item._ix;
  }

  function score(item, q, qs, words) {
    var ix = index(item), i;
    if (ix.names.indexOf(q) >= 0) return 5;
    if (ix.squashed.indexOf(qs) >= 0) return 4.5;                                   // "capetown", "newyork"
    for (i = 0; i < ix.names.length; i++) if (ix.names[i].indexOf(q) === 0) return 4;
    if (words.every(function (w) { return ix.words.some(function (x) { return x.indexOf(w) === 0; }); })) return 3;
    if (q.length >= 3 && ix.all.indexOf(q) >= 0) return 2;
    return 0;
  }

  // Returns { items, fuzzy }. fuzzy = nothing matched as typed, these are near spellings to offer as "did you mean".
  function match(items, query, limit) {
    var q = norm(query), qs = q.replace(/ /g, '');
    limit = limit || 9;
    if (!q) return { items: items.slice(0, limit), fuzzy: false };
    var words = q.split(' '), hits = [];
    items.forEach(function (it, i) { var s = score(it, q, qs, words); if (s) hits.push({ it: it, s: s, i: i }); });
    var order = function (a, b) { return b.s - a.s || a.i - b.i; };                  // the list's own order breaks ties
    if (hits.length) return { items: hits.sort(order).slice(0, limit).map(function (h) { return h.it; }), fuzzy: false };
    // Both words must be long enough to earn the tolerance, so "Rome" never becomes "Roma, Queensland".
    items.forEach(function (it, i) {
      if (it.exactOnly) return;
      var best = Infinity;
      index(it).squashed.forEach(function (n) {
        var max = Math.min(allowance(qs.length), allowance(n.length)), d = max ? distance(qs, n, max) : Infinity;
        if (d <= max && d < best) best = d;
      });
      if (best < Infinity) hits.push({ it: it, s: -best, i: i });
    });
    return { items: hits.sort(order).slice(0, Math.min(limit, 4)).map(function (h) { return h.it; }), fuzzy: hits.length > 0 };
  }

  // What may be recorded of a search that found nothing: the words, with anything that looks like contact details or a
  // number someone could be traced by taken out, and cut short. Null when nothing is left worth keeping.
  function sanitise(text) {
    var t = String(text == null ? '' : text)
      .replace(/\S*@\S*/g, ' ').replace(/(https?:\/\/|www\.)\S+/gi, ' ').replace(/\+?\d[\d\s().-]{4,}\d/g, ' ')
      .replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
    return /[\p{L}\p{N}]/u.test(t) ? t : null;
  }

  function km(lat1, lon1, lat2, lon2) {
    var r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2), b = Math.sin((lon2 - lon1) * r / 2);
    return 12742 * Math.asin(Math.sqrt(a * a + Math.cos(lat1 * r) * Math.cos(lat2 * r) * b * b));
  }

  root.slSearch = { norm: norm, squash: squash, match: match, sanitise: sanitise, distance: distance, km: km, ALIASES: ALIASES };
})(typeof window !== 'undefined' ? window : globalThis);

// SwimLoading v2 — Spots (the v1 Trends page, #history). Inert unless <html class="ui-v2">.
//
// v1 already has the right structure: regions -> a region's spots -> one spot (chart + swim score),
// plus search, water-type filters, the international "Explore" link and back-button handling
// (trendsStepBack, deep links, goToSpotTrend). All of that is left alone. v2 changes presentation:
//   - regions become plain rows (one card, no per-region tiles or 56px arrows); spot rows are restyled
//   - active hazards show as a flag on every region and spot row
//   - a spot page is rebuilt for a phone: hazards, the latest water temperature in plain words, a short
//     graph, one button (log the water here), a quiet hazard link and the latest reports. No selectors
//     and no swim score. It replaces loadSpotChartData by name (v1's version still runs in Classic).
//   - "1 spots" copy fixed, an empty state added, filters and toggles get 44px targets
//
// It replaces renderRegionalGrid by name and wraps openRegionDetail, renderTrendSpotList and
// openSpotDetail. Both callers (loadTrends, setWaterFilter, region/search flows) resolve them at
// call time, so no v1 code changes. The data is exactly what v1 already loads: trendsData,
// conditionsCache, swimEventsCache, todayForecast, activeHazardsBySpot.
(function () {
    'use strict';
    if (!(window.V2 && window.V2.enabled)) return;

    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function icons() { if (typeof initIcons === 'function') initIcons(); else if (window.lucide) window.lucide.createIcons(); }
    function cap(s) { s = String(s || '').replace(/_/g, ' ').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

    // ── Hazards (v1 already keeps activeHazardsBySpot: spot_id -> [{severity,title,active_until}]) ──
    function hazardsAt(spotId) {
        var all = (typeof activeHazardsBySpot !== 'undefined' && activeHazardsBySpot && activeHazardsBySpot[spotId]) || [];
        var now = Date.now();
        return all.filter(function (h) { return !h.active_until || new Date(h.active_until).getTime() > now; });
    }
    function isFlagged(spotId) {
        return hazardsAt(spotId).some(function (h) { return h.severity === 'danger' || h.severity === 'caution'; });
    }
    function flagHtml(n) {
        return '<span class="v2-flag"><i data-lucide="triangle-alert"></i>' + (n > 1 ? n + ' hazards' : 'Hazard') + '</span>';
    }

    // ── Regions ─────────────────────────────────────────────────────────────
    window.renderRegionalGrid = function () {
        var loadingEl = $('trendsLoading'), gridEl = $('regionGrid');
        if (!gridEl) return;
        if (loadingEl) loadingEl.style.display = 'none';
        gridEl.style.display = 'block';
        gridEl.style.gridTemplateColumns = '';
        gridEl.innerHTML = '';

        // Same ordering and staleness rules as v1
        var domainOrder = domains.map(function (d) { return d.code; });
        var active = Object.keys(trendsData).sort(function (a, b) {
            var ai = domainOrder.indexOf(a), bi = domainOrder.indexOf(b);
            return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
        });
        var isIntlGrid = currentWaterFilter === 'international';
        var staleThreshold = Date.now() - getStaleDays(isIntlGrid) * 86400000;

        var rows = [], meta = [];
        active.forEach(function (domain) {
            var data = trendsData[domain];
            if (!(data && data.spots && data.spots.length > 0)) return;
            if (new Date(data.lastUpdated).getTime() < staleThreshold) return;

            var n = data.spots.length;
            var hz = data.spots.reduce(function (c, s) { return c + (isFlagged(s.spot_id) ? 1 : 0); }, 0);

            // Regional trend, same rule as v1: average change across spots with two readings
            var deltas = [];
            data.spots.forEach(function (s) {
                var logs = conditionsCache[s.spot_id] || [];
                var t0 = logs[0] && logs[0].temp_c != null ? parseFloat(logs[0].temp_c) : null;
                var t1 = logs[1] && logs[1].temp_c != null ? parseFloat(logs[1].temp_c) : null;
                if (t0 != null && t1 != null) deltas.push(t0 - t1);
            });
            var arrow = '';
            if (deltas.length) {
                var avg = deltas.reduce(function (a, b) { return a + b; }, 0) / deltas.length;
                arrow = avg > 0.3 ? '<span class="v2-trend up" title="Warming">&uarr;</span>' : avg < -0.3 ? '<span class="v2-trend down" title="Cooling">&darr;</span>' : '';
            }

            var isIntl = INTERNATIONAL_DOMAINS.has(domain) || spots.some(function (s) { return s.domain === domain && internationalSpotIds.has(s.id); });
            var country = (spots.find(function (s) { return s.domain === domain && s.country_code; }) || {}).country_code || null;

            rows.push(
                '<div class="v2-row v2-row-multi" role="button" tabindex="0" data-domain="' + esc(domain) + '">' +
                    '<span class="v2-row-text">' +
                        '<span class="v2-row-title">' + (isIntl ? '<i data-lucide="globe" class="v2-inline-icon"></i>' : '') + esc(formatDomain(domain)) + '</span><br>' +
                        '<span class="v2-cap">' + n + (n === 1 ? ' spot' : ' spots') + ' · updated ' + esc(getTimeAgo(new Date(data.lastUpdated))) + '</span>' +
                        (hz ? '<br>' + flagHtml(hz) : '') +
                        (isIntl ? '<br><button type="button" class="v2-link v2-explore" data-domain="' + esc(domain) + '">Explore swims here <i data-lucide="arrow-right" class="v2-inline-icon"></i></button>' : '') +
                    '</span>' +
                    arrow +
                    '<span class="v2-rowtemp" style="color:' + getTempColor(Number(data.avgTemp)) + '">' + data.avgTemp + '°</span>' +
                    '<i data-lucide="chevron-right" class="v2-chev"></i>' +
                '</div>'
            );
            meta.push({ domain: domain, country: country });
        });

        if (!rows.length) {
            gridEl.innerHTML = '<div class="v2-empty"><i data-lucide="waves"></i><div><b>No recent reports here yet</b><br><span class="v2-sub">Try another water type, or be the first to log the water.</span></div></div>';
            icons();
            return;
        }
        gridEl.innerHTML = '<div class="v2-card v2-list">' + rows.join('') + '</div>';
        gridEl.querySelectorAll('.v2-row').forEach(function (el, i) {
            el.addEventListener('click', function () { openRegionDetail(meta[i].domain); });
        });
        gridEl.querySelectorAll('.v2-explore').forEach(function (b, i) {
            var m = meta.filter(function (x) { return x.domain === b.getAttribute('data-domain'); })[0];
            b.addEventListener('click', function (ev) {
                ev.stopPropagation();
                openExplore('trends_region', { country: (m && m.country) || undefined, place_label: formatDomain(b.getAttribute('data-domain')) });
            });
        });
        icons();
    };

    // ── A region's spots ────────────────────────────────────────────────────
    // v1 builds these rows inline (openRegionDetail, incl. a live-sensor variant with its own fetch;
    // renderTrendSpotList for the refresh path). Both are left alone and restyled in v2.css
    // (.spot-list-item). v2 only adds the hazard flag, mapping rows back to spots in the same order v1 uses.
    function decorate(items, list) {
        items.forEach(function (item, i) {
            var s = list[i];
            if (!s || !item) return;
            var n = hazardsAt(s.spot_id).filter(function (h) { return h.severity === 'danger' || h.severity === 'caution'; }).length;
            var first = item.firstElementChild;
            if (n && first) first.insertAdjacentHTML('beforeend', '<div style="margin-top:4px">' + flagHtml(n) + '</div>');
        });
        icons();
    }

    var _region = window.openRegionDetail;
    if (typeof _region === 'function') {
        window.openRegionDetail = function (domain) {
            var r = _region.apply(this, arguments);
            try {
                var data = trendsData[domain];
                var isIntl = spots.some(function (s) { return s.domain === domain && internationalSpotIds.has(s.id); });
                var stale = getStaleDays(isIntl) * 86400000;
                var sorted = (!data || !data.spots) ? [] : data.spots.slice()
                    .filter(function (s) { return new Date(s.updated_at).getTime() >= Date.now() - stale; })
                    .sort(function (a, b) { return new Date(b.updated_at) - new Date(a.updated_at); });
                decorate([].slice.call($('regionSpotList').children), sorted);
            } catch (e) { console.warn('Region hazards:', e); }
            return r;
        };
    }
    var _list = window.renderTrendSpotList;
    if (typeof _list === 'function') {
        window.renderTrendSpotList = function (title, list) {
            var r = _list.apply(this, arguments);
            try { decorate([].slice.call(document.querySelectorAll('#regionGrid .spot-list-item')), list); } catch (e) { console.warn('List hazards:', e); }
            return r;
        };
    }

    // ── One spot: active hazards stay first ────────────────────────────────────
    function spotExtras(spotId) {
        var detail = $('trendsSpotDetail');
        if (!detail) return;
        var box = $('v2SpotExtras');
        if (!box) {
            box = document.createElement('div');
            box.id = 'v2SpotExtras';
            var header = detail.querySelector('.view-header');
            if (header && header.parentNode) header.parentNode.insertBefore(box, header.nextSibling); else detail.insertBefore(box, detail.firstChild);
        }
        var hz = hazardsAt(spotId).sort(function (a, b) { var r = { danger: 3, caution: 2, info: 1 }; return (r[b.severity] || 0) - (r[a.severity] || 0); });
        var banners = hz.map(function (h) {
            var cls = h.severity === 'danger' ? 'v2-hazard-danger' : h.severity === 'caution' ? 'v2-hazard-caution' : 'v2-hazard-info';
            var label = h.severity === 'danger' ? 'DANGER' : h.severity === 'caution' ? 'CAUTION' : 'NOTE';
            var until = h.active_until ? ' Active until ' + new Date(h.active_until).toLocaleString('en-ZA', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : '';
            return '<button type="button" class="v2-hazard ' + cls + '" onclick="showPage(\'safety\')">' +
                '<i data-lucide="triangle-alert"></i><span><b><span class="v2-tag">' + label + '</span>' + esc(h.title || cap(h.hazard_type || 'Hazard')) + '</b>' +
                '<span class="v2-sub">' + esc(until.trim()) + ' Tap for details.</span></span></button>';
        }).join('');
        box.innerHTML = banners;
        icons();
    }

    function logHere(spotId, spotName) {
        showPage('logTemp');                                // opens the Log sheet over this page
        // An explicit choice from this spot's own page: same effect as picking it in the picker
        try { selectSpotFromPicker(spotId, spotName); } catch (e) { console.warn('Log here:', e); }
    }
    function reportHazard(spotId) {
        showHazardReport();
        var sp = (spots || []).find(function (s) { return s.id === spotId; });
        try {
            var reg = $('hazardRegion');
            if (sp && sp.domain && reg) {
                reg.value = sp.domain;
                if (typeof updateHazardSpotsByRegion === 'function') updateHazardSpotsByRegion();
                var sel = $('hazardSpot'); if (sel) sel.value = spotId;
            }
        } catch (e) { /* the form still works with manual selection */ }
    }

    // ── The spot screen ────────────────────────────────────────────────────────
    var CHART_SPANS = [10, 30];     // days: show 10; if too few days have a report, show 30
    var MIN_DAYS = 3;               // days with a report needed before a graph means anything
    var STALE_DAYS = 7;             // older than this is never described as current water
    var SIGHTINGS = { jellyfish: 'Jellyfish', seals: 'Seals', shark: 'Shark', sewage: 'Sewage' };
    var SERIOUS = { shark: 1, sewage: 1 };
    var loadSeq = 0, shownSpot = null;

    // Calendar days in the swimmer's own time zone (never through toISOString)
    function dayNo(d) { return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
    function daysAgo(d) { return dayNo(new Date()) - dayNo(d); }
    function clock(d) { return d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', hour12: false }); }
    function dayMonth(d) {
        var o = { day: 'numeric', month: 'short' };
        if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
        return d.toLocaleDateString('en-GB', o);
    }
    function whenText(d) {
        var n = daysAgo(d);
        if (n <= 0) return 'Today ' + clock(d);
        if (n === 1) return 'Yesterday ' + clock(d);
        if (n < STALE_DAYS) return d.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + clock(d);
        return dayMonth(d);
    }
    function degrees(t) { return String(Math.round(Number(t) * 10) / 10); }
    function sentence(s) { s = String(s || '').trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
    function sightingTags(list) {
        return list.filter(function (h) { return SIGHTINGS[h]; }).map(function (h) {
            return '<span class="v2-sp-tag' + (SERIOUS[h] ? ' bad' : '') + '">' + SIGHTINGS[h] + '</span>';
        }).join('');
    }
    // The note a Strava import writes by itself tells a reader nothing
    function ownWords(note) { return String(note || '').replace(/\s*imported from strava\b[\s\S]*$/i, '').trim(); }

    function headlineHtml(latest, logs, isPool) {
        if (!latest) {
            return '<div class="v2-sp-temp none">No reports</div><div class="v2-sp-when">Nobody has logged the water here yet.</div>';
        }
        var n = daysAgo(latest.at), old = n >= STALE_DAYS;
        var cond = String(latest.conditions || '').toLowerCase().trim();
        var words = old ? 'No report in the last ' + STALE_DAYS + ' days'
            : isPool ? 'Pool temperature'
            : [sentence(getTempLabel(Number(latest.temp_c))), cond].filter(Boolean).join(' and ');
        var when = old ? 'Last report ' + dayMonth(latest.at) + ', ' + n + ' days ago, by ' + latest.who
            : whenText(latest.at) + ' by ' + latest.who;
        var recent = {};
        logs.forEach(function (l) {
            if (daysAgo(l.at) < STALE_DAYS && Array.isArray(l.hazards)) l.hazards.forEach(function (h) { if (SIGHTINGS[h]) recent[h] = 1; });
        });
        var seen = sightingTags(Object.keys(recent));
        var colour = old ? '' : ' style="color:' + getDisplayTempColor(Number(latest.temp_c), isPool ? 'POOL' : 'OCEAN') + '"';
        return '<div class="v2-sp-temp' + (old ? ' old' : '') + '"' + colour + '>' + degrees(latest.temp_c) + '&deg;</div>' +
            '<div class="v2-sp-words">' + esc(words) + '</div>' +
            '<div class="v2-sp-when">' + esc(when) + '</div>' +
            (seen ? '<div class="v2-sp-seen"><span class="v2-sp-when">Reported this week:</span>' + seen + '</div>' : '');
    }

    // Live sensor venues (my-water.live) keep their sensor reading as the headline
    function sensorHtml(venue) {
        return '<div class="v2-sp-sensor"><div class="v2-sp-when">Live sensor · my-water.live</div>' +
            '<div class="v2-sp-temp" id="v2SensorTemp">…</div>' +
            '<div class="v2-sp-when" id="v2SensorWhen">Fetching live reading…</div>' +
            '<a class="v2-link" href="' + esc(venue.url) + '" target="_blank" rel="noopener noreferrer">Full conditions at my-water.live</a></div>';
    }
    function fillSensor(venue, seq) {
        fetch('/api/mywaterlive?slug=' + encodeURIComponent(venue.slug))
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; })
            .then(function (d) {
                var t = $('v2SensorTemp'), w = $('v2SensorWhen');
                if (seq !== loadSeq || !t || !w) return;
                if (!d || d.unavailable || d.temperature == null) { t.textContent = '–'; w.textContent = 'Sensor data unavailable'; return; }
                t.textContent = degrees(d.temperature) + '°';
                w.textContent = d.timestamp ? 'Sensor updated ' + whenText(new Date(d.timestamp)) + (d.stale ? ' (cached)' : '') : '';
            });
    }

    // One point per day (that day's average) for the shortest span with enough days
    function chartData(logs) {
        var today = dayNo(new Date());
        for (var i = 0; i < CHART_SPANS.length; i++) {
            var span = CHART_SPANS[i], days = {};
            logs.forEach(function (l) {
                var x = span - 1 - (today - dayNo(l.at));
                if (x < 0 || x > span - 1 || l.temp_c == null) return;
                var d = days[x] || (days[x] = { x: x, sum: 0, n: 0, at: l.at });
                d.sum += Number(l.temp_c); d.n++;
            });
            var points = Object.keys(days).map(Number).sort(function (a, b) { return a - b; }).map(function (x) {
                var d = days[x]; return { x: d.x, t: d.sum / d.n, at: d.at, n: d.n };
            });
            if (points.length >= MIN_DAYS) return { span: span, points: points };
        }
        return null;
    }

    // A smooth curve that never bulges above or below the real readings (monotone cubic)
    function curve(p) {
        var n = p.length, slope = [], m = [], i;
        for (i = 0; i < n - 1; i++) slope.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
        for (i = 0; i < n; i++) {
            m.push(i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
        }
        for (i = 0; i < n - 1; i++) {
            if (slope[i] === 0) { m[i] = m[i + 1] = 0; continue; }
            var a = m[i] / slope[i], b = m[i + 1] / slope[i], h = Math.sqrt(a * a + b * b);
            if (h > 3) { m[i] = 3 * a / h * slope[i]; m[i + 1] = 3 * b / h * slope[i]; }
        }
        var d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
        for (i = 0; i < n - 1; i++) {
            var k = (p[i + 1][0] - p[i][0]) / 3;
            d += ' C' + (p[i][0] + k).toFixed(1) + ' ' + (p[i][1] + m[i] * k).toFixed(1) + ' ' +
                (p[i + 1][0] - k).toFixed(1) + ' ' + (p[i + 1][1] - m[i + 1] * k).toFixed(1) + ' ' +
                p[i + 1][0].toFixed(1) + ' ' + p[i + 1][1].toFixed(1);
        }
        return d;
    }

    function drawChart(box, data) {
        var points = data.points, span = data.span;
        var W = 360, H = 188, L = 32, R = 8, T = 12, B = 28;
        var temps = points.map(function (p) { return p.t; });
        var lo = Math.min.apply(null, temps), hi = Math.max.apply(null, temps);
        // Whole-degree gridlines, five gaps at most
        var step = [1, 2, 5, 10].filter(function (v) { return Math.ceil((hi + 0.4) / v) - Math.floor((lo - 0.4) / v) <= 5; })[0] || 10;
        var min = Math.floor((lo - 0.4) / step) * step, max = Math.ceil((hi + 0.4) / step) * step;
        // The line runs the full width, from the first reading to the latest one
        var x0 = points[0].x, x1 = points[points.length - 1].x;
        function X(x) { return L + 4 + (x - x0) / (x1 - x0) * (W - L - 4 - R); }
        function Y(t) { return T + (max - t) / (max - min) * (H - T - B); }
        var svg = '', v, x;
        for (v = min; v <= max; v += step) {
            svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/>' +
                '<text x="' + (L - 7) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '°</text>';
        }
        // Dates at equal steps, counted back from the latest reading
        var today = new Date(), every = Math.max(1, Math.ceil((x1 - x0) / 4));
        for (x = x1; x >= x0; x -= every) {
            var date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (span - 1 - x));
            var anchor = x === x1 ? 'end' : X(x) < L + 24 ? 'start' : 'middle';
            svg += '<text x="' + (X(x) + (anchor === 'end' ? 6 : anchor === 'start' ? -4 : 0)) + '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' +
                date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '</text>';
        }
        // A gap longer than 10 days is left empty rather than joined
        var runs = [];
        points.forEach(function (p) {
            var run = runs[runs.length - 1];
            if (run && p.x - run[run.length - 1].x <= 10) run.push(p); else runs.push([p]);
        });
        runs.forEach(function (run) {
            if (run.length < 2) return;
            var d = curve(run.map(function (p) { return [X(p.x), Y(p.t)]; }));
            svg += '<path class="area" d="' + d + ' L' + X(run[run.length - 1].x).toFixed(1) + ' ' + (H - B) + ' L' + X(run[0].x).toFixed(1) + ' ' + (H - B) + ' Z"/>' +
                '<path class="line" d="' + d + '"/>';
        });
        points.forEach(function (p, i) {
            var last = i === points.length - 1;
            svg += '<circle class="dot' + (last ? ' last' : '') + '" cx="' + X(p.x) + '" cy="' + Y(p.t) + '" r="' + (last ? 5 : 3.5) + '"/>';
        });
        svg += '<line class="mark" y1="' + T + '" y2="' + (H - B) + '"/><circle class="markdot" r="5"/>';
        var title = 'Last ' + span + ' days';
        var range = degrees(lo) === degrees(hi) ? degrees(lo) + '°' : degrees(lo) + '° to ' + degrees(hi) + '°';
        box.innerHTML = '<div class="v2-sp-charthead"><span></span><span></span></div>' +
            '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Daily water temperature, ' + title.toLowerCase() + ', ' + range + '">' + svg + '</svg>';
        var head = box.querySelectorAll('.v2-sp-charthead span'), el = box.querySelector('svg');
        var mark = el.querySelector('.mark'), dot = el.querySelector('.markdot');
        function reset() { el.classList.remove('reading'); head[0].textContent = title; head[1].textContent = range; }
        // Touching the graph reads out a day. Optional: nothing needs choosing.
        function read(e) {
            var r = el.getBoundingClientRect(), at = (e.clientX - r.left) / r.width * W;
            var p = points.reduce(function (a, b) { return Math.abs(X(b.x) - at) < Math.abs(X(a.x) - at) ? b : a; });
            mark.setAttribute('x1', X(p.x)); mark.setAttribute('x2', X(p.x));
            dot.setAttribute('cx', X(p.x)); dot.setAttribute('cy', Y(p.t));
            el.classList.add('reading');
            head[0].textContent = dayMonth(p.at);
            head[1].textContent = degrees(p.t) + '°' + (p.n > 1 ? ' average of ' + p.n : '');
        }
        el.addEventListener('pointermove', read);
        el.addEventListener('pointerdown', read);
        el.addEventListener('pointerleave', reset);
        el.addEventListener('pointercancel', reset);
        reset();
    }

    function reportRow(l, isPool) {
        var cond = isPool ? '' : sentence(l.conditions);
        var note = ownWords(l.notes);
        var seen = sightingTags(Array.isArray(l.hazards) ? l.hazards : []);
        var mine = typeof currentUser !== 'undefined' && currentUser && l.user_id === currentUser.id;
        var canEdit = mine && Date.now() - new Date(l.created_at).getTime() < 2 * 3600000;     // same 2-hour rule as v1
        var colour = getDisplayTempColor(Number(l.temp_c), isPool ? 'POOL' : 'OCEAN');
        // #templog-<id> is the row editTempLog() swaps for its form
        return '<div class="v2-sp-row" id="templog-' + esc(l.id) + '">' +
            '<div class="v2-sp-rowtext"><div class="v2-sp-rowwhen">' + esc(whenText(l.at)) + (cond ? ' · ' + esc(cond) : '') + '</div>' +
            '<div class="v2-sp-rowwho">' + esc(l.who) + '</div>' +
            (seen ? '<div class="v2-sp-seen">' + seen + '</div>' : '') +
            (note ? '<div class="v2-sp-note">' + esc(note) + '</div>' : '') +
            (canEdit ? '<div class="v2-sp-own"><button type="button" data-edit="' + esc(l.id) + '">Edit</button><button type="button" class="del" data-del="' + esc(l.id) + '">Delete</button></div>' : '') +
            '</div><div class="v2-sp-rowtemp" style="color:' + colour + '">' + degrees(l.temp_c) + '&deg;</div></div>';
    }

    function spotBox() {
        var box = $('v2Spot');
        if (box) return box;
        var detail = $('trendsSpotDetail');
        if (!detail) return null;
        box = document.createElement('div');
        box.id = 'v2Spot';
        detail.appendChild(box);
        return box;
    }

    // Replaces v1's loadSpotChartData: openSpotDetail, save/cancel of an edit and delete all call it by name
    async function loadSpotScreen() {
        var box = spotBox();
        if (!box) return;
        var spotId = currentSpotId, spotName = currentSpotName, seq = ++loadSeq;
        if (!spotId) { showToast('No spot selected', 'error'); return; }
        var info = (spots || []).find(function (s) { return s.id === spotId; }) || {};
        var isPool = info.water_type === 'POOL';
        var venue = (window.MYWATERLIVE_VENUES || {})[spotName];
        if (shownSpot !== spotId) box.innerHTML = '<div class="v2-sp-when">Loading...</div>';
        shownSpot = spotId;
        try {
            var res = await supabaseClient.from('temp_logs')
                .select('id,user_id,temp_c,conditions,hazards,notes,created_at,logged_at')
                .eq('spot_id', spotId).order('created_at', { ascending: false }).limit(300);
            if (res.error) throw res.error;
            // "When" is the time the water was observed, not when it was typed in
            var logs = (res.data || []).map(function (l) { l.at = new Date(l.logged_at || l.created_at); return l; })
                .sort(function (a, b) { return b.at - a.at; });
            var ids = Array.from(new Set(logs.slice(0, 15).map(function (l) { return l.user_id; }).filter(Boolean)));
            var names = {};
            if (ids.length) {
                var people = await supabaseClient.from('public_profiles').select('id, display_name').in('id', ids);
                (people.data || []).forEach(function (p) { names[p.id] = p.display_name; });
            }
            if (seq !== loadSeq) return;
            logs.forEach(function (l) { l.who = resolveCommunityDisplayName(names[l.user_id]); });

            var latest = logs[0], graph = chartData(logs);
            box.innerHTML =
                (venue ? sensorHtml(venue) : headlineHtml(latest, logs, isPool)) +
                (graph ? '<div class="v2-sp-chart"></div>' : '') +
                '<button type="button" class="v2-btn v2-btn-primary v2-sp-log" id="v2SpotLog"><i data-lucide="plus"></i>' + esc((window.V2.COPY || {}).action || 'Log the water') + ' here</button>' +
                '<button type="button" class="v2-sp-hazard" id="v2SpotHazard"><i data-lucide="triangle-alert"></i>Report a hazard</button>' +
                (logs.length
                    ? '<div class="v2-sp-h">' + (daysAgo(latest.at) < STALE_DAYS ? 'Recent reports' : 'Earlier reports') + '</div>' +
                      '<div class="v2-sp-reports">' + logs.slice(0, 3).map(function (l) { return reportRow(l, isPool); }).join('') + '</div>' +
                      (logs.length > 3 ? '<button type="button" class="v2-sp-more">More reports</button>' : '')
                    : '');
            if (graph) drawChart(box.querySelector('.v2-sp-chart'), graph);
            if (venue) fillSensor(venue, seq);

            box.onclick = function (e) {
                var b = e.target.closest('button');
                if (!b) return;
                if (b.id === 'v2SpotLog') return logHere(spotId, spotName);
                if (b.id === 'v2SpotHazard') return reportHazard(spotId);
                if (b.classList.contains('v2-sp-more')) {
                    box.querySelector('.v2-sp-reports').innerHTML = logs.slice(0, 15).map(function (l) { return reportRow(l, isPool); }).join('');
                    b.remove();
                    return;
                }
                var id = b.getAttribute('data-edit') || b.getAttribute('data-del');
                if (!id) return;
                if (b.hasAttribute('data-del')) return deleteTempLog(id);
                var log = logs.find(function (l) { return String(l.id) === id; });
                if (log) editTempLog(log.id, log.temp_c, log.conditions || '', log.notes || '');
            };
            icons();
        } catch (err) {
            if (seq !== loadSeq) return;
            console.error('Spot screen load error:', err);
            shownSpot = null;
            box.innerHTML = '<div class="v2-sp-when">Could not load this spot. Check your connection and open it again.</div>';
            showToast('Error loading data: ' + err.message, 'error');
        }
    }
    window.loadSpotChartData = loadSpotScreen;

    var _open = window.openSpotDetail;
    if (typeof _open === 'function') {
        window.openSpotDetail = function (spotId, spotName) {
            try { spotExtras(spotId); } catch (e) { console.warn('Spot extras:', e); }
            var opened = _open.apply(this, arguments);
            var title = $('spotDetailTitle');
            if (title) title.textContent = spotName;        // the water type is not needed in the heading
            return opened;
        };
    }

    // ── Page chrome: title, keyboard access for the div-based controls ──────────
    function mount() {
        var title = document.querySelector('#trendsOverview > .card-title');
        if (title) title.textContent = 'Spots';
        var ctl = document.querySelectorAll('#history .trends-filter-group .toggle-btn, #trendsSpotDetail .toggle-btn');
        ctl.forEach(function (el) { el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); });
        var hist = $('history');
        if (hist) hist.addEventListener('keydown', function (e) {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            var t = e.target.closest('[role="button"]');
            if (t && t !== e.target.closest('button')) { e.preventDefault(); t.click(); }
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();

// SwimLoading v2 — "Your reports" (page #myReports, opened from You). Inert unless <html class="ui-v2">.
//
// The signed-in swimmer's own water reports: what "My Logs" on the spot screen and "My recent logs"
// on the Classic home screen used to show. Newest first, grouped by month. Tapping a report opens
// its spot. Reports saved in the last 7 days can be fixed or deleted with v1's own edit sheet
// (openMyLogEdit), the same window the Classic home screen offered.
(function () {
    'use strict';
    if (!(window.V2 && window.V2.enabled)) return;

    var PAGE_SIZE = 20;
    var EDIT_DAYS = 7;
    var MAX_ROWS = 1000;
    var shown = PAGE_SIZE, seq = 0, onScreen = false;

    function $(id) { return document.getElementById(id); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function icons() { if (typeof initIcons === 'function') initIcons(); else if (window.lucide) window.lucide.createIcons(); }

    // Calendar days in the swimmer's own time zone (never through toISOString)
    function dayNo(d) { return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
    function whenText(d) {
        var n = dayNo(new Date()) - dayNo(d);
        var time = d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', hour12: false });
        if (n <= 0) return 'Today ' + time;
        if (n === 1) return 'Yesterday ' + time;
        return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + time;
    }
    function monthName(d) { return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); }
    function sentence(s) { s = String(s || '').trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }
    function ownWords(note) { return String(note || '').replace(/\s*imported from strava\b[\s\S]*$/i, '').trim(); }
    function degrees(t) { return String(Math.round(Number(t) * 10) / 10); }
    function spotOf(id) { return (spots || []).find(function (s) { return s.id === id; }); }

    function rowHtml(l) {
        var spot = spotOf(l.spot_id);
        var pool = spot && spot.water_type === 'POOL';
        var cond = pool ? '' : sentence(l.conditions);
        var note = ownWords(l.notes);
        var canEdit = Date.now() - new Date(l.created_at).getTime() < EDIT_DAYS * 86400000;
        var colour = getDisplayTempColor(Number(l.temp_c), pool ? 'POOL' : 'OCEAN');
        var name = spot ? esc(spot.name) : 'Spot no longer listed';
        return '<div class="v2-sp-row">' +
            '<div class="v2-sp-rowtext">' +
                (spot ? '<button type="button" class="v2-mr-spot" data-spot="' + esc(spot.id) + '">' + name + '</button>' : '<div class="v2-sp-rowwhen">' + name + '</div>') +
                '<div class="v2-sp-rowwho">' + esc(whenText(l.at)) + (cond ? ' · ' + esc(cond) : '') + '</div>' +
                (note ? '<div class="v2-sp-note">' + esc(note) + '</div>' : '') +
            '</div><div class="v2-mr-side"><div class="v2-sp-rowtemp" style="color:' + colour + '">' + degrees(l.temp_c) + '&deg;</div>' +
            (canEdit ? '<button type="button" class="v2-mr-edit" data-edit="' + esc(l.id) + '" aria-label="Edit or delete this report">Edit</button>' : '') +
            '</div></div>';
    }

    function draw(el, logs) {
        var spotCount = new Set(logs.map(function (l) { return l.spot_id; })).size;
        var count = logs.length >= MAX_ROWS ? 'Your latest ' + MAX_ROWS + ' water reports' : logs.length + (logs.length === 1 ? ' water report' : ' water reports');
        var html = '<div class="v2-mr-title">Your reports</div>';
        if (!logs.length) {
            el.innerHTML = html + '<div class="v2-sp-when">You have not logged the water yet.</div>' +
                '<button type="button" class="v2-btn v2-btn-primary v2-sp-log" data-log="1"><i data-lucide="plus"></i>' + esc((window.V2.COPY || {}).action || 'Log the water') + '</button>';
            icons();
            return;
        }
        html += '<div class="v2-sp-when">' + count + ' at ' + spotCount + (spotCount === 1 ? ' spot' : ' spots') + '</div>';
        var month = '';
        logs.slice(0, shown).forEach(function (l) {
            var m = monthName(l.at);
            if (m !== month) {
                if (month) html += '</div>';
                month = m;
                html += '<div class="v2-sp-h">' + esc(m) + '</div><div>';
            }
            html += rowHtml(l);
        });
        html += '</div>';
        if (logs.length > shown) html += '<button type="button" class="v2-sp-more" data-more="1">More reports</button>';
        el.innerHTML = html;
        icons();
    }

    async function render() {
        var el = $('myReports');
        if (!el) return;
        var mine = ++seq;
        if (typeof currentUser === 'undefined' || !currentUser) {
            el.innerHTML = '<div class="v2-mr-title">Your reports</div><div class="v2-sp-when">Sign in to see your reports.</div>';
            return;
        }
        if (!el.innerHTML) el.innerHTML = '<div class="v2-mr-title">Your reports</div><div class="v2-sp-when">Loading...</div>';
        try {
            var res = await supabaseClient.from('temp_logs')
                .select('id,spot_id,temp_c,conditions,notes,created_at,logged_at')
                .eq('user_id', currentUser.id).order('created_at', { ascending: false }).limit(MAX_ROWS);
            if (res.error) throw res.error;
            if (mine !== seq) return;
            // Ordered by when the water was observed, not when it was typed in
            var logs = (res.data || []).map(function (l) { l.at = new Date(l.logged_at || l.created_at); return l; })
                .sort(function (a, b) { return b.at - a.at; });
            draw(el, logs);
            el.onclick = function (e) {
                var b = e.target.closest('button');
                if (!b) return;
                if (b.hasAttribute('data-more')) { shown += PAGE_SIZE; return draw(el, logs); }
                if (b.hasAttribute('data-log')) return showPage('logTemp');
                var id = b.getAttribute('data-edit');
                if (id) return openMyLogEdit(id);
                var spot = spotOf(b.getAttribute('data-spot'));
                if (spot) goToSpotTrend(spot.id, spot.name, spot.code);
            };
        } catch (err) {
            if (mine !== seq) return;
            console.error('Your reports load error:', err);
            el.innerHTML = '<div class="v2-mr-title">Your reports</div><div class="v2-sp-when">Could not load your reports. Check your connection and open this again.</div>';
        }
    }

    // showPage() ends by calling V2.onPage(page)
    var _onPage = window.V2.onPage;
    window.V2.onPage = function (page) {
        var r = _onPage.apply(this, arguments);
        if (page === 'logTemp') return r;                   // the Log sheet opens over this page
        var now = page === 'myReports';
        if (now && !onScreen) shown = PAGE_SIZE;
        onScreen = now;
        if (now) render();
        return r;
    };

    // v1's edit sheet calls loadMyRecentLogs() after a save or delete: refresh this page too
    var _recent = window.loadMyRecentLogs;
    window.loadMyRecentLogs = function () {
        var r = typeof _recent === 'function' ? _recent.apply(this, arguments) : undefined;
        if (onScreen) render();
        return r;
    };
})();

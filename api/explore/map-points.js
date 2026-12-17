// Map markers for /explore — every plottable swim, as small as possible.
//
// Separate from /api/explore/events on purpose. The result LIST is ranked
// and paginated (20 at a time); the MAP needs every point at once or the
// world view is a lie. Serving both from one endpoint would mean either
// paginating the map (impossible) or letting the list return 250 rows of
// full detail (the thing the brief's performance section asks us not to do).
//
// So this returns one thin row per swim — no descriptions, no distances
// array, no organiser, no temperature. Roughly 120 bytes each rather than
// ~900, and it is identical for every visitor, so the edge can cache it.

import { createClient } from '@supabase/supabase-js';

// Same reasoning as events.js: the anon key is already public in
// explore.html, so a fallback exposes nothing and keeps Preview working.
const SUPABASE_URL =
  process.env.SUPABASE_URL || 'https://szgkzuswelntnevobnoh.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN6Z2t6dXN3ZWxudG5ldm9ibm9oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgxODY1NTUsImV4cCI6MjA4Mzc2MjU1NX0.UfKqj2OZ-XeyzCy-MZYZqsDWjn_4EKrhgCFR8eIK2NA';

// The whole forward catalogue. Deliberately above the real size (259 on
// 2026-08-05) so this never silently truncates — a cut here does not just
// drop pins, it drops COUNTRIES from the header tally, which reports a
// wrong number rather than a smaller one. Revisit past a few thousand
// events, when the map needs bounding-box queries instead.
const MAX_POINTS = 2000;

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const includeMultisport = req.query.include_multisport === 'true';

  const { data, error } = await sb.rpc('search_events_v2', {
    p_sort: 'date',
    p_page: 1,
    p_page_size: 60,
    p_include_multisport: includeMultisport,
  });

  if (error) {
    console.error('explore/map-points: search_events_v2 failed:', error.message);
    return res.status(502).json({ error: 'Could not load the map right now' });
  }

  // search_events_v2 caps a page at 60 by design (it is a search endpoint,
  // and an unbounded page size is how a search endpoint becomes a denial of
  // service). The map genuinely needs everything, so walk the pages rather
  // than widening that cap for everyone.
  const points = [...(data || [])];
  const total = points.length ? Number(points[0].total_count) : 0;
  const pages = Math.min(Math.ceil(total / 60), Math.ceil(MAX_POINTS / 60));

  // The pages are independent, so fetch them a few at a time rather than
  // one after another. Strictly in sequence this took about 6 s on a cold
  // cache (11 pages x ~0.5 s on 19 Nov 2026, 619 swims), which is what made
  // /explore look stuck. Four at a time keeps the burst on the database small.
  const PARALLEL = 4;
  const rest = [];
  for (let page = 2; page <= pages; page++) rest.push(page);
  let failed = false;
  for (let i = 0; i < rest.length && !failed; i += PARALLEL) {
    const batch = rest.slice(i, i + PARALLEL);
    const results = await Promise.all(batch.map((page) =>
      sb.rpc('search_events_v2', {
        p_sort: 'date',
        p_page: page,
        p_page_size: 60,
        p_include_multisport: includeMultisport,
      })
    ));
    // Pages are appended in order, and the first failed page stops the walk:
    // a failed later page degrades the map rather than emptying it (better
    // to plot 180 of 250 swims than to show a blank world), and stopping at
    // the gap keeps the plotted set a clean prefix of the date-sorted list.
    for (let j = 0; j < results.length; j++) {
      const { data: more, error: err } = results[j];
      if (err) {
        console.error(`explore/map-points: page ${batch[j]} failed:`, err.message);
        failed = true;
        break;
      }
      points.push(...(more || []));
    }
  }

  const truncated = total > points.length;
  if (truncated) {
    console.warn(`explore/map-points: returned ${points.length} of ${total}; raise MAX_POINTS`);
  }

  // After the 5-minute fresh window, the next visitor is served the previous
  // copy instantly while the edge refetches in the background (for up to a
  // day of no visits), instead of waiting on the database. The copy is at
  // most one refresh behind.
  // A partial map (a page failed) must not be kept for a day; let it be
  // replaced within a minute.
  res.setHeader('Cache-Control', failed
    ? 'public, s-maxage=60'
    : 'public, s-maxage=300, stale-while-revalidate=86400');

  // The headline tallies are computed over EVERY row, before the
  // coordinate filter below drops the unplottable ones. On 2026-08-05 that
  // is 250 swims of which only 184 have coordinates — so counting the
  // plotted markers would tell a visitor there are 184 swims in 24
  // countries when there are 250. That is not a smaller number, it is a
  // wrong one, and it is the same trap the old client-side LIMIT hit.
  const soon = new Date();
  soon.setDate(soon.getDate() + 30);
  const soonIso = soon.toISOString().slice(0, 10);

  const tallies = {
    events: total,
    countries: new Set(points.map((p) => p.country_code).filter(Boolean)).size,
    next_30_days: points.filter((p) => p.start_date && p.start_date <= soonIso).length,
  };

  // Per-country counts, also over EVERY row rather than the plotted subset.
  // The country chips on /explore show these, and a chip must promise what
  // clicking it delivers: "South Africa 9" that opens 12 results is a
  // smaller kind of the same lie the headline tally told, because three of
  // those events simply have no coordinates.
  const byCountry = {};
  for (const p of points) {
    if (p.country_code) byCountry[p.country_code] = (byCountry[p.country_code] || 0) + 1;
  }

  // Every place a listed swim is in, plotted or not. The search box suggests places from this. It used to suggest them
  // from the plotted points alone, so 14 countries whose swims all lacked coordinates (France, Germany, Austria, Brazil
  // among them on 17 Dec 2026) could not be found by name even though their swims were in the list.
  const placeMap = new Map();
  for (const p of points) {
    if (!p.country_code && !p.city) continue;
    const key = [p.country_code || '', p.region || '', p.city || ''].join('|');
    const at = placeMap.get(key) || { c: p.country_code || undefined, r: p.region || undefined, ct: p.city || undefined, n: 0 };
    at.n++;
    placeMap.set(key, at);
  }

  return res.status(200).json({
    tallies,
    by_country: byCountry,
    places: [...placeMap.values()],
    // Names of swims with no pin, so they can still be found by typing their name.
    unplotted: points.filter((p) => p.slug && (p.latitude === null || p.longitude === null))
      .map((p) => ({ s: p.slug, n: p.title || p.series_name, c: p.country_code, ct: p.city })),
    // Short keys: this payload is ~250 objects and the names are repeated
    // in every one of them.
    points: points
      .filter((p) => p.latitude !== null && p.longitude !== null)
      .map((p) => ({
        id: p.edition_id,
        s: p.slug,
        n: p.title || p.series_name,
        lat: p.latitude,
        lng: p.longitude,
        d: p.start_date,
        dc: p.date_confirmed,
        dp: p.date_precision,
        t: p.verification_tier,
        c: p.country_code,
        r: p.region,
        ct: p.city,
        w: p.water_temp_c,
        // ── Fields the MAP filters on ────────────────────────────────────
        // The map used to plot every swim in the catalogue regardless of the
        // filters, because a point carried no distance and no water type and
        // so could not tell whether it matched. Selecting "10 km + / Sea"
        // left 23 matching swims in the list and all ~305 pins on the map —
        // the map showing swims the list had already excluded.
        //
        // These four are enough for the browser to apply every filter in the
        // panel to the markers itself, with no extra request, so the map
        // reacts on the same keystroke the list does. Keep them in step with
        // visiblePoints() in explore.html.
        //
        // dmax is the event's LONGEST distance, which is exactly the test the
        // search does: EXISTS(distance >= min) is true iff max >= min.
        dmax: p.max_distance_m,
        wt: p.water_body_type,
        eo: p.entries_open,
        // Only when it differs — an event running over several days is still
        // on today, and the search compares against end_date, not start.
        ed: (p.end_date && p.end_date !== p.start_date) ? p.end_date : undefined,
      })),
    total,
    plotted_of_total: `${points.length}/${total}`,
    truncated,
  });
}

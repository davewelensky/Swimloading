// Social Content Engine: defaults. Everything configurable lives here until
// the social_settings table exists (see docs/social-engine/). Change HERE.

export const SOCIAL_DEFAULTS = {
  timezone: 'Africa/Johannesburg',
  // day: 0=Sun..6=Sat (same as JS getDay() and club_squad_sessions). Tue/Thu/Sat 10:00 SAST.
  cadence: [
    { day: 2, hour: 10, minute: 0 },
    { day: 4, hour: 10, minute: 0 },
    { day: 6, hour: 10, minute: 0 },
  ],
  // Target share of posts. Targets, not quotas: a weak candidate is skipped, never padded in.
  // jaked: priority partner (Dave, 16 Nov 2026: push the partnership and sell the products). Its own share, on top of the 10% cap that applies to every other partner.
  // 27 Nov 2026: all 11 partners are current, and spot pages add supply, so partners rise to 18% (JAKED separately at 12%).
  // 30 Nov 2026: community questions (the replies-and-followers format) take the platform share; locations and partners give way.
  mix: { explore: 0.18, locations: 0.18, crossings: 0.08, ocean: 0.08, partners: 0.14, jaked: 0.10, clubsAndPlatform: 0.24 },
  dedupeDays: 90,
  reserveMin: 6,                      // validated evergreen posts held back as fallback
  partnerMaxShare: 0.25,              // never more than this share of recent posts (every partner except the priority one)
  priorityPartnerMaxShare: 0.20,      // the priority partner (JAKED) has its own, higher ceiling; its target is mix.jaked
  media: {
    rotationPosts: 3,        // a photograph from the same session as any of the last N posts' photographs is skipped
    dupDistance: 10,         // dHash Hamming distance (of 64) at or below which two images count as the same shot
    repeatDays: 21,          // do not reuse the same photograph inside this window if an alternative exists
    maxUpscale: 1.6,         // a full-bleed crop may enlarge the source at most this much
    // CC BY-SA photographs (e.g. Wikimedia Commons venue photos) are allowed. Decided by Dave, 17 Nov 2026. The licence name and the
    // photographer's credit are drawn on every such image (attribution is checked per image); the graphic adapts the photo, so it
    // carries the same licence. Set false to send CC BY-SA posts back to review.
    acceptShareAlike: true,
  },
  // Weekly autopilot (api/_lib/social/autopilot.js).
  autopilot: {
    horizonDays: 14,            // plan the next N days of slots
    lateBindingHours: 30,       // measured-conditions posts are only built when their slot is this close (readings age)
    reviewPerRun: 3,            // at most this many PENDING_REVIEW items created per run (never blocks the schedule)
    reserveBatch: 6,            // at most this many reserves built per run
    recentWindow: 20,
    minWindowForShare: 8,       // a share is meaningless in a near-empty window (1 post of 1 is 100%): caps apply from this many posts           // posts looked at for mix and partner-share maths
    exploreExcludeDays: 14,     // an Explore event already in a post this recent is not repeated
    regionMaxPages: 3,          // distinct "three spots" posts per region before it counts as exhausted
    regionMaxSpanKm: 700,       // the three spots must fit one regional map
    conditions: {
      maxStationKm: 10,         // reading must come from a primary station this close to the spot
      minReadings: 3, maxReadings: 4,
      publishMaxAgeHours: 48,   // RECENT ceiling from temperature-freshness.js: older is never shown
    },
  },
  event: {
    windowDays: 21,
    // An event today or tomorrow is not worth a post by the time it is seen. Earliest start = publish date + this.
    minLeadDays: 2,
    // How old an edition's last verification may be before the post goes to review. 90 days until 17 Nov 2026, when it was
    // relaxed to 120 (Dave): the discovery crawler stopped re-verifying, so Explore posts were all stalling. Tighten again once it refreshes.
    maxVerificationAgeDays: 120,
    // 'unverified' is never auto-published. 'listed' = published with a disclaimer (Dave's publish model).
    autoTiers: ['confirmed', 'listed'],
    // Explore holds registration_status='unknown' on every future edition today, so we
    // never say "open for registration". Only these values may be described that way.
    mayDescribeAsOpen: [],
  },
};

export const RISK = { AUTO: 'AUTO_ELIGIBLE', REVIEW: 'REVIEW_REQUIRED', BLOCKED: 'BLOCKED' };

export const CATEGORIES = {
  SWIM_SPOTLIGHT: 'SWIM SPOTLIGHT',
  CROSSING_INTELLIGENCE: 'CROSSING INTELLIGENCE',
  BEHIND_THE_BRAND: 'BEHIND THE BRAND',
  OPEN_WATER_INTEL: 'OPEN WATER INTEL',
  DISCOVERS: 'SWIMLOADING DISCOVERS',
  THIS_WEEK: 'THIS WEEK IN OPEN WATER',
  NEW_ON: 'NEW ON SWIMLOADING',
  COMMUNITY: 'YOUR TURN',
};

/** Mix group each category counts toward (keys of SOCIAL_DEFAULTS.mix). */
export const MIX_GROUP = {
  [CATEGORIES.THIS_WEEK]: 'explore',
  [CATEGORIES.SWIM_SPOTLIGHT]: 'locations',
  [CATEGORIES.DISCOVERS]: 'locations',
  [CATEGORIES.CROSSING_INTELLIGENCE]: 'crossings',
  [CATEGORIES.OPEN_WATER_INTEL]: 'ocean',
  [CATEGORIES.BEHIND_THE_BRAND]: 'partners',
  [CATEGORIES.NEW_ON]: 'clubsAndPlatform',
  [CATEGORIES.COMMUNITY]: 'clubsAndPlatform',
};

/** Next publish slots (Africa/Johannesburg, UTC+2, no DST) after `from`. Returns ISO strings in UTC. */
export function nextSlots(from = new Date(), n = 3, cadence = SOCIAL_DEFAULTS.cadence) {
  const SAST = 2 * 3600e3;
  const out = [];
  const local = new Date(from.getTime() + SAST);          // shift so UTC getters read SAST wall-clock
  for (let d = 0; d < 21 && out.length < n; d++) {
    const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d));
    for (const c of cadence) {
      if (day.getUTCDay() !== c.day) continue;
      const at = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), c.hour, c.minute) - SAST;
      if (at > from.getTime()) out.push(new Date(at).toISOString());
    }
  }
  return out.sort().slice(0, n);
}

/** Scheduled slots (Africa/Johannesburg) that started within the last `windowHours`. UTC ISO strings, oldest first. */
export function recentSlots(now = new Date(), windowHours = 2, cadence = SOCIAL_DEFAULTS.cadence) {
  const SAST = 2 * 3600e3, out = [];
  const local = new Date(now.getTime() + SAST);
  for (let d = 0; d >= -1; d--) {
    const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d));
    for (const c of cadence) {
      if (day.getUTCDay() !== c.day) continue;
      const at = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), c.hour, c.minute) - SAST;
      if (at <= now.getTime() && now.getTime() - at <= windowHours * 3600e3) out.push(new Date(at).toISOString());
    }
  }
  return out.sort();
}

// Per-person details shared by the welcome email and its catch-up sender.

// Region names that read "in the ..." in a sentence.
const TAKES_THE = new Set(['USA', 'UK', 'SEYCHELLES']);

// The member's home area when it is outside South Africa, worded for "in ___";
// otherwise null. Any failed lookup gives the general wording instead: this must
// never stop an email from going out. `dbGet(path)` is a service-role REST read.
export async function regionAbroad(homeDomain, dbGet) {
    if (!homeDomain) return null;
    try {
        const domains = await dbGet(`domains?code=eq.${encodeURIComponent(homeDomain)}&select=code,display_name,country_code`);
        const domain = domains && domains[0];
        if (!domain?.country_code) return null;
        const countries = await dbGet(`countries?iso_code=eq.${encodeURIComponent(domain.country_code)}&select=is_domestic`);
        if (countries?.[0]?.is_domestic !== false) return null;
        return TAKES_THE.has(domain.code) ? `the ${domain.display_name}` : domain.display_name;
    } catch (err) {
        console.warn('[welcome] region lookup failed:', err.message);
        return null;
    }
}

// "Hi JANE" or "Hi jane" reads like a mail merge; leave mixed case (McKay) alone.
export function firstNameOf(profile) {
    const first = (profile.full_name || profile.display_name || '').trim().split(/\s+/)[0];
    if (!first) return null;
    if (first !== first.toUpperCase() && first !== first.toLowerCase()) return first;
    return first.toLowerCase().replace(/(^|[-'])(\p{L})/gu, (_, sep, letter) => sep + letter.toUpperCase());
}

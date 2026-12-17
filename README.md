# Pell Funnel (WordPress plugin)

Serves Pell Software's contractor landing page and booking page on pellsoftware.com, outside the WordPress theme:

- `/go/contractors/`: landing page + qualifying form
- `/go/contractors/qualified/`: booking page (Google appointment schedule)

Deployed with **WP Pusher** (Push-to-Deploy on `main`). Every push to `main` updates the live pages.

## Files
- `pell-funnel.php`: the plugin (routes, noindex header, asset URLs). Change `PELL_FUNNEL_BASE` to move the pages.
- `pages/landing.html`, `pages/qualified.html`: the two pages. Asset paths `/assets/...` are rewritten to this plugin's folder.
- `assets/funnel.js`: settings at the top (HubSpot IDs, calendar link, LinkedIn conversion IDs, privacy URL).
- `assets/funnel.css`, `assets/logos/`, `assets/pell-logo.svg`.

## Qualifying rules
Qualified = revenue $5M+ AND more than one person on bids/jobs. At launch everyone can book (`SEND_ALL_TO_CALENDAR = true`); only qualified leads fire the LinkedIn "Qualified lead" conversion.

## Still to fill in (`assets/funnel.js`)
`HUBSPOT_PORTAL_ID`, `HUBSPOT_FORM_GUID`, `QUALIFIED_CONVERSION_ID`, `PRIVACY_URL`. HubSpot fields: `firstname, lastname, email, phone, pell_revenue_range, pell_team_size, pell_bid_time, pell_tools, pell_qualified`.

## Split tests
Add `pages/landing-b.html` and a rewrite rule in `pell-funnel.php` for `/go/contractors/b/`.

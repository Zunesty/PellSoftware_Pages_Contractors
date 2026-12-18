# Pell contractor landing page → WordPress

Live pages (once published): **pellsoftware.com/contractor-software/** and **/contractor-software/book/**.

## How deploys work
Push to `main` → GitHub Action (`.github/workflows/deploy.yml`) runs `deploy/deploy.py`, which writes `pages/*.html` into two WordPress pages through WordPress's built-in REST API.

- **Nothing is installed on Pell's WordPress.** No plugin, no theme file, no server code. The worst a bad push can do is make these two pages look wrong; the fix is pushing the previous version.
- CSS, JS and logos load from jsDelivr at the exact commit (`cdn.jsdelivr.net/gh/Zunesty/PellSoftware_Pages_Contractors@<sha>/assets/...`).
- New pages are created as **drafts**. Publish them in WordPress after a check. Later pushes update content and keep the status.
- All styles are scoped under `#pell-lp`, so the Divi theme can't restyle the page and our CSS can't touch the rest of the site.
- The script refuses to overwrite an existing page that isn't ours.

## Secrets (repo Settings → Secrets and variables → Actions)
- `WP_USER`: WordPress username
- `WP_APP_PASSWORD`: WordPress Application Password (Users → Profile → Application Passwords)

## Settings (`assets/funnel.js`, top block)
`LEADS_WEBHOOK_URL`, `QUALIFIED_CONVERSION_ID`, `CALENDAR_LINK` (set), `SEND_ALL_TO_CALENDAR` (false: non-qualified go to /thanks/).

## Qualifying rules
Qualified = revenue $5M+ AND more than one person on bids/jobs. Everyone can book at launch; only qualified leads fire the LinkedIn "Qualified lead" conversion.

## Moving to a subdomain later
Point `WP_URL` in the workflow at the new WordPress install (e.g. go.pellsoftware.com) and update the booking path in `pages/*.html` (`data-booking`).


## Leads: Google Sheet + Slack

Each submission is posted to a Google Apps Script web app (`apps-script/Code.gs`) that lives in the sheet "Pell Software: Contractor Leads (LinkedIn)". It appends a row to the Leads tab and posts the lead to Slack via an incoming webhook. Setup steps are at the top of Code.gs. Its web app URL goes in `LEADS_WEBHOOK_URL` in `assets/funnel.js`. Editing Code.gs here does not change the live script: paste it into the sheet's Apps Script and deploy a new version.

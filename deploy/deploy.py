"""Push pages/*.html into WordPress pages through the WordPress REST API.

No plugin and no server code: WordPress only stores page content. Assets load from
jsDelivr at the exact commit being deployed. New pages are created as DRAFTS.
Env: WP_URL, WP_USER, WP_APP_PASSWORD, GITHUB_SHA, GITHUB_REPOSITORY.
"""
import base64, json, os, sys, urllib.request, urllib.error, urllib.parse

WP_URL = os.environ.get("WP_URL", "https://www.pellsoftware.com").rstrip("/")
USER, PW = os.environ["WP_USER"], os.environ["WP_APP_PASSWORD"]
SHA = os.environ.get("GITHUB_SHA", "main")
REPO = os.environ.get("GITHUB_REPOSITORY", "Zunesty/PellSoftware_Pages_Contractors")
ASSET_BASE = f"https://cdn.jsdelivr.net/gh/{REPO}@{SHA}/assets"
MARKER = 'id="pell-lp"'
TEMPLATE = os.environ.get("WP_TEMPLATE", "landing-page-template.php")  # Pell theme's Landing Page template

# slug, title, file, parent slug (None = top level)
PAGES = [
    ("contractor-software", "Contractor Software (ads landing page)", "pages/landing.html", None),
    ("book", "Contractor Software: Book a Call", "pages/booking.html", "contractor-software"),
    ("thanks", "Contractor Software: Thanks", "pages/thanks.html", "contractor-software"),
]

AUTH = "Basic " + base64.b64encode(f"{USER}:{PW}".encode()).decode()

def api(method, path, body=None):
    url = f"{WP_URL}/wp-json/wp/v2/{path}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method,
        headers={"Authorization": AUTH, "Content-Type": "application/json", "User-Agent": "pell-funnel-deploy"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> HTTP {e.code}: {e.read()[:500].decode(errors='replace')}")

def find(slug, parent_id):
    q = {"slug": slug, "status": "publish,draft,private,pending,future", "context": "edit", "per_page": 100}
    if parent_id is not None:
        q["parent"] = parent_id
    return api("GET", "pages?" + urllib.parse.urlencode(q))

def main():
    me = api("GET", "users/me?context=edit")
    if "unfiltered_html" not in (me.get("capabilities") or {}):
        print("WARNING: this user may not be allowed to save <script> tags; the form would not work.")
    ids = {}
    for slug, title, path, parent in PAGES:
        html = open(path, encoding="utf-8").read().replace("{{ASSET_BASE}}", ASSET_BASE)
        content = "<!-- wp:html -->\n" + html + "\n<!-- /wp:html -->"
        parent_id = ids.get(parent) if parent else 0
        found = find(slug, parent_id)
        if found:
            page = found[0]
            if MARKER not in page["content"]["raw"] and page["content"]["raw"].strip():
                raise SystemExit(f"Refusing to overwrite /{slug}/: it exists and isn't ours. Pick another slug.")
            upd = {"content": content}
            if TEMPLATE and page.get("template") != TEMPLATE:
                upd["template"] = TEMPLATE
            page = api("POST", f"pages/{page['id']}", upd)
            action = "updated"
        else:
            body = {"title": title, "slug": slug, "status": "draft", "content": content, "parent": parent_id}
            try:
                page = api("POST", "pages", dict(body, template=TEMPLATE))
            except SystemExit as e:
                print(f"Template '{TEMPLATE}' not accepted ({e}); creating without it. Set Blank Page by hand.")
                page = api("POST", "pages", body)
            action = "created as DRAFT"
            if page["slug"] != slug:
                print(f"WARNING: WordPress changed the slug to '{page['slug']}' (slug already used elsewhere).")
        ids[slug] = page["id"]
        raw = api("GET", f"pages/{page['id']}?context=edit")["content"]["raw"]
        if "lintrk" not in raw or "funnel.js" not in raw:
            raise SystemExit(f"/{slug}/: WordPress stripped the scripts. The user needs the unfiltered_html capability.")
        print(f"{action}: {page['link']}  (status: {page['status']}, id {page['id']})")

if __name__ == "__main__":
    for k in ("WP_USER", "WP_APP_PASSWORD"):
        if not os.environ.get(k):
            sys.exit(f"Missing secret {k}. Add it under repo Settings > Secrets and variables > Actions.")
    main()

# Deploying thenigh.com

A checklist for the first production deploy and for checking it afterwards. Day-to-day development is in `README.md`.

The site is one Cloudflare Worker (`thenigh-com`) with a D1 database (`thenigh-com`), an R2 bucket (`thenigh-com-media`), Cloudflare Images for resizing and a KV namespace for sessions. All of that is declared in `wrangler.jsonc` or added by the Astro adapter at build time.

## Before the first deploy

### 1. Point the Worker at the domain

`wrangler.jsonc` has no route yet, so a deploy would only be reachable at `thenigh-com.<account>.workers.dev`. When the domain is ready to switch over, add:

```jsonc
"routes": [{ "pattern": "thenigh.com", "custom_domain": true }],
"workers_dev": false,
"preview_urls": false,
```

Adding the route takes over `thenigh.com` on the next deploy, so leave it out until then.

Run the admin setup (step 4) on the final hostname. The admin signs in with a passkey, and a passkey belongs to the hostname it was created on: one made on `workers.dev` will not sign in on `thenigh.com`.

### 2. Protect the admin with Cloudflare Access

Until setup has run, whoever opens `/_emdash/admin` first creates the admin account. Put Access in front of it before the first deploy:

1. Cloudflare dashboard → Zero Trust → Access → Applications → add a self-hosted application.
2. Domain `thenigh.com`, path `_emdash`.
3. One policy: allow your own email address.

The public pages need nothing under `/_emdash/`, so this can cover the whole path. Three things to know:

- The `emdash` command-line tool, used from outside, then needs an Access service token. Pass it with `--header` or the `EMDASH_HEADERS` environment variable.
- An uploaded image that Cloudflare can't resize (an SVG, for example) may be linked by its `/_emdash/` file URL and would not load for visitors. Use JPEG, PNG or WebP for anything shown on the site.
- The favicon is the static file `public/favicon.ico` for the same reason: one set under Settings in the admin is linked by its `/_emdash/` file URL, which visitors can't load.

If you deploy to `workers.dev` first, that hostname is not covered by this Access application. Run setup immediately, or turn Access on for the `workers.dev` hostname in the Worker's settings.

### 3. Create the production encryption key

EmDash encrypts stored secrets (SMTP and plugin settings) with `EMDASH_ENCRYPTION_KEY`. Use a new key for production, not the one in `.env`:

```bash
npx wrangler login
npx emdash secrets generate            # prints a new key
npx wrangler secret put EMDASH_ENCRYPTION_KEY
```

Keep a copy in a password manager. Anything encrypted with it can't be read without it.

## Deploy

```bash
npm run deploy     # astro build && wrangler deploy
```

The build is made for one address: `https://thenigh.com`, unless `EMDASH_SITE_URL` says otherwise. To deploy anywhere else (a test domain, `workers.dev`), build for that address:

```bash
EMDASH_SITE_URL=https://test.example.com npm run deploy
```

This matters more than it looks. On a hostname the build wasn't made for, photos are not resized: every page links straight to the uploaded originals, at full size and with their camera metadata (and behind Access, they don't load at all). Admin sign-in is tied to the same address. `astro dev` is not affected, so the problem only shows on a deployed site; the first check below catches it.

Wrangler creates the D1 database, R2 bucket and KV namespace on the first deploy if they don't exist. If it stops and asks for them instead, create them and deploy again:

```bash
npx wrangler d1 create thenigh-com
npx wrangler r2 bucket create thenigh-com-media
```

## After the first deploy

### 4. Run setup

Open `https://thenigh.com/_emdash/admin` and create the admin account. Leave "include sample content" unticked.

Then, in the admin:

- **Settings:** site title, tagline and site URL (`https://thenigh.com`). The sitemap and `robots.txt` use the site URL.
- **Sections:** the three section terms must exist with exactly these slugs: `projects`, `electronics`, `open-source`. Without sample content they may not have been created.
- **Menu:** check that the primary menu has its links.
- **Home page:** create the one Home page entry (hero, crew, footer line). Anything left empty uses the defaults in `src/theme.config.ts`.
- **Pages:** the entries `photos`, `posts` and `not-found` are optional and only supply a title and intro. If you create `not-found`, mark it noindex in its SEO settings so it stays out of the sitemap.
- **Photos:** upload them and tick "Use on site" for the hero, banner and 404 slots.

### 5. Photos and location data

Nothing strips camera metadata on upload. The site only ever links to resized copies, and `/_image` refuses to hand back an original, but remove location data before uploading anyway:

```bash
exiftool -gps:all= -overwrite_original photo.jpg
```

(Or untick "Include location information" when exporting from Photos on macOS.)

### 6. Rate-limit image resizing and search

Each new size of a photo is a Cloudflare Images transformation, which is metered. Results are cached, but a script can still ask for sizes the site never uses. Search is similar: every new query runs against the database and is cached as its own page. Add two rules under Security → WAF → Rate limiting rules:

- When the URI path equals `/_image`: more than about 100 requests per minute from one IP → block
- When the URI path equals `/search`: more than about 20 requests per minute from one IP → block

A plan that allows only one rate limiting rule can cover both with one expression, `(http.request.uri.path in {"/_image" "/search"})`, at the higher limit.

## Check the deploy

```bash
# Pages are cached: the second request should show cf-cache-status: HIT
curl -sI https://thenigh.com/ | grep -iE "cf-cache-status|content-security-policy|strict-transport|server-timing"

# The admin is behind Access: expect a redirect to the Access login, not EmDash
curl -sI https://thenigh.com/_emdash/admin | head -3
curl -sI https://thenigh.com/_emdash/api/health | head -3

# Photos are resized, not linked as originals: expect 0
curl -s https://thenigh.com/photos | grep -c 'src="/_emdash/api/media/file/'

# Originals are refused: expect 400 for both (no width; a format it can't produce)
curl -s -o /dev/null -w "%{http_code}\n" "https://thenigh.com/_image?href=/_emdash/api/media/file/anything.jpg"
curl -s -o /dev/null -w "%{http_code}\n" "https://thenigh.com/_image?href=/_emdash/api/media/file/anything.jpg&w=800&f=gif"

# The sitemap lists only real pages
curl -s https://thenigh.com/sitemap-pages.xml
```

Expect a `Content-Security-Policy` and `Strict-Transport-Security` header, and no `Server-Timing` header.

Then download one photo from the gallery and run `exiftool` on it to confirm the resized copy carries no location data. This has only been checked locally, not against Cloudflare's resizer.

Load the home page, a post and the gallery in a browser with the console open. A line starting "Refused to load" means the Content-Security-Policy (`csp.config.mjs`) is blocking something the page needs.

## Later

- **Publishing:** saving content in the admin purges the affected pages from the cache. To clear everything by hand, use Caching → Purge everything in the dashboard.
- **Adding analytics or an embed that loads a script from another site:** add its origin to `scriptSources` in `csp.config.mjs`, or the browser will refuse it.
- **Logs:** requests, errors and console output are under Workers & Pages → `thenigh-com` → Observability, or live with `npx wrangler tail`. They are kept for seven days.
- **Code changes:** `npm run deploy` again. A deploy does not touch content or uploads.
- **Updating dependencies:** `npm update`, `npm audit`, `npm run typecheck`, `npm run build`, then deploy.

## Making the repository public

- `.env`, `.dev.vars`, `dist/`, `.wrangler/` and `node_modules/` are ignored by `site/.gitignore`; `design/` is ignored by the `.gitignore` one level up. Run `git status` before the first commit and check that none of them is listed.
- The key in `.env` is for local development only. Production uses the Worker secret from step 3.

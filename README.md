# thenigh.com

A field notebook for tech projects, home electronics and open source, plus photos. Built on [EmDash](https://github.com/emdash-cms/emdash) (Astro) and run on Cloudflare Workers with D1 for content and R2 for media.

## Routes

| Page | Route |
|---|---|
| Home | `/` |
| All posts | `/posts` |
| Post | `/posts/:slug` |
| Section archive (`projects`, `electronics`, `open-source`) | `/:section` |
| Tag archive | `/tags/:tag` |
| Photo gallery (opens a photo with `#photo-<slug>`) | `/photos` |
| Admin pages, e.g. About | `/:slug` |
| Search | `/search?q=` |
| RSS (all posts / one section) | `/rss.xml`, `/:section/rss.xml` |
| Not found | any other path |
| Admin | `/_emdash/admin` |
| Matrix server discovery (points federation at `matrix.thenigh.com:443`) | `/.well-known/matrix/server` |

Posts, photos, pages, sections, tags and the main menu are edited in the admin. Light and dark mode follow the visitor's system setting until they pick one with the toggle.

## Changing photos and words

Both are edited in the admin:

- **Photos for each mode:** open a photo in **Photos** and tick boxes under **Use on site**: home hero (dark/light), post banner fallback (dark/light, for posts without their own banner) or 404 page (dark/light). Publish it, and that photo takes the spot; if two photos claim the same spot, the most recently updated one wins. The crop comes from the image's focal point, and the caption is built from the photo's title, place and caption.
- **Home page words:** the one entry in **Home page** holds the hero (eyebrow, headline and its dark/light endings, intro, buttons), the crew section (heading, intro, and each member's name, role and photo), the latest-posts and photos headings, and the footer line shown on every page. Saves go live immediately.
- **Other pages:** under **Pages**, edited like About. The entries `photos`, `posts` and `not-found` hold the title and intro for the gallery, the all-posts page and the 404 page (their body isn't shown). Every page's **Intro** appears under its title.

Words left empty fall back to the defaults in `src/theme.config.ts`, which are blank or plain ("Photos", "All posts"). The theme ships no photos and no personal words: a new site shows the site title as its headline and no hero, banner or 404 photo until they are set in the admin.

Colours, fonts and spacing are tokens in `src/styles/theme.css`, each written as `light-dark(<light>, <dark>)`.

## Local development

```bash
npm install
npm run dev        # http://localhost:4321, admin at /_emdash/admin
npm run typecheck
npm run build
```

The first run creates a local D1 database and R2 bucket under `.wrangler/state/` and applies the schema from `seed/seed.json`. To add the sample posts and photos:

1. With the dev server running, open http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/ to sign in and apply the seed's sample content.
2. `node scripts/seed-media.mjs` loads the private sample content: it uploads the photos, ticks the hero, banner and 404 ones under "Use on site", sets the sample post banner, and fills in the Home page entry, About and the other page titles. The words come from `../design/private/sample-content.json` and the photos from `../design/mockups/img/` (or `SAMPLE_CONTENT=<file>` and `SAMPLE_PHOTOS=<dir>`). Neither is in the repository; without them the site runs on the blank defaults.
3. `npx wrangler d1 execute thenigh-com --local --file scripts/sample-dates.sql` spreads the sample posts' publish dates out so the archives have some history.

To start over, stop the dev server and delete `.wrangler/state/`.

## Deploying

```bash
npx wrangler login
npm run deploy     # astro build && wrangler deploy
```

The full first-deploy checklist (domain, Cloudflare Access, the production key, admin setup and how to check the result) is in `DEPLOYMENT.md`.

`wrangler.jsonc` names the worker (`thenigh-com`), the D1 database (`thenigh-com`) and the R2 bucket (`thenigh-com-media`). On first deploy, open `/_emdash/admin` on the live site to run setup. Leave "include sample content" unticked.

Whoever opens `/_emdash/admin` first on a new deploy creates the admin account, so either run setup straight away or put Cloudflare Access in front of `/_emdash/*` before deploying. The public pages need nothing under `/_emdash/` (photos are served through `/_image`), so Access can cover the whole path.

After setup:

- Set the site URL in the admin's settings; the sitemap and `robots.txt` use it. Canonical links and feeds use `site` in `astro.config.mjs`.
- If you create the `not-found` entry in Pages, mark it noindex in its SEO settings so it stays out of the sitemap.
- Rendered pages are cached at Cloudflare for an hour and purged when content is saved (`cache` and `routeRules` in `astro.config.mjs`). Public pages get a Content-Security-Policy built by Astro (`security.csp` in `astro.config.mjs`, directives in `csp.config.mjs`); a script loaded from another origin (analytics, an embed) has to be added to `scriptSources` there. `src/middleware.ts` adds the other production headers and refuses `/_image` requests that would return an uploaded original.

EmDash encrypts stored secrets such as SMTP and plugin settings with `EMDASH_ENCRYPTION_KEY`. Set it as a Worker secret with `npx wrangler secret put EMDASH_ENCRYPTION_KEY`.

## Layout

| Path | What's there |
|---|---|
| `src/theme.config.ts` | Default photos and words, used when the admin leaves them empty |
| `src/utils/site-content.ts` | Reads the admin's site photos, Home page entry and page titles, with those defaults |
| `src/styles/` | `theme.css` (tokens, light/dark), `prose.css` (post bodies) |
| `src/layouts/Base.astro` | Header, nav, theme toggle, footer |
| `src/components/` | Page pieces: hero, archives, photo grid and lightbox, crew, covers |
| `src/components/prose/` | Portable Text renderers: headings, code blocks, quotes and notes |
| `src/pages/` | Routes (all server-rendered) |
| `src/utils/` | Post and photo queries, RSS, table of contents, code highlighting |
| `seed/seed.json` | Content model (collections, fields, taxonomies, menu) and sample content |
| `scripts/` | Local sample-data helpers |

`AGENTS.md` has the working notes for coding agents (conventions, schema details, what not to change).

## License

Code is MIT (see `LICENSE`). Writing and photographs, including everything in `src/assets/`, are all rights reserved. Parts of the code come from Cloudflare's EmDash blog template; see `THIRD_PARTY_NOTICES.md`.

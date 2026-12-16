This is an EmDash site -- a CMS built on Astro with a full admin UI.

## Commands

```bash
npm run dev              # Start the Astro dev server
npx emdash types      # Regenerate TypeScript types from a running site
```

The admin UI is at `http://localhost:4321/_emdash/admin`.

## Key Files

| File                     | Purpose                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `astro.config.mjs`       | Astro config with `emdash()` integration, database, and storage                    |
| `src/live.config.ts`     | EmDash loader registration (boilerplate -- don't modify)                           |
| `seed/seed.json`         | Schema definition + demo content (collections, fields, taxonomies, menus, widgets) |
| `emdash-env.d.ts`        | Generated types for collections (auto-regenerated on dev server start)             |
| `src/layouts/Base.astro` | Base layout with EmDash wiring (menus, search, page contributions)                 |
| `src/pages/`             | Astro pages -- all server-rendered                                                 |

## Skills

Agent skills are in `.agents/skills/`. Load them when working on specific tasks:

- **building-emdash-site** -- Querying content, rendering Portable Text, schema design, seed files, site features (menus, widgets, search, SEO, comments, bylines). Start here.
- **creating-plugins** -- Building EmDash plugins with hooks, storage, admin UI, API routes, and Portable Text block types.
- **emdash-cli** -- CLI commands for content management, seeding, type generation, and visual editing flow.

## Documentation

The EmDash docs are available as an MCP server at `https://docs.emdashcms.com/mcp`. When you need to verify an API, hook, config option, field type, or pattern, call `search_docs` against the live documentation rather than relying on training-data recall. The docs reflect current behaviour; assumptions may not.

This template ships with `.mcp.json`, `.cursor/mcp.json`, and `.vscode/mcp.json` so Claude Code, Cursor, and VS Code auto-discover the docs server. Other tools (OpenCode, Windsurf, etc.) need a manual one-time setup -- see [docs.emdashcms.com/docs-mcp](https://docs.emdashcms.com/docs-mcp).

## Rules

- All content pages must be server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- Image fields are objects (`{ src, alt }`), not strings. Use `<Image image={...} />` from `"emdash/ui"`.
- `entry.id` is the slug (for URLs). `entry.data.id` is the database ULID (for API calls like `getEntryTerms`).
- When Astro's cache is enabled, pass content-query hints to `Astro.cache.set(cacheHint)`. Use the `WithCacheHint` variants for site settings, menus, taxonomies, and widget areas rendered by cached routes.
- Taxonomy names in queries must match the seed's `"name"` field exactly (e.g., `"category"` not `"categories"`).

## This Theme: thenigh.com

A personal field notebook: tech projects, home electronics, open source and photos. Built from the EmDash Blog starter; the starter's look was replaced wholesale.

**Nothing personal goes in tracked files.** This repository is public. The owner's name, pets' names, employer, places, photos and the site's real wording live in the admin (production) or in `../design/private/` and `../design/mockups/img/` (local samples, not committed, loaded by `scripts/seed-media.mjs`). Theme defaults stay blank or generic, sample content stays placeholder text, and comments, docs and commit messages describe the design without naming any of those.

**The design brief is the source of truth:** `../design/README.md` (tokens §3, motifs §4, content model §5, routes §6, page specs §7) and the mockups in `../design/mockups/`. The mockups are a visual reference: rebuild them as components using the tokens, never paste their inline styles. `design/` is a local handoff folder and is not committed; once it's gone, the tokens in `src/styles/theme.css` and the built pages are the reference.

## Status (build order, brief §11)

- Done: tokens, fonts, theme toggle, header/footer, mobile menu, content model + sample content, post page, section archives, tag archive (`/tags/[tag]`), all posts (`/posts`), per-section RSS (`/<section>/rss.xml`), home, 404, photo gallery (`/photos`, lightbox), and admin pages at `/<slug>` (About adds the crew), search (`/search`).
- Routing: `src/pages/[slug]/` serves a section archive (`SectionPage.astro`) for the three section slugs, otherwise a page from the Pages collection (`PageView.astro`), otherwise 404.
- Post archives (`/posts`, sections, tags) are paged with `?page=N`, `POSTS_PER_PAGE` at a time (`listPosts`, `pageParam`, `pageHref` in `src/utils/posts.ts`; `Pager.astro`). A page past the end is a 404, decided in the route. The photo gallery (`/photos`) is paged the same way, `PHOTOS_PER_PAGE` at a time (`listPhotos`): featured first, then date taken, undated last. That order needs `featured` to never be empty, which is why it is required with a default in the seed.
- Content-Security-Policy: Astro's (`security.csp` in `astro.config.mjs`, directives in `csp.config.mjs`), which hashes inline scripts. An `is:inline` script is not hashed automatically: add its hash in `astro.config.mjs` as is done for the theme script (`src/theme-script.mjs`), or it will not run in production. (Calling `Astro.csp.insertScriptHash` from the layout was tried and the hash did not reach the header.) Signed-in pages get a looser policy from `src/middleware.ts` so the editing toolbar works. Not active in dev; test with a build.
- Other response headers and the `/_image` guard are in `src/middleware.ts`.
- `siteUrl` in `astro.config.mjs` (or `EMDASH_SITE_URL` at build time) must be the address the site is served from. EmDash only resizes media for that host; on any other, a built site falls back to plain `<img>` tags pointing at the uploaded originals. Dev allows every host, so this never shows in `astro dev`: check image URLs in a build served on the matching host.
- The home hero is preloaded per colour scheme (`src/utils/preload.ts`), which has to reproduce the URLs EmDash's `<Image>` generates. After an EmDash or Astro upgrade, load the built home page and confirm the hero is fetched once.
- The mobile menu is a native popover (`#site-menu`, opened by the button's `popovertarget`); the theme toggle stores a choice only while it differs from the OS setting. `src/worker.ts` is EmDash's entry plus removing `Server-Timing`.
- Shared pieces: `PageHead` (prompt + title), `PhotoMosaic` + `Lightbox`, `Crew`, `PostArchive`, `PostCover`; prose renderers in `src/components/prose/` (`proseComponents`).
- Final pass done (both modes at 390px and 1440px, keyboard, RSS). Next: deploy (brief step 1), then enter the real content and photos in the admin.
- Site photos and words are edited in the admin and read through `getSiteContent()` / `getFooterText()` (`src/utils/site-content.ts`): photos ticked "Use on site" (home hero, post banner fallback, 404 page, per mode; newest wins) the one Home page entry (hero, crew, section headings, footer line), and `getPageText()` for the Pages entries `photos`, `posts`, `not-found` (title + intro for routes with their own layout; `[slug]` 404s them). Empty words fall back to `src/theme.config.ts` (blank or generic). Templates read from these; don't hard-code copy in them. A spot with no photo ticked has none; `SitePhoto.astro` renders the ones that are set.

## Local sample data

From a fresh local database: start dev, open `/_emdash/api/setup/dev-bypass?redirect=/` (applies the seed), then `node scripts/seed-media.mjs` (loads the private sample words and photos from `../design/`, which is not committed) and `npx wrangler d1 execute thenigh-com --local --file scripts/sample-dates.sql`.

## Schema (seed/seed.json)

- `posts`: `title`, `excerpt` (the dek), `banner` (image, optional), `banner_caption`, `content`. Taxonomies `category` (exactly `projects`, `electronics`, `open-source`) and `tag`. No comments.
- `photos`: `title`, `image`, `place`, `taken_at`, `caption`, `featured`, `use_on_site` (multiSelect; its option strings are `SLOTS` in `src/utils/site-content.ts`, keep them in sync).
- `home_page`: one entry: hero words, crew (`crew` repeater: name, role, photo), section headings, footer line. The theme's text defaults are blank (`src/theme.config.ts`), and templates leave out anything blank. No drafts, so saves go live.
- `pages`: `title`, `intro` (shown under the title), `content`. About, plus `photos`, `posts`, `not-found`, which only supply title + intro to those routes.
- Banner cropping uses the media library's focal point; EmDash's `<Image>` turns it into `object-position`.
- `seed.json` is the content model and must stay committed: the build bundles it, and a fresh database gets its schema from it on first boot. Its sample posts are applied only on request (the dev-bypass login, or "include sample content" in the admin's first-run setup); leave that unticked in production.
- Sample words and photos are not in the repository. `node scripts/seed-media.mjs` (local dev only) loads them through the EmDash CLI from `../design/private/sample-content.json` and `../design/mockups/img/` (`SAMPLE_CONTENT=<file>`, `SAMPLE_PHOTOS=<dir>`). The seed's own sample entries are placeholders.

## Theming

- Tokens live in `src/styles/theme.css` as `light-dark(<light>, <dark>)`. `:root[data-theme]` pins `color-scheme`; an inline script in `Base.astro` sets `data-theme` (and a matching `.dark`/`.light` class for EmDash images) from `localStorage`, falling back to `prefers-color-scheme`. The starter's `--color-*` tokens are aliased to these so EmDash UI components match.
- Fonts (`astro.config.mjs`): Space Grotesk headings (`--font-heading`), Inter body, JetBrains Mono for labels, meta, the wordmark and code.
- One accent per mode: lamp gold (dark), bridge blue (light). Don't add a second.
- `.only-dark` / `.only-light` show content in one mode (e.g. the per-mode hero, fallback banners and 404 photo).
- Container 1240px, gutter 40px (20px under 720px); one breakpoint at 720px.

## Post bodies

`src/components/prose/` overrides EmDash's Portable Text renderers: `ProseBlock` (h2 ids shared with the TOC via `src/utils/portable-text.ts`, plus the accent `##`), `CodeBlock` (filename bar, copy button, two-colour highlighting from `src/utils/highlight.ts`), `Quote` (a quote whose first word is bold **Note** renders as the Note callout). Styles: `src/styles/prose.css`.

## What not to do

- Don't restore the starter's frame rails, crosshairs, monogram or Inter-only headings.
- Don't bake darkening/haze into photos; overlays are CSS layers on top.
- Don't edit `src/live.config.ts`.

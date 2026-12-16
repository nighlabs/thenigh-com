import { createHash } from "node:crypto";
import cloudflare from "@astrojs/cloudflare";
import { cacheCloudflare } from "@astrojs/cloudflare/cache";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";
import { Features } from "lightningcss";
import { directives, scriptSources } from "./csp.config.mjs";
import { THEME_SCRIPT } from "./src/theme-script.mjs";

// The address the site is served from. EmDash needs it at build time: without
// it, a built site doesn't resize photos at all and links to the uploaded
// originals instead (astro dev is unaffected, which hides the problem). It is
// also what admin sign-in is tied to, so a deploy to any other hostname has to
// be built with EMDASH_SITE_URL set to that hostname.
const SITE_URL = process.env.EMDASH_SITE_URL || "https://thenigh.com";

const themeScriptHash = `sha256-${createHash("sha256").update(THEME_SCRIPT).digest("base64")}`;

export default defineConfig({
	// The public address: canonical links, share cards and feeds are built
	// from it, whichever hostname a request arrived on.
	site: "https://thenigh.com",
	output: "server",
	adapter: cloudflare(),
	// Rendered pages are kept in Cloudflare's cache, so a visit doesn't have to
	// reach the database. EmDash purges the affected pages when content is
	// saved, and never caches a response made for a signed-in user. The hour
	// is only the backstop for anything a purge misses.
	cache: { provider: cacheCloudflare() },
	routeRules: {
		"/[...path]": { maxAge: 3600, swr: 600 },
		// Never cache the admin and its API. A redirect cached before setup
		// finished (admin -> setup) kept replaying afterwards and looped.
		// The more specific pattern wins over the one above.
		"/_emdash/[...path]": { maxAge: 0, swr: 0 },
	},
	// Content-Security-Policy for public pages. Astro lists the hash of every
	// inline script and style it bundles, so an inline script that isn't the
	// site's own does not run. The one inline script it doesn't bundle, the
	// theme script in the <head>, is listed by its hash. Style attributes stay allowed: image focal
	// points and placeholders are set that way. The directives are in
	// csp.config.mjs. Not active in `astro dev`.
	security: {
		csp: {
			directives,
			scriptDirective: { resources: scriptSources, hashes: [themeScriptHash] },
			styleDirective: {
				resources: ["'self'", { resource: "'unsafe-inline'", kind: "attribute" }],
			},
		},
	},
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	vite: {
		css: {
			// Keep light-dark() native so the footer theme switcher works in
			// production. For older browsers, Lightning CSS otherwise rewrites
			// it into variables that follow only prefers-color-scheme, which the
			// :root.light / :root.dark color-scheme rules in Base.astro can't
			// reach. Browsers without light-dark() get the light fallback in
			// tokens.css.
			lightningcss: { exclude: Features.LightDark },
		},
	},
	integrations: [
		react(),
		emdash({
			siteUrl: SITE_URL,
			// Passkeys belong to siteUrl's host. The beta address is a subdomain of it, so
			// one passkey made on the live domain also signs in at the beta address.
			allowedOrigins: ["https://beta.thenigh.com"],
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
		}),
	],
	fonts: [
		{
			provider: fontProviders.google(),
			name: "Inter",
			cssVariable: "--font-body",
			weights: [400, 500, 600],
			fallbacks: ["sans-serif"],
		},
		{
			provider: fontProviders.google(),
			name: "Space Grotesk",
			cssVariable: "--font-heading",
			// 600 for headings, 700 for the 404 numeral
			weights: [600, 700],
			fallbacks: ["sans-serif"],
		},
		{
			provider: fontProviders.google(),
			name: "JetBrains Mono",
			cssVariable: "--font-mono",
			weights: [400, 500],
			fallbacks: ["monospace"],
		},
	],
	devToolbar: { enabled: false },
});

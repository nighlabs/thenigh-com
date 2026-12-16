import { defineMiddleware } from "astro:middleware";
import {
	MAX_TRANSFORM_DIMENSION,
	matchInternalMediaKey,
	parseTransformParams,
} from "emdash/media/image-endpoint";
import { directives, scriptSources } from "../csp.config.mjs";

/**
 * The policy for a signed-in editor's pages. Public pages get the stricter
 * one Astro builds (astro.config.mjs), which lists every inline script by
 * hash. EmDash's editing toolbar adds inline scripts that aren't on that
 * list, so with someone signed in, inline scripts are allowed instead.
 */
const EDITING_CSP = [
	...directives,
	`script-src ${scriptSources.join(" ")} 'unsafe-inline'`,
	"style-src 'self' 'unsafe-inline'",
].join("; ");

/**
 * /_image hands back the untouched upload when it is asked for a media
 * library image with sizing it can't use (no width, an unknown format, a bad
 * height or quality). Pages always ask for a valid size, so anything else is
 * refused rather than answered with the original. The two checks are
 * EmDash's own, so this agrees with its endpoint by construction.
 */
function asksForOriginal(url: URL): boolean {
	if (url.pathname !== "/_image") return false;
	if (!matchInternalMediaKey(url.searchParams.get("href"))) return false;
	return !parseTransformParams(url.searchParams).ok;
}

/**
 * Astro offers a photo at up to twice its width for high-density screens,
 * which for a large photo is more than EmDash will resize to (and so, above,
 * a refusal: a broken image on a big Retina display). Such a request is sent
 * on to the same picture at the largest size allowed, keeping its shape.
 */
function cappedSize(url: URL): string | null {
	if (url.pathname !== "/_image") return null;
	if (!matchInternalMediaKey(url.searchParams.get("href"))) return null;
	const size = ["w", "h"].map((name) => url.searchParams.get(name) ?? "");
	if (!size.every((value) => /^\d{0,6}$/.test(value))) return null;
	const [w = 0, h = 0] = size.map(Number);
	const largest = Math.max(w, h);
	if (largest <= MAX_TRANSFORM_DIMENSION) return null;
	const scale = MAX_TRANSFORM_DIMENSION / largest;
	const capped = new URL(url);
	if (w) capped.searchParams.set("w", String(Math.max(1, Math.round(w * scale))));
	if (h) capped.searchParams.set("h", String(Math.max(1, Math.round(h * scale))));
	return capped.pathname + capped.search;
}

export const onRequest = defineMiddleware(async (context, next) => {
	const { url } = context;
	const capped = cappedSize(url);
	if (capped) return new Response(null, { status: 308, headers: { Location: capped } });
	if (asksForOriginal(url)) return new Response("Bad Request", { status: 400 });

	const response = await next();
	if (import.meta.env.DEV) return response;

	const { headers } = response;
	if (url.protocol === "https:") {
		headers.set("Strict-Transport-Security", "max-age=31536000");
	}

	// A resized photo never changes under its URL: the address carries the
	// media ID, size, format and focal point, and replacing a photo gives it a
	// new ID. EmDash answers with max-age=0, so every visit re-asks for every
	// image; let browsers and the CDN keep them. Successful answers only, so a
	// refusal or a redirect is never kept.
	if (url.pathname === "/_image" && response.status === 200) {
		headers.set("Cache-Control", "public, max-age=31536000, immutable");
	}

	// The admin sets its own policy; everything else that is a page and was
	// rendered for someone signed in gets the editing one.
	const isEditorsPage =
		!!context.locals.user &&
		!url.pathname.startsWith("/_emdash/") &&
		(headers.get("Content-Type") ?? "").startsWith("text/html");
	if (isEditorsPage) headers.set("Content-Security-Policy", EDITING_CSP);

	return response;
});

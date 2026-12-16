import type { APIRoute } from "astro";
import { getSiteSettings, getTerm } from "emdash";
import { resolveBlogSiteIdentity } from "../../utils/site-identity";
import { rssResponse } from "../../utils/rss";
import { sections } from "../../theme.config";

/** Per-section feed: /projects/rss.xml, /electronics/rss.xml, /open-source/rss.xml */
export const GET: APIRoute = async ({ params, site, url, cache }) => {
	const slug = params.slug ?? "";
	if (!sections.some((s) => s.slug === slug)) {
		return new Response("Not found", { status: 404 });
	}

	const [settings, term] = await Promise.all([getSiteSettings(), getTerm("category", slug)]);
	const { siteTitle } = resolveBlogSiteIdentity(settings);
	const label = term?.label ?? slug;

	return rssResponse({
		site: site ?? new URL(url.origin),
		title: `${label} — ${siteTitle}`,
		description: term?.description ?? label,
		selfPath: `/${slug}/rss.xml`,
		pagePath: `/${slug}`,
		category: slug,
		cache,
	});
};

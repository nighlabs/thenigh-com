import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";
import { resolveBlogSiteIdentity } from "../utils/site-identity";
import { rssResponse } from "../utils/rss";

export const GET: APIRoute = async ({ site, url, cache }) => {
	const { siteTitle, siteTagline } = resolveBlogSiteIdentity(await getSiteSettings());
	return rssResponse({
		site: site ?? new URL(url.origin),
		title: siteTitle,
		description: siteTagline,
		selfPath: "/rss.xml",
		cache,
	});
};

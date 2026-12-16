import { getEmDashCollection } from "emdash";
import { getSiteLocale } from "./locale";

interface FeedOptions {
	site: URL;
	title: string;
	description: string;
	/** Path of this feed, for the atom:self link */
	selfPath: string;
	/** Path of the HTML page the feed mirrors */
	pagePath?: string;
	/** Limit the feed to one section (category term slug) */
	category?: string;
	limit?: number;
	/** The route's `cache`, so publishing a post refreshes the cached feed */
	cache?: { set(hint: unknown): void; enabled?: boolean };
}

/** An RSS 2.0 response for the newest posts, optionally for one section. */
export async function rssResponse(options: FeedOptions): Promise<Response> {
	const { site, title, description, selfPath, pagePath = "/", category, limit = 20, cache } = options;

	const { entries: posts, cacheHint } = await getEmDashCollection("posts", {
		orderBy: { published_at: "desc" },
		limit,
		...(category && { where: { category } }),
	});
	if (cache?.enabled) cache.set(cacheHint);

	const items = posts
		.map((post) => {
			if (!post.data.publishedAt) return null;
			const postUrl = new URL(`/posts/${post.id}`, site).href;
			return `    <item>
      <title>${escapeXml(post.data.title || "Untitled")}</title>
      <link>${postUrl}</link>
      <guid isPermaLink="true">${postUrl}</guid>
      <pubDate>${post.data.publishedAt.toUTCString()}</pubDate>
      <description>${escapeXml(post.data.excerpt || "")}</description>
    </item>`;
		})
		.filter(Boolean)
		.join("\n");

	const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <description>${escapeXml(description)}</description>
    <link>${new URL(pagePath, site).href}</link>
    <atom:link href="${new URL(selfPath, site).href}" rel="self" type="application/rss+xml"/>
    <language>${getSiteLocale() ?? "en-us"}</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;

	return new Response(rss, {
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=3600",
		},
	});
}

const XML_ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&apos;",
};

function escapeXml(str: string): string {
	return str.replace(/[&<>"']/g, (c) => XML_ESCAPES[c] ?? c);
}

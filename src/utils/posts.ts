import { getEmDashCollection, getTermsForEntries } from "emdash";

type PostsResult = Awaited<ReturnType<typeof getEmDashCollection<"posts">>>;
export type PostEntry = PostsResult["entries"][number];

export interface TermRef {
	slug: string;
	label: string;
}

export interface PostListing {
	post: PostEntry;
	section: TermRef | null;
	tags: TermRef[];
}

/** Posts on one page of an archive (/posts, a section, a tag). */
export const POSTS_PER_PAGE = 24;

export interface PostPage {
	listings: PostListing[];
	/** More posts follow this page */
	hasMore: boolean;
}

/**
 * One page of published posts, newest first, with each post's section and
 * tags. `where` narrows it to a section, a tag, or both.
 */
export async function listPosts(
	where?: { category?: string; tag?: string },
	cache?: { set(hint: unknown): void; enabled?: boolean },
	limit = POSTS_PER_PAGE,
	page = 1,
): Promise<PostPage> {
	const { entries, hasMore, cacheHint } = await getEmDashCollection("posts", {
		orderBy: { published_at: "desc" },
		limit,
		...(page > 1 && { offset: (page - 1) * limit }),
		...(where && { where }),
	});
	if (cache?.enabled) cache.set(cacheHint);

	const ids = entries.map((p) => p.data.id);
	const [sections, tags] = await Promise.all([
		getTermsForEntries("posts", ids, "category"),
		getTermsForEntries("posts", ids, "tag"),
	]);
	const ref = (t: { slug: string; label: string }): TermRef => ({ slug: t.slug, label: t.label });

	const listings = entries.map((post) => ({
		post,
		section: sections.get(post.data.id)?.[0] ? ref(sections.get(post.data.id)![0]) : null,
		tags: (tags.get(post.data.id) ?? []).map(ref),
	}));
	return { listings, hasMore: hasMore ?? false };
}

/**
 * The page asked for with `?page=`: 1 without it, null when it isn't a
 * whole number from 1 up (the caller answers 404).
 */
export function pageParam(url: URL): number | null {
	const raw = url.searchParams.get("page");
	if (raw === null) return 1;
	if (!/^[1-9]\d{0,4}$/.test(raw)) return null;
	return Number(raw);
}

/** `path` with `?page=n` added (left off for page 1), keeping other params. */
export function pageHref(path: string, page: number, params?: Record<string, string>): string {
	const query = new URLSearchParams(params);
	if (page > 1) query.set("page", String(page));
	const search = query.toString();
	return search ? `${path}?${search}` : path;
}

/** The most used tags in a list of posts, most frequent first. */
export function topTags(listings: PostListing[], limit = 5): TermRef[] {
	const counts = new Map<string, { term: TermRef; n: number }>();
	for (const { tags } of listings) {
		for (const tag of tags) {
			const entry = counts.get(tag.slug) ?? { term: tag, n: 0 };
			entry.n++;
			counts.set(tag.slug, entry);
		}
	}
	return [...counts.values()]
		.sort((a, b) => b.n - a.n || a.term.slug.localeCompare(b.term.slug))
		.slice(0, limit)
		.map((c) => c.term);
}

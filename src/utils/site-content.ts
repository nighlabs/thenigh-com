import type { ImageValue } from "emdash";
import { getEmDashCollection, getEmDashEntry } from "emdash";
import { home, pageDefaults, site, type Mode } from "../theme.config";
import { formatDate } from "./locale";
import { recentPhotos, takenAt, type PhotoEntry } from "./photos";

/**
 * The site's photos and fixed words, from the admin where set:
 * - photos ticked "Use on site" in the Photos collection,
 * - the Home page entry,
 * - Pages entries for pages with their own layout (photos, posts, not-found),
 * falling back to src/theme.config.ts for words left empty. A spot with no
 * photo ticked for it has no photo.
 */

/** A photo from the media library. */
export type SitePhoto = { image: ImageValue; alt: string };

/** Values of the Photos "Use on site" field. */
export const SLOTS = {
	heroDark: "Home hero (dark)",
	heroLight: "Home hero (light)",
	bannerDark: "Post banner fallback (dark)",
	bannerLight: "Post banner fallback (light)",
	lostDark: "404 page (dark)",
	lostLight: "404 page (light)",
} as const;

export interface SiteContent {
	hero: {
		eyebrow: string;
		headline: string;
		intro: string;
		primary: { label: string; href: string };
		secondary: { label: string; href: string };
	} & Record<Mode, { photo: SitePhoto | null; ending: string; caption: string[] }>;
	crew: {
		kicker: string;
		title: string;
		paragraphs: string[];
		members: { name: string; role: string; photo: SitePhoto | null }[];
	};
	banner: Record<Mode, { photo: SitePhoto | null; caption: string }>;
	notFound: Record<Mode, { photo: SitePhoto | null; caption: string }>;
	latestTitle: string;
	photosKicker: string;
	photosTitle: string;
	footer: string;
}

interface HomePageData {
	hero_eyebrow?: string | null;
	hero_headline?: string | null;
	hero_ending_dark?: string | null;
	hero_ending_light?: string | null;
	hero_intro?: string | null;
	hero_primary_label?: string | null;
	hero_primary_link?: string | null;
	hero_secondary_label?: string | null;
	hero_secondary_link?: string | null;
	crew_kicker?: string | null;
	crew_title?: string | null;
	crew_intro?: string | null;
	crew?: { name?: string | null; role?: string | null; photo?: ImageValue | null }[] | null;
	latest_title?: string | null;
	photos_kicker?: string | null;
	photos_title?: string | null;
	footer_text?: string | null;
}

type Cache = { set(hint: unknown): void; enabled?: boolean };

const media = (photo: PhotoEntry): SitePhoto => {
	const image = photo.data.image as ImageValue;
	return { image, alt: image.alt || photo.data.title };
};

/** Trimmed text, or the fallback when empty. */
const pick = (value: string | null | undefined, fallback: string) => value?.trim() || fallback;

const updated = (p: PhotoEntry) =>
	(p.data.updatedAt ?? p.data.publishedAt ?? p.data.createdAt)?.getTime() ?? 0;

/** The most recently updated photo ticked for a slot. */
function photoFor(photos: PhotoEntry[], slot: string): PhotoEntry | undefined {
	return photos
		.filter((p) => ((p.data.use_on_site as string[] | null | undefined) ?? []).includes(slot))
		.sort((a, b) => updated(b) - updated(a))[0];
}

const titleAndPlace = (p: PhotoEntry) => [p.data.title, p.data.place].filter(Boolean).join(", ");
const monthYear = (d: Date) => formatDate(d, "long").replace(/\s\d{1,2},/, "");

// A missing entry falls back to the theme defaults. A failed query is not
// caught: an error page isn't cached, a page quietly rendered from the
// defaults would be.
async function loadText(cache?: Cache): Promise<HomePageData> {
	const { entries, cacheHint } = await getEmDashCollection("home_page", { limit: 1 });
	if (cache?.enabled) cache.set(cacheHint);
	return (entries[0]?.data ?? {}) as HomePageData;
}

async function load(astro: Astro): Promise<SiteContent> {
	const [photos, text] = await Promise.all([recentPhotos(astro.cache), getHomeText(astro)]);

	const heroMode = (mode: Mode, slot: string, ending: string | null | undefined) => {
		const photo = photoFor(photos, slot);
		return {
			photo: photo ? media(photo) : null,
			ending: pick(ending, home.hero[mode].ending),
			caption: photo
				? [titleAndPlace(photo), photo.data.caption].filter((l): l is string => !!l)
				: [],
		};
	};

	const bannerMode = (slot: string) => {
		const photo = photoFor(photos, slot);
		return photo
			? { photo: media(photo), caption: titleAndPlace(photo) }
			: { photo: null, caption: "" };
	};

	const lostMode = (slot: string) => {
		const photo = photoFor(photos, slot);
		if (!photo) return { photo: null, caption: "" };
		const date = takenAt(photo);
		const caption = [titleAndPlace(photo), date && monthYear(date), photo.data.caption]
			.filter(Boolean)
			.join(" · ");
		return { photo: media(photo), caption };
	};

	const members = (text.crew ?? [])
		.filter((m) => m.name?.trim())
		.map((m) => {
			const name = m.name!.trim();
			const photo: SitePhoto | null = m.photo?.id
				? { image: m.photo, alt: m.photo.alt || name }
				: null;
			return { name, role: m.role?.trim() ?? "", photo };
		});

	return {
		hero: {
			eyebrow: pick(text.hero_eyebrow, home.hero.eyebrow),
			headline: pick(text.hero_headline, home.hero.headline),
			intro: pick(text.hero_intro, home.hero.intro),
			primary: {
				label: pick(text.hero_primary_label, home.hero.primary.label),
				href: pick(text.hero_primary_link, home.hero.primary.href),
			},
			secondary: {
				label: pick(text.hero_secondary_label, home.hero.secondary.label),
				href: pick(text.hero_secondary_link, home.hero.secondary.href),
			},
			dark: heroMode("dark", SLOTS.heroDark, text.hero_ending_dark),
			light: heroMode("light", SLOTS.heroLight, text.hero_ending_light),
		},
		crew: {
			kicker: pick(text.crew_kicker, home.crew.kicker),
			title: pick(text.crew_title, home.crew.title),
			paragraphs: text.crew_intro?.trim()
				? text.crew_intro
						.split(/\n\s*\n/)
						.map((p) => p.trim())
						.filter(Boolean)
				: home.crew.paragraphs,
			members,
		},
		banner: {
			dark: bannerMode(SLOTS.bannerDark),
			light: bannerMode(SLOTS.bannerLight),
		},
		notFound: {
			dark: lostMode(SLOTS.lostDark),
			light: lostMode(SLOTS.lostLight),
		},
		latestTitle: pick(text.latest_title, home.latestTitle),
		photosKicker: pick(text.photos_kicker, home.photosKicker),
		photosTitle: pick(text.photos_title, home.photosTitle),
		footer: pick(text.footer_text, site.footer),
	};
}

// Loaded once per request, however many components ask.
type Astro = { locals: object; cache?: Cache };
const textPerRequest = new WeakMap<object, Promise<HomePageData>>();
const contentPerRequest = new WeakMap<object, Promise<SiteContent>>();

function getHomeText(astro: Astro): Promise<HomePageData> {
	let text = textPerRequest.get(astro.locals);
	if (!text) textPerRequest.set(astro.locals, (text = loadText(astro.cache)));
	return text;
}

export function getSiteContent(astro: Astro): Promise<SiteContent> {
	let content = contentPerRequest.get(astro.locals);
	if (!content) contentPerRequest.set(astro.locals, (content = load(astro)));
	return content;
}

/** Just the footer line: every page needs it, and it doesn't need the photos. */
export async function getFooterText(astro: Astro): Promise<string> {
	return pick((await getHomeText(astro)).footer_text, site.footer);
}

/**
 * Title and intro for a page with its own layout, from its Pages entry
 * (edited like About), falling back to theme.config.ts.
 */
export async function getPageText(
	slug: keyof typeof pageDefaults,
	cache?: Cache,
): Promise<{ title: string; intro: string }> {
	const fallback = pageDefaults[slug];
	const { entry, cacheHint } = await getEmDashEntry("pages", slug);
	if (cache?.enabled) cache.set(cacheHint);
	const data = entry?.data as { title?: string | null; intro?: string | null } | undefined;
	return { title: pick(data?.title, fallback.title), intro: pick(data?.intro, fallback.intro) };
}

/** Pages entries that belong to another route, so /<slug> doesn't show them. */
export const RESERVED_PAGES: string[] = Object.keys(pageDefaults);

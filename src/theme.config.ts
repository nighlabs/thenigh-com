/**
 * thenigh.com theme defaults: what the site shows when the admin doesn't say
 * otherwise.
 *
 * The theme carries no photos and no personal words. Both come from the admin:
 * - Photos: tick "Use on site" on a photo in Photos (home hero, post banner
 *   fallback or 404 page, per mode). Without one, that spot has no photo.
 * - Words: the Home page entry (hero, crew, section headings, footer line),
 *   and the Pages entries "photos", "posts" and "not-found" (title and intro).
 * A blank value below is simply not shown.
 */

export type Mode = "dark" | "light";

// ---- Home page ----------------------------------------------------------------
export const home = {
	hero: {
		eyebrow: "",
		/** First line of the headline (blank: the site title); each mode adds its own ending */
		headline: "",
		intro: "",
		/** A button with no label is not shown */
		primary: { label: "", href: "#latest" },
		secondary: { label: "", href: "#photos" },
		dark: { ending: "" },
		light: { ending: "" },
	},

	latestTitle: "Latest posts",
	photosKicker: "",
	photosTitle: "Photos",

	/** With no title and no members, the crew section is not shown. */
	crew: {
		kicker: "",
		title: "",
		paragraphs: [] as string[],
	},
};

// ---- Page headers ----------------------------------------------------------------
/** Title and intro for pages that have their own layout, by Pages slug. */
export const pageDefaults = {
	photos: { title: "Photos", intro: "" },
	posts: { title: "All posts", intro: "" },
	"not-found": { title: "Page not found", intro: "" },
};

// ---- Sections ----------------------------------------------------------------
/**
 * The three paths, in nav order. Names and descriptions come from the admin;
 * the labels here are only fallbacks. `icon` picks the home page card icon.
 */
export const sections = [
	{ slug: "projects", label: "Tech projects", icon: "terminal" },
	{ slug: "electronics", label: "Home electronics", icon: "chip" },
	{ slug: "open-source", label: "Open source", icon: "branch" },
] as const;

// ---- Footer, prompt and links -------------------------------------------------------
export const site = {
	/** Blank: the footer shows the site title */
	footer: "",
	/** The user@host shown in the terminal prompt on page headers */
	prompt: "adventures@thenigh",
};

export const links = {
	github: "https://github.com/nighlabs",
	rss: "/rss.xml",
};

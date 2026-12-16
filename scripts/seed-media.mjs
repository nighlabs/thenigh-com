#!/usr/bin/env node
/**
 * Loads private sample content into a LOCAL dev instance: uploads photos,
 * creates the `photos` entries, gives one sample post its banner, fills in
 * the Home page entry (words and crew) and the About and other Pages text.
 *
 * The content itself is not in the repository. It is read from
 * `../design/private/sample-content.json` (or the file named by
 * SAMPLE_CONTENT), and the photos from `../design/mockups/img` (or the folder
 * named by SAMPLE_PHOTOS). Both live in the design folder, which is not
 * committed. Without them the site runs on the blank theme defaults.
 *
 * Why a script: seed.json can't carry local images on the Cloudflare
 * adapter. Dev runs in workerd, which can't read files from the host, so
 * `$media.file` fails. This drives the EmDash CLI against the running
 * dev server instead.
 *
 * Usage (dev server running, seed already applied):
 *   node scripts/seed-media.mjs [http://localhost:4321]
 *
 * Only for local development: it signs in through the dev-bypass endpoint,
 * which exists only in dev. For production, enter content in the admin.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const base = process.argv[2] ?? "http://localhost:4321";
const host = new URL(base).hostname;
if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
	console.error(`Refusing to run against ${base}: this script is for local dev only.`);
	process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const design = join(root, "..", "design");
const contentFile = resolve(process.env.SAMPLE_CONTENT ?? join(design, "private", "sample-content.json"));
const mediaDir = resolve(process.env.SAMPLE_PHOTOS ?? join(design, "mockups", "img"));
for (const [path, what] of [[contentFile, "sample content file"], [mediaDir, "sample photos folder"]]) {
	if (!existsSync(path)) {
		console.error(
			`No ${what} at ${path}.\n` +
				"Sample content is kept outside the repository. Set SAMPLE_CONTENT and SAMPLE_PHOTOS,\n" +
				"or skip this step and enter content in the admin.",
		);
		process.exit(1);
	}
}

/**
 * photos:     [{ slug, title, file, alt, place?, caption?, taken?, featured?, use?, focal? }]
 * bannerPost: { slug, file, caption }   a sample post that gets its own banner
 * home:       Home page entry fields (hero_*, crew_*, latest_title, ...)
 * crew:       [{ name, role, file, alt, focal? }]
 * about:      { content }               Portable Text for the About page
 * pages:      { <slug>: { title, intro } }   photos, posts, not-found
 */
const sample = JSON.parse(readFileSync(contentFile, "utf8"));
const PHOTOS = sample.photos ?? [];
const BANNER_POST = sample.bannerPost;

// ---- Sign in through the local dev bypass ---------------------------------

const res = await fetch(`${base}/_emdash/api/setup/dev-bypass?redirect=/`, { redirect: "manual" });
const cookie = res.headers
	.getSetCookie()
	.map((c) => c.split(";")[0])
	.join("; ");
if (!cookie.includes("astro-session=")) {
	console.error(`dev-bypass did not return a session (HTTP ${res.status}). Is the dev server running?`);
	process.exit(1);
}

function emdash(args) {
	const out = execFileSync("npx", ["emdash", ...args, "-u", base, "-H", `Cookie: ${cookie}`, "--json"], {
		cwd: root,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
	return JSON.parse(out);
}

// ---- Upload, then reference -------------------------------------------------

const uploaded = new Map();
function upload(file, alt) {
	if (!uploaded.has(file)) {
		const media = emdash(["media", "upload", join(mediaDir, file), "--alt", alt]);
		uploaded.set(file, media);
		console.log(`uploaded ${file}`);
	}
	return uploaded.get(file);
}

/** The image-field value for an uploaded media item. */
function imageValue(media, alt, focal) {
	const m = media.item ?? media;
	return {
		...(focal && { focalX: focal[0], focalY: focal[1] }),
		id: m.id,
		provider: "local",
		alt,
		filename: m.filename,
		mimeType: m.mimeType,
		width: m.width,
		height: m.height,
		...(m.blurhash && { blurhash: m.blurhash }),
		...(m.dominantColor && { dominantColor: m.dominantColor }),
		meta: { storageKey: m.storageKey },
	};
}

for (const photo of PHOTOS) {
	const media = upload(photo.file, photo.alt);
	const data = {
		title: photo.title,
		image: imageValue(media, photo.alt, photo.focal),
		featured: photo.featured ?? false,
		...(photo.place && { place: photo.place }),
		...(photo.caption && { caption: photo.caption }),
		...(photo.taken && { taken_at: photo.taken }),
		...(photo.use && { use_on_site: photo.use }),
	};
	emdash(["content", "create", "photos", "--slug", photo.slug, "--data", JSON.stringify(data)]);
	console.log(`created photo ${photo.slug}`);
}

if (BANNER_POST) {
	const media = upload(BANNER_POST.file, "");
	const current = emdash(["content", "get", "posts", BANNER_POST.slug]);
	emdash([
		"content", "update", "posts", BANNER_POST.slug,
		"--rev", String(revOf(current)),
		"--data", JSON.stringify({ banner: imageValue(media, ""), banner_caption: BANNER_POST.caption }),
	]);
	console.log(`set banner on ${BANNER_POST.slug}`);
}

// ---- Home page entry: words and crew ------------------------------------------

function revOf(entry) {
	return entry.rev ?? entry._rev ?? entry.item?.rev;
}

const crew = (sample.crew ?? []).map(({ file, alt, focal, ...member }) => ({
	...member,
	...(file && { photo: imageValue(upload(file, alt ?? ""), alt ?? "", focal) }),
}));
if (sample.home || crew.length > 0) {
	const homePage = emdash(["content", "get", "home_page", "home"]);
	emdash([
		"content", "update", "home_page", "home",
		"--rev", String(revOf(homePage)),
		"--data", JSON.stringify({ ...sample.home, ...(crew.length > 0 && { crew }) }),
	]);
	console.log("filled in the Home page entry");
}

// ---- Pages: About text, and titles/intros for photos, posts, not-found -----------

if (sample.about) {
	const about = emdash(["content", "get", "pages", "about"]);
	emdash(["content", "update", "pages", "about", "--rev", String(revOf(about)), "--data", JSON.stringify(sample.about)]);
	console.log("filled in the About page");
}
for (const [slug, data] of Object.entries(sample.pages ?? {})) {
	emdash(["content", "create", "pages", "--slug", slug, "--data", JSON.stringify(data)]);
	console.log(`created page ${slug}`);
}

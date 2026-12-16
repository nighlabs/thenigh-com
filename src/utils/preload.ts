import { getImage } from "astro:assets";
import type { ImageValue } from "emdash";
import { mediaKey } from "./media";

/**
 * The AVIF candidates of a full-width media library photo, for a
 * `<link rel="preload" imagesrcset>` in the head.
 *
 * It has to list exactly the URLs EmDash's `<Image>` puts in its first
 * `<source>` (same origin, sizes and options), or the browser downloads the
 * photo twice. EmDash doesn't expose that list, so this asks Astro for it the
 * same way EmDash does. If a preloaded photo ever shows up twice in the
 * network panel, the two have drifted apart: compare them and fix this, or
 * drop the preload.
 */
export async function photoPreload(
	image: ImageValue | null | undefined,
	origin: string,
): Promise<string | null> {
	const key = mediaKey(image);
	if (!key || !image?.width || !image.height) return null;
	const { srcSet } = await getImage({
		src: `${origin}/_emdash/api/media/file/${key}`,
		width: image.width,
		height: image.height,
		format: "avif",
		layout: "constrained",
		fit: "cover",
		position: "center",
	});
	return srcSet.attribute || null;
}

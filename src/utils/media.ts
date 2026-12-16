/**
 * Links to media library images.
 *
 * Pages never link to an upload's original file. Everything goes through the
 * /_image transform at a fixed size, so the public site needs nothing under
 * /_emdash/ and the file as uploaded (with whatever metadata the camera wrote
 * into it) is never the thing a visitor downloads.
 */
const MEDIA_FILE_PREFIX = "/_emdash/api/media/file/";

/** Storage key of an image field value, if it points at the media library. */
export function mediaKey(image: unknown): string | undefined {
	if (!image || typeof image !== "object") return undefined;
	const value = image as { id?: unknown; meta?: { storageKey?: unknown } };
	if (typeof value.meta?.storageKey === "string" && value.meta.storageKey) {
		return value.meta.storageKey;
	}
	return typeof value.id === "string" && value.id ? value.id : undefined;
}

/** Site-relative URL of a media library image, resized to `width`. */
export function sizedMediaUrl(key: string, width: number, format: "jpeg" | "webp" = "jpeg"): string {
	const href = MEDIA_FILE_PREFIX + key.split("/").map(encodeURIComponent).join("/");
	return `/_image?href=${encodeURIComponent(href)}&w=${width}&f=${format}`;
}

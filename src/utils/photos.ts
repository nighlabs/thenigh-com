import { getEmDashCollection } from "emdash";

type PhotosResult = Awaited<ReturnType<typeof getEmDashCollection<"photos">>>;
export type PhotoEntry = PhotosResult["entries"][number];

/** Photos on one page of the gallery. */
export const PHOTOS_PER_PAGE = 48;

type Cache = { set(hint: unknown): void; enabled?: boolean };

/**
 * One page of published photos: featured first, then by date taken, newest
 * first. Photos with no date come last, most recently added first.
 *
 * The featured-first order relies on `featured` never being empty (it is
 * required, default off, in seed.json): an empty value sorts below "off".
 */
export async function listPhotos(
	cache?: Cache,
	limit = PHOTOS_PER_PAGE,
	page = 1,
): Promise<{ photos: PhotoEntry[]; hasMore: boolean }> {
	const { entries, hasMore, cacheHint } = await getEmDashCollection("photos", {
		orderBy: { featured: "desc", taken_at: "desc" },
		limit,
		...(page > 1 && { offset: (page - 1) * limit }),
	});
	if (cache?.enabled) cache.set(cacheHint);
	return { photos: entries, hasMore: hasMore ?? false };
}

/**
 * The most recently published photos, for finding the ones ticked "Use on
 * site". That field holds several values, which a query can't filter on, so
 * they are picked out of this list.
 */
export async function recentPhotos(cache?: Cache, limit = 500): Promise<PhotoEntry[]> {
	const { entries, cacheHint } = await getEmDashCollection("photos", {
		orderBy: { published_at: "desc" },
		limit,
	});
	if (cache?.enabled) cache.set(cacheHint);
	return entries;
}

/** "Place · caption": place and short caption, whichever are set. */
export function photoMeta(photo: PhotoEntry): string {
	return [photo.data.place, photo.data.caption].filter(Boolean).join(" · ");
}

/** Date taken, if set (stored as a date or an ISO string). */
export function takenAt(photo: PhotoEntry): Date | null {
	const value = photo.data.taken_at as Date | string | null | undefined;
	if (!value) return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

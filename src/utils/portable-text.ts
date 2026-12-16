import type { PortableTextBlock } from "emdash";

type Span = { _type?: string; text?: string };

/** Plain text of a Portable Text block's spans. */
export function blockText(block: { children?: unknown }): string {
	if (!Array.isArray(block.children)) return "";
	return (block.children as Span[]).map((child) => child.text ?? "").join("");
}

/**
 * Anchor id for a heading. Used both by the h2 renderer and by the table of
 * contents so the two always agree, without client-side id patching.
 */
export function headingId(block: { children?: unknown; _key?: string }): string {
	const slug = blockText(block)
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return slug || `section-${block._key ?? "x"}`;
}

export interface TocItem {
	id: string;
	text: string;
}

/** The post's h2s, for "On this page". */
export function getToc(content: PortableTextBlock[] | null | undefined): TocItem[] {
	return (content ?? [])
		.filter(
			(block) => block._type === "block" && "style" in block && block.style === "h2",
		)
		.map((block) => {
			const textBlock = block as { children?: unknown; _key?: string };
			return { id: headingId(textBlock), text: blockText(textBlock) };
		})
		.filter((item) => item.text.trim().length > 0);
}

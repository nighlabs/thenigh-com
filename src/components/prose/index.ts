import ProseBlock from "./ProseBlock.astro";
import CodeBlock from "./CodeBlock.astro";
import Quote from "./Quote.astro";

/** Portable Text overrides for long-form text (posts and pages). */
export const proseComponents = {
	block: ProseBlock,
	type: { code: CodeBlock, blockquoteGroup: Quote },
};

/**
 * Minimal syntax highlighting for code blocks.
 *
 * The design defines exactly two syntax colours (keyword, string), plus
 * comments in the faint text colour, so this tokenizer marks only those.
 * It returns escaped HTML. Everything that isn't a token is escaped verbatim.
 */

const KEYWORDS = new Set(
	`import export default from as const let var function return if else for while do
	async await class new extends implements interface type enum public private protected
	readonly static get set yield try catch finally throw switch case break continue in of
	typeof instanceof void delete true false null undefined this super
	def lambda with pass raise elif not and or is None True False self global nonlocal
	fn pub use mut impl struct trait match mod crate where loop move ref
	package func go defer chan map range select fallthrough
	then fi done esac local echo export sudo`
		.split(/\s+/)
		.filter(Boolean),
);

const HASH_COMMENT_LANGS = new Set([
	"sh", "bash", "shell", "zsh", "console", "py", "python", "yaml", "yml",
	"toml", "ruby", "rb", "dockerfile", "conf", "ini", "make", "makefile", "nix",
]);

const ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
};

export function escapeHtml(text: string): string {
	return text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
}

function wrap(cls: string, text: string): string {
	return `<span class="${cls}">${escapeHtml(text)}</span>`;
}

export function highlight(code: string, language?: string): string {
	const lang = (language ?? "").toLowerCase();
	if (lang === "text" || lang === "plaintext" || lang === "txt") return escapeHtml(code);

	const hashComments = HASH_COMMENT_LANGS.has(lang);
	// A comment marker only counts at the start of a line or after a space,
	// so `$#`, `${#list}` and the `//` in an unquoted URL stay plain code.
	const comment = hashComments
		? String.raw`(?<![^\s])#[^\n]*`
		: String.raw`(?<![^\s;{}()])\/\/[^\n]*|\/\*[\s\S]*?\*\/`;
	const pattern = new RegExp(
		[
			`(${comment})`,
			String.raw`("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\`(?:\\.|[^\`\\])*\`)`,
			String.raw`([A-Za-z_$][\w$]*)`,
		].join("|"),
		"g",
	);

	let out = "";
	let last = 0;
	for (const match of code.matchAll(pattern)) {
		const [text, commentText, stringText, word] = match;
		const index = match.index ?? 0;
		out += escapeHtml(code.slice(last, index));
		if (commentText) out += wrap("tok-c", text);
		else if (stringText) out += wrap("tok-s", text);
		else if (word && KEYWORDS.has(word)) out += wrap("tok-k", text);
		else out += escapeHtml(text);
		last = index + text.length;
	}
	return out + escapeHtml(code.slice(last));
}

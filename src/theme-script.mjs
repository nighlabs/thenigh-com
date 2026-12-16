/**
 * Sets the theme before first paint: a stored choice wins, otherwise follow
 * the OS. A stored choice is also written to the color-scheme <meta> above
 * it, so the browser's own surfaces (canvas, scrollbars) match from the start. The class mirrors it for EmDash's dark-variant images, which key
 * off :root.dark / :root.light.
 *
 * It has to run inline in the <head> (Base.astro), and Astro only lists
 * scripts it bundles in the Content-Security-Policy, so astro.config.mjs
 * adds this one's hash. That is why it is a string in its own module: both
 * read exactly the same text.
 */
export const THEME_SCRIPT = `(function () {
	var stored = null;
	try {
		stored = localStorage.getItem("theme");
	} catch (e) {}
	if (stored !== "dark" && stored !== "light") stored = null;
	var theme = stored || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
	var root = document.documentElement;
	root.dataset.theme = theme;
	root.classList.add(theme);
	var meta = document.querySelector('meta[name="color-scheme"]');
	if (meta && stored) meta.content = stored;
})();`;

/**
 * The site's Content-Security-Policy, shared by astro.config.mjs (which
 * builds the policy for public pages) and src/middleware.ts (which relaxes
 * it for a signed-in editor).
 *
 * A public page may load its own scripts, styles, fonts and images, images
 * and embedded frames over https, and nothing else.
 */

/**
 * Where scripts may come from. To allow analytics or an embed that loads a
 * script from another site, add its origin here, e.g. "https://example.com".
 */
export const scriptSources = ["'self'"];

/** Everything except scripts and styles. */
export const directives = [
	"default-src 'self'",
	"img-src 'self' data: blob: https:",
	"font-src 'self' data:",
	"connect-src 'self'",
	"frame-src https:",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'self'",
];

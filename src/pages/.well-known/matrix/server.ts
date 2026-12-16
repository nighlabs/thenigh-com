/**
 * Matrix server discovery: tells other homeservers that federation for
 * thenigh.com is handled by matrix.thenigh.com.
 * https://spec.matrix.org/latest/server-server-api/#well-known-uri
 */
import type { APIRoute } from "astro";

export const prerender = false;

const MATRIX_SERVER = "matrix.thenigh.com:443";

export const GET: APIRoute = () =>
	new Response(JSON.stringify({ "m.server": MATRIX_SERVER }), {
		headers: {
			"Content-Type": "application/json",
			"Access-Control-Allow-Origin": "*",
			"Cache-Control": "public, max-age=3600",
		},
	});

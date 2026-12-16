import handler, {
	createScheduledHandler,
	EmDashRoom,
	EmDashRoomSite,
	PluginBridge,
} from "@emdash-cms/cloudflare/worker";

export { EmDashRoom, EmDashRoomSite, PluginBridge };

/**
 * EmDash's Worker entry, plus one thing: its Server-Timing header (query
 * counts and timings) is left off production responses. EmDash adds that
 * header after the site's middleware has run, so it can only be removed
 * here. Everything else about response headers is in src/middleware.ts.
 */
export default {
	...handler,
	async fetch(request, env, ctx) {
		const response = await handler.fetch(request, env, ctx);
		// A WebSocket upgrade (co-editing) has to go back exactly as it came.
		if (
			import.meta.env.DEV ||
			response.status === 101 ||
			response.webSocket ||
			!response.headers.has("Server-Timing")
		) {
			return response;
		}
		const headers = new Headers(response.headers);
		headers.delete("Server-Timing");
		return new Response(response.body, {
			status: response.status,
			statusText: response.statusText,
			headers,
		});
	},
	scheduled: createScheduledHandler(),
} satisfies ExportedHandler;

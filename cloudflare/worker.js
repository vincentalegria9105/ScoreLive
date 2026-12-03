// ScoreLive PitchAPI proxy — deploy this file as the Cloudflare Worker.
const API_ORIGIN = "https://api.pitchapi.dev";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type",
  "Access-Control-Max-Age": "86400"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (request.method !== "GET") {
      return Response.json({ error: { message: "Method not allowed" } }, {
        status: 405, headers: CORS
      });
    }
    if (!env.PITCHAPI_KEY) {
      return Response.json({ error: { message: "PITCHAPI_KEY secret is not configured" } }, {
        status: 503, headers: CORS
      });
    }
    // Allow only the documented read-only v1 resources. Reject arbitrary proxy URLs.
    const allowed = /^\/v1\/(date\/\d{4}-\d{2}-\d{2}|matches\/[A-Za-z0-9_-]+(?:\/(?:live|lineups|stats|events|momentum|h2h|shots|players|advanced|heatmaps))?|leagues(?:\/[A-Za-z0-9_-]+(?:\/matches)?)?)$/;
    if (!allowed.test(url.pathname)) {
      return Response.json({ error: { message: "Endpoint not allowed" } }, {
        status: 404, headers: CORS
      });
    }
    const target = new URL(url.pathname + url.search, API_ORIGIN);
    try {
      const upstream = await fetch(target.toString(), {
        method: "GET",
        headers: {
          "X-API-KEY": env.PITCHAPI_KEY,
          "Accept": "application/json"
        }
      });
      const headers = new Headers(CORS);
      headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json");
      headers.set("Cache-Control", "no-store");
      return new Response(upstream.body, { status: upstream.status, headers });
    } catch {
      return Response.json({ error: { message: "PitchAPI upstream unavailable" } }, {
        status: 502, headers: CORS
      });
    }
  }
};

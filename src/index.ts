import { handleAuth, handleCallback } from "./auth.js";
import { handleMcp } from "./mcp-server.js";
import { Env } from "./types.js";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const { method } = request;

    if (pathname === "/auth" && method === "GET") {
      return handleAuth(env);
    }

    if (pathname === "/callback" && method === "GET") {
      return handleCallback(request, env);
    }

    if (
      pathname === "/mcp" &&
      (method === "POST" || method === "GET" || method === "DELETE")
    ) {
      return handleMcp(request, env);
    }

    if (pathname === "/" && method === "GET") {
      return new Response(
        JSON.stringify({
          name: "strava-mcp",
          status: "running",
          endpoints: { auth: "/auth", mcp: "/mcp" },
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response("Not Found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;

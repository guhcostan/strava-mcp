import { Env, StravaTokenResponse, StoredToken } from "./types.js";
import { storeToken } from "./token-store.js";

export function handleAuth(env: Env): Response {
  const url = new URL("https://www.strava.com/oauth/authorize");
  url.searchParams.set("client_id", env.STRAVA_CLIENT_ID);
  url.searchParams.set("redirect_uri", `${env.WORKER_URL}/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "read,activity:read_all");

  return Response.redirect(url.toString(), 302);
}

export async function handleCallback(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const error = url.searchParams.get("error");

  if (error) {
    return new Response(
      htmlPage(
        "Authorization Required",
        "<p>You need to authorize access to your Strava account to use this integration.</p>" +
          `<p><a href="/auth">Try again</a></p>`
      ),
      { status: 200, headers: { "Content-Type": "text/html" } }
    );
  }

  const code = url.searchParams.get("code");

  if (!code) {
    return new Response("Missing authorization code", { status: 400 });
  }

  const tokenResponse = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.STRAVA_CLIENT_ID,
      client_secret: env.STRAVA_CLIENT_SECRET,
      code,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenResponse.ok) {
    const body = await tokenResponse.text();
    return new Response(`Strava token exchange failed: ${body}`, {
      status: 500,
    });
  }

  const data: StravaTokenResponse =
    (await tokenResponse.json()) as StravaTokenResponse;

  const stored: StoredToken = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at,
    athlete_id: data.athlete.id,
    athlete_name: `${data.athlete.firstname} ${data.athlete.lastname}`,
  };

  await storeToken(env, stored);

  return new Response(
    htmlPage(
      "Connected!",
      `<p>Welcome, ${data.athlete.firstname}. You can now use Strava tools in Claude.</p>`
    ),
    { status: 200, headers: { "Content-Type": "text/html" } }
  );
}

function htmlPage(title: string, body: string): string {
  return `<!DOCTYPE html>
<html><head><title>${title}</title></head>
<body><h1>${title}</h1>${body}</body></html>`;
}

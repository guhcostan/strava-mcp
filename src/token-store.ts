import { Env, StoredToken, StravaTokenResponse } from "./types.js";

const KV_KEY = "athlete:default";
const REFRESH_BUFFER_SECONDS = 300;

export async function getValidToken(env: Env): Promise<string> {
  const raw = await env.STRAVA_TOKENS.get(KV_KEY);

  if (!raw) {
    throw new Error(
      "Not authenticated. Visit /auth to connect your Strava account."
    );
  }

  const token: StoredToken = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);

  if (token.expires_at < now + REFRESH_BUFFER_SECONDS) {
    const refreshed = await refreshToken(env, token.refresh_token);
    const updated: StoredToken = {
      access_token: refreshed.access_token,
      refresh_token: refreshed.refresh_token,
      expires_at: refreshed.expires_at,
      athlete_id: token.athlete_id,
      athlete_name: token.athlete_name,
    };
    await storeToken(env, updated);
    return updated.access_token;
  }

  return token.access_token;
}

export async function storeToken(env: Env, token: StoredToken): Promise<void> {
  await env.STRAVA_TOKENS.put(KV_KEY, JSON.stringify(token));
}

async function refreshToken(
  env: Env,
  refreshTokenValue: string
): Promise<StravaTokenResponse> {
  const response = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.STRAVA_CLIENT_ID,
      client_secret: env.STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: refreshTokenValue,
    }),
  });

  if (!response.ok) {
    throw new Error(`Strava token refresh failed: ${response.status}`);
  }

  return response.json() as Promise<StravaTokenResponse>;
}

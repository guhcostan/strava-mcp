# strava-mcp

A remote Strava [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server deployed on **Cloudflare Workers**. It exposes your Strava athlete profile, recent workouts, detailed activity splits, long-term training totals, and raw sensor streams over Streamable HTTP so Claude Desktop, Claude Mobile, or other MCP clients can analyze your training data.

---

## Features

- **Stateless Streamable HTTP MCP transport** (`/mcp`) powered by `@modelcontextprotocol/sdk` (`WebStandardStreamableHTTPServerTransport`)
- **Strava OAuth 2.0 flow** (`/auth` and `/callback`) requesting `read,activity:read_all` scope
- **Automatic token refresh** stored in Cloudflare KV (`STRAVA_TOKENS` under `athlete:default`) with a 300-second pre-expiry buffer
- **Five training analysis tools** covering athlete profile, recent activities with pace/HR metrics, activity details, multi-period stats, and raw sensor streams

---

## Architecture & Key Modules

```text
src/
├── index.ts        # Cloudflare Worker fetch handler & HTTP router (/, /auth, /callback, /mcp)
├── auth.ts         # Strava OAuth redirect (/auth) and token exchange (/callback)
├── mcp-server.ts   # McpServer definition, 5 MCP tool handlers, Streamable HTTP transport
├── strava-api.ts   # Typed Strava API v3 HTTP client (https://www.strava.com/api/v3)
├── token-store.ts  # Cloudflare KV persistence and automatic OAuth token refresh
└── types.ts        # Env, StoredToken, and StravaTokenResponse TypeScript interfaces
```

---

## HTTP Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Health/status JSON (`{ "name": "strava-mcp", "status": "running", "endpoints": { "auth": "/auth", "mcp": "/mcp" } }`) |
| `GET` | `/auth` | Redirects (`302`) to Strava OAuth authorization (`scope=read,activity:read_all`) |
| `GET` | `/callback` | Exchanges the Strava `code` for access/refresh tokens and saves them in `STRAVA_TOKENS` KV |
| `POST`, `GET`, `DELETE` | `/mcp` | Streamable HTTP MCP endpoint (`enableJsonResponse: true`) |

---

## MCP Tools

| Tool | Parameters | Description |
| --- | --- | --- |
| `get_athlete` | None | Fetches `/athlete` profile (name, FTP, weight, max heart rate, etc.). |
| `get_recent_activities` | `days_back?: number` (default: `30`) | Fetches up to `100` activities since `days_back` days ago and returns `id`, `type`, `name`, `start_date`, `distance_km`, `duration_minutes`, `avg_pace_min_km`, `average_heartrate`, `max_heartrate`, `suffer_score`, and `kudos_count`. |
| `get_activity_detail` | `activity_id: number` (required) | Fetches `/activities/{activity_id}` with full details including splits, laps, best efforts, and gear. |
| `get_athlete_stats` | None | Fetches `/athletes/{athlete_id}/stats` (weekly, month/recent, YTD, and all-time totals) and adds `distance_km` and `moving_time_hours` fields. |
| `get_activity_streams` | `activity_id: number` (required) | Fetches `/activities/{activity_id}/streams` (`heartrate`, `velocity_smooth`, `cadence`, `watts`, `altitude` keyed by type). Returns a helpful note for manual activities without sensor/GPS streams. |

---

## Prerequisites

- **Node.js 18+** and `npm`
- A **Cloudflare** account (free tier supports Workers + KV)
- A **Strava** account with a registered API application at [strava.com/settings/api](https://www.strava.com/settings/api)

---

## Configuration & Environment

Configuration lives in `wrangler.toml` and Cloudflare Worker secrets (or `.dev.vars` locally):

| Binding / Variable | Type | Purpose |
| --- | --- | --- |
| `STRAVA_TOKENS` | KV Namespace | Stores the `StoredToken` JSON object under key `athlete:default` |
| `WORKER_URL` | Var (`wrangler.toml`) | Public base URL of the worker (used to build `${WORKER_URL}/callback`) |
| `STRAVA_CLIENT_ID` | Secret (or `.dev.vars`) | Strava API application Client ID |
| `STRAVA_CLIENT_SECRET` | Secret (or `.dev.vars`) | Strava API application Client Secret |

> **Important:** Keep `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET` out of version control. In `wrangler.toml` they default to empty strings and should be uploaded via `wrangler secret put` in production or placed in `.dev.vars` (which is gitignored) for local development.

---

## Local Development

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Create `.dev.vars` in the project root** for local secrets and callback override:

   ```dotenv
   WORKER_URL=http://localhost:8787
   STRAVA_CLIENT_ID=your_strava_client_id
   STRAVA_CLIENT_SECRET=your_strava_client_secret
   ```

   *(Ensure your Strava API application's **Authorization Callback Domain** includes `localhost` while testing locally.)*

3. **Type-check / build:**

   ```bash
   npm run build
   ```

4. **Start the local Worker dev server:**

   ```bash
   npm run dev
   ```

   Then visit `http://localhost:8787/auth` in your browser to complete the OAuth handshake against Wrangler's local KV store.

---

## Deployment (Cloudflare Workers)

See [setup.md](./setup.md) for the complete walkthrough. Summary:

1. Create the KV namespace and copy the returned ID into `wrangler.toml` (`id` and `preview_id` under `[[kv_namespaces]]`):

   ```bash
   npx wrangler kv namespace create STRAVA_TOKENS
   ```

2. Set `WORKER_URL` in `wrangler.toml` to your worker URL (`https://strava-mcp.<your-subdomain>.workers.dev`).

3. Upload your Strava API secrets:

   ```bash
   npx wrangler secret put STRAVA_CLIENT_ID
   npx wrangler secret put STRAVA_CLIENT_SECRET
   ```

4. Deploy:

   ```bash
   npm run deploy
   ```

5. In [strava.com/settings/api](https://www.strava.com/settings/api), set **Authorization Callback Domain** to `strava-mcp.<your-subdomain>.workers.dev` (without `https://`).

6. Visit `https://strava-mcp.<your-subdomain>.workers.dev/auth` once in your browser to authorize and populate `STRAVA_TOKENS` in KV.

---

## Connecting Claude

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) and restart Claude Desktop:

```json
{
  "mcpServers": {
    "strava": {
      "type": "streamable-http",
      "url": "https://strava-mcp.<your-subdomain>.workers.dev/mcp"
    }
  }
}
```

### Claude Mobile

Add `https://strava-mcp.<your-subdomain>.workers.dev/mcp` under **Settings → Integrations** in the Claude mobile app.

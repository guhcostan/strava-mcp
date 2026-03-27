# Setup Guide

## Prerequisites

- Node.js 18+
- A Cloudflare account (free tier works)
- A Strava account

## Step-by-step

### 1. Create a Strava API Application

1. Go to [https://www.strava.com/settings/api](https://www.strava.com/settings/api)
2. Fill in the application details:
   - **Application Name**: Claude Strava MCP
   - **Category**: Other
   - **Website**: your worker URL (you can update this later)
   - **Authorization Callback Domain**: `strava-mcp.<your-subdomain>.workers.dev`
3. Note your **Client ID** and **Client Secret**

### 2. Set Up Cloudflare KV

Create the KV namespace for storing tokens:

```bash
npx wrangler kv namespace create STRAVA_TOKENS
```

This outputs a namespace ID. Copy it.

### 3. Update `wrangler.toml`

Replace the placeholder values:

- Set `id` and `preview_id` under `[[kv_namespaces]]` to the namespace ID from step 2
- Set `WORKER_URL` to `https://strava-mcp.<your-subdomain>.workers.dev`

### 4. Set Secrets

Store your Strava credentials as Cloudflare secrets (not in wrangler.toml):

```bash
npx wrangler secret put STRAVA_CLIENT_ID
npx wrangler secret put STRAVA_CLIENT_SECRET
```

Enter each value when prompted.

### 5. Deploy

```bash
npm run deploy
```

### 6. Update Strava Callback Domain

Go back to [https://www.strava.com/settings/api](https://www.strava.com/settings/api) and set the **Authorization Callback Domain** to your actual worker domain (without `https://` prefix):

```
strava-mcp.<your-subdomain>.workers.dev
```

### 7. Authenticate

Open your browser and visit:

```
https://strava-mcp.<your-subdomain>.workers.dev/auth
```

This redirects you to Strava to authorize the app. After approval, you are redirected back and the tokens are stored in KV.

### 8. Configure Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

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

Restart Claude Desktop.

### 9. Test

Ask Claude:

> "What were my last 5 workouts?"

Claude should use the Strava MCP tools to fetch and display your recent activities.

## Troubleshooting

- **"Not authenticated" error**: Visit `/auth` again to re-authorize
- **Token refresh failures**: Check that your Client ID and Client Secret are correct in Cloudflare secrets
- **404 on /mcp**: Make sure you deployed the latest version with `npm run deploy`

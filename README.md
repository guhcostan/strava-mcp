# strava-mcp

A Strava MCP server for Claude, deployed on Cloudflare Workers. Gives Claude access to your Strava training data to generate personalized training plans.

## Setup

See [setup.md](./setup.md) for complete step-by-step instructions.

## Tools

- `get_athlete` -- Your athlete profile
- `get_recent_activities` -- Recent activities with pace, HR, and effort data
- `get_activity_detail` -- Full details of a specific activity
- `get_athlete_stats` -- Weekly/monthly/yearly totals
- `get_activity_streams` -- Raw HR, pace, cadence, and power streams

## Claude Desktop Config

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "strava": {
      "type": "streamable-http",
      "url": "https://<your-worker>.workers.dev/mcp"
    }
  }
}
```

## Claude Mobile

Add the MCP server URL in Claude app settings under "Integrations".

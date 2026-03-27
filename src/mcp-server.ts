import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { Env, StoredToken } from "./types.js";
import { getValidToken } from "./token-store.js";
import {
  getAthlete,
  getRecentActivities,
  getActivityDetail,
  getAthleteStats,
  getActivityStreams,
} from "./strava-api.js";

function createServer(env: Env): McpServer {
  const server = new McpServer({
    name: "strava-mcp",
    version: "1.0.0",
  });

  server.tool("get_athlete", "Get your Strava athlete profile including name, FTP, weight, and max heart rate", async () => {
    try {
      const token = await getValidToken(env);
      const athlete = await getAthlete(token);
      return { content: [{ type: "text", text: JSON.stringify(athlete, null, 2) }] };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `Error: ${message}` }] };
    }
  });

  server.tool(
    "get_recent_activities",
    "Get your recent Strava activities. Returns type, date, distance, duration, pace, heart rate, and effort data.",
    { days_back: z.number().optional() },
    async ({ days_back }) => {
      try {
        const token = await getValidToken(env);
        const daysBack = days_back ?? 30;
        const after = Math.floor((Date.now() - daysBack * 86400000) / 1000);
        const activities = await getRecentActivities(token, after);
        const mapped = (activities as Record<string, unknown>[]).map((a) => ({
          id: a.id,
          type: a.type,
          name: a.name,
          start_date: a.start_date,
          distance_km: ((a.distance as number) / 1000).toFixed(2),
          duration_minutes: Math.round((a.moving_time as number) / 60),
          avg_pace_min_km:
            (a.moving_time as number) > 0 && (a.distance as number) > 0
              ? (((a.moving_time as number) / 60) / ((a.distance as number) / 1000)).toFixed(2)
              : null,
          average_heartrate: a.average_heartrate,
          max_heartrate: a.max_heartrate,
          suffer_score: a.suffer_score,
          kudos_count: a.kudos_count,
        }));
        return { content: [{ type: "text", text: JSON.stringify(mapped, null, 2) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: `Error: ${message}` }] };
      }
    }
  );

  server.tool(
    "get_activity_detail",
    "Get full details of a specific Strava activity including splits, laps, best efforts, and gear",
    { activity_id: z.number() },
    async ({ activity_id }) => {
      try {
        const token = await getValidToken(env);
        const detail = await getActivityDetail(token, activity_id);
        return { content: [{ type: "text", text: JSON.stringify(detail, null, 2) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: `Error: ${message}` }] };
      }
    }
  );

  server.tool("get_athlete_stats", "Get your Strava training totals: weekly, monthly, year-to-date, and all-time stats for runs and rides", async () => {
    try {
      const token = await getValidToken(env);
      const stored = (await env.STRAVA_TOKENS.get("athlete:default", "json")) as StoredToken;
      const stats = (await getAthleteStats(token, stored.athlete_id)) as Record<string, unknown>;

      const mapTotals = (totals: Record<string, unknown>) => ({
        ...totals,
        distance_km: totals.distance ? ((totals.distance as number) / 1000).toFixed(2) : 0,
        moving_time_hours: totals.moving_time ? ((totals.moving_time as number) / 3600).toFixed(1) : 0,
      });

      const mappedStats: Record<string, unknown> = {};
      for (const key of Object.keys(stats)) {
        const val = stats[key];
        if (val && typeof val === "object" && "distance" in (val as Record<string, unknown>)) {
          mappedStats[key] = mapTotals(val as Record<string, unknown>);
        } else {
          mappedStats[key] = val;
        }
      }

      return { content: [{ type: "text", text: JSON.stringify(mappedStats, null, 2) }] };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `Error: ${message}` }] };
    }
  });

  server.tool(
    "get_activity_streams",
    "Get raw data streams for a specific activity: heart rate, pace, cadence, power, and altitude",
    { activity_id: z.number() },
    async ({ activity_id }) => {
      try {
        const token = await getValidToken(env);
        const streams = await getActivityStreams(token, activity_id);

        if (!streams || (typeof streams === "object" && Object.keys(streams as object).length === 0)) {
          return {
            content: [{
              type: "text",
              text: JSON.stringify({
                note: "No streams available for this activity (manual entries have no GPS/sensor data)",
                streams: {},
              }, null, 2),
            }],
          };
        }

        return { content: [{ type: "text", text: JSON.stringify(streams, null, 2) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: `Error: ${message}` }] };
      }
    }
  );

  return server;
}

export async function handleMcp(request: Request, env: Env): Promise<Response> {
  const server = createServer(env);

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);

  return transport.handleRequest(request);
}

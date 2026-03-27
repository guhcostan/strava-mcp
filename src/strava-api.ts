const BASE_URL = "https://www.strava.com/api/v3";

async function stravaFetch(token: string, path: string): Promise<Response> {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Strava API error ${response.status}: ${body}`);
  }

  return response;
}

export async function getAthlete(token: string): Promise<unknown> {
  const response = await stravaFetch(token, "/athlete");
  return response.json();
}

export async function getRecentActivities(
  token: string,
  after?: number,
  perPage?: number
): Promise<unknown[]> {
  const params = new URLSearchParams();
  if (after !== undefined) {
    params.set("after", String(after));
  }
  params.set("per_page", String(perPage ?? 100));

  const query = params.toString();
  const response = await stravaFetch(token, `/athlete/activities?${query}`);
  return response.json() as Promise<unknown[]>;
}

export async function getActivityDetail(
  token: string,
  activityId: number
): Promise<unknown> {
  const response = await stravaFetch(token, `/activities/${activityId}`);
  return response.json();
}

export async function getAthleteStats(
  token: string,
  athleteId: number
): Promise<unknown> {
  const response = await stravaFetch(token, `/athletes/${athleteId}/stats`);
  return response.json();
}

export async function getActivityStreams(
  token: string,
  activityId: number
): Promise<unknown> {
  const response = await stravaFetch(
    token,
    `/activities/${activityId}/streams?keys=heartrate,velocity_smooth,cadence,watts,altitude&key_by_type=true`
  );
  return response.json();
}

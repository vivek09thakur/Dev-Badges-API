import { API_TITLE, DEFAULT_PERLINE, DEFAULT_THEME, MAX_PERLINE, NOTICE_MAX_AGE, SVG_MAX_AGE, THEMES } from "./constants.js";
import { AchievementsHidden, fetchAchievements, validateUsername } from "./github.js";
import { InvalidId, UpstreamError } from "./http.js";
import { docsCsp, docsHtml, openapi } from "./openapi.js";
import { fetchProfile, validateProfileId } from "./profiles.js";
import { renderGrid, renderNotice } from "./svg.js";
import { fetchWeather } from "./weather.js";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Allow-Headers": "*" };
const NOSNIFF = { "X-Content-Type-Options": "nosniff" };

class HttpError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...CORS, ...NOSNIFF, ...headers } });

const svg = (content, maxAge = SVG_MAX_AGE) =>
  new Response(content, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": `public, max-age=${maxAge}`,
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      ...CORS,
      ...NOSNIFF,
    },
  });

const html = async (content) =>
  new Response(content, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": await docsCsp(), ...CORS, ...NOSNIFF },
  });

const intParam = (params, name, fallback, min, max) => {
  const raw = params.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(422, `${name} must be an integer between ${min} and ${max}`);
  return n;
};

const themeParam = (params) => {
  const t = params.get("theme") ?? DEFAULT_THEME;
  if (!THEMES.includes(t)) throw new HttpError(422, `theme must be one of: ${THEMES.join(", ")}`);
  return t;
};

const gridParams = (params) => ({ perline: intParam(params, "perline", DEFAULT_PERLINE, 1, MAX_PERLINE), theme: themeParam(params) });

const root = () =>
  json({
    name: API_TITLE,
    docs: "/docs",
    endpoints: [
      "/profile/{profile_id}",
      "/profile/{profile_id}/badges",
      "/profile/{profile_id}/badges.svg?perline=6&theme=dark",
      "/github/{username}/achievements",
      "/github/{username}/achievements.svg?perline=6&theme=dark",
      "/weather?query=<text>",
    ],
  });

const routes = [
  [/^\/$/, root],
  [/^\/docs\/?$/, () => html(docsHtml)],
  [/^\/openapi\.json$/, () => json(openapi)],
  [/^\/profile\/([^/]+)$/, async ([id]) => json(await fetchProfile(validateProfileId(id)))],
  [/^\/profile\/([^/]+)\/badges$/, async ([id]) => json((await fetchProfile(validateProfileId(id))).badges)],
  [
    /^\/profile\/([^/]+)\/badges\.svg$/,
    async ([id], params, ctx) => {
      const { perline, theme } = gridParams(params);
      const profile = await fetchProfile(validateProfileId(id));
      const items = profile.badges.filter((b) => b.image_url).map((b) => ({ imageUrl: b.image_url, title: b.title }));
      const label = `Google Cloud Skills Boost badges of ${profile.name || profile.profile_id}`;
      return svg(await renderGrid(items, perline, label, theme, (p) => ctx.waitUntil(p)));
    },
  ],
  [/^\/github\/([^/]+)\/achievements$/, async ([user]) => json(await fetchAchievements(validateUsername(user)))],
  [
    /^\/github\/([^/]+)\/achievements\.svg$/,
    async ([user], params, ctx) => {
      const { perline, theme } = gridParams(params);
      let data;
      try {
        data = await fetchAchievements(validateUsername(user));
      } catch (e) {
        if (e instanceof AchievementsHidden) return svg(renderNotice(e.detail, theme), NOTICE_MAX_AGE);
        throw e;
      }
      const items = data.achievements.map((a) => ({ imageUrl: a.image_url, title: a.name, label: a.tier > 1 ? `x${a.tier}` : null }));
      return svg(await renderGrid(items, perline, `GitHub achievements of ${data.username}`, theme, (p) => ctx.waitUntil(p)));
    },
  ],
  [
    /^\/weather$/,
    async (_, params) => {
      const query = params.get("query") ?? "";
      if (query.length < 1 || query.length > 100) throw new HttpError(422, "query must be 1 to 100 characters");
      const result = await fetchWeather(query);
      if (!result) throw new HttpError(404, "No weather found for that query");
      return json(result);
    },
  ],
];

const handle = async (request, env, ctx) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET" && request.method !== "HEAD") throw new HttpError(405, "Method Not Allowed");
  const url = new URL(request.url);
  if (env.RATE_LIMITER && url.pathname !== "/" && url.pathname !== "/docs" && url.pathname !== "/openapi.json") {
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    if (!success) throw new HttpError(429, "Too many requests, slow down");
  }
  for (const [pattern, handler] of routes) {
    const m = pattern.exec(url.pathname);
    if (m) return handler(m.slice(1).map(decodeURIComponent), url.searchParams, ctx);
  }
  throw new HttpError(404, "Not Found");
};

export default {
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ detail: e.detail }, e.status, e.status === 429 ? { "Retry-After": "60" } : {});
      if (e instanceof InvalidId) return json({ detail: e.message }, 400);
      if (e instanceof UpstreamError) return json({ detail: e.detail }, e.statusCode);
      console.error(e);
      return json({ detail: "Internal Server Error" }, 500);
    }
  },
};

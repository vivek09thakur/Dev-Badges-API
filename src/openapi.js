import { API_TITLE, API_VERSION, DEFAULT_PERLINE, DEFAULT_THEME, MAX_PERLINE, THEMES } from "./constants.js";

const nullable = (type) => ({ type: [type, "null"] });
const perline = {
  name: "perline",
  in: "query",
  description: "Badges per row, like skillicons.dev",
  schema: { type: "integer", minimum: 1, maximum: MAX_PERLINE, default: DEFAULT_PERLINE },
};
const theme = {
  name: "theme",
  in: "query",
  description: "Tile background, like skillicons.dev",
  schema: { type: "string", enum: THEMES, default: DEFAULT_THEME },
};
const svgResponse = (description) => ({
  200: { description, content: { "image/svg+xml": { schema: { type: "string" } } } },
});
const json = (ref) => ({ "application/json": { schema: { $ref: `#/components/schemas/${ref}` } } });
const error = (description) => ({ description, content: json("Error") });

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: API_TITLE,
    version: API_VERSION,
    description:
      "Read-only API for showing off your dev profile: Google Cloud Skills Boost badges, GitHub achievements " +
      "(JSON or an embeddable SVG grid), plus a small weather lookup.",
  },
  paths: {
    "/profile/{profile_id}": {
      get: {
        summary: "Skills Boost profile",
        parameters: [{ name: "profile_id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { 200: { description: "Profile", content: json("Profile") }, 400: error("Invalid id"), 404: error("Not found") },
      },
    },
    "/profile/{profile_id}/badges": {
      get: {
        summary: "Skills Boost badges only",
        parameters: [{ name: "profile_id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          200: { description: "Badges", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Badge" } } } } },
          400: error("Invalid id"),
          404: error("Not found"),
        },
      },
    },
    "/profile/{profile_id}/badges.svg": {
      get: {
        summary: "Skills Boost badges as one SVG grid",
        parameters: [{ name: "profile_id", in: "path", required: true, schema: { type: "string", format: "uuid" } }, perline, theme],
        responses: { ...svgResponse("SVG grid"), 400: error("Invalid id"), 404: error("Not found") },
      },
    },
    "/github/{username}/achievements": {
      get: {
        summary: "GitHub achievements",
        parameters: [{ name: "username", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Achievements", content: json("GithubAchievements") },
          400: error("Invalid username"),
          404: error("User not found, or achievements hidden on the profile"),
        },
      },
    },
    "/github/{username}/achievements.svg": {
      get: {
        summary: "GitHub achievements as one SVG grid",
        parameters: [{ name: "username", in: "path", required: true, schema: { type: "string" } }, perline, theme],
        responses: { ...svgResponse("SVG grid; renders a notice tile if achievements are hidden"), 400: error("Invalid username"), 404: error("User not found") },
      },
    },
    "/weather": {
      get: {
        summary: "Current weather for a place",
        parameters: [
          { name: "query", in: "query", required: true, description: "Search text, e.g. 'weather in London'", schema: { type: "string", minLength: 1, maxLength: 100 } },
        ],
        responses: { 200: { description: "Weather", content: json("Weather") }, 404: error("Place not found") },
      },
    },
  },
  components: {
    schemas: {
      Error: { type: "object", properties: { detail: { type: "string" } }, required: ["detail"] },
      Badge: {
        type: "object",
        properties: {
          id: nullable("integer"),
          title: { type: "string" },
          earned_at: { ...nullable("string"), format: "date" },
          earned_raw: { type: "string" },
          image_url: nullable("string"),
          url: nullable("string"),
        },
        required: ["id", "title", "earned_at", "earned_raw", "image_url", "url"],
      },
      Profile: {
        type: "object",
        properties: {
          profile_id: { type: "string" },
          name: nullable("string"),
          avatar_url: nullable("string"),
          member_since: nullable("integer"),
          badge_count: { type: "integer" },
          badges: { type: "array", items: { $ref: "#/components/schemas/Badge" } },
        },
        required: ["profile_id", "name", "avatar_url", "member_since", "badge_count", "badges"],
      },
      Achievement: {
        type: "object",
        properties: {
          slug: { type: "string" },
          name: { type: "string" },
          tier: { type: "integer" },
          image_url: { type: "string" },
          url: { type: "string" },
        },
        required: ["slug", "name", "tier", "image_url", "url"],
      },
      GithubAchievements: {
        type: "object",
        properties: {
          username: { type: "string" },
          count: { type: "integer" },
          achievements: { type: "array", items: { $ref: "#/components/schemas/Achievement" } },
        },
        required: ["username", "count", "achievements"],
      },
      Weather: {
        type: "object",
        properties: { temp: { type: "string" }, time: { type: "string" }, sky: { type: "string" }, location: { type: "string" } },
        required: ["temp", "time", "sky", "location"],
      },
    },
  },
};

const SWAGGER_CDN = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.35.0";
const SWAGGER_JS_SRI = "sha384-gjRm0bEPMeTmMh5jT2cHccIwCUZSTd8YC+j0d0sXw0MdGEfScduGpSyF3ZSSLkX9";
const SWAGGER_CSS_SRI = "sha384-WlYgdmXYOOBWL5apwjDEZwN+U3HmXSSu5R6V5aGxEcf7z+KuRNwBhoxKVN1i3D5I";
const DOCS_INIT = 'window.ui = SwaggerUIBundle({ url: "/openapi.json", dom_id: "#swagger-ui", deepLinking: true });';

export const docsHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${API_TITLE} - Swagger UI</title>
<link rel="stylesheet" href="${SWAGGER_CDN}/swagger-ui.css" integrity="${SWAGGER_CSS_SRI}" crossorigin="anonymous">
</head>
<body>
<div id="swagger-ui"></div>
<script src="${SWAGGER_CDN}/swagger-ui-bundle.js" integrity="${SWAGGER_JS_SRI}" crossorigin="anonymous"></script>
<script>${DOCS_INIT}</script>
</body>
</html>`;

export const docsCsp = async () => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(DOCS_INIT));
  const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
  return (
    "default-src 'none'; " +
    `script-src ${SWAGGER_CDN}/ 'sha256-${hash}'; ` +
    `style-src ${SWAGGER_CDN}/ 'unsafe-inline'; ` +
    "connect-src 'self'; img-src 'self' data:; font-src data:; base-uri 'none'; form-action 'none'"
  );
};

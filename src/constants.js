// HTTP
export const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};
export const HTML_CACHE_TTL = 300;
export const ICON_CACHE_TTL = 7 * 24 * 3600;

// Upstreams
export const GITHUB_URL = "https://github.com/";
export const GITHUB_USERNAME_RE = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i;
export const SKILLS_BOOST_URL = "https://www.skills.google/public_profiles/";
export const SKILLS_BOOST_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
export const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
// Resizes badge artwork for us; Workers Free has no CPU budget for decoding full-size PNGs
export const RESIZER_URL = "https://wsrv.nl/";

// API
export const API_TITLE = "DevBadges API";
export const API_VERSION = "3.0.0";
export const DEFAULT_PERLINE = 6;
export const MAX_PERLINE = 20;
export const THEMES = ["dark", "light"];
export const DEFAULT_THEME = "dark";
export const SVG_MAX_AGE = 3600;
export const NOTICE_MAX_AGE = 300;
export const TILE = 64;
export const PAD = 8;
export const GAP = 10;
export const RADIUS = 15;
export const MAX_ASPECT = 2;
// Display artwork is rendered at 2x the tile for crisp output; the probe is a tiny copy we decode for alpha/bbox
export const ICON_HEIGHT = 2 * TILE;
export const PROBE_HEIGHT = 32;
export const TILE_FILL = { dark: "#242938", light: "#F4F2ED" };
export const TEXT_FILL = { dark: "#E6EDF3", light: "#1F2328" };
export const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
export const NOTICE_FONT_SIZE = 13;
export const NOTICE_LINE_HEIGHT = 20;
export const NOTICE_CHAR_WIDTH = 7;
export const NOTICE_WRAP = 44;

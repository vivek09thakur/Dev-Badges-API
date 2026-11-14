import { FORECAST_URL, GEOCODING_URL } from "./constants.js";
import { fetchJson } from "./http.js";

// WMO weather interpretation codes, as used by Open-Meteo
const SKY = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  56: "Light freezing drizzle",
  57: "Dense freezing drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Slight snow",
  73: "Moderate snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  85: "Slight snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

/** Turn free text like "weather in London" into a place name the geocoder understands. */
export const placeFromQuery = (query) =>
  query
    .replace(/\b(current|today'?s?|weather|temperature|forecast)\b/gi, " ")
    .replace(/^\s*(in|at|for|of)\b/i, " ")
    .replace(/\s+/g, " ")
    .trim();

const formatTime = (iso) => {
  const [date, hm] = iso.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const [h, min] = hm.split(":").map(Number);
  return `${weekday} ${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};

export const fetchWeather = async (query) => {
  const place = placeFromQuery(query);
  if (!place) return null;
  const geo = await fetchJson(`${GEOCODING_URL}?name=${encodeURIComponent(place)}&count=1&language=en&format=json`);
  const hit = geo.results?.[0];
  if (!hit) return null;
  const forecast = await fetchJson(
    `${FORECAST_URL}?latitude=${hit.latitude}&longitude=${hit.longitude}` +
      "&current=temperature_2m,weather_code&timezone=auto",
    { cacheTtl: 600 },
  );
  const cur = forecast.current;
  if (!cur) return null;
  return {
    temp: `${Math.round(cur.temperature_2m)}°C`,
    time: formatTime(cur.time),
    sky: SKY[cur.weather_code] ?? "Unknown",
    location: [hit.name, hit.admin1, hit.country].filter(Boolean).join(", "),
  };
};

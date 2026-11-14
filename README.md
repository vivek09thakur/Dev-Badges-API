# DevBadges API
Read-only API for showing off your dev profile: Google Cloud Skills Boost badges (JSON), GitHub achievements (JSON or an embeddable SVG), plus a small weather lookup. Runs as a Cloudflare Worker on the free plan.

Live at `https://dev-badges.vivekthakurcse20509.workers.dev`.

## Endpoints
| Method | Path | Returns |
| --- | --- | --- |
| GET | `/profile/{profile_id}` | Skills Boost name, avatar, member_since, badges[] |
| GET | `/profile/{profile_id}/badges` | Skills Boost badges[] only |
| GET | `/profile/{profile_id}/badges.svg?perline=6&theme=dark` | One SVG with all Skills Boost badges in a grid |
| GET | `/github/{username}/achievements` | GitHub achievements[] with slug, name, tier, image_url |
| GET | `/github/{username}/achievements.svg?perline=6&theme=dark` | One SVG with all achievement badges in a grid |
| GET | `/weather?query=weather+in+London` | temp, time, sky, location (via Open-Meteo) |

Interactive docs at `/docs`, spec at `/openapi.json`.

## Embed badges in a README

```html
<img src="https://dev-badges.vivekthakurcse20509.workers.dev/github/<username>/achievements.svg?perline=6" width="48%" align="top" />
<img src="https://dev-badges.vivekthakurcse20509.workers.dev/profile/<profile_id>/badges.svg?perline=6" width="48%" align="top" />
```

Badge artwork is downscaled to 128 px (through [wsrv.nl](https://wsrv.nl), since Workers Free has no CPU budget for image decoding) and inlined into the SVG, so it renders anywhere `<img>` does (GitHub READMEs included). Card-style artwork fills its tile; icon-style artwork sits on a themed tile. GitHub tier multipliers (x2, x3...) are drawn as pills, matching the profile sidebar. Processed icons are memoised in the Cache API for a week.

GitHub only exposes achievements while **Show Achievements on my profile** is enabled (GitHub Settings > Public profile). If it's off, `/github/{username}/achievements` returns `404` saying so, and the `.svg` renders that message instead of a broken image.

## How it works
- `src/index.js` routes requests and maps errors to `{"detail": ...}` JSON, FastAPI style.
- `src/profiles.js` and `src/github.js` scrape upstream HTML with the streaming `HTMLRewriter`.
- `src/icons.js` fetches a 2x display copy and a tiny probe copy of each badge, decodes only the probe (`fast-png`) to find the alpha bounding box and whether the corners are opaque, and `src/svg.js` crops with a nested `<svg viewBox>` so nothing is re-encoded.
- `src/weather.js` geocodes the query and reads current conditions from Open-Meteo (no API key).

## Run locally
```bash
npm install
npm run dev        # http://127.0.0.1:8787
```

## Deploy
```bash
npx wrangler login   # once
npm run deploy
```

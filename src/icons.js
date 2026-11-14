import { decode } from "fast-png";

import { BROWSER_HEADERS, ICON_CACHE_TTL, ICON_HEIGHT, MAX_ASPECT, PROBE_HEIGHT, RESIZER_URL, TILE } from "./constants.js";
import { fetchUpstream } from "./http.js";

const CACHE_PREFIX = "https://icon-cache.dev-badges.invalid/";

const resizedUrl = (url, height) =>
  `${RESIZER_URL}?url=${encodeURIComponent(url)}&w=${height * MAX_ASPECT}&h=${height}&fit=inside&we&output=png`;

const toBase64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

/** Width/height straight out of the PNG IHDR chunk, so the display copy never has to be decoded. */
const pngSize = (buf) => {
  const v = new DataView(buf);
  return { width: v.getUint32(16), height: v.getUint32(20) };
};

const alphaAt = (img, x, y) => {
  if (img.palette || (img.channels !== 2 && img.channels !== 4)) return 255;
  const v = img.data[(y * img.width + x) * img.channels + img.channels - 1];
  return img.depth === 16 ? v >> 8 : v;
};

/** Bounding box of non-transparent pixels plus whether the corners are opaque (card artwork vs. floating icon). */
const analyse = (buf) => {
  const img = decode(buf);
  let minX = img.width, minY = img.height, maxX = -1, maxY = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (alphaAt(img, x, y) === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) [minX, minY, maxX, maxY] = [0, 0, img.width - 1, img.height - 1];
  const corners = [[minX, minY], [maxX, minY], [minX, maxY], [maxX, maxY]];
  return {
    width: img.width,
    height: img.height,
    box: [minX, minY, maxX + 1, maxY + 1],
    card: corners.every(([x, y]) => alphaAt(img, x, y) >= 250),
  };
};

const buildIcon = async (url) => {
  const [display, probe] = await Promise.all(
    [ICON_HEIGHT, PROBE_HEIGHT].map((h) =>
      fetchUpstream(resizedUrl(url, h), { headers: BROWSER_HEADERS, cacheTtl: ICON_CACHE_TTL }).then((r) => r.arrayBuffer()),
    ),
  );
  const size = pngSize(display);
  const a = analyse(probe);
  const sx = size.width / a.width;
  const sy = size.height / a.height;
  const bx = Math.max(0, Math.floor(a.box[0] * sx));
  const by = Math.max(0, Math.floor(a.box[1] * sy));
  const bw = Math.min(size.width, Math.ceil(a.box[2] * sx)) - bx;
  const bh = Math.min(size.height, Math.ceil(a.box[3] * sy)) - by;
  const aspect = Math.min(Math.max(bw / bh, 1 / MAX_ASPECT), MAX_ASPECT);
  return {
    dataUri: "data:image/png;base64," + toBase64(display),
    width: Math.round(TILE * aspect),
    card: a.card,
    image: { width: size.width, height: size.height },
    viewBox: `${bx} ${by} ${bw} ${bh}`,
  };
};

/** Resolves an artwork URL to an inlinable icon, memoised in the Cache API because badge images never change. */
export const loadIcon = async (url, waitUntil) => {
  const cache = caches.default;
  const key = new Request(CACHE_PREFIX + encodeURIComponent(url));
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const icon = await buildIcon(url);
  const stored = new Response(JSON.stringify(icon), {
    headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${ICON_CACHE_TTL}` },
  });
  waitUntil(cache.put(key, stored));
  return icon;
};

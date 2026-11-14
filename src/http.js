import { BROWSER_HEADERS, HTML_CACHE_TTL } from "./constants.js";

export class UpstreamError extends Error {
  constructor(statusCode, detail) {
    super(detail);
    this.statusCode = statusCode;
    this.detail = detail;
  }
}

/** Caller-supplied id/username failed validation; raised before any network call. The API maps it to 400. */
export class InvalidId extends Error {}

export const fetchUpstream = async (url, { headers = BROWSER_HEADERS, cacheTtl = HTML_CACHE_TTL } = {}) => {
  let res;
  try {
    res = await fetch(url, { headers, cf: { cacheTtl, cacheEverything: true } });
  } catch (e) {
    throw new UpstreamError(502, `Upstream unreachable: ${e.message}`);
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw new UpstreamError(res.status === 404 ? 404 : 502, `Upstream returned ${res.status}`);
  }
  return res;
};

export const fetchJson = async (url, opts) => (await fetchUpstream(url, opts)).json();

/** Fetch an upstream HTML page and run it through HTMLRewriter handlers; resolves once the whole body is consumed. */
export const scrape = async (url, notFound, configure) => {
  let res;
  try {
    res = await fetchUpstream(url);
  } catch (e) {
    if (e instanceof UpstreamError && e.statusCode === 404) throw new UpstreamError(404, notFound);
    throw e;
  }
  const rewriter = new HTMLRewriter();
  configure(rewriter);
  await rewriter.transform(res).arrayBuffer();
};

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

/** HTMLRewriter text chunks are raw source, so entities still need decoding (attributes come pre-decoded). */
export const decodeEntities = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });

/**
 * Text handler that reassembles each text node from HTMLRewriter's chunks and passes it, decoded, to `append`.
 * An element with child elements yields several text nodes, so `append` must concatenate.
 */
export const textOf = (append) => {
  let buf = "";
  return {
    text(t) {
      buf += t.text;
      if (t.lastInTextNode) {
        append(decodeEntities(buf));
        buf = "";
      }
    },
  };
};

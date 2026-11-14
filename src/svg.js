import {
  FONT,
  GAP,
  NOTICE_CHAR_WIDTH,
  NOTICE_FONT_SIZE,
  NOTICE_LINE_HEIGHT,
  NOTICE_WRAP,
  PAD,
  RADIUS,
  TEXT_FILL,
  TILE,
  TILE_FILL,
} from "./constants.js";
import { loadIcon } from "./icons.js";

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const attr = (s) => `"${escape(s).replace(/"/g, "&quot;")}"`;

const wrap = (text, width) => {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
};

const open = (width, height, ariaLabel) =>
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ' +
  `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label=${attr(ariaLabel)}>`;

// The nested <svg> crops the artwork to its alpha bounding box without re-encoding the PNG
const picture = (icon, x, y, w, h, fit) =>
  `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${icon.viewBox}" preserveAspectRatio="xMidYMid ${fit}">` +
  `<image width="${icon.image.width}" height="${icon.image.height}" xlink:href="${icon.dataUri}"/></svg>`;

const tile = (icon, fill) => {
  const w = icon.width, h = TILE;
  if (icon.card) {
    return (
      `<g clip-path="url(#c${w})">${picture(icon, 0, 0, w, h, "slice")}</g>` +
      `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="${RADIUS - 0.5}" fill="none" stroke="#000" stroke-opacity=".12"/>`
    );
  }
  return `<rect width="${w}" height="${h}" rx="${RADIUS}" fill="${fill}"/>` + picture(icon, PAD, PAD, w - 2 * PAD, h - 2 * PAD, "meet");
};

const pill = (tileW, label) => {
  const w = 10 + 7 * label.length, h = 18;
  const px = tileW - w - 3, py = TILE - h - 3;
  return (
    `<rect x="${px}" y="${py}" width="${w}" height="${h}" rx="9" fill="#f6f8fa" stroke="#d0d7de"/>` +
    `<text x="${px + w / 2}" y="${py + h / 2 + 0.5}" font-family="${FONT}" font-size="11" font-weight="600" ` +
    `fill="#1f2328" text-anchor="middle" dominant-baseline="central">${escape(label)}</text>`
  );
};

/**
 * Grid of badge tiles, skillicons.dev style. `items` are { imageUrl, title, label? }.
 * `waitUntil` lets icon cache writes outlive the response.
 */
export const renderGrid = async (items, perline, ariaLabel, theme, waitUntil) => {
  const fill = TILE_FILL[theme];
  const icons = await Promise.all(items.map((item) => loadIcon(item.imageUrl, waitUntil)));
  const tiles = items.map((item, i) => [item, icons[i]]);
  const rows = [];
  for (let i = 0; i < tiles.length; i += perline) rows.push(tiles.slice(i, i + perline));
  const rowH = TILE + GAP;
  const width = GAP + Math.max(rowH, ...rows.map((row) => row.reduce((sum, [, icon]) => sum + icon.width + GAP, 0)));
  const height = GAP + Math.max(rows.length, 1) * rowH;

  const parts = [open(width, height, ariaLabel)];
  const cardWidths = [...new Set(icons.filter((i) => i.card).map((i) => i.width))].sort((a, b) => a - b);
  if (cardWidths.length) {
    parts.push("<defs>");
    for (const w of cardWidths) parts.push(`<clipPath id="c${w}"><rect width="${w}" height="${TILE}" rx="${RADIUS}"/></clipPath>`);
    parts.push("</defs>");
  }
  rows.forEach((row, r) => {
    let x = GAP;
    const y = GAP + r * rowH;
    for (const [item, icon] of row) {
      parts.push(`<g transform="translate(${x} ${y})"><title>${escape(item.title)}</title>`, tile(icon, fill));
      if (item.label) parts.push(pill(icon.width, item.label));
      parts.push("</g>");
      x += icon.width + GAP;
    }
  });
  parts.push("</svg>");
  return parts.join("");
};

/** A single tile carrying a message, for when there is nothing else an <img> embed could show. */
export const renderNotice = (text, theme) => {
  const lines = wrap(text, NOTICE_WRAP);
  const inset = 2 * PAD;
  const w = 2 * inset + NOTICE_CHAR_WIDTH * Math.max(...lines.map((l) => l.length));
  const h = 2 * PAD + NOTICE_LINE_HEIGHT * lines.length;
  const parts = [
    open(w + 2 * GAP, h + 2 * GAP, text),
    `<g transform="translate(${GAP} ${GAP})"><rect width="${w}" height="${h}" rx="${RADIUS}" fill="${TILE_FILL[theme]}"/>`,
  ];
  lines.forEach((line, i) => {
    parts.push(
      `<text x="${inset}" y="${PAD + NOTICE_LINE_HEIGHT * (i + 0.5)}" font-family="${FONT}" font-size="${NOTICE_FONT_SIZE}" ` +
        `fill="${TEXT_FILL[theme]}" dominant-baseline="central">${escape(line)}</text>`,
    );
  });
  parts.push("</g></svg>");
  return parts.join("");
};

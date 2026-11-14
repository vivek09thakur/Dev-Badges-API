import { GITHUB_URL, GITHUB_USERNAME_RE } from "./constants.js";
import { InvalidId, UpstreamError, scrape, textOf } from "./http.js";

/** The profile exists but lists no achievements: GitHub's 'Show Achievements on my profile' is off. */
export class AchievementsHidden extends UpstreamError {
  constructor(username) {
    super(
      404,
      `github.com/${username} shows no achievements. Turn on 'Show Achievements on my profile' ` +
        "in GitHub Settings > Public profile.",
    );
  }
}

export const validateUsername = (value) => {
  value = value.trim();
  if (!GITHUB_USERNAME_RE.test(value)) throw new InvalidId("username must be a valid GitHub username");
  return value;
};

export const fetchAchievements = async (username) => {
  const seen = new Map();
  let href = "";
  let current = null;
  await scrape(GITHUB_URL + username, "GitHub user not found", (rw) =>
    rw
      .on('a[href*="achievement="]', {
        element(el) {
          href = el.getAttribute("href") ?? "";
          current = null;
        },
      })
      .on('a[href*="achievement="] img.achievement-badge-sidebar', {
        element(img) {
          const m = /achievement=([a-z0-9-]+)/.exec(href);
          if (!m || seen.has(m[1])) return;
          current = {
            slug: m[1],
            name: (img.getAttribute("alt") ?? "").replace(/^Achievement:/, "").trim(),
            tier: 1,
            image_url: img.getAttribute("src") ?? "",
            url: `${GITHUB_URL}${username}?achievement=${m[1]}&tab=achievements`,
          };
          seen.set(m[1], current);
        },
      })
      .on(
        'a[href*="achievement="] .achievement-tier-label',
        textOf((text) => {
          const m = /\d+/.exec(text);
          if (current && m) current.tier = parseInt(m[0], 10);
        }),
      ),
  );
  if (seen.size === 0) throw new AchievementsHidden(username);
  return { username, count: seen.size, achievements: [...seen.values()] };
};

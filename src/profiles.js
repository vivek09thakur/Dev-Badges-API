import { SKILLS_BOOST_ID_RE, SKILLS_BOOST_URL } from "./constants.js";
import { InvalidId, scrape, textOf } from "./http.js";

const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

export const validateProfileId = (value) => {
  value = value.trim().toLowerCase();
  if (!SKILLS_BOOST_ID_RE.test(value)) throw new InvalidId("profile_id must be a UUID");
  return value;
};

/** "Earned Oct  3, 2026 EDT" -> "2026-10-03" (the site pads single-digit days with two spaces). */
export const parseEarnedDate = (text) => {
  const m = /([A-Z][a-z]{2})\s+(\d{1,2}),\s+(\d{4})/.exec(text);
  if (!m) return null;
  const month = MONTHS[m[1]];
  const day = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);
  if (!month) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
};

export const fetchProfile = async (profileId) => {
  let name = "";
  let avatarUrl = null;
  let memberText = "";
  const badges = [];
  const badge = () => badges[badges.length - 1];

  await scrape(SKILLS_BOOST_URL + profileId, "Profile not found or not public", (rw) =>
    rw
      .on("main h1", textOf((t) => (name += t)))
      .on("ql-avatar.profile-avatar", {
        element(el) {
          avatarUrl = el.getAttribute("src") ?? avatarUrl;
        },
      })
      .on("main p.ql-body-large", textOf((t) => (memberText += t)))
      .on("div.profile-badge", {
        element() {
          badges.push({ id: null, title: "", earned_at: null, earned_raw: "", image_url: null, url: null });
        },
      })
      .on("div.profile-badge a.badge-image", {
        element(el) {
          const href = el.getAttribute("href");
          if (!href) return;
          const m = /\/badges\/(\d+)/.exec(href);
          badge().url = href;
          badge().id = m ? parseInt(m[1], 10) : null;
        },
      })
      .on("div.profile-badge a.badge-image img", {
        element(el) {
          badge().image_url = el.getAttribute("src") ?? null;
        },
      })
      .on("div.profile-badge span.ql-title-medium", textOf((t) => (badge().title += t)))
      .on("div.profile-badge span.ql-body-medium", textOf((t) => (badge().earned_raw += t))),
  );

  for (const b of badges) {
    b.title = b.title.trim();
    b.earned_raw = b.earned_raw.trim();
    b.earned_at = parseEarnedDate(b.earned_raw);
  }
  const since = /\d{4}/.exec(memberText);
  return {
    profile_id: profileId,
    name: name.trim() || null,
    avatar_url: avatarUrl,
    member_since: since ? parseInt(since[0], 10) : null,
    badge_count: badges.length,
    badges,
  };
};

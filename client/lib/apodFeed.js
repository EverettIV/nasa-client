export const APOD_PAGE_SIZE = 16;
export const APOD_MAX_PAGE = 500;
export const APOD_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function apodEntryKey(item) {
  if (!item || typeof item !== "object") return "";
  if (typeof item.id === "string" && item.id) return `id:${item.id}`;
  if (typeof item.date === "string" && item.date) return `date:${item.date}`;
  return "";
}

export function normalizeApodPage(payload) {
  if (!Array.isArray(payload)) return [];
  return payload.filter((item) => item && typeof item === "object" && apodEntryKey(item));
}

export function mergeApodPages(existing, incoming) {
  const seen = new Set();
  const merged = [];
  for (const item of [...(existing || []), ...(incoming || [])]) {
    const key = apodEntryKey(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

export function pageHasMore(pageItems, limit = APOD_PAGE_SIZE) {
  return Array.isArray(pageItems) && pageItems.length >= limit;
}

export function nextFeedPage(currentPage) {
  const page = Number(currentPage);
  if (!Number.isInteger(page) || page < 0) return 0;
  return Math.min(page + 1, APOD_MAX_PAGE);
}

export function isApodDate(value) {
  if (typeof value !== "string" || !APOD_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (year < 1995 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function apodDetailHref(date) {
  return isApodDate(date) ? `/Apod/${date}` : "/Apod";
}

export function shiftApodDate(value, days) {
  if (!isApodDate(value) || !Number.isInteger(days)) return "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const next = date.toISOString().slice(0, 10);
  return isApodDate(next) ? next : "";
}

export function formatApodDate(value) {
  if (!isApodDate(value)) return typeof value === "string" ? value : "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function normalizeApodRecord(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (!apodEntryKey(payload)) return null;
  return payload;
}

export function feedMediaSrc(item, safeNasaUrl) {
  if (!item || typeof safeNasaUrl !== "function") return "";
  return safeNasaUrl(item.hdurl) || safeNasaUrl(item.url) || "";
}

export function apodCredit(item) {
  if (!item || typeof item !== "object") return "NASA";
  return item.copyright && item.copyright !== "NASA" ? item.copyright : "NASA";
}

export function apodAltText(item) {
  if (!item || typeof item !== "object") return "Astronomy Picture of the Day";
  return item.title || "Astronomy Picture of the Day";
}

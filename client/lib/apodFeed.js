export const APOD_PAGE_SIZE = 8;
export const APOD_MAX_PAGE = 500;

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

export function formatApodDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value || "";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function feedMediaSrc(item, safeNasaUrl) {
  if (!item || typeof safeNasaUrl !== "function") return "";
  return safeNasaUrl(item.hdurl) || safeNasaUrl(item.url) || "";
}

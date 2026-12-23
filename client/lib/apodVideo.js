import { apiUrl, safeNasaUrl } from "./api.js";
import { feedMediaSrc, isApodDate, normalizeApodRecord } from "./apodFeed.js";

const IMAGE_EXT_RE = /\.(avif|bmp|gif|jpe?g|png|tiff?|webp)$/i;
const PLAYABLE_VIDEO_EXT_RE = /\.(mp4|webm|ogg|ogv)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|ogv|mov)$/i;

function pathExtension(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    return new URL(value).pathname;
  } catch {
    return "";
  }
}

export function isApodImageUrl(value) {
  return IMAGE_EXT_RE.test(pathExtension(value));
}

export function isApodVideoFileUrl(value) {
  return VIDEO_EXT_RE.test(pathExtension(value));
}

export function isBrowserPlayableVideoUrl(value) {
  return PLAYABLE_VIDEO_EXT_RE.test(pathExtension(value));
}

export function apodPosterSrc(item, safeUrl = safeNasaUrl) {
  if (!item || typeof safeUrl !== "function") return "";
  const hd = safeUrl(item.hdurl);
  if (hd && isApodImageUrl(hd)) return hd;
  const sd = safeUrl(item.url);
  if (sd && isApodImageUrl(sd)) return sd;
  return "";
}

export function apodVideoSrc(item, safeUrl = safeNasaUrl) {
  if (!item || typeof safeUrl !== "function") return "";
  const candidates = [item.video_url, item.url, item.hdurl];
  for (const candidate of candidates) {
    const href = safeUrl(candidate);
    if (href && isApodVideoFileUrl(href)) return href;
  }
  return "";
}

export function resolveApodVideo(item, safeUrl = safeNasaUrl) {
  const poster = apodPosterSrc(item, safeUrl);
  const video = apodVideoSrc(item, safeUrl);
  const playable = Boolean(video && isBrowserPlayableVideoUrl(video));
  return {
    poster,
    video,
    playable,
    fallback: Boolean(video && !playable),
  };
}

export function apodImageSrc(item, safeUrl = safeNasaUrl) {
  if (!item) return "";
  if (item.media_type === "video") return apodPosterSrc(item, safeUrl);
  const src = feedMediaSrc(item, safeUrl);
  return src && isApodImageUrl(src) ? src : apodPosterSrc(item, safeUrl);
}

export async function fetchLiveApodVideo(date, { fetchImpl = fetch, signal } = {}) {
  if (!isApodDate(date)) return null;
  const request = typeof fetchImpl === "function" ? fetchImpl : fetch;
  const response = await request(apiUrl(`/api/nasa/apod?date=${date}`), { signal });
  if (!response.ok) return null;
  return normalizeApodRecord(await response.json());
}

export async function ensureApodVideo(item, { fetchImpl = fetch, signal } = {}) {
  const current = resolveApodVideo(item);
  if (!item || item.media_type !== "video" || current.video) {
    return { item, media: current };
  }
  try {
    const live = await fetchLiveApodVideo(item.date, { fetchImpl, signal });
    if (!live) return { item, media: current };
    const merged = {
      ...item,
      hdurl: live.hdurl || item.hdurl,
      url: live.url || item.url,
      video_url: live.video_url || item.video_url,
    };
    return { item: merged, media: resolveApodVideo(merged) };
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    return { item, media: current };
  }
}

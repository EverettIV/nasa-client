import { safeFilename, safeNasaUrl } from "./api.js";
import { feedMediaSrc, isApodDate } from "./apodFeed.js";

const IMAGE_EXT_RE = /\.(avif|bmp|gif|jpe?g|png|tiff?|webp)$/i;

export function imageExtensionFromUrl(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    const pathname = new URL(value).pathname;
    const match = pathname.match(IMAGE_EXT_RE);
    return match ? match[1].toLowerCase() : "";
  } catch {
    return "";
  }
}

export function isApodImageFileUrl(value) {
  return Boolean(imageExtensionFromUrl(value));
}

export function apodDownloadUrl(item, displayedSrc, safeUrl = safeNasaUrl) {
  if (typeof safeUrl !== "function") return "";
  const displayed = safeUrl(displayedSrc);
  if (displayed && isApodImageFileUrl(displayed)) return displayed;
  const preferred = feedMediaSrc(item, safeUrl);
  if (preferred && isApodImageFileUrl(preferred)) return preferred;
  return "";
}

export function apodDownloadFilename(item, url) {
  const date = item && isApodDate(item.date) ? item.date : "apod";
  const title = safeFilename(item && item.title);
  const ext = imageExtensionFromUrl(url) || "jpg";
  return `${date}_${title}.${ext}`;
}

export function resolveApodDownload(item, displayedSrc, safeUrl = safeNasaUrl) {
  const isVideo = Boolean(item && item.media_type === "video");
  if (isVideo) {
    return {
      ok: false,
      url: "",
      filename: "",
      poster: true,
      label: "Image download unavailable",
      reason: "video",
      title: "Video posts cannot be downloaded with the image download button.",
    };
  }
  const url = apodDownloadUrl(item, displayedSrc, safeUrl);
  if (!url) {
    return {
      ok: false,
      url: "",
      filename: "",
      poster: false,
      label: "Download image",
      reason: "missing",
      title: "No image URL is available to download.",
    };
  }
  return {
    ok: true,
    url,
    filename: apodDownloadFilename(item, url),
    poster: false,
    label: "Download image",
    reason: "",
    title: "Download image",
  };
}

function clickDownloadLink(doc, href, filename, { newTab = false } = {}) {
  const link = doc.createElement("a");
  link.href = href;
  link.download = filename;
  link.rel = "noopener noreferrer";
  if (newTab) link.target = "_blank";
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
}

function isImageBlob(blob) {
  if (!blob || typeof blob.size !== "number" || blob.size <= 0) return false;
  if (!blob.type) return true;
  return blob.type.startsWith("image/") || blob.type === "application/octet-stream";
}

export async function downloadApodImage({
  url,
  filename,
  fetchImpl = fetch,
  doc = typeof document !== "undefined" ? document : null,
  urlApi = typeof URL !== "undefined" ? URL : null,
  safeUrl = safeNasaUrl,
} = {}) {
  const safe = typeof safeUrl === "function" ? safeUrl(url) : "";
  if (!safe || !isApodImageFileUrl(safe) || !filename || !doc || !urlApi) {
    return { ok: false, method: "none", error: "No image URL is available to download." };
  }

  try {
    const request = typeof fetchImpl === "function" ? fetchImpl : fetch;
    const response = await request(safe, { mode: "cors", credentials: "omit" });
    if (!response || !response.ok) throw new Error("fetch failed");
    const blob = await response.blob();
    if (!isImageBlob(blob)) throw new Error("not an image");
    const objectUrl = urlApi.createObjectURL(blob);
    clickDownloadLink(doc, objectUrl, filename);
    if (typeof urlApi.revokeObjectURL === "function") {
      setTimeout(() => urlApi.revokeObjectURL(objectUrl), 1000);
    }
    return { ok: true, method: "blob" };
  } catch {
    clickDownloadLink(doc, safe, filename, { newTab: true });
    return { ok: true, method: "fallback" };
  }
}

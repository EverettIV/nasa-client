const { isRealDate, asPlainString, toNasaHttps, isSafeHttpsUrl } = require("./security");

const APOD_ORIGIN = "https://science.nasa.gov";
const APOD_PATH_PREFIX = "/wp-json/wp/v2/apod-basic/";
const SERVICE_VERSION = "v2";
const IMAGE_EXT_RE = /\.(avif|bmp|gif|jpe?g|png|tiff?|webp)$/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|ogv|mov)$/i;
const HTML_VIDEO_SRC_RE = /<(?:source|video)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeHtmlEntities(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key[0] === "#") {
      const code = key[1] === "x" ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
      if (!Number.isInteger(code) || code < 32 || code > 0x10ffff) return " ";
      try {
        return String.fromCodePoint(code);
      } catch {
        return " ";
      }
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, key) ? NAMED_ENTITIES[key] : " ";
  });
}

function htmlToPlain(value, max) {
  if (typeof value !== "string") return null;
  const stripped = decodeHtmlEntities(
    value
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s+\)/g, ")")
    .replace(/\(\s+/g, "(")
    .trim();
  if (!stripped) return null;
  const clipped = stripped.length > max ? stripped.slice(0, max).trim() : stripped;
  return asPlainString(clipped, max);
}

function toApodDateCode(date) {
  if (!isRealDate(date)) return null;
  return `${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}`;
}

function apodLookupUrl(date) {
  const code = toApodDateCode(date);
  if (!code) return null;
  return new URL(`${APOD_PATH_PREFIX}${code}`, APOD_ORIGIN).toString();
}

function safeMediaUrl(value) {
  return toNasaHttps(value) || (isSafeHttpsUrl(value) ? String(value).trim() : "");
}

function isImageFileUrl(value) {
  const href = safeMediaUrl(value);
  if (!href) return false;
  try {
    return IMAGE_EXT_RE.test(new URL(href).pathname);
  } catch {
    return false;
  }
}

function isVideoFileUrl(value) {
  const href = safeMediaUrl(value);
  if (!href) return false;
  try {
    return VIDEO_EXT_RE.test(new URL(href).pathname);
  } catch {
    return false;
  }
}

function extractVideoUrl(data) {
  if (!data || typeof data !== "object") return "";
  const candidates = [data.video_url, data.url, data.hdurl];
  const html = typeof data.basic_html === "string" ? data.basic_html : "";
  if (html) {
    HTML_VIDEO_SRC_RE.lastIndex = 0;
    let match = HTML_VIDEO_SRC_RE.exec(html);
    while (match) {
      candidates.push(match[1]);
      match = HTML_VIDEO_SRC_RE.exec(html);
    }
  }
  for (const candidate of candidates) {
    if (isVideoFileUrl(candidate)) return safeMediaUrl(candidate);
  }
  return "";
}

function unwrapApodPayload(data, expectedDate) {
  if (!isRealDate(expectedDate)) return null;
  if (Array.isArray(data)) {
    return data.find((item) => item && typeof item === "object" && item.date === expectedDate) || null;
  }
  if (!data || typeof data !== "object") return null;
  if (data.date && data.date !== expectedDate) return null;
  return data;
}

function presentLiveApod(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const date = asPlainString(data.date, 10);
  const title = htmlToPlain(data.title, 300);
  let explanation = htmlToPlain(data.explanation, 8000);
  if (explanation) explanation = explanation.replace(/^Explanation:\s*/i, "").trim() || explanation;
  const mediaType = asPlainString(data.media_type, 20);
  if (!isRealDate(date) || !title || !explanation || !mediaType) return null;

  const hdurl = isImageFileUrl(data.hdurl) ? safeMediaUrl(data.hdurl) : "";
  const imageUrl = hdurl || (isImageFileUrl(data.url) ? safeMediaUrl(data.url) : "");
  const videoUrl = mediaType === "video" ? extractVideoUrl(data) : "";
  const body = {
    date,
    title,
    explanation,
    media_type: mediaType,
    copyright: htmlToPlain(data.copyright, 500) || htmlToPlain(data.credit, 500) || "NASA",
    service_version: asPlainString(data.service_version, 20) || SERVICE_VERSION,
  };
  if (imageUrl) body.url = imageUrl;
  if (hdurl || imageUrl) body.hdurl = hdurl || imageUrl;
  if (videoUrl) {
    body.video_url = videoUrl;
    if (!body.url) body.url = videoUrl;
    if (!body.hdurl) body.hdurl = videoUrl;
  }
  return body;
}

module.exports = {
  APOD_ORIGIN,
  APOD_PATH_PREFIX,
  SERVICE_VERSION,
  htmlToPlain,
  toApodDateCode,
  apodLookupUrl,
  unwrapApodPayload,
  presentLiveApod,
  isImageFileUrl,
  isVideoFileUrl,
  extractVideoUrl,
};

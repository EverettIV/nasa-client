import { useEffect, useState } from "react";
import { apodAltText } from "../lib/apodFeed";
import { ensureApodVideo, resolveApodVideo } from "../lib/apodVideo";

function videoMimeType(url) {
  try {
    const path = new URL(url).pathname.toLowerCase();
    if (path.endsWith(".webm")) return "video/webm";
    if (path.endsWith(".ogg") || path.endsWith(".ogv")) return "video/ogg";
  } catch {
    return "video/mp4";
  }
  return "video/mp4";
}

export default function ApodVideoPlayer({ item, className = "", compact = false }) {
  const [record, setRecord] = useState(item);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(
    Boolean(item && item.media_type === "video" && !resolveApodVideo(item).video)
  );
  const media = resolveApodVideo(record);
  const title = apodAltText(record);

  useEffect(() => {
    setRecord(item);
    setFailed(false);
    if (!item || item.media_type !== "video") {
      setLoading(false);
      return undefined;
    }
    if (resolveApodVideo(item).video) {
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    ensureApodVideo(item, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setRecord(result.item);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (err && err.name === "AbortError") return;
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [item]);

  if (!item) return null;

  if (loading) {
    return (
      <div className={`apod-video apod-video-fallback${compact ? " is-compact" : ""}${className ? ` ${className}` : ""}`}>
        {media.poster ? <img src={media.poster} alt={title} /> : null}
        <p role="status">Loading video…</p>
      </div>
    );
  }

  if (media.playable && !failed) {
    return (
      <div className={`apod-video${compact ? " is-compact" : ""}${className ? ` ${className}` : ""}`}>
        <video
          className="apod-video-player"
          controls
          playsInline
          preload="metadata"
          poster={media.poster || undefined}
          aria-label={title}
          onError={() => setFailed(true)}
        >
          <source src={media.video} type={videoMimeType(media.video)} />
          Your browser does not support this video.
        </video>
      </div>
    );
  }

  return (
    <div className={`apod-video apod-video-fallback${compact ? " is-compact" : ""}${className ? ` ${className}` : ""}`}>
      {media.poster ? <img src={media.poster} alt={title} /> : null}
      <p>
        {failed || media.fallback
          ? "This video cannot be played in the browser."
          : "A playable video file is not available for this post."}{" "}
        {media.video ? (
          <a href={media.video} target="_blank" rel="noopener noreferrer">
            Open the video file
          </a>
        ) : media.poster ? (
          <a href={media.poster} target="_blank" rel="noopener noreferrer">
            Open the poster image
          </a>
        ) : null}
      </p>
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import ApodLightbox from "./ApodLightbox";
import ApodVideoPlayer from "./ApodVideoPlayer";
import { apiUrl, safeNasaUrl } from "../lib/api";
import {
  APOD_PAGE_SIZE,
  apodAltText,
  apodDetailHref,
  formatApodDate,
  mergeApodPages,
  nextFeedPage,
  normalizeApodPage,
  pageHasMore,
} from "../lib/apodFeed";
import { apodImageSrc } from "../lib/apodVideo";

const SKELETON_COUNT = 8;

function ApodSkeleton() {
  return (
    <article className="apod-tile apod-tile-skeleton" aria-hidden="true">
      <div className="tile-media skeleton-block" />
      <div className="tile-body">
        <div className="skeleton-line title" />
        <div className="skeleton-line shorter" />
      </div>
    </article>
  );
}

function ApodTile({ item, priority, onZoom }) {
  const [imageFailed, setImageFailed] = useState(false);
  const src = apodImageSrc(item, safeNasaUrl);
  const isVideo = item.media_type === "video";
  const href = apodDetailHref(item.date);
  const title = apodAltText(item);

  return (
    <article className="apod-tile" aria-labelledby={`apod-title-${item.date}`}>
      {isVideo ? (
        <div className="tile-video">
          <ApodVideoPlayer item={item} compact />
          <span className="media-badge">Video</span>
        </div>
      ) : src && !imageFailed ? (
        <button
          className="tile-zoom"
          type="button"
          onClick={() => onZoom({ item, src })}
          aria-label={`Zoom ${title}`}
        >
          <img
            className="tile-media"
            src={src}
            alt={title}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        </button>
      ) : (
        <div className="tile-media media-fallback" role="img" aria-label={title}>
          Media unavailable
        </div>
      )}

      <Link className="tile-body" href={href}>
        <h2 className="tile-title" id={`apod-title-${item.date}`}>
          {item.title}
        </h2>
        <time dateTime={item.date}>{formatApodDate(item.date)}</time>
      </Link>
    </article>
  );
}

const Scroll = () => {
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const [lightbox, setLightbox] = useState(null);
  const sentinelRef = useRef(null);
  const inFlightRef = useRef(false);
  const pageRef = useRef(0);
  const hasMoreRef = useRef(true);
  const abortRef = useRef(null);
  const pausedRef = useRef(false);

  const loadMore = useCallback(async () => {
    if (inFlightRef.current || !hasMoreRef.current || pausedRef.current) return;
    inFlightRef.current = true;
    pausedRef.current = false;
    setError("");
    setStatus((current) => (current === "ready" || current === "error" ? "loading-more" : "loading"));

    const pageToLoad = pageRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(
        apiUrl(`/api/apod/read?page=${pageToLoad}&limit=${APOD_PAGE_SIZE}`),
        { signal: controller.signal }
      );
      if (!response.ok) throw new Error("request failed");
      const payload = await response.json();
      const pageItems = normalizeApodPage(payload);

      setPosts((current) => mergeApodPages(current, pageItems));
      pageRef.current = nextFeedPage(pageToLoad);

      if (!pageHasMore(pageItems, APOD_PAGE_SIZE) || pageRef.current > 500) {
        hasMoreRef.current = false;
        setHasMore(false);
      }

      setStatus("ready");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      pausedRef.current = true;
      setError("Could not load more pictures. Check the connection and try again.");
      setStatus("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    loadMore();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadMore]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || status === "loading") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0] && entries[0].isIntersecting && !pausedRef.current) loadMore();
      },
      { root: null, rootMargin: "800px 0px", threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore, status, posts.length]);

  const retry = () => {
    if (inFlightRef.current) return;
    pausedRef.current = false;
    hasMoreRef.current = true;
    setHasMore(true);
    loadMore();
  };

  const showInitialSkeletons = status === "loading" && posts.length === 0;
  const showEmpty = status === "ready" && posts.length === 0;
  const showEnd = status === "ready" && posts.length > 0 && !hasMore;
  const showLoadingMore = status === "loading-more";

  return (
    <div className="Scroll">
      <div className="feed-shell">
        <header className="feed-intro">
          <p className="feed-kicker">NASA archive</p>
          <h1 className="content-header">Astronomy Picture Of The Day</h1>
          <p className="feed-lede">
            Browse the NASA archive as a gallery, newest first. Open a tile for the full post, or zoom
            an image to inspect it. Look up a specific date from the <Link href="/">home page</Link>.
          </p>
        </header>

        <div className="feed-grid" aria-live="polite">
          {showInitialSkeletons
            ? Array.from({ length: SKELETON_COUNT }, (_, index) => <ApodSkeleton key={`skeleton-${index}`} />)
            : null}

          {posts.map((item, index) => (
            <ApodTile
              key={item.id || item.date}
              item={item}
              priority={index < 4}
              onZoom={setLightbox}
            />
          ))}
        </div>

        {showEmpty ? (
          <div className="feed-state" role="status">
            <h2>No archived pictures yet</h2>
            <p>
              The APOD archive is empty. You can still look up a picture by date on the{" "}
              <Link href="/">home page</Link>.
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="feed-state feed-error" role="alert">
            <p>{error}</p>
            <button className="feed-btn" type="button" onClick={retry}>
              Try again
            </button>
          </div>
        ) : null}

        {showLoadingMore ? (
          <div className="feed-state" role="status">
            Loading more pictures…
          </div>
        ) : null}

        {showEnd ? (
          <div className="feed-state feed-end" role="status">
            You are caught up. No more pictures to load.
          </div>
        ) : null}

        <div ref={sentinelRef} className="feed-sentinel" aria-hidden="true" />
      </div>

      {lightbox ? (
        <ApodLightbox item={lightbox.item} src={lightbox.src} onClose={() => setLightbox(null)} />
      ) : null}
    </div>
  );
};

export default Scroll;

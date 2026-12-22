import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { apiUrl, safeNasaUrl, safeFilename } from "../lib/api";
import {
  APOD_PAGE_SIZE,
  feedMediaSrc,
  formatApodDate,
  mergeApodPages,
  nextFeedPage,
  normalizeApodPage,
  pageHasMore,
} from "../lib/apodFeed";

const SKELETON_COUNT = 3;

function ApodSkeleton() {
  return (
    <article className="apod-post apod-post-skeleton" aria-hidden="true">
      <div className="post-header">
        <div className="avatar skeleton-block" />
        <div className="post-heading">
          <div className="skeleton-line short" />
          <div className="skeleton-line shorter" />
        </div>
      </div>
      <div className="skeleton-line title" />
      <div className="media-frame skeleton-block" />
      <div className="skeleton-line" />
      <div className="skeleton-line" />
      <div className="skeleton-line medium" />
    </article>
  );
}

function ApodPost({ item, priority }) {
  const [expanded, setExpanded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const src = feedMediaSrc(item, safeNasaUrl);
  const isVideo = item.media_type === "video";
  const explanation = item.explanation || "";
  const longCaption = explanation.length > 280;
  const caption = !longCaption || expanded ? explanation : `${explanation.slice(0, 280).trim()}…`;
  const credit = item.copyright && item.copyright !== "NASA" ? item.copyright : "NASA";

  const handleDownload = () => {
    if (!src) return;
    const link = document.createElement("a");
    link.href = src;
    link.download = `${safeFilename(item.title)}.jpg`;
    link.rel = "noopener";
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <article className="apod-post" aria-labelledby={`apod-title-${item.date}`}>
      <header className="post-header">
        <img className="avatar" src="/images/nasa-icon.png" alt="" width={36} height={36} />
        <div className="post-heading">
          <p className="username">NASA APOD</p>
          <time dateTime={item.date}>{formatApodDate(item.date)}</time>
        </div>
      </header>

      <h2 className="post-title" id={`apod-title-${item.date}`}>
        {item.title}
      </h2>

      <div className="media-frame">
        {src && !imageFailed ? (
          <img
            className="post-media"
            src={src}
            alt={item.title || "Astronomy Picture of the Day"}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="media-fallback" role="img" aria-label={item.title || "Media unavailable"}>
            Media unavailable
          </div>
        )}
        {isVideo ? <span className="media-badge">Video</span> : null}
      </div>

      <div className="post-actions">
        <button
          className="feed-btn"
          type="button"
          onClick={handleDownload}
          disabled={!src || imageFailed}
          aria-label={`Download ${item.title || "image"}`}
        >
          Download
        </button>
        {src ? (
          <a className="feed-link" href={src} target="_blank" rel="noopener noreferrer">
            Open full size
          </a>
        ) : null}
      </div>

      <div className="post-caption">
        <p>
          <span className="caption-author">NASA APOD</span> {caption}
        </p>
        {longCaption ? (
          <button
            className="caption-toggle"
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? "Show less" : "more"}
          </button>
        ) : null}
      </div>

      <p className="post-credit">Credit: {credit}</p>
    </article>
  );
}

const Scroll = () => {
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(true);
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
            A daily picture from the NASA archive, newest first. Look up a specific date from the{" "}
            <Link href="/">home page</Link>.
          </p>
        </header>

        <div className="feed-column" aria-live="polite">
          {showInitialSkeletons
            ? Array.from({ length: SKELETON_COUNT }, (_, index) => <ApodSkeleton key={`skeleton-${index}`} />)
            : null}

          {posts.map((item, index) => (
            <ApodPost key={item.id || item.date} item={item} priority={index < 2} />
          ))}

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
      </div>
    </div>
  );
};

export default Scroll;

import { useEffect, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import ApodLightbox from "../../components/ApodLightbox";
import { safeNasaUrl, safeFilename } from "../../lib/api";
import { fetchApodByDate, detailRouteDate } from "../../lib/apodDetail";
import {
  apodAltText,
  apodCredit,
  feedMediaSrc,
  formatApodDate,
  isApodDate,
  shiftApodDate,
} from "../../lib/apodFeed";

export default function ApodDetailPage() {
  const router = useRouter();
  const date = detailRouteDate(router.query.date);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [item, setItem] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!router.isReady) return undefined;
    setItem(null);
    setImageFailed(false);
    setLightboxOpen(false);

    if (!isApodDate(date)) {
      setStatus("invalid");
      setError("That date is not valid. Use a real calendar day in YYYY-MM-DD form.");
      return undefined;
    }

    const controller = new AbortController();
    setStatus("loading");
    setError("");

    fetchApodByDate(date, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result.ok) {
          setItem(null);
          setStatus(result.status);
          setError(result.error);
          return;
        }
        setItem(result.record);
        setStatus("ready");
      })
      .catch((err) => {
        if (err && err.name === "AbortError") return;
        setItem(null);
        setStatus("error");
        setError("Could not load that picture. Check the connection and try again.");
      });

    return () => controller.abort();
  }, [router.isReady, date]);

  const src = item ? feedMediaSrc(item, safeNasaUrl) : "";
  const title = item ? item.title : "APOD";
  const previousDate = isApodDate(date) ? shiftApodDate(date, -1) : "";
  const nextDate = isApodDate(date) ? shiftApodDate(date, 1) : "";
  const isVideo = item && item.media_type === "video";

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
    <div className="ApodDetail">
      <Head>
        <title>{item ? `${item.title} · NASA APOD` : "APOD · NASA Client"}</title>
      </Head>

      <div className="detail-shell">
        <nav className="detail-nav" aria-label="APOD post navigation">
          <Link className="detail-back" href="/Apod">
            Back to gallery
          </Link>
          <div className="detail-neighbors">
            {previousDate ? (
              <Link href={`/Apod/${previousDate}`}>Previous day</Link>
            ) : (
              <span aria-disabled="true">Previous day</span>
            )}
            {nextDate ? <Link href={`/Apod/${nextDate}`}>Next day</Link> : <span aria-disabled="true">Next day</span>}
          </div>
        </nav>

        {status === "loading" ? (
          <div className="detail-state" role="status">
            Loading picture…
          </div>
        ) : null}

        {status !== "loading" && status !== "ready" ? (
          <div className="detail-state detail-error" role="alert">
            <h1>{status === "invalid" ? "Invalid date" : status === "missing" ? "Picture not found" : "Could not load picture"}</h1>
            <p>{error}</p>
            <Link className="detail-back" href="/Apod">
              Return to the APOD gallery
            </Link>
          </div>
        ) : null}

        {status === "ready" && item ? (
          <article className="detail-article">
            <header className="detail-header">
              <p className="feed-kicker">NASA APOD</p>
              <h1>{title}</h1>
              <time dateTime={item.date}>{formatApodDate(item.date)}</time>
            </header>

            <div className="detail-media">
              {src && !imageFailed ? (
                <button
                  className="detail-zoom"
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Zoom ${apodAltText(item)}`}
                >
                  <img
                    src={src}
                    alt={apodAltText(item)}
                    onError={() => setImageFailed(true)}
                  />
                </button>
              ) : (
                <div className="media-fallback" role="img" aria-label={apodAltText(item)}>
                  Media unavailable
                </div>
              )}
              {isVideo ? <span className="media-badge">Video</span> : null}
            </div>

            <div className="detail-actions">
              <button className="feed-btn" type="button" onClick={handleDownload} disabled={!src || imageFailed}>
                Download
              </button>
              {src ? (
                <a className="feed-link" href={src} target="_blank" rel="noopener noreferrer">
                  Open full size
                </a>
              ) : null}
            </div>

            <div className="detail-caption">
              <h2>Explanation</h2>
              <p>{item.explanation}</p>
            </div>
            <p className="detail-credit">Credit: {apodCredit(item)}</p>
          </article>
        ) : null}
      </div>

      {lightboxOpen && item && src ? (
        <ApodLightbox item={item} src={src} onClose={() => setLightboxOpen(false)} />
      ) : null}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import ApodDownloadButton from "./ApodDownloadButton";
import ApodVideoPlayer from "./ApodVideoPlayer";
import { apodAltText } from "../lib/apodFeed";
import { clampZoom, pinchZoom, pointerDistance, stepZoom, ZOOM_MAX, ZOOM_MIN } from "../lib/apodZoom";

function focusableNodes(root) {
  if (!root) return [];
  return [...root.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(
    (node) => !node.hasAttribute("disabled") && node.getAttribute("aria-hidden") !== "true"
  );
}

export default function ApodLightbox({ item, src, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const pointersRef = useRef(new Map());
  const pinchRef = useRef(null);
  const [zoom, setZoom] = useState(ZOOM_MIN);
  const title = apodAltText(item);
  const isVideo = Boolean(item && item.media_type === "video");

  const close = useCallback(() => {
    onClose();
  }, [onClose]);

  useEffect(() => {
    setZoom(ZOOM_MIN);
  }, [src, item && item.date]);

  useEffect(() => {
    const previous = document.activeElement;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current && closeRef.current.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (!isVideo && (event.key === "+" || event.key === "=")) {
        event.preventDefault();
        setZoom((value) => stepZoom(value, 1));
        return;
      }
      if (!isVideo && (event.key === "-" || event.key === "_")) {
        event.preventDefault();
        setZoom((value) => stepZoom(value, -1));
        return;
      }
      if (!isVideo && event.key === "0") {
        event.preventDefault();
        setZoom(ZOOM_MIN);
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = focusableNodes(dialogRef.current);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [close, isVideo]);

  const onPointerDown = (event) => {
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size === 2) {
      const [first, second] = [...pointersRef.current.values()];
      pinchRef.current = { startZoom: zoom, startDistance: pointerDistance(first, second) };
    }
  };

  const onPointerMove = (event) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [first, second] = [...pointersRef.current.values()];
      setZoom(pinchZoom(pinchRef.current.startZoom, pinchRef.current.startDistance, pointerDistance(first, second)));
    }
  };

  const endPointer = (event) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
  };

  if (!item || (!isVideo && !src)) return null;

  return (
    <div className="ApodLightbox" role="presentation">
      <button
        className="lightbox-backdrop"
        type="button"
        aria-label={isVideo ? "Close video viewer" : "Close image viewer"}
        onClick={close}
      />
      <div
        className="lightbox-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="apod-lightbox-title"
        ref={dialogRef}
      >
        <div className="lightbox-toolbar">
          <h2 id="apod-lightbox-title">{title}</h2>
          <div className="lightbox-controls">
            {isVideo ? null : (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((value) => stepZoom(value, -1))}
                  disabled={zoom <= ZOOM_MIN}
                  aria-label="Zoom out"
                >
                  Zoom out
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((value) => stepZoom(value, 1))}
                  disabled={zoom >= ZOOM_MAX}
                  aria-label="Zoom in"
                >
                  Zoom in
                </button>
                <button type="button" onClick={() => setZoom(ZOOM_MIN)} disabled={zoom === ZOOM_MIN} aria-label="Reset zoom">
                  Reset
                </button>
              </>
            )}
            <ApodDownloadButton item={item} src={src} />
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              aria-label={isVideo ? "Close video viewer" : "Close image viewer"}
            >
              Close
            </button>
          </div>
        </div>
        <div
          className="lightbox-stage"
          onPointerDown={isVideo ? undefined : onPointerDown}
          onPointerMove={isVideo ? undefined : onPointerMove}
          onPointerUp={isVideo ? undefined : endPointer}
          onPointerCancel={isVideo ? undefined : endPointer}
        >
          {isVideo ? (
            <ApodVideoPlayer item={item} />
          ) : (
            <img
              className={`lightbox-image${zoom > ZOOM_MIN ? " is-zoomed" : ""}`}
              src={src}
              alt={title}
              style={
                zoom > ZOOM_MIN
                  ? { width: `${clampZoom(zoom) * 100}%`, maxWidth: "none", maxHeight: "none" }
                  : undefined
              }
              draggable="false"
            />
          )}
        </div>
        <p className="lightbox-hint">
          {isVideo
            ? "Use the video controls to play, pause, or seek. Escape closes the viewer."
            : "Use zoom controls, pinch, or the keyboard: plus, minus, 0 to reset, Escape to close."}
        </p>
      </div>
    </div>
  );
}

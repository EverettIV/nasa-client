import { useState } from "react";
import { downloadApodImage, resolveApodDownload } from "../lib/apodDownload";

export default function ApodDownloadButton({ item, src, className = "" }) {
  const [status, setStatus] = useState("idle");
  const target = resolveApodDownload(item, src);
  const busy = status === "working";
  const disabled = !target.ok || busy;
  const label = busy ? "Downloading…" : target.label;

  const onClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!target.ok || busy) return;
    setStatus("working");
    const result = await downloadApodImage({ url: target.url, filename: target.filename });
    setStatus(result.ok ? "idle" : "error");
  };

  return (
    <span className="apod-download">
      <button
        className={className}
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={target.ok ? target.label : target.title}
        title={status === "error" ? "Could not download the image. Try again." : target.title}
      >
        {label}
      </button>
      {status === "error" ? (
        <span className="apod-download-error" role="alert">
          Could not download the image.
        </span>
      ) : null}
    </span>
  );
}

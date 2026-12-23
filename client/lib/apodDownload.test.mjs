import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { safeNasaUrl } from "./api.js";
import {
  apodDownloadFilename,
  apodDownloadUrl,
  downloadApodImage,
  imageExtensionFromUrl,
  resolveApodDownload,
} from "./apodDownload.js";

const imageItem = {
  date: "2026-12-21",
  title: "NGC 1365: The Great Barred Spiral Galaxy",
  media_type: "image",
  hdurl: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/NGC1365_Bayliss.jpg",
  url: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/NGC1365_Bayliss_sd.jpg",
};

function fakeDocument() {
  const clicks = [];
  const body = {
    children: [],
    appendChild(node) {
      this.children.push(node);
    },
    removeChild(node) {
      this.children = this.children.filter((child) => child !== node);
    },
  };
  return {
    body,
    clicks,
    createElement() {
      const node = {
        href: "",
        download: "",
        rel: "",
        target: "",
        click() {
          clicks.push({
            href: node.href,
            download: node.download,
            target: node.target,
            rel: node.rel,
          });
        },
      };
      return node;
    },
  };
}

describe("APOD download helpers", () => {
  it("reads a sensible image extension from the URL path", () => {
    assert.equal(imageExtensionFromUrl(imageItem.hdurl), "jpg");
    assert.equal(
      imageExtensionFromUrl("https://assets.science.nasa.gov/apod/2026/december/Nogales_Geminidas.jpeg"),
      "jpeg"
    );
    assert.equal(imageExtensionFromUrl("https://assets.science.nasa.gov/apod/frame.png"), "png");
    assert.equal(imageExtensionFromUrl("https://www.youtube.com/embed/abc"), "");
  });

  it("builds a deterministic filename from the APOD date, title, and extension", () => {
    assert.equal(
      apodDownloadFilename(imageItem, imageItem.hdurl),
      "2026-12-21_NGC_1365_The_Great_Barred_Spiral_Galaxy.jpg"
    );
    assert.equal(
      apodDownloadFilename(
        { date: "2026-12-16", title: "LBN 777: the Baby Eagle Nebula" },
        "https://assets.science.nasa.gov/apod/11499.png"
      ),
      "2026-12-16_LBN_777_the_Baby_Eagle_Nebula.png"
    );
    assert.equal(apodDownloadFilename({ title: "???" }, "https://assets.science.nasa.gov/x"), "apod_nasa.jpg");
  });

  it("prefers the displayed image, then hdurl, then url, and rejects unsafe hosts", () => {
    assert.equal(apodDownloadUrl(imageItem, imageItem.url), imageItem.url);
    assert.equal(apodDownloadUrl(imageItem, ""), imageItem.hdurl);
    assert.equal(
      apodDownloadUrl(
        { hdurl: "https://example.com/x.jpg", url: imageItem.url },
        "https://example.com/x.jpg"
      ),
      imageItem.url
    );
    assert.equal(apodDownloadUrl({ hdurl: "https://example.com/x.jpg" }, "javascript:alert(1)"), "");
    assert.equal(safeNasaUrl("https://evil.example/x.jpg"), "");
  });

  it("disables the image download action for video posts", () => {
    const missing = resolveApodDownload(
      { date: "2026-12-09", title: "Gaia", media_type: "video", url: "https://www.youtube.com/embed/abc" },
      ""
    );
    assert.equal(missing.ok, false);
    assert.equal(missing.reason, "video");
    assert.match(missing.title, /cannot be downloaded/i);

    const poster = resolveApodDownload(
      {
        date: "2026-12-09",
        title: "Gaia Discovers Thousands of Potential Exoplanets",
        media_type: "video",
        hdurl: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.jpg",
        url: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.jpg",
        video_url:
          "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.mp4",
      },
      ""
    );
    assert.equal(poster.ok, false);
    assert.equal(poster.reason, "video");
    assert.equal(poster.label, "Image download unavailable");
  });

  it("downloads a fetched blob when CORS permits", async () => {
    const doc = fakeDocument();
    const created = [];
    const revoked = [];
    const result = await downloadApodImage({
      url: imageItem.hdurl,
      filename: apodDownloadFilename(imageItem, imageItem.hdurl),
      doc,
      fetchImpl: async (url, options) => {
        assert.equal(url, imageItem.hdurl);
        assert.equal(options.mode, "cors");
        return {
          ok: true,
          blob: async () => ({ size: 12, type: "image/jpeg" }),
        };
      },
      urlApi: {
        createObjectURL(blob) {
          created.push(blob);
          return "blob:apod-test";
        },
        revokeObjectURL(value) {
          revoked.push(value);
        },
      },
    });
    assert.deepEqual(result, { ok: true, method: "blob" });
    assert.equal(created.length, 1);
    assert.equal(doc.clicks.length, 1);
    assert.equal(doc.clicks[0].href, "blob:apod-test");
    assert.equal(doc.clicks[0].download, "2026-12-21_NGC_1365_The_Great_Barred_Spiral_Galaxy.jpg");
    assert.equal(doc.clicks[0].target, "");
  });

  it("falls back to opening the image URL when fetch is blocked", async () => {
    const doc = fakeDocument();
    const result = await downloadApodImage({
      url: imageItem.hdurl,
      filename: "2026-12-21_NGC_1365.jpg",
      doc,
      fetchImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
      urlApi: {
        createObjectURL() {
          throw new Error("should not create a blob URL");
        },
        revokeObjectURL() {},
      },
    });
    assert.deepEqual(result, { ok: true, method: "fallback" });
    assert.equal(doc.clicks.length, 1);
    assert.equal(doc.clicks[0].href, imageItem.hdurl);
    assert.equal(doc.clicks[0].target, "_blank");
    assert.equal(doc.clicks[0].download, "2026-12-21_NGC_1365.jpg");
  });

  it("refuses to download an unsafe URL", async () => {
    const doc = fakeDocument();
    const result = await downloadApodImage({
      url: "https://example.com/secret.jpg",
      filename: "secret.jpg",
      doc,
      fetchImpl: async () => {
        throw new Error("fetch should not run");
      },
      urlApi: URL,
    });
    assert.equal(result.ok, false);
    assert.equal(result.method, "none");
    assert.equal(doc.clicks.length, 0);
  });
});

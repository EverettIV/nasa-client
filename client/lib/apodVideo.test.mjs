import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  apodImageSrc,
  apodPosterSrc,
  apodVideoSrc,
  ensureApodVideo,
  isBrowserPlayableVideoUrl,
  resolveApodVideo,
} from "./apodVideo.js";

const poster =
  "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/SolarWindSounds_Parker_first_frame.jpg";
const video = "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/SolarWindSounds_Parker.mp4";

const videoItem = {
  date: "2026-12-06",
  title: "Parker: Sounds of the Solar Wind",
  media_type: "video",
  hdurl: poster,
  url: poster,
  video_url: video,
};

describe("APOD video source selection", () => {
  it("keeps the poster image separate from the playable MP4", () => {
    assert.equal(apodPosterSrc(videoItem), poster);
    assert.equal(apodVideoSrc(videoItem), video);
    assert.equal(apodImageSrc(videoItem), poster);
    assert.deepEqual(resolveApodVideo(videoItem), {
      poster,
      video,
      playable: true,
      fallback: false,
    });
  });

  it("does not treat a poster-only archive record as a playable video", () => {
    const archived = { ...videoItem, video_url: undefined };
    assert.equal(apodVideoSrc(archived), "");
    assert.equal(resolveApodVideo(archived).playable, false);
    assert.equal(apodImageSrc(archived), poster);
  });

  it("rejects unsafe or non-browser video sources", () => {
    assert.equal(isBrowserPlayableVideoUrl(video), true);
    assert.equal(isBrowserPlayableVideoUrl("https://assets.science.nasa.gov/clip.mov"), false);
    assert.equal(
      apodVideoSrc({
        media_type: "video",
        video_url: "https://www.youtube.com/embed/abc",
        url: poster,
        hdurl: poster,
      }),
      ""
    );
    assert.equal(
      resolveApodVideo({
        media_type: "video",
        video_url: "https://assets.science.nasa.gov/clip.mov",
        hdurl: poster,
      }).fallback,
      true
    );
  });

  it("loads a live video URL when the archive record only has a poster", async () => {
    const archived = {
      date: "2026-12-06",
      title: "Parker: Sounds of the Solar Wind",
      media_type: "video",
      hdurl: poster,
      url: poster,
    };
    const result = await ensureApodVideo(archived, {
      fetchImpl: async (url) => {
        assert.match(String(url), /\/api\/nasa\/apod\?date=2026-12-06$/);
        return {
          ok: true,
          json: async () => videoItem,
        };
      },
    });
    assert.equal(result.media.video, video);
    assert.equal(result.media.playable, true);
    assert.equal(result.item.video_url, video);
  });
});

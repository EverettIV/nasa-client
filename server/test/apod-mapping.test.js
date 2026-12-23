const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  htmlToPlain,
  toApodDateCode,
  apodLookupUrl,
  unwrapApodPayload,
  presentLiveApod,
  extractVideoUrl,
} = require("../lib/apod");

const wordpressImage = {
  date: "2026-12-21",
  post_id: 1,
  title: "NGC 1365: The Great Barred Spiral Galaxy",
  permalink: "https://science.nasa.gov/image-article/apod-2026-december-21-ngc-1365-the-great-barred-spiral-galaxy/",
  media_type: "image",
  explanation:
    "<strong>Explanation:</strong> Have you heard of <a href=\"https://example.com\">island universes</a>?<br><br>They are called galaxies now.",
  credit: "<a href=\"https://app.astrobin.com/u/mhb1989\">Michele Hernandez Bayliss</a>",
  copyright: "<a href=\"https://app.astrobin.com/u/mhb1989\">Michele Hernandez Bayliss</a>",
  url: "https://science.nasa.gov/image-article/apod-2026-december-21-ngc-1365-the-great-barred-spiral-galaxy/",
  hdurl: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/NGC1365_Bayliss.jpg",
};

describe("APOD WordPress mapping", () => {
  it("converts YYYY-MM-DD into the WordPress YYMMDD path", () => {
    assert.equal(toApodDateCode("2026-12-21"), "261221");
    assert.equal(toApodDateCode("1995-06-16"), "950616");
    assert.equal(toApodDateCode("2000-01-01"), "000101");
    assert.equal(
      apodLookupUrl("2026-12-21"),
      "https://science.nasa.gov/wp-json/wp/v2/apod-basic/261221"
    );
    assert.equal(toApodDateCode("2026-13-40"), null);
    assert.equal(apodLookupUrl("not-a-date"), null);
  });

  it("strips HTML and keeps a readable explanation", () => {
    assert.equal(
      htmlToPlain("<strong>Explanation:</strong> Stars &amp; gas<br>move.", 200),
      "Explanation: Stars & gas move."
    );
  });

  it("maps the WordPress payload onto the public APOD shape", () => {
    const body = presentLiveApod(wordpressImage);
    assert.deepEqual(body, {
      date: "2026-12-21",
      title: "NGC 1365: The Great Barred Spiral Galaxy",
      explanation: "Have you heard of island universes? They are called galaxies now.",
      media_type: "image",
      copyright: "Michele Hernandez Bayliss",
      service_version: "v2",
      url: wordpressImage.hdurl,
      hdurl: wordpressImage.hdurl,
    });
  });

  it("does not treat the article page as an image URL", () => {
    const body = presentLiveApod({
      ...wordpressImage,
      hdurl: "",
    });
    assert.equal(body.url, undefined);
    assert.equal(body.hdurl, undefined);
  });

  it("selects the matching date from a list payload", () => {
    const match = unwrapApodPayload(
      [{ date: "2026-12-22" }, wordpressImage],
      "2026-12-21"
    );
    assert.equal(match.title, wordpressImage.title);
    assert.equal(unwrapApodPayload({ date: "2026-12-22", title: "Other" }, "2026-12-21"), null);
  });

  it("extracts a NASA MP4 from video HTML and keeps the poster image", () => {
    const body = presentLiveApod({
      date: "2026-12-09",
      title: "Gaia Discovers Thousands of Potential Exoplanets",
      media_type: "video",
      explanation: "A video of the Milky Way.",
      copyright: "ESA/Gaia/DPAC",
      url: "https://science.nasa.gov/image-article/apod-2026-december-9-gaia-discovers-thousands-of-potential-exoplanets/",
      hdurl: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.jpg",
      basic_html:
        '<video controls><source src="https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.mp4" type="video/mp4"></video>',
    });
    assert.equal(
      body.hdurl,
      "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.jpg"
    );
    assert.equal(body.url, body.hdurl);
    assert.equal(
      body.video_url,
      "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/aurora_variable_planetary_transits_offset_4K.mp4"
    );
    assert.equal(
      extractVideoUrl({
        basic_html: '<source src="https://www.youtube.com/embed/abc">',
      }),
      ""
    );
  });

  it("truncates long HTML copyright text to the stored field limit", () => {
    const body = presentLiveApod({
      ...wordpressImage,
      copyright: `<a href="https://www.nasa.gov/">${"A".repeat(600)}</a>`,
    });
    assert.equal(body.copyright.length, 500);
  });
});

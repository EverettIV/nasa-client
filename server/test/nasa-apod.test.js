const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { apodByDate } = require("../controllers/nasa");

function mockRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const wordpressImage = {
  date: "2026-12-21",
  title: "NGC 1365: The Great Barred Spiral Galaxy",
  media_type: "image",
  explanation: "<strong>Explanation:</strong> A barred spiral galaxy.",
  copyright: "Michele Hernandez Bayliss",
  url: "https://science.nasa.gov/image-article/apod-2026-december-21-ngc-1365-the-great-barred-spiral-galaxy/",
  hdurl: "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/NGC1365_Bayliss.jpg",
};

describe("APOD live proxy", () => {
  const originalFetch = global.fetch;
  let calls;

  beforeEach(() => {
    calls = [];
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("rejects invalid dates without calling NASA", async () => {
    global.fetch = async () => {
      throw new Error("fetch should not run");
    };
    const res = mockRes();
    await apodByDate({ query: { date: "2026-13-40" } }, res);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { error: "Invalid date. Use YYYY-MM-DD" });
  });

  it("requests the WordPress YYMMDD path and returns the mapped image", async () => {
    global.fetch = async (url) => {
      calls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => wordpressImage,
      };
    };
    const res = mockRes();
    await apodByDate({ query: { date: "2026-12-21" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(calls[0], "https://science.nasa.gov/wp-json/wp/v2/apod-basic/261221");
    assert.equal(res.body.date, "2026-12-21");
    assert.equal(res.body.url, wordpressImage.hdurl);
    assert.equal(res.body.hdurl, wordpressImage.hdurl);
    assert.equal(res.body.explanation, "A barred spiral galaxy.");
  });

  it("returns 404 when the WordPress API has no APOD for that date", async () => {
    global.fetch = async () => ({
      ok: false,
      status: 404,
      json: async () => ({ code: "apod_basic_not_found" }),
    });
    const res = mockRes();
    await apodByDate({ query: { date: "1995-06-15" } }, res);
    assert.equal(res.statusCode, 404);
    assert.deepEqual(res.body, { error: "NASA APOD request failed" });
  });

  it("returns 502 when the upstream service fails", async () => {
    global.fetch = async () => ({
      ok: false,
      status: 503,
      json: async () => ({ error: "unavailable" }),
    });
    const res = mockRes();
    await apodByDate({ query: { date: "2026-12-21" } }, res);
    assert.equal(res.statusCode, 502);
    assert.deepEqual(res.body, { error: "NASA APOD request failed" });
  });

  it("returns 502 when fetch throws", async () => {
    global.fetch = async () => {
      throw new Error("network down");
    };
    const res = mockRes();
    await apodByDate({ query: { date: "2026-12-21" } }, res);
    assert.equal(res.statusCode, 502);
    assert.deepEqual(res.body, { error: "NASA APOD request failed" });
  });

  it("returns 502 for an unexpected payload or mismatched date", async () => {
    global.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ date: "2026-12-22", title: "Wrong day" }),
    });
    const res = mockRes();
    await apodByDate({ query: { date: "2026-12-21" } }, res);
    assert.equal(res.statusCode, 502);
    assert.deepEqual(res.body, { error: "Unexpected NASA response" });
  });
});

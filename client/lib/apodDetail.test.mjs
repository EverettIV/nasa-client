import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { detailRouteDate, fetchApodByDate } from "./apodDetail.js";

const archiveRecord = {
  id: "abc",
  date: "2026-12-21",
  title: "NGC 1365",
  explanation: "A barred spiral galaxy.",
  copyright: "NASA",
  media_type: "image",
  url: "https://assets.science.nasa.gov/ngc.jpg",
  hdurl: "https://assets.science.nasa.gov/ngc.jpg",
};

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("APOD detail route loading", () => {
  it("reads a string date from the Next.js query", () => {
    assert.equal(detailRouteDate("2026-12-21"), "2026-12-21");
    assert.equal(detailRouteDate(["2026-12-20", "extra"]), "2026-12-20");
    assert.equal(detailRouteDate(undefined), "");
  });

  it("rejects invalid dates without calling the API", async () => {
    let called = false;
    const result = await fetchApodByDate("2026-13-40", {
      fetchImpl: async () => {
        called = true;
        throw new Error("fetch should not run");
      },
    });
    assert.equal(called, false);
    assert.equal(result.ok, false);
    assert.equal(result.status, "invalid");
  });

  it("loads a matching archive record and skips the live lookup", async () => {
    const calls = [];
    const result = await fetchApodByDate("2026-12-21", {
      fetchImpl: async (url) => {
        calls.push(String(url));
        return jsonResponse(200, archiveRecord);
      },
    });
    assert.equal(result.ok, true);
    assert.equal(result.source, "archive");
    assert.equal(result.record.title, "NGC 1365");
    assert.equal(calls.length, 1);
    assert.match(calls[0], /\/api\/apod\/date\/2026-12-21$/);
  });

  it("falls back to the live NASA lookup when the archive misses the date", async () => {
    const calls = [];
    const result = await fetchApodByDate("2026-12-21", {
      fetchImpl: async (url) => {
        calls.push(String(url));
        if (String(url).includes("/api/apod/date/")) return jsonResponse(404, { error: "missing" });
        return jsonResponse(200, archiveRecord);
      },
    });
    assert.equal(result.ok, true);
    assert.equal(result.source, "live");
    assert.equal(calls.length, 2);
    assert.match(calls[1], /\/api\/nasa\/apod\?date=2026-12-21$/);
  });

  it("reports missing and invalid dates from the API", async () => {
    const missing = await fetchApodByDate("1995-06-16", {
      fetchImpl: async (url) => {
        if (String(url).includes("/api/apod/date/")) return jsonResponse(404, { error: "missing" });
        return jsonResponse(404, { error: "NASA APOD request failed" });
      },
    });
    assert.equal(missing.status, "missing");

    const invalid = await fetchApodByDate("2026-12-21", {
      fetchImpl: async () => jsonResponse(400, { error: "Invalid date format. Use YYYY-MM-DD" }),
    });
    assert.equal(invalid.status, "invalid");
  });
});

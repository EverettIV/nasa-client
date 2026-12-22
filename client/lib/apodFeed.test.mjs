import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  APOD_PAGE_SIZE,
  apodAltText,
  apodCredit,
  apodDetailHref,
  apodEntryKey,
  feedMediaSrc,
  formatApodDate,
  isApodDate,
  mergeApodPages,
  nextFeedPage,
  normalizeApodPage,
  normalizeApodRecord,
  pageHasMore,
  shiftApodDate,
} from "./apodFeed.js";

describe("APOD feed pagination helpers", () => {
  it("keys entries by id, then date", () => {
    assert.equal(apodEntryKey({ id: "abc", date: "2026-12-21" }), "id:abc");
    assert.equal(apodEntryKey({ date: "2026-12-21" }), "date:2026-12-21");
    assert.equal(apodEntryKey({}), "");
    assert.equal(apodEntryKey(null), "");
  });

  it("drops invalid payload rows and keeps dated entries", () => {
    const page = normalizeApodPage([
      { id: "1", date: "2026-12-21", title: "One" },
      null,
      { title: "missing key" },
      { date: "2026-12-20", title: "Two" },
    ]);
    assert.equal(page.length, 2);
    assert.deepEqual(normalizeApodPage({ error: "nope" }), []);
  });

  it("deduplicates by id or date while preserving first-seen order", () => {
    const merged = mergeApodPages(
      [
        { id: "a", date: "2026-12-21", title: "First" },
        { date: "2026-12-20", title: "Second" },
      ],
      [
        { id: "a", date: "2026-12-21", title: "Duplicate id" },
        { date: "2026-12-20", title: "Duplicate date" },
        { id: "c", date: "2026-12-19", title: "Third" },
      ]
    );
    assert.deepEqual(
      merged.map((item) => item.title),
      ["First", "Second", "Third"]
    );
  });

  it("treats a short or empty page as the end of the feed", () => {
    assert.equal(pageHasMore(new Array(APOD_PAGE_SIZE).fill({ date: "2026-12-21" })), true);
    assert.equal(pageHasMore([{ date: "2026-12-21" }]), false);
    assert.equal(pageHasMore([]), false);
    assert.equal(pageHasMore(null), false);
  });

  it("advances pages without exceeding the API maximum", () => {
    assert.equal(nextFeedPage(0), 1);
    assert.equal(nextFeedPage(499), 500);
    assert.equal(nextFeedPage(500), 500);
    assert.equal(nextFeedPage(-3), 0);
  });

  it("formats APOD dates in UTC so the calendar day does not shift", () => {
    assert.equal(formatApodDate("2026-12-21"), "December 21, 2026");
    assert.equal(formatApodDate("not-a-date"), "not-a-date");
  });

  it("accepts real APOD calendar dates and builds stable detail routes", () => {
    assert.equal(isApodDate("2026-12-21"), true);
    assert.equal(isApodDate("1995-06-16"), true);
    assert.equal(isApodDate("2026-02-29"), false);
    assert.equal(isApodDate("1994-12-31"), false);
    assert.equal(isApodDate("2026-13-01"), false);
    assert.equal(isApodDate("not-a-date"), false);
    assert.equal(apodDetailHref("2026-12-21"), "/Apod/2026-12-21");
    assert.equal(apodDetailHref("nope"), "/Apod");
    assert.equal(shiftApodDate("2026-12-21", -1), "2026-12-20");
    assert.equal(shiftApodDate("2026-01-01", -1), "2025-12-31");
    assert.equal(shiftApodDate("1995-01-01", -1), "");
    assert.equal(isApodDate("1995-06-15"), true);
  });

  it("normalizes a single APOD record and labels credit and alt text", () => {
    assert.equal(normalizeApodRecord({ date: "2026-12-21", title: "One" }).title, "One");
    assert.equal(normalizeApodRecord([{ date: "2026-12-21" }]), null);
    assert.equal(normalizeApodRecord({ title: "missing key" }), null);
    assert.equal(apodCredit({ copyright: "Jane Doe" }), "Jane Doe");
    assert.equal(apodCredit({ copyright: "NASA" }), "NASA");
    assert.equal(apodAltText({ title: "NGC 1365" }), "NGC 1365");
    assert.equal(apodAltText({}), "Astronomy Picture of the Day");
  });

  it("prefers a safe hdurl and falls back to url", () => {
    const safe = (value) => (typeof value === "string" && value.startsWith("https://assets.science.nasa.gov/") ? value : "");
    assert.equal(
      feedMediaSrc(
        {
          hdurl: "https://assets.science.nasa.gov/hd.jpg",
          url: "https://assets.science.nasa.gov/sd.jpg",
        },
        safe
      ),
      "https://assets.science.nasa.gov/hd.jpg"
    );
    assert.equal(
      feedMediaSrc({ hdurl: "https://example.com/x.jpg", url: "https://assets.science.nasa.gov/sd.jpg" }, safe),
      "https://assets.science.nasa.gov/sd.jpg"
    );
    assert.equal(feedMediaSrc({ hdurl: "https://example.com/x.jpg" }, safe), "");
  });
});

const { describe, it, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const stored = [
  {
    _id: "64b0f0f0f0f0f0f0f0f0f001",
    copyright: "NASA",
    date: "2026-12-21",
    explanation: "A barred spiral galaxy.",
    hdurl: "https://assets.science.nasa.gov/ngc.jpg",
    media_type: "image",
    service_version: "v2",
    title: "NGC 1365",
    url: "https://assets.science.nasa.gov/ngc.jpg",
  },
  {
    _id: "64b0f0f0f0f0f0f0f0f0f002",
    copyright: "Jane Doe",
    date: "2026-12-20",
    explanation: "Sunset over the ocean.",
    hdurl: "https://assets.science.nasa.gov/sunset.jpg",
    media_type: "image",
    service_version: "v2",
    title: "Five Suns",
    url: "https://assets.science.nasa.gov/sunset.jpg",
  },
];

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

describe("APOD archive read pagination", () => {
  let findCalls;
  let readApod;

  beforeEach(() => {
    findCalls = [];
    const modelPath = require.resolve("../models/Apod");
    require.cache[modelPath] = {
      id: modelPath,
      filename: modelPath,
      loaded: true,
      exports: {
        find() {
          const query = {
            sortValue: null,
            skipValue: 0,
            limitValue: 0,
            sort(value) {
              this.sortValue = value;
              return this;
            },
            skip(value) {
              this.skipValue = value;
              return this;
            },
            limit(value) {
              this.limitValue = value;
              return this;
            },
            async lean() {
              findCalls.push({
                sort: this.sortValue,
                skip: this.skipValue,
                limit: this.limitValue,
              });
              return stored.slice(this.skipValue, this.skipValue + this.limitValue);
            },
          };
          return query;
        },
      },
    };
    delete require.cache[require.resolve("../controllers/Apod")];
    ({ readApod } = require("../controllers/Apod"));
  });

  it("returns the newest page with the default limit", async () => {
    const res = mockRes();
    await readApod({ query: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(findCalls[0].skip, 0);
    assert.equal(findCalls[0].limit, 25);
    assert.deepEqual(findCalls[0].sort, { date: -1 });
    assert.equal(res.body[0].date, "2026-12-21");
    assert.equal(res.body[0].id, "64b0f0f0f0f0f0f0f0f0f001");
  });

  it("skips earlier pages using page times limit", async () => {
    const res = mockRes();
    await readApod({ query: { page: "1", limit: "1" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(findCalls[0].skip, 1);
    assert.equal(findCalls[0].limit, 1);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].date, "2026-12-20");
  });

  it("returns an empty list when a page is past the archive", async () => {
    const res = mockRes();
    await readApod({ query: { page: "4", limit: "1" } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body, []);
  });

  it("rejects invalid page or limit values", async () => {
    const badPage = mockRes();
    await readApod({ query: { page: "-1", limit: "8" } }, badPage);
    assert.equal(badPage.statusCode, 400);
    assert.deepEqual(badPage.body, { error: "Invalid page or limit" });

    const badLimit = mockRes();
    await readApod({ query: { page: "0", limit: "99" } }, badLimit);
    assert.equal(badLimit.statusCode, 400);
    assert.equal(findCalls.length, 0);
  });
});

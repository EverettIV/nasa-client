import { apiUrl } from "./api.js";
import { isApodDate, normalizeApodRecord } from "./apodFeed.js";

export function detailRouteDate(queryDate) {
  if (Array.isArray(queryDate)) return queryDate[0] || "";
  return typeof queryDate === "string" ? queryDate : "";
}

export async function fetchApodByDate(date, { fetchImpl = fetch, signal } = {}) {
  if (!isApodDate(date)) {
    return {
      ok: false,
      status: "invalid",
      error: "That date is not valid. Use a real calendar day in YYYY-MM-DD form.",
    };
  }

  const request = typeof fetchImpl === "function" ? fetchImpl : fetch;
  let archiveStatus = 0;

  try {
    const archive = await request(apiUrl(`/api/apod/date/${date}`), { signal });
    archiveStatus = archive.status;
    if (archive.ok) {
      const record = normalizeApodRecord(await archive.json());
      if (record && record.date === date) {
        return { ok: true, status: "ready", record, source: "archive" };
      }
    } else if (archive.status === 400) {
      return {
        ok: false,
        status: "invalid",
        error: "That date is not valid. Use a real calendar day in YYYY-MM-DD form.",
      };
    }
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
  }

  try {
    const live = await request(apiUrl(`/api/nasa/apod?date=${date}`), { signal });
    if (live.ok) {
      const record = normalizeApodRecord(await live.json());
      if (record && record.date === date) {
        return { ok: true, status: "ready", record, source: "live" };
      }
      return {
        ok: false,
        status: "error",
        error: "The picture data for that date was incomplete.",
      };
    }
    if (live.status === 400) {
      return {
        ok: false,
        status: "invalid",
        error: "That date is not valid. Use a real calendar day in YYYY-MM-DD form.",
      };
    }
    if (live.status === 404 || archiveStatus === 404) {
      return {
        ok: false,
        status: "missing",
        error: "No picture is available for that date.",
      };
    }
    return {
      ok: false,
      status: "error",
      error: "Could not load that picture. Check the connection and try again.",
    };
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    if (archiveStatus === 404) {
      return {
        ok: false,
        status: "missing",
        error: "No picture is available for that date.",
      };
    }
    return {
      ok: false,
      status: "error",
      error: "Could not load that picture. Check the connection and try again.",
    };
  }
}

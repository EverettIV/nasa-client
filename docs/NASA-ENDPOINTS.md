# NASA endpoints used by this app

Checked 22 December 2026 against the live services.

## APOD

The retired `https://api.nasa.gov/planetary/apod` endpoint returns HTTP 503.

The live proxy now calls NASA's APOD WordPress API:

`https://science.nasa.gov/wp-json/wp/v2/apod-basic/{YYMMDD}`

Notes from the live API:

- `?date=YYYY-MM-DD` and `start_date`/`end_date` are ignored and return the latest list.
- A single day is available at the path form `YYMMDD` (for example `261221`).
- Date ranges use `date_from`/`date_to` in `YYMMDD`.
- The JSON `url` field is the article page. The image file is `hdurl`, usually on `assets.science.nasa.gov`.
- `title`, `explanation`, `copyright`, and `credit` may contain HTML.

The proxy keeps the public response shape (`date`, `title`, `explanation`, `media_type`, `copyright`, `service_version`, `url`, `hdurl`). It strips HTML to plain text, maps `url`/`hdurl` to validated image file URLs, and fills `service_version` with `v2`.

## EPIC

`https://api.nasa.gov/EPIC/api/natural/date/{YYYY-MM-DD}` still returned HTTP 200 with the expected payload. The official origin `https://epic.gsfc.nasa.gov/api/natural/date/{YYYY-MM-DD}` also works. The proxy still uses the `api.nasa.gov` mirror.

## Mars Rover Photos (MRP)

`https://api.nasa.gov/mars-photos/api/v1/rovers/curiosity/photos` returns HTTP 404 (`No such app`). NASA removed this catalog entry, and the community source repository is archived.

There is no official NASA replacement that matches the old photos API. Unofficial third-party clones exist, but this app does not switch to them: they are not NASA services, they change image hosts and identifiers, and they would require weakening the current NASA-only URL allowlist. The `/api/nasa/mars` proxy is unchanged and will keep failing until an official NASA endpoint is available.

## NASA Image and Video Library

`https://images-api.nasa.gov/search` still returned HTTP 200. The Search page is unchanged.

# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## PHISHIELD API and local verification

- Start Flask from `backend/` with `python app.py` using the Python dependencies in `backend/requirements.txt`.
- Run `npm run dev` from the repository root. With `VITE_PREDICT_API_URL` unset, the browser sends requests to the Vite proxy at `/api/predict`. A value in your local `.env` overrides this, so check the target before submitting any URLs.
- Run `python -B -m pytest -p no:cacheprovider tests` from `backend/`. The tests use an in-memory database. The model test loads the checked-in artifact and analyzes URL strings without contacting their hosts.

### V2 API changes

`POST /api/predict` stays public and keeps the existing success fields and Safe/Phishing labels. It adds `risk_score` (the estimated Phishing class score on a 0–100 scale), `explanation_type` and `matched_keywords`. Class confidence and risk are uncalibrated model scores. URLs on the former trusted-domain list now use the same trained classifier as other inputs, so their results can change.

The classifier still receives the full validated input. New scan records and API/CSV output omit the query, fragment and embedded credentials. Existing database rows remain intact. URL paths are retained and may contain sensitive information. The API rejects malformed hosts or ports, embedded credentials, backslashes, and control characters. Oversized request bodies return 413 and rate limits return 429 with `Retry-After`.

User accounts use `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`. State-changing API requests require the session-bound token from `GET /api/auth/csrf` in `X-CSRFToken`. The Flask session cookie is HttpOnly; the frontend never receives an admin token. History, dashboard stats, export, and deletion require a signed-in user and return only that user's scans. Admin and maintenance APIs remain separately protected with `Authorization: Bearer <token>`; configure a random `PHISHIELD_ADMIN_TOKEN` through the approved secret manager. Anonymous predictions remain available and are persisted with `user_id = NULL`; they are never included in personal history, dashboard data, or personal export. Existing rows remain unassigned.

Set a strong `SECRET_KEY` explicitly before starting Flask. Keep it and `PHISHIELD_ADMIN_TOKEN` out of frontend variables, URLs, logs, and browser code. For cross-origin hosting, the browser must be able to send credentialed cookies and the API must allow only the exact frontend origin. The default `SESSION_COOKIE_SAMESITE=Lax` does not support cross-site fetch cookies. Prefer serving the frontend and API through one HTTPS origin with a reverse proxy. If separate origins are required, assess `SameSite=None; Secure` and browser third-party-cookie restrictions before configuring production; no live infrastructure is changed by this repository update.

The versioned SQLite migration runner is `backend/migrate_db.py`. To test it, first copy the database to a disposable path, then run `python migrate_db.py --database <disposable-copy.db>` from `backend/`. The runner explicitly refuses `backend/database.db`. Back up and verify the production database before any future migration and review the migration outcome; production migration has not been performed.

The default limiter is in-memory and uses the direct peer address. Production with multiple workers or a reverse proxy needs an approved shared `RATELIMIT_STORAGE_URI` and a verified client-address policy at the gateway. Do not trust arbitrary forwarded headers. Keep SQLite on durable storage and back it up before a release.

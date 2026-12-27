# Authentik marketing page

One site holds three designs. Each has its own page, script, styles and assets.

- `/` is the original design, in this directory.
- `/v2` is the second design, in `v2/`. Check it with `node marketing/v2/check.mjs`.
- `/v2/support` offers email support and answers to common questions. Check it with `node marketing/v2/support/check.mjs`.
- `/v2/forms` is the forms product page, in `v2/forms/`. It draws forms with the app's own styles and row rules from `shared/`. The website example is plain HTML and CSS, and its code is a shortened version of the snippet in `client/src/lib/formUrl.ts`. The AI requests have prepared results and call no model. Check it with `node marketing/v2/forms/check.mjs`. The source of its two video clips is in `v2/forms/ad/`: open `/v2/forms/ad/clips.html` to watch the first, add `?clip=styles` for the second, and run `node marketing/v2/forms/ad/render.mjs` (needs `ffmpeg`) to save them to `v2/assets/`.
- `/v2/promos` is the AI Promo Studio page, in `v2/promos/`. Its promos are samples designed for the page, not output from the studio, and the demo calls no model. Their source is in `v2/promos/samples/`: open `/v2/promos/samples/` to see all of them, and run `node marketing/v2/promos/samples/render.mjs` on a Mac to save them to `v2/assets/promos/`. To show real output, replace those files and keep their names and proportions. The product photos are from Unsplash, by way of the app's newsletter themes. Check the page with `node marketing/v2/promos/check.mjs`.
- `/v2/real-estate` is the page for real estate agents, in `v2/real-estate/`. It’s about the app’s yearly contact email. Its survey figures link to their sources; NAR and Zillow publish new ones each year, so review them then. The emails are samples, and the estimate uses only the numbers a visitor enters. The hero pairs Zippy with an AI-generated cottage illustration. The home photo is a copy of `open-house` from `shared/form-themes/photos/`, which lists its Unsplash source. Check the page with `node marketing/v2/real-estate/check.mjs`.
- `/v3` is the year planner design, in `v3/`. Its theme comes from the app dashboard. `node marketing/v3/scripts/render-assets.mjs` renders its newsletter samples from the app's theme code and needs `cwebp`. Its plan details are in `v3/main.js`.

This directory builds separately from the application. It uses Vite and Playwright from the repository's root install. Run these commands from the repository root.

- `npm --prefix marketing run dev` serves the page at http://localhost:5176. Sign-in and registration link to the application at http://localhost:5002.
- `npm --prefix marketing test` runs browser checks against the running page. Set `PAGE_URL` to test another address or `SCREENSHOTS` to save full-page captures to an existing directory.
- `npm --prefix marketing run build` writes static files to `marketing/dist/`. Deploy them alongside an app that serves `/auth`, or set `APP_ORIGIN` to the app's absolute origin when building for a separate host. To preview with the local application, build with `APP_ORIGIN=http://localhost:5002` and run `npm --prefix marketing run preview`.

The product tour uses fictional samples. Drafts stay in the current page and disappear on reload. The monthly plan details in `index.html` are a snapshot of the public `/api/subscription/plans` response. Review them when prices or limits change.

The logo, Zippy, and Plus Jakarta Sans are from the application. Both bakery images are AI-generated illustrations of a fictional business. The font license ships in `public/`.

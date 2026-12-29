# Authentik marketing page

One site holds three designs. Each has its own page, script, styles and assets.

- V1 lives at `/`. It was previously V2. Links starting with `/v1/` or `/v2/` redirect to the same pages at the root, including query strings and anchors.
- V4 at `/v4/` preserves the original homepage and tour. Check it with `node marketing/v4/check.mjs`.
- The V1 pages share `footer.html` and the logo in their top bar, `assets/bar-logo.svg`. Scrolling down hides the logo's letters. `footer.js` prints its ZIPP wordmark as halftone dots, adapted from [Halftone Wordmark Footer](https://21st.dev/@kedhareswer/components/halftone-wordmark-footer).
- `/support` offers email support and answers to common questions. Check it with `node marketing/support/check.mjs`.
- The homepage at `/` introduces all six products and the pages for each kind of business, then the sample tour, pricing and questions. Appointments has no page of its own, so its card opens the tour.
- `/newsletters` is the newsletters product page, in `newsletters/`. Its newsletters are rendered from the app's own themes: run `node marketing/newsletters/render.mjs` to save them to `assets/newsletters/`, and add `--es` for the Spanish ones. The bakery and its figures are fictional, the draft's edits are prepared and call no model, and nothing is sent. The page says there are more than 300 themes; `shared/newsletterLayouts.ts` lists them. Check it with `node marketing/newsletters/check.mjs`.
- `/birthdays` is the page for birthday cards, in `birthdays/`. The three designs follow the app's own covers in `client/public/images/birthday/`, redrawn for this page, and the copy follows the app's birthday settings and request email. The cards are samples, and the card maker saves and sends nothing. All its images are AI-generated. They show the fictional baker from the home page, one of her customers, and Zippy. The hero and the shared birthday table are from Meta Muse Image 2. Check the page with `node marketing/birthdays/check.mjs`.
- `/celebrations` is the page for holiday cards, custom events and scheduled emails to one customer, in `celebrations/`. The holidays with ready-made designs and their dates follow the app (`client/src/components/ECardsContent.tsx` and `client/src/lib/holidayDates.ts`). The cards are samples, and the planner saves and sends nothing. The five felt scenes hanging in the hero, in `assets/celebrations/garland/`, are from Meta Muse Image 2. The other photos are crops from `shared/form-themes/photos/`, which lists their Unsplash sources. Check the page with `node marketing/celebrations/check.mjs`.
- `/forms` is the forms product page, in `forms/`. It draws forms with the app's own styles and row rules from `shared/`. The website example is plain HTML and CSS, and its code is a shortened version of the snippet in `client/src/lib/formUrl.ts`. The AI requests have prepared results and call no model. Check it with `node marketing/forms/check.mjs`. The source of its two video clips is in `forms/ad/`: open `/forms/ad/clips.html` to watch the first, add `?clip=styles` for the second, and run `node marketing/forms/ad/render.mjs` (needs `ffmpeg`) to save them to `assets/`.
- `/promos` is the Promo Studio page, in `promos/`. Its promos are samples designed for the page, not output from the studio, and the demo calls no model. Their source is in `promos/samples/`: open `/promos/samples/` to see all of them, and run `node marketing/promos/samples/render.mjs` on a Mac to save them to `assets/promos/`. To show real output, replace those files and keep their names and proportions. The product photos are from Unsplash, by way of the app's newsletter themes. Check the page with `node marketing/promos/check.mjs`.
- `/real-estate` is the page for real estate agents, in `real-estate/`. It’s about the app’s yearly contact email. Its survey figures link to their sources; NAR and Zillow publish new ones each year, so review them then. The emails are samples, and the estimate uses only the numbers a visitor enters. The hero pairs Zippy with an AI-generated cottage illustration. The home photo is a copy of `open-house` from `shared/form-themes/photos/`, which lists its Unsplash source. Check the page with `node marketing/real-estate/check.mjs`.
- `/restaurants` is the page for restaurants, in `restaurants/`. It’s about newsletters: cooking tips, seasonal ingredients and the best times to book a table. Juniper Kitchen and its newsletters are fictional samples, and the booking tip saves and sends nothing. Its photos are copies of `chefs-table`, `pizza-night`, `market-day`, `happy-hour`, `garden-bowl` and `string-lights` from `shared/form-themes/photos/`, which lists their Unsplash sources. Check the page with `node marketing/restaurants/check.mjs`.
- `/schools` is the page for schools, in `schools/`. It’s about newsletters to families: ways to help at home through the year, and the best times to meet the teacher. Maple Street School and its newsletters are fictional samples, and the conference note saves and sends nothing. The English and Spanish notes are written by hand in `schools/main.js`; the app translates newsletters with AI, using each contact’s preferred language. Its photos are copies of `finger-paint`, `first-day`, `study-hall`, `building-bricks`, `fountain-pen`, `seedlings` and `reading-room` from `shared/form-themes/photos/`, which lists their Unsplash sources. Check the page with `node marketing/schools/check.mjs`.
- `/universities` shows how to tailor a campus invitation to prospective students, current students and alumni. Westbridge University and its newsletters are fictional. The sample copies text locally and sends nothing. The two banners come from `client/public/images/newsletter-artwork/`. The photos use `chess-club`, `reading-room` and `stadium-lights` from `shared/form-themes/photos/`, which lists their Unsplash sources. Check the page with `node marketing/universities/check.mjs`.
- `/dentists` is the page for dentists, in `dentists/`. It’s about newsletters to patients: tips for healthy teeth, common questions and the best times to book. Fern Street Dental and its newsletters are fictional samples, and the booking tip saves and sends nothing. The page makes no claim that ZIPP is HIPAA compliant, and tells practices to keep health details out of it; update that if it changes. Dentist Zippy appears in the hero and closing invitation. The brushing sample uses the app’s Minty Molar form style from `shared/form-themes/illustrations/`, and `brushing.webp` is its reduced-motion alternative. The photos are copies of `teddy-bear`, `orange-branch` and `mint-planter` from `shared/form-themes/photos/`, and `smile` from `client/public/images/newsletter-themes/`; both folders list their Unsplash sources. Check the page with `node marketing/dentists/check.mjs`.
- `/salons` is the page for barbers and salons, in `salons/`. It’s about newsletters to clients: hair and beard tips, news from the shop and when to come back. Copper Comb and its newsletters are fictional samples, and the note to come back saves and sends nothing. The beard sample uses the app’s Dapper Mane form style from `shared/form-themes/illustrations/`, and `beard.webp` is its reduced-motion alternative. The photos are copies of `barbershop` and `spa-day` from `shared/form-themes/photos/`, and `glow` and `aura` from `client/public/images/newsletter-themes/`; both folders list their Unsplash sources. Check the page with `node marketing/salons/check.mjs`.
- `/v3` is the year planner design, in `v3/`. Its theme comes from the app dashboard. `node marketing/v3/scripts/render-assets.mjs` renders its newsletter samples from the app's theme code and needs `cwebp`. Its plan details are in `v3/main.js`.

## Spanish

Each V1 page has a Spanish version at the same path under `/es/`. The header switches languages and preserves the query and fragment. The language is part of the URL. The V3 and V4 designs and the signed-in app are independent.

- The files in `es/` are Vite entry points. The build translates the English templates and shared footer with `i18n/es.json`. Add any new text, metadata and accessible labels there. The build reports missing translations.
- In scripts, use `t(english, spanish)` and `locale` from `i18n/locale.js` for messages and formatting. Keep IDs, data keys and visitor input independent of language.
- Add `--es` to the promo and forms render commands above to regenerate the Spanish graphics, clips and posters in `assets/es/`. The Spanish birthdays page uses the bakery cake photo because the phone in the English photo contains text.

## Development

This directory builds separately from the application. It uses Vite and Playwright from the repository's root install. Run these commands from the repository root.

- `npm --prefix marketing run dev` serves the page at http://localhost:5176. Sign-in and registration link to the application at http://localhost:5002.
- `npm --prefix marketing test` checks the homepage and Spanish site against the running server. Run `node marketing/i18n/check.mjs` for just the language and route checks. Set `PAGE_URL` to test another address or `SCREENSHOTS` to save full-page captures to an existing directory.
- `npm --prefix marketing run build` writes static files to `marketing/dist/`. Deploy them alongside an app that serves `/auth`, or set `APP_ORIGIN` to the app's absolute origin when building for a separate host. To preview with the local application, build with `APP_ORIGIN=http://localhost:5002` and run `npm --prefix marketing run preview`.

When serving both sites from one origin, route `/forms` and `/birthdays` to the signed-in app and their trailing-slash paths to marketing. A separate app origin avoids that overlap.

## Publishing to getzipp.net

From the repository root, use an authenticated Wrangler CLI to publish the public site. Only `marketing/dist/` is uploaded. The Worker serves the apex domain and leaves `/auth` for the application.

```sh
cd marketing
npm run build && npx wrangler deploy
```

Sign-in and registration will return 404 until the app serves `/auth` or the site is rebuilt with `APP_ORIGIN` set to the app's origin.

The product tour uses fictional samples. Drafts stay in the current page and disappear on reload. The monthly plan details in `index.html` are a snapshot of the public `/api/subscription/plans` response. Review them when prices or limits change.

The logo, Zippy, and Plus Jakarta Sans are from the application. Both bakery images are AI-generated illustrations of a fictional business. The font license ships in `public/`.

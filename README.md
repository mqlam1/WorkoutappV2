# Lockdown Fit

A workout tracker for push-ups, sit-ups, burpees, jumping jacks, pull-ups,
Aussie pull-ups, shadow boxing, and jump rope. Built with
Expo (React Native), so the same app runs on iOS and in a browser on your PC.

## Features

- **Log workouts** — pick exercises from the built-in library, log sets
  (reps, weight, duration, or rounds depending on the exercise), with a
  rest timer.
- **Built-in plans** — Bodyweight Basics, Push Pull Power, Full Week Grind,
  and a Quick Home Circuit, each broken into days you can start with one tap.
- **Progress** — workout count, streak, total sets, a weighted-volume
  chart, and per-exercise progress charts.
- **Timer** — interval rounds for shadow boxing / jump rope (with presets)
  plus a plain stopwatch.
- **Works offline** — everything saves to the device by default.
- **Optional cloud sync** — connect a free Supabase project to sync
  between your phone and your PC's browser (see `supabase/README.md`).

## Running it

Install dependencies once:

```bash
npm install
```

**On your PC (browser):**

```bash
npx expo start --web
```

This opens the app at `http://localhost:8081` in your default browser.
That's the "PC" build — no extra packaging needed, just open that URL on
any computer on the same network, or deploy it (see below) for a public link.

**On your iPhone, without building anything (fastest way to try it):**

1. Install the free **Expo Go** app from the App Store on your iPhone.
2. Run:
   ```bash
   npx expo start
   ```
3. Scan the QR code it prints with your iPhone's camera.

This is great for development, but Expo Go is a shared sandbox app — it's
not how you ship Lockdown Fit to the App Store under your own name. For
that, see below.

## Publishing the web build (optional)

To get a public link people can open on any PC:

```bash
npx expo export --platform web
```

This writes static files to `dist/`. Deploy that folder to any static host
(Vercel, Netlify, Cloudflare Pages, GitHub Pages, etc.) — it's a plain
single-page app.

## Getting it onto the Apple App Store

This requires **your own** Apple Developer Program account (**$99/year**,
enrolled at https://developer.apple.com/programs/) — that part can't be
done on your behalf. Once you have one, the build/signing itself doesn't
need a Mac or Xcode: Expo's EAS service builds and signs it in the cloud.

Already done for this project: logged in to EAS (`eas-cli`), the project is
configured and linked to the `mqlam1` Expo account (`eas.json` +
`expo.extra.eas.projectId` in `app.json`), and the bundle identifier is set
to `com.mqlam1.fitlog`. What's left:

1. Build for iOS:
   ```bash
   npx eas-cli@latest build --platform ios
   ```
   The first time, EAS will prompt you to log in with your Apple ID and
   will offer to create the App Store Connect app and signing
   certificates for you automatically — follow its prompts.
2. Once the build finishes, submit it to App Store Connect:
   ```bash
   npx eas-cli@latest submit --platform ios
   ```
3. Finish the listing (screenshots, description, privacy info) in
   [App Store Connect](https://appstoreconnect.apple.com), then submit it
   for Apple's review.

Full walkthrough: https://docs.expo.dev/deploy/submit-to-app-stores/

## Project structure

```
src/
  app/            expo-router screens (file-based routing)
  components/     reusable UI pieces (Button, Card, charts, timers, ...)
  hooks/          data-loading hooks (sessions, plans, exercise library)
  lib/            storage, Supabase client, sync, exercise/plan seed data
  store/          in-progress-workout state
supabase/         optional cloud sync: schema.sql + setup README
```

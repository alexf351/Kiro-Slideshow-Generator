# Fastlane panel setup

The **Fastlane** group in the sidebar shows your connected accounts and recent
posts with views / likes / saves / shares from [Fastlane](https://usefastlane.ai),
and can schedule a finished Fastlane library item to TikTok, Instagram Reels or
YouTube Shorts.

Your Fastlane API key lives only in Vercel. The browser talks to this app's own
`/api/fastlane` route, which adds the key on the server.

## 1. Add the environment variables

Vercel → project **kiro-slideshow-generator** → **Settings → Environment
Variables** (Production, plus Preview if you test on previews):

| Variable | Value |
| --- | --- |
| `FASTLANE_API_KEY` | your Fastlane API key |
| `FASTLANE_ADMIN_TOKEN` | a long random password you make up (16+ characters). Unlocks stats **and** scheduling. |
| `FASTLANE_READ_TOKEN` | *(optional)* a second password that only unlocks stats. Give this one to an automation that should read numbers but never post. |

Then **redeploy** (Deployments → latest → Redeploy). Env vars only reach new
deployments.

Why the admin token: the production URL is public, so without it anyone who
found `/api/fastlane` could read your stats or schedule posts with your key.
Until `FASTLANE_ADMIN_TOKEN` (or the read token) is set, every Fastlane route
answers "locked".

## 2. Use it

1. Open the app → **Fastlane** in the sidebar.
2. Paste the same `FASTLANE_ADMIN_TOKEN` value into **Panel token** (saved in
   this browser only).
3. **Load accounts & stats**.
4. To schedule: **Load library** → pick an item, platform, account and time →
   **Review & schedule…** → confirm the dialog. Scheduled posts get a
   **Cancel this post** button (also confirmed).

## What the route can and can't do

`/api/fastlane?op=…`: `status`, `connections`, `posts`, `post`, `content`,
`content-item`, `analytics`, `stats` (read-only), plus `schedule` and `cancel`
(admin token + `confirm: true` in the body).

Not exposed on purpose: Blitz generation (`POST /blitz`), deleting content,
and editing angles or preferences.

Fastlane allows 20 requests a minute per workspace; the panel's refresh uses 3.

## Studio lock (slide upload, phone gallery, image proxy)

Three more routes use the same panel password: `POST /api/tiktok/upload` and
`POST /api/gallery` (they write to your public Blob store) and
`GET /api/proxy-image` (it fetches images for you). The app sends the password
you saved in the Fastlane / Generate panel with each of those requests.

| Variable | Value |
| --- | --- |
| `STUDIO_AUTH_MODE` | *(optional)* `same-origin` (the default when unset) or `enforce`. |
| `STUDIO_ADMIN_TOKEN` | *(optional)* a separate password for these three routes. Leave it unset to reuse `FASTLANE_ADMIN_TOKEN`. The browser saves one panel password, so if you set this, that is the value to paste into the panel. |

- **`same-origin` (default):** a request passes with the right password, **or**
  when it comes from this site's own pages. Nothing changes for you after a
  deploy, with or without a saved password. This stops other websites and
  people who just paste the URL. It does not stop a script that fakes the
  browser's `Origin` / `Referer` headers.
- **`enforce`:** the password is required. This is the real lock.

When to switch: open **Fastlane** in the sidebar. Under the intro text it shows
the lock's state. When it says *"This browser's password already works, so you
can set STUDIO_AUTH_MODE=enforce"*, add `STUDIO_AUTH_MODE` = `enforce` in Vercel
and redeploy. Do the same check in every browser you use the Studio from first.
If a locked request is refused, the app shows a message asking you to paste the
panel password; to back out, remove `STUDIO_AUTH_MODE` and redeploy.

Notes:
- With no `FASTLANE_ADMIN_TOKEN` / `STUDIO_ADMIN_TOKEN` set (or one shorter than
  16 characters) there is nothing to enforce with, so these routes stay on the
  same-origin check even if `STUDIO_AUTH_MODE=enforce`. The panel says so.
- `FASTLANE_READ_TOKEN` never unlocks these routes.
- Still public on purpose: the phone gallery page (`GET /api/gallery?d=…`, opened
  from the QR code), `GET /api/tiktok/media` (TikTok fetches slides from it),
  `GET /api/scrape-tiktok` and `GET /api/proxy-tiktok-image`.


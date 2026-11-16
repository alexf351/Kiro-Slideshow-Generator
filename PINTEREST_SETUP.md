# Pinterest boards setup

The stock photo search has a **Pinterest** tab that browses **your own
Pinterest boards** and saves pins into the media bank as slide backgrounds.

Your Pinterest access token lives only in Vercel. The browser talks to this
app's own `/api/pinterest` route, which adds the token on the server.

## What it can and can't do

Pinterest's official API (v5) only reaches **your** account:

- list your boards
- list the pins on a board
- search the pins you've saved

It **can't** search all of Pinterest. So the workflow is: save the photos you
like to boards (for example "Iro · Work / Career" and "Iro · Hustle"), then
pick a board in the app. Video pins are skipped; carousel pins use their first
image.

## 1. Get an access token

1. Go to [developers.pinterest.com](https://developers.pinterest.com/), sign
   in with the Pinterest account that owns the boards, and create an app.
2. Request **Trial access** for the app.
3. Generate an access token for your own account with these scopes:
   `boards:read`, `pins:read`. (Add `boards:read_secret` and
   `pins:read_secret` if you want secret boards too.)

Pinterest access tokens expire. When boards stop loading with "Pinterest
refused the access token", generate a new one and replace it in Vercel.

## 2. Add the environment variable

Vercel → project **kiro-slideshow-generator** → **Settings → Environment
Variables** (Production, plus Preview if you test on previews):

| Variable | Value |
| --- | --- |
| `PINTEREST_ACCESS_TOKEN` | the token from step 1 |

The route is locked with the **same panel token as the Fastlane panel**
(`FASTLANE_ADMIN_TOKEN`, or the read-only `FASTLANE_READ_TOKEN`). If you
haven't set one up yet, follow [`FASTLANE_SETUP.md`](FASTLANE_SETUP.md) step 1.

Then **redeploy** (Deployments → latest → Redeploy). Env vars only reach new
deployments.

## 3. Use it

1. Paste the panel token into the **Fastlane** panel's **Panel token** field
   (once per browser).
2. Open **Library → Search Stock → Pinterest**. Your boards load as chips.
3. Tap a board to see its pins, **Load more** for the next page, or search
   your saved pins. Tap a photo to save it to the media bank.

## The route

`/api/pinterest?op=…` (GET only, panel token in `x-fastlane-panel-token`):

| Op | What it does |
| --- | --- |
| `status` | what's configured + your access level (no token needed) |
| `boards&bookmark=` | your boards |
| `pins&board=<id>&bookmark=` | pins on one board |
| `search&q=<text>&bookmark=` | search your saved pins |

Image bytes go through `/api/proxy-image`, because `i.pinimg.com` sends no
CORS headers and slide export needs same-origin bytes.

## Photo rights

Pins are usually other people's photos. Pinterest's API terms and the
photographers' copyright still apply when you post them, so prefer boards of
photos you're allowed to use.

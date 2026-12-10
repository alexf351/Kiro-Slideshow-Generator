# Moving Slideshow Studio into Growth OS

The Studio keeps all saved work in the browser, under the address it is served from
(today `https://kiro-slideshow-generator.vercel.app`). A browser never shares that storage with
another address, so the day the Studio is served from a Growth OS address the drafts, library
photos and history would look empty. This document covers:

1. [What the Studio saves in the browser](#1-what-the-studio-saves-in-the-browser)
2. [The backup file](#2-the-backup-file)
3. [Moving your saved work, step by step](#3-moving-your-saved-work-step-by-step)
4. [What is not carried](#4-what-is-not-carried)
5. [Ways to mount the Studio inside Growth OS](#5-ways-to-mount-the-studio-inside-growth-os)
6. [Creative metadata for Growth OS](#6-creative-metadata-for-growth-os)
7. [What was checked, and what was not](#7-what-was-checked-and-what-was-not)

Nothing here changes how the Studio works today. The existing "Export backup" and "Import backup"
buttons, every export, every preset and every deck behave as before.

---

## 1. What the Studio saves in the browser

Everything is in two places: `localStorage` and IndexedDB. There is no `sessionStorage`, no
Cache Storage, no service worker, and no cookie written by the page. The slide engine
(`kiro_slideshow_engine_v3.html`) runs in an iframe of the same address and writes two
`localStorage` keys of its own.

A test (`app/scripts/test-backup.mjs`, "the schema matches the app's own storage code") reads the
app's source and fails the build if a storage key or database appears that this table and the
backup do not know.

### localStorage

Browsers allow about 5 MB of `localStorage` per address in total.

| Key | What it holds | Typical size | Secret? |
| --- | --- | --- | --- |
| `kiro_slideshow_generator_state_v2` | One JSON object. The open deck (`jsonText`, `caption`, `preset`, `slideBgs`, `slideBgAdjust`, `mascot`, `variant`, `platform`) and the settings (`design` brand kit, `claudeModel`, `nativeTextOverlay`, `attribution`, `attrPresets`). | 2 to 20 KB. More if a watermark logo is set: it is stored inside as a data URL. | **Partly.** The fields `anthropicKey`, `openaiKey`, `pexelsKey`, `unsplashKey`, `pixabayKey` are API keys. |
| `kiro_tiktok_token` | TikTok access token from "Connect TikTok". | Under 1 KB | **Yes** |
| `kiro_fastlane_panel_token` | The panel password (Fastlane, Generate; also sent as `x-studio-token` to the locked endpoints). | Under 1 KB | **Yes** |
| `kiro_pref_*` (`theme`, `safeZone`, `captionTone`, `videoPace`, `remixTarget`, `batchSmart`, `audioNote`, `scheduleHour`, `ideaNiche`) | Small preferences, one short string each. | Bytes | No |
| `kiro_swipe_hint` | Swipe hint on or off. | Bytes | No |
| `kiro_fav_formats` | List of favourite format keys. | Bytes | No |
| `kiro_hashtag_sets` | Saved hashtag sets (up to 40). | Under 10 KB | No |
| `kiro_brand_brain` | Brand notes: niche, audience, voice, product, notes. | Under 5 KB | No |
| `kiro_trends_csv` | The last TikTok analytics CSV pasted into Trends. | 1 to 200 KB | No |
| `iro_onboarded_v1` | "Welcome was shown". | Bytes | No |
| `kiro_text_overlays` (engine) | Text and photos placed on slides in the editor. Pasted photos are stored inside as data URLs. | Bytes, up to a few MB with pasted photos | No |
| `kiro_slides_json` (engine) | The slide JSON the engine last rendered. | 2 to 20 KB | No |
| `kiro_drafts` | Old location of drafts. The app moves it into IndexedDB once and deletes it. Usually absent. | - | No |
| `kiro_growthos_ledger` (new) | Which Growth OS production id belongs to which piece, and its revision. Ids and counters only. | Under 50 KB | No |

### IndexedDB

| Database (version) | Store | What it holds | Typical size | Secret? |
| --- | --- | --- | --- | --- |
| `kiro_drafts_db` (1) | `drafts` | Saved drafts: name, deck JSON, caption, backgrounds, overlays, a small preview image. The app keeps the newest 300. | 5 to 50 KB each; more with pasted photos | No |
| `kiro_media_bank` (2) | `items` | Library photos: the image itself (a Blob), its name, set, and for stock photos the provider and photographer. | 0.1 to 5 MB each. This is where the bulk is. | No |
| `kiro_media_bank` (2) | `sets` | Library sets (folders). | Bytes | No |
| `kiro_media_bank` (2) | `posts` | Post history: caption, format, scores, stats, and a thumbnail image. | 10 to 100 KB each | No |

### Cookies

One, set by the server and not readable by the page: `tt_state` (HttpOnly, 10 minutes), used once
while connecting TikTok. It is not saved work and is not carried.

The sizes above are estimates from the code and from test data. They were not measured in the
owner's browser (see section 7).

---

## 2. The backup file

Settings → Backup → **Move to a new address · full backup** makes one file,
`iro-studio-YYYYMMDD-HHMM.studio-backup.zip`, with everything in section 1 that is not a secret.

The older **Export backup** button in the same card is unchanged. It writes a small JSON file with
the post history, the open deck and settings (without API keys), drafts, hashtag sets and favourite
formats. It does not hold library photos, library sets, the brand brain, the trends CSV, text placed
on slides, the theme and other preferences, or any login.

**Restore…** reads that older file too (`app/src/studioBackup/legacyBackup.ts`). It lays the file
out as a Studio backup in memory and then treats it like any other: every item is compared with
what is already in the browser, the summary shows what would be added, kept or replaced, merge is
the default, and nothing that exists only in the browser is deleted. The summary says which things
were never in such a file and how many slide backgrounds point at a library photo that is not in
it. The older **Import backup** button still works; its confirm now says that it replaces the deck
open in the editor, the brand kit and the editor settings, and posts with the same id.

### Why a ZIP, and why without compression

- **One file the owner can open.** Any computer opens a ZIP. Inside, the photos are ordinary image
  files and the rest is readable JSON, so the content can be inspected without the Studio.
- **Large media without large memory.** Entries are stored, not compressed. The file is assembled
  as a list of parts in which each library photo is the browser's own handle to the stored image,
  so the photos are streamed from disk into the download rather than held in memory together.
  Reading works the same way: the index at the end of the file is read first, then one entry at a
  time. The most memory used at once is about the size of the largest single item (each item is
  read once to compute its checksum; browsers offer no streaming SHA-256).
- **No new dependency.** The writer and reader are about 200 lines in
  `app/src/studioBackup/zipContainer.ts` and reuse the CRC code the Studio already has for the
  slide ZIP. Compression would need a library or a second code path, and photos (JPEG, PNG, WebP)
  do not shrink anyway.
- **Limits.** Plain ZIP: up to 4 GiB and 65,534 files. A larger library is refused at export with
  a clear message. ZIP64 was left out on purpose; a browser profile with more than 4 GiB of Studio
  photos is not expected.

### Layout

```
manifest.json
local-storage/0001-<key>.txt                 one file per localStorage key, the value as saved
indexeddb/<database>/<store>/000001.json     one file per record
media/<sha256>.<ext>                         each distinct image once, named by its checksum
secrets/saved-keys-and-passwords.json        only when asked for
```

The ZIP comment is `growth-os.studio-backup/v1 manifest-sha256=<hex>`, so the manifest itself is
covered by a checksum.

`manifest.json`:

| Field | Meaning |
| --- | --- |
| `format` | `growth-os.studio-backup/v1` |
| `created_at` | When the file was made (UTC). |
| `origin` | The address it was made at. |
| `app` | `name` (`slideshow-studio`), `version` (package version), `commit` (short git commit on a Vercel build; `null` in local builds). |
| `includes_secrets` | `true` only when the box was ticked. |
| `counts` | Number of settings, records per store, media files, secrets, entries, and total bytes. |
| `local_storage[]` | For each key: file path, size, `sha256`. For the settings object also which key fields were left out and the original field order. |
| `indexeddb[]` | For each database and store: every record's key, file path, size, `sha256`, and the media files it uses. |
| `media[]` | For each image: path, size, `sha256`, type. |
| `secrets` | `null`, or the path, size and `sha256` of the secrets file. |
| `excluded` | Names (never values) of the keys and fields that were left out as secrets. |

Images inside a record (a library photo, a post thumbnail) are replaced in the record's JSON by a
reference to the media file. Other values that JSON cannot hold (dates, missing values and so on)
are tagged so they come back exactly.

### Keys and passwords

Left out by default: the five API key fields, the TikTok token and the panel password. What counts
as a secret is decided by name, so a key added to the app later is left out too: a storage key
whose name contains `token`, `secret`, `password`, `credential`, `auth` or `api_key`, and a
settings field whose name ends in `Key` or contains `token`, `secret`, `password` or `credential`. A settings object that cannot be read is treated as a
secret as a whole.

Ticking **include saved keys and passwords** shows a warning, asks once more, and then writes them
to the one file `secrets/saved-keys-and-passwords.json`. Nothing in the code prints or logs a
secret; the tests search every byte of a default backup for the fixture secrets.

On restore, secrets in a file are written only if the box "This file contains saved keys and
passwords. Restore them too." is ticked. A crafted file cannot slip a secret in through the
ordinary section: secret-named keys and fields there are ignored.

### Restore

1. **Check first, write nothing.** Format name and version, the manifest checksum, that every
   entry the manifest lists exists with the stated size and `sha256`, that nothing unlisted is in
   the file, the size limits, and that every record decodes. A truncated or damaged file, a wrong
   checksum, a file over the limits, something that is not a backup, and a `v2` or later file
   ("made by a newer version of the Studio") are each refused with a message and nothing is
   written.
2. **Summary.** For each kind of item: how many are in the backup, how many are new here, already
   here (identical), and kept or replaced (present here with different content).
3. **Choose.**
   - **Merge (keep existing, add missing)**: nothing that exists here changes.
   - **Replace (the backup wins where both have an item)**: items in both places take the backup's
     content. Items that exist only in this browser are **not deleted** in either mode.
4. **Write.** If the browser reports too little free space the restore does not start. If a write
   fails part-way (storage full), everything already written is undone and the previous state is
   back. Then the page reloads.

Importing the same file twice gives the same state as importing it once.

How single items are matched:

- Drafts, library photos, sets, posts: by their id.
- Hashtag sets: by id inside the list. Favourite formats: the two lists are joined.
- The settings object: the open deck is treated as one unit, each other setting on its own. A
  value still at its factory default counts as "not set here yet", so on a freshly opened Studio a
  merge brings the old deck and settings in. Once you have changed something at the new address,
  merge keeps your change.
- Other preferences: whole value, same "factory default" rule.

The app keeps only the newest 300 drafts. If a merge would go past that, the summary says so
before you restore.

### Code

Framework-free modules in `app/src/studioBackup/` (`format`, `zipContainer`, `valueCodec`,
`storage`, `studioSchema`, `exportBackup`, `importBackup`, `browserStorage`). They import nothing
from React or the app except the CRC helper, so a Growth OS page at another address can use the
same code. The settings block itself is `app/src/StudioBackup.tsx`.

---

## 3. Moving your saved work, step by step

Do this once per browser that has saved work (each browser and each device has its own storage).

**At the old address**

1. Open the Studio at the old address in the browser you normally use.
2. Open **Settings**, find the **Backup** card, open **Move to a new address · full backup**.
3. Leave "include saved keys and passwords" unticked (see section 4), and press
   **Back up everything**.
4. A message confirms the file with its size and counts, for example
   "Backup saved (29 MB): 4 drafts, 5 library photos, 3 posts. No keys or passwords inside."
   Note the three numbers.

**At the new address**

5. Open the Studio at the new address in the same browser.
6. **Settings** → **Backup** → **Move to a new address · full backup** → **Restore…** and pick
   the file.
7. Wait for "checked, every checksum matches" and the summary table. On a fresh address almost
   everything is in the "New here" column.
8. Leave **Merge** selected and press **Restore (merge)**. The page reloads.

**Verify**

9. Drafts: the count next to **Drafts** in the sidebar equals the number from step 4. Open one.
10. Media: the library shows your photos. Open a large one.
11. Performance: the post history is there.
12. The deck that was open at the old address is open here, with its caption and brand kit.
13. Optional, strict: press **Restore…** with the same file again, before changing anything.
    Every row must now be in the "Already here" column, and the note under the table reads
    "Everything in this backup is already here: nothing needs to be written." Press Cancel.

**Then**

14. Re-enter what is not carried (section 4).
15. Keep the backup file until you have worked at the new address for a while. The old address
    still has its own copy of everything; nothing is removed there.

If the restore reports that the browser has no room, nothing was changed. Free space (or remove
other sites' data) and run the same restore again.

---

## 4. What is not carried

| Item | Why | What to do at the new address |
| --- | --- | --- |
| API keys (Anthropic, OpenAI, Pexels, Unsplash, Pixabay) | Secrets, left out by default. | Paste them again in Settings. Or tick the box when backing up and again when restoring; then keep the file private and delete it afterwards. |
| Panel password | Secret, left out by default. | Paste it again in the Fastlane or Generate panel. |
| TikTok login | The token is a secret. Carrying it is possible with the box, but it expires, and the TikTok app must accept the new address anyway (below). | Press **Connect TikTok** again. |
| `tt_state` cookie | A 10-minute helper for the TikTok login. | Nothing. |
| Items that exist only at the new address | Never deleted by a restore. | Nothing. |
| Anything stored on servers | Not browser data: uploaded slides for the phone hand-off (Vercel Blob), Fastlane's own library and schedule. | Nothing; these do not depend on the browser. |

Server settings the new deployment needs (names only; values are in the current Vercel project):
`STUDIO_ADMIN_TOKEN`, `STUDIO_AUTH_MODE`, `FASTLANE_API_KEY`, `FASTLANE_ADMIN_TOKEN`,
`FASTLANE_READ_TOKEN`, `GENERATE_ADMIN_TOKEN`, `GENERATE_MAX_USD`, `OPENAI_API_KEY`,
`SUME_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`,
`TIKTOK_REDIRECT_URI`.

TikTok: the redirect address `https://<new address>/api/tiktok/callback` must be added in the
TikTok developer portal and set as `TIKTOK_REDIRECT_URI`, or "Connect TikTok" fails at the new
address.

---

## 5. Ways to mount the Studio inside Growth OS

Two facts shape every option:

- **Storage follows the address.** Each change of address needs one backup and restore, per
  browser. Pick the final address once.
- **The 12-function cap.** The Studio has exactly 12 serverless functions in `api/`, the Vercel
  Hobby limit for one deployment. It has no room for another function, and it cannot be merged
  into a project that has functions of its own without going over.

### A. The same code at a new address (its own deployment)

The Studio stays its own Vercel project and gets a Growth OS address, for example
`studio.<growth-os-domain>`. Growth OS links to it.

- Needs: the domain on the Studio project, the server settings from section 4, the TikTok redirect
  address, and one backup and restore per browser.
- Code changes: none.
- Function cap: unchanged, 12 of 12 in the Studio project; Growth OS keeps its own budget.
- Storage: the Studio's own, shared with nothing.

### B. Reverse proxy under one domain

Growth OS serves `https://<growth-os-domain>/studio/...` and forwards those requests to the Studio
deployment.

- Needs code changes in the Studio that do not exist today:
  - a base path for the built page (`base: '/studio/'` in Vite);
  - every API call uses the absolute path `/api/...` (about 15 call sites, plus the rule in
    `studioFetch.ts` that decides which requests get the panel password). Under one domain these
    collide with Growth OS's own `/api/...`, so they need a prefix (`/studio/api/...`) or Growth OS
    must forward each Studio API path one by one;
  - the TikTok callback path and redirect address.
- Function cap: forwarding does not add functions to Growth OS; the 12 stay in the Studio project.
- Storage: the Studio's data then lives under the Growth OS address, next to Growth OS's own
  `localStorage`. The Studio's keys all start with `kiro_` or `iro_`, and the backup only touches
  those, so they do not mix, but both apps share one 5 MB `localStorage` budget.
- Still one backup and restore, because the address changes.

### C. An iframe inside a Growth OS page

Growth OS shows the Studio in a frame while the Studio stays at its own address.

- **Browsers partition storage in third-party frames.** Safari, Firefox and Chrome give a framed
  page a separate storage area per embedding site. If the Studio's address and the Growth OS
  address are different sites, the Studio inside the frame sees none of the drafts and photos
  saved when the Studio is opened directly, and the other way round. Two `*.vercel.app` addresses
  count as different sites.
- The same rule breaks "Connect TikTok" in a cross-site frame: the helper cookie is set from
  inside the frame, where browsers block or partition it, and the login window cannot read it.
- If both are on the same registrable domain (`app.example.com` framing `studio.example.com`),
  the frame is same-site: storage is the same as when the Studio is opened directly, and the
  login cookie works.
- Also needed: the frame must allow downloads and clipboard writes, and Growth OS must not send
  headers that forbid framing.
- Function cap: unchanged.

### Recommendation

**A, at a subdomain of the Growth OS domain** (`studio.<growth-os-domain>`), not at another
`vercel.app` name.

- No Studio code changes and no risk to the daily workflow.
- The 12-function cap is untouched on both sides.
- One move of saved work, with the backup from section 2.
- It keeps C open for later without a second move: a same-site frame sees the same storage. It
  avoids B's rewrite of every API path.

Choose B only if a single address is a hard requirement, and plan the API-path work first.

---

## 6. Creative metadata for Growth OS

Growth OS wants one small JSON record per finished piece, in the shared format
`growth-os.creative/v1` (the same record VidGen writes). It records which creative choices went
into the piece. Writing it changes no existing output.

### How a finished slideshow leaves the Studio today

| Path | What comes out | Record |
| --- | --- | --- |
| **Download slides (.zip)** | `iro_<preset>_<time>.zip` with `slide-01.jpg` …, `posting.txt` | **`growthos.json` is added to the ZIP** |
| Export PDF | `iro_<preset>_<time>.pdf` | Use the command below |
| Export as video | `iro_<preset>_<time>.mp4` or `.webm`, made by the engine | Use the command below |
| Send to phone | Slides uploaded to `/api/tiktok/upload`, a gallery page and a QR code | Use the command below |
| Send to TikTok | Slides sent to the TikTok inbox through `/api/tiktok/post` | Use the command below |
| Fastlane panel | Schedules items already in Fastlane's library | None: the Studio does not produce the piece there |
| Save to history | A row in the post history (browser) | None: nothing leaves the tool |
| Agent path | `decks/<slug>.json` and `decks/<slug>.cover.jpg` committed to the repository; they are bundled at build time and appear under "Ready decks". Deck JSON follows `IRO_SLIDESHOW_JSON_SPEC.md`. | `app/scripts/growthos-deck.mjs` |

There is no Post Bridge code in this repository. Nothing in this work posts or schedules anything.

### In the Studio page

- **Download slides (.zip)** now also contains `growthos.json`. Slide names, `posting.txt` and the
  ZIP's name are as before. `outputs` lists each slide image with its `sha256` and size, by its
  name inside the ZIP.
- **Command palette → "Download Growth OS record (.json)"** saves the same record on its own
  (`iro_<preset>_<time>.growthos.json`) for the PDF, video, phone and TikTok paths. It describes
  the slide images as captured at that moment.
- If the record cannot be built, the ZIP is made without it and one warning line goes to the
  browser console.

What is filled in:

| Field | From |
| --- | --- |
| `production_id`, `revision` | Made once per piece and kept in `kiro_growthos_ledger`. The piece is the saved draft the deck belongs to; without a draft, the format plus the opening slide. Exporting again keeps the id and raises `revision`. |
| `tool_version` | Short git commit of the build on Vercel; `null` in a local build. |
| `title` | The draft's name. `null` when the deck is not a saved draft. |
| `variables.hook_text` | The first slide's headline as a viewer reads it: line breaks kept as line breaks, formatting tags removed, nothing else changed. `null` when "native text overlay" is on (the hook slide is rendered without text; flag `hook_text_not_rendered`) and for the two formats with no hook slide, `meme_pov` and `app_rating` (flag `no_hook_slide`). |
| `variables.format`, `variables.template_id` | The preset key, for example `prompt_pack`. |
| `variables.slide_count` | The number of slide images exported. |
| `variables.caption` | The caption box. |
| `variables.aspect_ratio` | The brand kit's output shape, for example `9:16`. |
| `source.reference_urls` | The TikTok post the deck was cloned from, when it was. |
| `tool_data.image_sources` | Per slide: library photo (with the provider, photographer and links the library stored), pasted address, or inline image. |
| `tool_data` (other) | Chat look, mascot, brand colours, whether a watermark and a sound note exist, native text overlay on or off. |

What stays `null` because the Studio does not know it for certain: `agent`, `hook_type`,
`persona`, `voice`, `gameplay_footage`, `app_clips`, `audio`, `caption_style`, `duration_seconds`,
`language`, `cost.estimated_usd`, `intended.platform`, `intended.account`, `finding_id`,
`concept_id`, and every photo `licence` (the library stores who took a photo, not its licence; the
provider is never read off a web address).

Free text (title, caption, hook) is checked: anything shaped like an API key, a token, an e-mail
address or a home folder is replaced by `[removed]` and the record gets the flag `text_scrubbed`.
A photo link or reference link with such content is dropped (`image_link_removed`,
`reference_url_removed`). Paths must be relative. The page never holds a Growth OS token and sends
nothing to Growth OS.

One limit: the record describes the editor at the moment of export. If the deck was edited after
the last Render and not rendered again, the slide images are from the earlier render while the
hook and caption are the current text. The ZIP's `posting.txt` has always worked the same way.

### For agents: a deck in `decks/`

From the repository root, after `cd app && npm ci` once:

```bash
# The deck file itself (not rendered): writes decks/<slug>.json.growthos.json
node app/scripts/growthos-deck.mjs decks/<slug>.json

# Rendered slide images in a folder: writes <folder>/growthos.json
node app/scripts/growthos-deck.mjs decks/<slug>.json --slides out/<slug> --aspect 9:16
```

- Reads the deck, writes that one file. It does not change the deck, render or post.
- `title`, `caption`, format and hook come from the deck. `slide_count` is filled only with
  `--slides` (the number of images in the folder); for a deck file alone it is `null` and
  `tool_data.deck_slide_objects` gives the number of slide objects in the JSON.
- Stated facts go in through flags: `--aspect`, `--hook-type`, `--language`, `--finding`,
  `--concept`, `--reference <url>` (repeatable), `--platform`, `--account`. Environment:
  `GROWTH_OS_AGENT` (for example `duet`), `GROWTH_OS_WORKSPACE` (default `iro`).
- Run again: same `production_id`. If the record's content changed, `revision` goes up by one. If
  nothing changed, the file is left alone.
- `--dry-run` prints the record and writes nothing.
- Exit code 0 when the record is written or already up to date; 1 for an unreadable deck or wrong
  arguments.
- Records for decks are meant to be committed next to the deck. The Studio's "Ready decks" list
  ignores `*.growthos.json`.

No record was generated for the decks already in the repository. Records are for pieces made from
now on; nothing was back-filled or guessed.

### Sending to Growth OS

The deck command sends the record only when **both** `GROWTH_OS_URL` and `GROWTH_OS_TOKEN` are set
in its environment:

```
POST {GROWTH_OS_URL}/api/v1/productions
Authorization: Bearer {GROWTH_OS_TOKEN}
```

10-second timeout, one retry on a network error or a 5xx answer. A failed send is one warning
line; the file is still written and the exit code stays 0. The token is never printed, is sent
only over https (plain http is accepted for `localhost` only), and is not carried across a
redirect. `--no-send` turns sending off.

The Studio page does not send. Doing that safely needs a server-side function to hold the token,
and the Studio is at the 12-function cap. Later options: Growth OS reads `growthos.json` from an
uploaded ZIP; or, once the Studio is on the Growth OS domain, the page posts to a Growth OS
endpoint that uses the owner's Growth OS login instead of a token in the page.

---

## 7. What was checked, and what was not

### Checked

In Node (`cd app && npm test`, also part of `npm run build`):

- `test-backup.mjs`, 230 checks: round trip of every store into an empty profile, byte for byte,
  with a 3.4 MB image among the fixtures; merge keeps; replace replaces; importing twice; each of
  corrupt, truncated, wrong checksum, newer version, oversize refused with nothing written;
  storage running out at every write point leaves the previous state; secrets absent unless asked
  for; crafted files.
- `test-growthos.mjs`, 131 checks: fields from fixtures and from the committed deck; unknown stays
  `null`; no secrets, e-mail addresses or absolute paths; stable id with rising revision; the deck
  command in a temporary folder; sending against a stand-in server on `127.0.0.1` only.
- Six mutation checks: the code was broken on purpose (checksum comparison skipped; rollback
  removed; key fields left in the settings; id label not cleaned; revision not raised; language
  guessed) and the tests failed each time; the code was then restored.

In a real browser (Chromium through Playwright, a local production build, device scale 1):

- Backup at `http://localhost:4173` (29 MB, with 10 MB and 19 MB images), restore at
  `http://127.0.0.1:4174`, which the browser treats as a different address. Every IndexedDB record
  and image compared equal; the app showed the restored drafts and photos; a second import changed
  nothing; truncated, corrupt, foreign and old-format files were refused in the interface with
  nothing written; merge and replace on an edited draft; a storage-full restore left the state
  intact.
- The slide ZIP contains `growthos.json` with checksums matching the slides in the same ZIP; a
  second export kept the id with revision 2; the id survived a reload; a forced failure still
  produced the ZIP.

### Not verified

- **The real addresses.** The move was tested between two local addresses, not from
  `kiro-slideshow-generator.vercel.app` to a Growth OS address. No deployment was made.
- **The owner's real data and its size.** Sizes in section 1 are estimates. The largest file
  tested was 29 MB in a browser; a multi-gigabyte library was not tried.
- **Safari and Firefox, and phones.** Only desktop Chromium was run. The code avoids features
  Safari lacks, but iOS Safari's handling of large downloads and of its storage limits was not
  tested.
- **The "not enough room" check before a restore.** Chromium did not report the reduced quota set
  for the test, so that early check did not trigger in the browser. The restore then failed while
  writing and was rolled back correctly. The early check is tested in Node only.
- **Growth OS itself.** No request was sent to a real Growth OS. `POST /api/v1/productions` was
  tested against a stand-in server that follows the contract text.
- **The partitioning behaviour in section 5.** It is described from how browsers document it. No
  frame test was run.
- **TikTok login at a new address.** Not tested; it needs the TikTok developer portal.
- **PDF, video, phone and TikTok exports** do not attach a record by themselves; the palette
  command covers them and was tested for the slide images only.
- **A deck edited after the last render** (see the limit in section 6) is not detected.

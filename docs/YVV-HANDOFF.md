# "Open in Your Content Vibe" — Your Visual Vibe hand-off (PATCH ONLY)

_v4: the patch file is unchanged and still applies cleanly to the current `visual-vibe/index.html` (dry run). What changed is the receiver: Your Content Vibe v4 reads `#kit=` on load, also takes the real **Download brand kit (.txt)** and the **Backup (.json)** by drop/paste, and shows what it imported (colors, fonts, archetypes, voice words, avoid words). See also docs/FYF-HANDOFF.md._

**Status:** designed and tested on a scratch copy. **Not applied to the live Your Visual Vibe.** The patch file is
`handoff/yvv-open-in-your-content-vibe.patch` (one file: `visual-vibe/index.html`).

## What the user sees
- Brand Studio, last step ("Take it to Canva"): a new button **Open in Your Content Vibe** next to Copy brand kit.
- Both **Export ▾** menus (board and studio): a new item **Open in Your Content Vibe**.
- It opens Your Content Vibe in a new tab with their colors, fonts, archetypes, business name, offer and voice words already filled in.

## How it works
1. `contentVibeKit()` builds a small payload from the studio design: `person{name,biz,offer}`, `archetypes{primary,secondary}`,
   `current.palette[{role,name,hex}]`, `current.fonts{headline,body,accent}`, optional `handle`, and `brandVoice{voice,avoid}` (only when the birth-details session is active).
   About 1 KB. **No birth data, no photos, no moodboard.**
2. `openContentVibe()` base64url-encodes it and opens `CONTENT_VIBE_URL + "#kit=…"`.
3. The **URL hash is never sent to any server**, so nothing is logged and no new endpoint or secret is needed on either side.
4. Your Content Vibe (already built) reads `#kit=`, imports it as the brand kit, then removes the hash from the address bar.
   The payload has the same shape as the real Visual Vibe export, so the existing importer handles it.
- Alternative (not built): `window.open` + `postMessage` handshake. Only needed if payloads ever get large or we want a reply; the hash is simpler and private.

## To apply later (after Zach's go)
1. Confirm the final address and set `CONTENT_VIBE_URL` (placeholder: `https://yourcontentvibe.com/`).
2. In `visual-vibe/`: `patch -p1 < handoff/yvv-open-in-your-content-vibe.patch`
3. YVV's sign-in build regenerates from that file: `python3 site-worker/login/build_login.py` (builds `app.html`), then YVV's normal QA and the usual deploy route for Becca (backup + rollback first). This patch touches no worker code, vars or secrets.
4. Add one QA step: click the button on a finished design and confirm the kit arrives.

## Tested
- Patch applies cleanly to a scratch copy of the current `index.html`; live source byte-identical afterwards.
- Added functions run against the sample export in Node: payload has 5 colors, 3 fonts, voice words, handle, and no chart/birth data.
- Your Content Vibe's receiver: browser test imports a hash payload (name, archetypes, palette, fonts, handle, voice) and clears the hash; a corrupt hash shows a friendly message.

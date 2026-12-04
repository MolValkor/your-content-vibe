# Account sync — how it works, and how it will plug into the hub

**Today:** kits, calendar items and campaigns save on this device first. Optional prototype sign-in on the *local* Node server stores a copy under your email so you can restore them on another browser profile. Nothing is deployed. Photos and logos stay on the device and are never uploaded.

## What you see
- A small status pill in the header: **On this device**, **Syncing…**, **Synced · you**, or **Offline · saved here**.
- Click it to enter an email (prototype only — no password). The kit, calendar, campaigns and posting-day defaults then copy to the local server and merge back when you sign in elsewhere.
- If the server is down, edits stay on the device and sync when it is back.

## How it is built
- **Local-first.** Every change is written to this browser immediately. A short moment later, if you are signed in, the client sends a snapshot to `/api/sync` and merges whatever the server already has.
- **Merge rules:** the later edit wins, per thing. A newer kit replaces an older kit. Calendar items and campaigns are merged by id. Deleting a post leaves a short “tombstone” so it does not come back from the other side.
- **The same API** is implemented three ways:
  1. The local Node server (a file store in `data/sync/` on this machine) — this is what the prototype uses.
  2. A Cloudflare Worker + D1 version in `sync/` and `worker/` — **code only, not deployed**. Schema: `sync/schema.sql`. When the time comes, create a new D1 database on **Becca's** account through the **Meta Musician** route, never with local wrangler on Zach's account, and never on the FYF, YVV, Echo or Kajabi workers.
  3. A memory store used by the tests.
- Sign-in today issues a random token stored in the browser. The server only keeps a hash of that token. There is no password.

## How this plugs into Find Your Frequency / Your Visual Vibe later
The three programs sit on different web addresses, so they cannot share a login cookie. What they *can* share is the buyer's **email**, which is already how FYF and YVV sign people in (an email link, no password).

When Zach says go:
1. Keep this client and this merge exactly as they are (local-first, same snapshot shape).
2. Replace only the prototype “Continue with email” step with the hub's existing email-link sign-in. After the person clicks the link, Your Content Vibe receives the same email identity FYF and YVV already use (a session cookie or token for that email).
3. The `/api/sync` GET and PUT routes stay the same; they just check that hub session instead of the prototype token.
4. The shared hub list (the D1 table already planned for FYF/YVV entitlements) decides *who is allowed* to sync: people who have Your Content Vibe, whether it was bundled with a course or bought on its own.
5. Photos still do not leave the device unless we later add an explicit, size-capped option.

No change is needed to the live FYF or YVV workers for this prototype, and none has been made.

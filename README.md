# Your Content Vibe — static preview (prototype v4)

A browser-only demo of **Your Content Vibe** (Content Creation Studio), part of Becca Laurito's business hub, on Zach's dev site:

**https://molvalkor.github.io/your-content-vibe/**

This is a preview / prototype. There is no server, no API, and no keys. The mock writer runs in the browser. Your brand kit, audience, voice samples, photos and calendar stay in this browser (localStorage and IndexedDB). Account sync is coming soon.

## New in v4
- **Set up from your hub**: a first-run screen with two big buttons. *Visual Vibe* brings in colors, fonts, archetype and voice (file, paste, or a `#kit=` hand-off). *Find Your Frequency* brings in the audience (file, paste, or a `#fyf=` hand-off). Or set up by hand.
- **Audience** section in the brand kit (ideal client, struggles, what they want, their words) that feeds ideas, hooks and captions.
- **Sounds like me**: paste 5 to 10 past posts, get an editable "Your voice" card; the mock writer follows it and every caption gets a voice score (0-100) with plain-English reasons.
- **Ideal Client Finder**: about 10 short questions, then an editable persona profile (name and snapshot, “I help…”, struggles, wants, their words, objections, a trigger moment, where to reach them). It saves into the Audience and merges with a Find Your Frequency import.
- Sample files in `sample/` (a Visual Vibe kit, a Find Your Frequency profile, voice posts, a filled-in Ideal Client Finder run) so you can try everything without your own data.

## Docs
`docs/` has the plain-English notes: how the Visual Vibe and Find Your Frequency hand-offs work (and which fields were not found), the Ideal Client Finder, how the voice score works, AI readiness and the hub roadmap. The two small patches for the live Visual Vibe and Find Your Frequency sites are **not** in this repo and are **not applied** anywhere.

GitHub Pages is served from the `main` branch of this repository (project site under `/your-content-vibe/`). This v4 build is a pull request until Zach approves it.

# Becca's Business Hub — roadmap (one page)

**The idea:** three programs that work as one set. *Find Your Frequency* finds the message, *Your Visual Vibe* builds the look, *Your Content Vibe* turns both into posts, campaigns and a calendar. One person, one email, one set of programs.

## Where we are
- **Find Your Frequency** and **Your Visual Vibe** are live, each with email-link sign-in and a private Kajabi entry link.
- **Your Content Vibe** is a working local prototype (this folder): brand-kit import, photos, 7 layouts + carousels, Ideas, Campaign ZIP export, Calendar with campaign auto-fill, Due today, .ics reminders, and a local-first sync layer (Worker + D1 version written, not deployed). The writer is a mock; the real-AI path is written, not switched on.
- The "Open in Your Content Vibe" button for Visual Vibe and "Take it to Your Content Vibe" for Find Your Frequency are ready patches, not applied (docs/YVV-HANDOFF.md, docs/FYF-HANDOFF.md). Your Content Vibe v4 already has the receivers and a one-click "Set up from your hub" first-run screen, plus audience, the Ideal Client Finder, and "Sounds like me" voice training.

## Accounts shared across the hub
The three sites sit on different web addresses, so browsers will **not** share a sign-in between them. What *can* be shared is the identity: **the buyer's email**.
- **Plan:** one shared hub list (a D1 database on Becca's account) of people and which programs each has. Each program signs people in with the same email-link method it uses today and checks that list. Purchases from Kajabi (the webhook already planned for FYF) add people and programs to it. Your Content Vibe's sync layer is already built to use that email as the account key (see docs/SYNC.md); only the prototype sign-in step needs to be swapped for the real email link.
- A person signs in once per site (one email, no passwords), and sees the same name, kit and access everywhere. Visual Vibe's kit then travels by the hand-off button, so nobody uploads files.
- **Later option:** put all programs under one hub address so one sign-in covers everything.
- Needs: Zach's go, a new hub D1, and a shared sender address for the sign-in emails.

## Pricing options
1. **Bundle** — included for current students (the Kajabi link, like the others), with a fair-use monthly cap on AI writing. Lowest friction; no billing work.
2. **Standalone subscription** — monthly price for non-students, billed through a Kajabi offer so the webhook adds them automatically.
3. **Free + Pro** — free tier with the mock writer and 3 AI posts a month; Pro unlocks campaigns, ideas, higher caps.
4. **Credit packs** — pay per batch of AI campaigns; simple, but more to explain.
Costs to cover: AI usage (cents per campaign), Cloudflare (small), and Becca's time. Prices are Becca and Zach's call; I'd test one number with 5 students first.

## Recommendation
**Launch as a bundled add-on for current students with a fair-use cap, then add a paid standalone tier through Kajabi once usage shows what it costs.** Order of work:
1. Zach picks the model and sets a spend cap → switch on real AI on a workers.dev preview, Becca compares it with the mock (docs/AI-READINESS.md).
2. Becca tries it with 3 to 5 students from the Kajabi link; fix what they hit.
3. Add shared sign-in (hub list + email link) so caps and saved calendars are per person, and apply the Visual Vibe hand-off patch.
4. Pick the price, add the Kajabi offer, then announce.

## What else could we add to the hub
Ideas, in rough order of how much they help Becca's students (none are built):
1. **One shared hub profile** — name, business, offer, audience, voice, colors. Enter once; every program reads it (the hand-offs are the first step).
2. **A "Start here" dashboard** — the three programs as steps with what's done and what's next ("Find your message → Build your look → Make your first week of posts").
3. **Weekly content plan** — "plan my week" from the audience, the Codes and the calendar, with the reminders already built.
4. **Hook and caption bank** — keep favorites, tag by Code or pillar, reuse; show which hooks she actually posted.
5. **Bio and link-in-bio builder** — from the FYF bio and one-liner, styled with the Visual Vibe kit.
6. **Photo and brand-asset library** — shared logos, headshots and photos across programs, with simple alt text and watermark presets.
7. **Reels and TikTok script helper** — hook, three beats, caption, on-screen text, in her voice.
8. **Email and newsletter drafts** — one idea becomes a post set and an email in her voice.
9. **Offer launch kit** — a campaign template for a launch or event: countdown posts, FAQ posts, waitlist reminders.
10. **Results check-in** — she types or pastes simple numbers (saves, replies, bookings) and sees which pillars and hooks work; no social-account logins needed.
11. **Direct posting** — schedule to Instagram, Facebook and YouTube; needs each platform's approval, so it comes after everything above.
12. **Student community and Becca's feedback** — share a post for Becca's comments, or a Becca-reviewed "voice check" for new students.
13. **Canva and Drive export** — send finished designs to a Canva or Drive folder with the brand kit applied.

# "Take it to Your Content Vibe" — Find Your Frequency hand-off (PATCH ONLY)

**Status:** written and tested on a scratch copy of `fyf-release` (F140 / site 2.6.2). **Not applied to the live Find Your Frequency.**
The patch is `handoff/fyf-take-it-to-your-content-vibe.patch` (three files: `src/app.js`, `FEATURES.md`, `tests/test_features.py`).
Apply from the `fyf-release` folder with `patch -p1 < …`, then `python3 src/build.py`. It follows FYF's own rule: a `FEATURES.md` entry (**F141**) plus a passing check in `tests/test_features.py`.

## What the student sees
On the Bundle page, **Download ▾** gets two new items:
- **Open in Your Content Vibe** — opens the studio in a new tab with the profile in the URL hash (`#fyf=…`), which browsers never send to a server.
- **Download profile for Your Content Vibe (.json)** — the same data as a file the student can open and read first. Your Content Vibe also takes this file, or pasted text, on its setup screen.
Before there are keywords or Codes, both say to finish them first.

## What is sent (and what never is)
Sent: first name, business, "what you do", offer, Brand Blueprint (persona, "I am", 5 keywords, superpowers, who you magnetize, who you repel), kept Codes (statement, the belief it challenges, up to 3 hooks), and the story sections and lessons.
**Never sent:** birth date, time or city, chart placements, the "what stays private" list itself, Echo chat, account or email. Any sentence that mentions something the student marked private is removed before sending (it's removed from the story, "what you do", offer, hooks and descriptions).
Shape: `{format:"your-content-vibe-fyf", v:1, person, blueprint{persona,iam,keywords,superpowers[{title,description}],magnetize[{name,description}],repel[…]}, story{before,turn,helped,after,lessons}, codes[{statement,challenges,hooks[]}]}`. Sample: `public/sample/sample-find-your-frequency-profile.json`.

## How the studio turns it into an "Audience"
FYF has no field called "audience", so the importer derives one and shows it as editable suggestions:
- **Ideal client** — the phrase after "for / helping / working with" in what you do (e.g. "burned-out public-school teachers"), else the first "who you magnetize" name.
- **Struggles / what they want** — the sentences in each "who you magnetize" description, rewritten to "you…" and split by wanting-words. Needs the Echo Blueprint.
- **Words they use** — recurring words from those descriptions and the Codes' challenged beliefs.
- **Beliefs** — each Code's "challenges"; **hooks** — each Code's first hook; **not for** — who you repel.
Without the Echo Blueprint (Echo off) the profile still carries keywords, Codes and story, so beliefs and hooks fill in, but struggles and wants stay empty for the student to type.

## Fields that could not be found in FYF
- A single "ideal client" field or target-audience sentence (derived instead, as above).
- The client's own **words**, objections or price sensitivity (not collected; derived words are a guess).
- Struggles and wants as separate lists (only inside the magnetize descriptions).
- Brand voice "avoid" words, handle, and links (Visual Vibe has the voice words; handle comes from Visual Vibe).
- The Bundle's `.txt` download is the page text, so it can't be parsed reliably; the new JSON is the reliable file. Pasting that `.txt` still works as a best effort.

## To apply later (after Zach's go)
1. Confirm the final Your Content Vibe address and set `CVIBE_URL` (placeholder `https://yourcontentvibe.com/`).
2. Apply the patch to `fyf-release`, rebuild, run FYF's usual full QA, then the usual preview-first deploy with backup and rollback. No worker code, vars or secrets are touched.

## Tested
- Patch applies cleanly to a scratch copy of the current source; the live source is untouched.
- Scratch build, desktop and phone: both menu items present; the hash link opens with `#fyf=`; the profile has the name, keywords and Codes and none of birth date/time/city/private words; the private-mentioning sentence and hook are removed; the downloaded file equals the hash profile.
- The profile written by the scratch build imports into Your Content Vibe v4 as an Audience.
- Note for QA: on a static copy the app shows its sign-in gate (no `/api/health`), so the real check runs on FYF's regression server like the others.

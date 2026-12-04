# Ideal Client Finder

A guided, browser-side way to figure out who you write for, added after Zach asked: “Can we create a part that figures out the ideal client?”

All of it runs **in this browser**. Answers and the profile stay on this device (and in the kit that syncs, if you turn sync on). No AI model is used: the analyzer is a set of plain rules, so it is quick, private and explainable.

## The questionnaire
About 10 short steps, with a progress bar, Back, and Skip:
1. What you offer, and the result people walk away with
2. Who you love working with (up to 3 past or dream clients)
3. Who drains you, or isn’t a fit
4. What those clients were struggling with before
5. What they wanted instead
6. Words they actually said (optional paste of a testimonial, DM or review)
7. The moment people usually reach out
8. What stops them buying (objections) — plus common worries you can tap
9. Age range, life stage and work (optional)
10. Where they spend time online (Instagram, TikTok, YouTube, Facebook), in priority order

You can start it from the first-run “Set up from your hub” screen or from a **Find my ideal client** button on the Audience card. “Try the sample” runs a filled-in example (Maya, a mid-career public-school teacher, for Lumen & Loam Studio).

## The profile card
The analyzer turns the answers into an editable **Ideal Client Profile**:
- a name-and-snapshot persona (for example “Burned-out Maya, 38, public-school teacher”) — the first name is a made-up label, not a real person, unless you typed one
- a one-line “I help ___ who ___ so they can ___” statement
- top struggles, desires, and words pulled from the testimonials you pasted (never invented)
- each objection plus a suggested way to answer it
- the trigger moment, where to reach them (platform priority), and a “not for” list

Everything is editable. “Edit my answers” reopens the questionnaire with your last answers filled in.

## How it joins the Audience
The profile is saved into the existing Audience section. If a Find Your Frequency import is already there, the two are **merged**: struggles, wants, words and “not for” are combined; the FYF persona, story, Codes and hooks stay; the source reads **Ideal Client Finder + Find Your Frequency**. Ideas, hooks, captions and campaign mode all use it (including the trigger, objections and preferred platforms).

## AI path (code only)
`ai/generate-with-ai.mjs` adds the cleaned profile and questionnaire (offer, result, loved clients, trigger, objections, capped quotes) to the prompt. Pasted testimonials are size-capped. No key exists in this folder.

## What’s mocked
The analyzer is rule-based: persona names come from a small adjective-and-name list (or a first name you typed), objection answers are templates, quote “pulling” is a simple scan for quoted phrases and “I…” sentences, and the “I help” line is a template. It is a starting point, not a verdict, and every field is yours to edit.

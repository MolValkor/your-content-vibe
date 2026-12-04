# "Sounds like me" — voice training and the voice score

All of this runs **in the browser**. The posts pasted in are kept only on this device (and in the kit that syncs if you turn sync on); nothing is sent anywhere. No AI model is used to measure the voice: it's counting, so it is quick, private and explainable.

## Training
Paste 5 to 10 past posts (separate posts with a blank line). The studio measures:
- words per sentence, reading grade, and how often she asks questions or uses exclamation marks
- emoji per post and which ones, hashtags per post and where they sit
- casing (sentence case, lower-case, Title Case), contractions, punctuation style
- signature phrases (recurring 2–4 word runs and recurring lines), openers and closers (sign-offs), and favorite words
- tone sliders (casual, warm, energetic, direct, playful) that start at what was measured
Everything lands in an editable **Your voice** card. Edit anything; the writer and the score follow your edits. "Write in my voice" can be switched off, and "Remove my voice" clears it.

## How the mock writer uses it
Sentence length, emoji count and favorites, hashtag count, casing, exclamation habit, contractions, signature phrases, one opener and one sign-off, and the avoid list. Short formats (YouTube title, TikTok) skip openers and sign-offs. It is still a template writer; the AI path (below) can follow the same profile much more closely.

## The voice score (0–100)
Every caption (generated, regenerated or edited) is scored with plain-English reasons. Weights: sentence length 20, emoji 15, signature phrases 20, hashtags 10, punctuation 10, casing 10, avoid words 10, contractions 5, reading level 5. Using an **avoid word** caps the score at 69. Labels: 85+ "Sounds a lot like you", 70–84 "Pretty close to you", 50–69 "Partly you", below that "Doesn't sound much like you". Reasons read like "longer sentences than you usually write" or "uses an avoid word".

## AI path (code only)
`ai/generate-with-ai.mjs` adds the cleaned audience and voice profile to the prompt (length, emoji, hashtags, casing, signature phrases, sign-offs, favorite and avoid words), keeps the existing validation, and rejects an answer that uses a voice avoid word, so the app falls back to the mock. No key exists in this folder.

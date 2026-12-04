# Switching on the real AI writer — what Zach must choose

**Today:** the prototype writes with a labeled mock (templates). The real-AI path is written and tested with a *fake* model only.
Nothing calls a model, no key exists in this folder, and nothing is deployed.

## What's already built
- `ai/generate-with-ai.mjs` — one function, `generateWithAI(kind, input, env, deps)`; `kind` is `generate` (one post / carousel / YouTube set), `ideas`, or `campaign`.
  It builds a prompt from the brand kit (offer, archetypes, voice words, avoid list) and house rules, calls the chosen provider, **validates** the answer, and returns the same JSON the mock returns (`mode:"ai"`).
- It returns `null` on any problem (no key, provider error, bad JSON, an avoided word, hero's-journey language, missing fields) so the app **falls back to the mock** and never breaks.
- Providers written: `anthropic`, `openai`, and `workers-ai` (Cloudflare's own models through a binding, no outside key). Choose by one setting: `AI_PROVIDER`.
- `worker/worker.mjs` — the Cloudflare Worker version of the endpoint (serves the app + `/api/*`). `worker/wrangler.toml.example` shows the shape. Code only.
- Safety already in the code: request bodies are cleaned and size-capped, errors never echo provider details or keys, the key is only ever sent to the provider's own URL.

- **v4:** the prompt now also carries the brand kit's **Audience** (ideal client, struggles, wants, their words, not-for list) and **voice profile** from "Sounds like me" (length, emoji, hashtags, casing, signature phrases, sign-offs, favorite and avoid words). Both are cleaned and size-capped before they enter the prompt; the output is rejected (so the mock is used) if it contains a voice avoid word. Still fake-model tested only. See docs/VOICE.md.
- **Ideal Client Finder:** the prompt also carries the persona snapshot, the “I help…” statement, the trigger moment, objections and how to answer them, preferred platforms, and a capped copy of the questionnaire (including pasted testimonials). See docs/IDEAL-CLIENT.md.

## Zach's decisions (in this order)
1. **Which model?**
   - *Cloudflare Workers AI* — stays on Becca's account, no outside key or vendor, cheapest; writing is decent but plainer.
   - *Anthropic or OpenAI* — better writing and voice-matching; needs a key and a spend limit.
   - My suggestion: try Workers AI and one frontier model side by side on the same 5 briefs, and let Becca pick which sounds more like her.
2. **Whose key and billing?** Create a **new, dedicated key** for the hub (never reuse the box/test key), with a monthly spend cap set at the provider, billed to whoever pays for the hub.
3. **Where the key lives:** a **Worker secret named `AI_API_KEY` on Becca's Cloudflare account**, set through the **Meta Musician route** (the Cloudflare tool we already use for Becca), never in code, files, chat, the browser or local wrangler. Workers AI needs no key, only the `[ai]` binding.
4. **Limits per person** (needs sign-in, see the roadmap): e.g. N campaigns and M posts a day/month, plus a Cloudflare rate-limit rule on `/api/*`. Without accounts, keep AI off or put the whole site behind the Kajabi entry link.
5. **What we tell users:** only the brand kit text and the brief go to the model; photos and the calendar never leave the browser.

## Go-live steps (after Zach's choices; not done)
1. Create a **new Worker** (`your-content-vibe`) — separate from FYF, YVV, Echo and Kajabi, none of which are touched.
2. Upload version with: assets (`public/`), vars `AI_PROVIDER` + `AI_MODEL`, secret `AI_API_KEY` (or `[ai]` binding). Start on the `workers.dev` preview, not a custom domain.
3. Compare mock vs AI on a fixed set of briefs; check avoid-words and "no invented testimonials" in the output.
4. Keep `AI_PROVIDER=mock` as the instant rollback (a settings change, no redeploy of code).
5. Only then connect a domain and sign-in.

## Cost note
Each post is one short call; a 7-day campaign is about 7 calls. That is typically cents per campaign. Confirm against the chosen model's current price before setting caps.

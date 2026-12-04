/* Your Content Vibe — "Sounds like me" voice training (browser-side, no network, nothing leaves the device).
 *   CVVoice.analyze(posts[])           -> profile   (editable fields + read-only `stats`)
 *   CVVoice.score(text, profile, opts) -> { score 0-100, label, reasons:[{kind:'good'|'warn'|'bad', text}] }
 *   CVVoice.restyle(text, profile, rng, opts) -> text written closer to the profile (used by the mock writer)
 *   CVVoice.describe(profile)          -> plain-English summary lines (also used in the AI prompt)
 * The profile is a statistical sketch of the user's own posts. It is heuristic, so every number is editable. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CVVoice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const round = (n, d) => { const m = Math.pow(10, d || 0); return Math.round(n * m) / m; };
  const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*/gu;
  const STOP = new Set('the a an and or to of in on at for it is i you that this with my me be was are so but if as we have just not your our from they them their there what when then than into out up do does did can will would could should about all more some any how why who which also its it\'s i\'m you\'re don\'t that\'s were been being has had here very too even still like get got one two really because think know said things'.split(' '));
  const WARM = new Set('love gentle welcome kind care safe hug soft thank thanks together heart hello allowed rest breathe warm gentle cozy tender sweet'.split(' '));
  const HEDGE = /\b(maybe|perhaps|kind of|sort of|might|a little bit|somewhat)\b/gi;
  const IMPER = new Set('start take come join try read tell think sit breathe notice remember stop let give grab book click save share ask bring send put make find listen sing write look hold pause drink walk say call show use'.split(' '));
  const HUMOR = /\b(haha|lol|oops|whoops|silly|badly|okay|ok|embarrassing|honestly)\b/gi;
  const CONTR = /\b\w+(?:n['’]t|['’](?:re|ve|ll|d|m))\b|\b(?:it|that|there|here|let|what|he|she|who)['’]s\b/gi;

  const norm = s => String(s).toLowerCase().replace(/’/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = t => (String(t).match(/[A-Za-z][A-Za-z'’-]*/g) || []);
  const stripTags = t => String(t).replace(/https?:\/\/\S+/g, ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ');
  const hashtagsOf = t => (String(t).match(/#[\p{L}\p{N}_]+/gu) || []).map(x => x.toLowerCase());
  const emojisOf = t => String(t).match(EMOJI) || [];
  function sentencesOf(t) {
    const out = []; stripTags(t).replace(EMOJI, ' ').split(/\n+/).forEach(line => { line = line.trim(); if (!line) return;
      (line.match(/[^.!?…]+(?:[.!?…]+["”’')\]]*|$)/g) || [line]).forEach(s => { s = s.trim(); if (/[A-Za-z]/.test(s)) out.push(s); }); });
    return out;
  }
  function syl(w) { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); const m = w.match(/[aeiouy]{1,2}/g); return Math.max(1, m ? m.length : 1); }
  function grade(wordsArr, nSent) { if (!wordsArr.length || !nSent) return 0; const s = wordsArr.reduce((a, w) => a + syl(w), 0); return clamp(0.39 * (wordsArr.length / nSent) + 11.8 * (s / wordsArr.length) - 15.59, 1, 16); }

  /* ----- measure one text ----- */
  function features(t) {
    t = String(t || ''); const sents = sentencesOf(t), w = words(stripTags(t)), nW = w.length || 1, nS = sents.length || 1;
    const caps = (stripTags(t).match(/\b[A-Z]{3,}\b/g) || []).length;
    const startLetters = sents.map(s => (s.match(/[A-Za-z]/) || [''])[0]).filter(Boolean);
    const lowerStart = startLetters.length ? startLetters.filter(c => c === c.toLowerCase()).length / startLetters.length : 0;
    const emo = emojisOf(t), body = stripTags(t);
    const imper = sents.filter(s => IMPER.has((words(s)[0] || '').toLowerCase())).length;
    return { words: w.length, sentences: sents.length, avgSentence: w.length / nS, emoji: emo.length, emojiList: emo, hashtags: hashtagsOf(t), exclaim: (body.match(/!/g) || []).length, question: (body.match(/\?/g) || []).length,
      ellipsis: (body.match(/…|\.{3}/g) || []).length, dash: (body.match(/—|–| - /g) || []).length, parens: (body.match(/\(/g) || []).length, caps, lowerStart,
      contractions: (body.match(CONTR) || []).length, first: (body.match(/\b(i|i'm|i've|i'll|my|me)\b/gi) || []).length, second: (body.match(/\b(you|your|you're|you'll|you've)\b/gi) || []).length,
      warm: w.filter(x => WARM.has(x.toLowerCase())).length, hedge: (body.match(HEDGE) || []).length, humor: (body.match(HUMOR) || []).length, imperShare: imper / nS,
      grade: grade(w, sents.length), exclaimShare: sents.filter(s => /!\s*["”’')\]]*$/.test(s)).length / nS, questionShare: sents.filter(s => /\?\s*["”’')\]]*$/.test(s)).length / nS, sents, w, endEmoji: 0 };
  }

  /* ----- build the profile from 5-10 (or more) posts ----- */
  function ngrams(posts) {
    const df = {}; posts.forEach(p => { const toks = words(stripTags(p).toLowerCase().replace(EMOJI, ' ')).map(x => x.replace(/’/g, "'")), seen = new Set();
      for (let n = 2; n <= 5; n++) for (let i = 0; i + n <= toks.length; i++) { const g = toks.slice(i, i + n); if (STOP.has(g[0]) || STOP.has(g[n - 1])) continue; if (g.every(x => STOP.has(x))) continue; seen.add(g.join(' ')); }
      seen.forEach(g => df[g] = (df[g] || 0) + 1); });
    const c = Object.keys(df).filter(g => df[g] >= 2 && g.length >= 8).sort((a, b) => df[b] - df[a] || b.length - a.length);
    const out = []; c.forEach(g => { if (!out.some(o => o.includes(g) || g.includes(o))) out.push(g); }); return out.slice(0, 6);
  }
  function analyze(posts) {
    posts = (Array.isArray(posts) ? posts : String(posts || '').split(/\n\s*\n+/)).map(p => String(p).trim()).filter(p => words(p).length >= 5);
    if (posts.length < 3) throw new Error('Paste at least 3 posts you wrote (5 to 10 works best), with a blank line between them.');
    posts = posts.slice(0, 20); const F = posts.map(features), n = F.length, sum = k => F.reduce((a, f) => a + f[k], 0), totalW = sum('words') || 1, totalS = sum('sentences') || 1;
    const avgSentence = totalW / totalS, emojiPer = sum('emoji') / n, users = F.filter(f => f.hashtags.length), hashPer = users.length / n >= 0.4 ? users.reduce((a, f) => a + f.hashtags.length, 0) / users.length : 0;
    const emojiFreq = {}; F.forEach(f => f.emojiList.forEach(e => emojiFreq[e] = (emojiFreq[e] || 0) + 1)); const emojiSet = Object.keys(emojiFreq).sort((a, b) => emojiFreq[b] - emojiFreq[a]).slice(0, 6);
    const tagFreq = {}; F.forEach(f => f.hashtags.forEach(h => tagFreq[h] = (tagFreq[h] || 0) + 1)); const topTags = Object.keys(tagFreq).sort((a, b) => tagFreq[b] - tagFreq[a]).slice(0, 6);
    const lowerShare = F.reduce((a, f) => a + f.lowerStart, 0) / n, exclaimShare = sum('exclaimShare') / n, questionShare = sum('questionShare') / n;
    const contrPer100 = sum('contractions') / totalW * 100, secondPer100 = sum('second') / totalW * 100, firstPer100 = sum('first') / totalW * 100;
    // openers: short lead-ins ("Real talk", "Okay") that start more than one post
    const lead = {}; posts.forEach(p => { const first = sentencesOf(p)[0] || ''; const m = first.match(/^([A-Za-z' ]{2,18}?)[,:—-]\s/); const l = m && m[1].trim().split(/\s+/).length <= 3 ? m[1].trim() : (first.split(/\s+/)[0] || '').replace(/[^A-Za-z']/g, ''); if (l && l.length > 1 && !STOP.has(l.toLowerCase())) lead[l] = (lead[l] || 0) + 1; });
    const openers = Object.keys(lead).filter(k => lead[k] >= 2).sort((a, b) => lead[b] - lead[a]).slice(0, 3);
    // sign-offs: short last sentences, repeated ones first
    const last = posts.map(p => { const s = sentencesOf(p); return s[s.length - 1] || ''; }).filter(s => s && words(s).length <= 7 && !/https?:|link|\d|\b(mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(s));
    const lf = {}; last.forEach(s => { const k = norm(s); lf[k] = (lf[k] || 0) + 1; });
    const signoffs = [...new Set(last.slice().sort((a, b) => lf[norm(b)] - lf[norm(a)]))].slice(0, 4); const rec = signoffs.filter(x => lf[norm(x)] >= 2); const sOff = rec.length ? rec.slice(0, 3) : signoffs.filter(x => words(x).length <= 5).slice(0, 2);
    const signature = ngrams(posts);
    const allSents = F.reduce((a, f) => a.concat(f.sents), []);
    const signatureLines = [...new Set(allSents.filter(s => words(s).length >= 5 && words(s).length <= 10 && signature.some(g => s.toLowerCase().replace(/’/g, "'").includes(g))).map(s => s.trim()))].slice(0, 4);
    const wf = {}; F.forEach(f => { const seen = new Set(); f.w.forEach(x => { x = x.toLowerCase().replace(/’/g, "'"); if (x.length >= 4 && !STOP.has(x)) { wf[x] = (wf[x] || 0) + 1; seen.add(x); } }); });
    const favorites = Object.keys(wf).filter(x => wf[x] >= 2).sort((a, b) => wf[b] - wf[a] || a.localeCompare(b)).slice(0, 8);
    const gr = grade(F.reduce((a, f) => a.concat(f.w), []), totalS);
    const imperShare = sum('imperShare') / n;
    const sliders = {
      casual: clamp(25 + contrPer100 * 8 + lowerShare * 30 + (gr < 7 ? 10 : 0) + (emojiPer > 0 ? 10 : 0), 0, 100),
      warm: clamp(20 + secondPer100 * 6 + (sum('warm') / totalW * 100) * 8 + (emojiSet.some(e => /[💛❤🧡💜💕🤍🌿✨]/u.test(e)) ? 10 : 0), 0, 100),
      energy: clamp(10 + exclaimShare * 120 + (sum('caps') / n) * 8 + emojiPer * 6, 0, 100),
      direct: clamp(80 - avgSentence * 3 + imperShare * 60 - (sum('hedge') / totalW * 100) * 8, 0, 100),
      playful: clamp(10 + emojiPer * 7 + questionShare * 60 + (sum('humor') / totalW * 100) * 8 + (sum('ellipsis') / n) * 6, 0, 100)
    }; Object.keys(sliders).forEach(k => sliders[k] = Math.round(sliders[k]));
    return {
      v: 1, trainedOn: n, sentenceWords: Math.round(avgSentence), emojiPerPost: round(emojiPer, 1), emojiSet, hashtagsPerPost: Math.round(hashPer), hashtagFavorites: topTags,
      casing: lowerShare > 0.6 ? 'lower' : 'sentence', exclaim: exclaimShare >= 0.2 ? 'often' : exclaimShare >= 0.07 ? 'sometimes' : 'rare', contractions: contrPer100 >= 1,
      sliders0: Object.assign({}, sliders), openers, signoffs: sOff, signature, signatureLines: signatureLines.filter(l => !/[:?]/.test(l) && !sOff.includes(l) && !openers.some(o => norm(l).startsWith(norm(o)))), favorites, avoid: [], sliders,
      stats: { avgSentenceWords: round(avgSentence, 1), avgPostWords: Math.round(totalW / n), grade: round(gr, 1), questionShare: round(questionShare, 2), exclaimShare: round(exclaimShare, 2), contractionsPer100: round(contrPer100, 1), youPer100: round(secondPer100, 1), iPer100: round(firstPer100, 1), dashPerPost: round(sum('dash') / n, 1), ellipsisPerPost: round(sum('ellipsis') / n, 1), capsPerPost: round(sum('caps') / n, 1) }
    };
  }
  const normProfile = p => { if (!p || typeof p !== 'object' || p.v !== 1) return null; const c = a => (Array.isArray(a) ? a : []).map(x => String(x).trim().slice(0, 140)).filter(Boolean).slice(0, 12);
    const o = Object.assign({}, p, { sentenceWords: clamp(+p.sentenceWords || 12, 3, 40), emojiPerPost: clamp(+p.emojiPerPost || 0, 0, 8), hashtagsPerPost: clamp(Math.round(+p.hashtagsPerPost || 0), 0, 15), casing: p.casing === 'lower' ? 'lower' : 'sentence', exclaim: ['rare', 'sometimes', 'often'].includes(p.exclaim) ? p.exclaim : 'sometimes', contractions: p.contractions !== false,
      emojiSet: c(p.emojiSet), hashtagFavorites: c(p.hashtagFavorites), openers: c(p.openers), signoffs: c(p.signoffs), signature: c(p.signature), signatureLines: c(p.signatureLines), favorites: c(p.favorites), avoid: c(p.avoid) });
    o.sliders = Object.assign({ casual: 50, warm: 50, energy: 40, direct: 50, playful: 40 }, p.sliders || {}); Object.keys(o.sliders).forEach(k => o.sliders[k] = clamp(Math.round(+o.sliders[k] || 0), 0, 100));
    o.sliders0 = Object.assign({}, o.sliders, p.sliders0 || {}); Object.keys(o.sliders0).forEach(k => o.sliders0[k] = clamp(Math.round(+o.sliders0[k] || 0), 0, 100)); o.on = p.on !== false; return o; };
  // Tone sliders move the writer relative to what was measured: untouched sliders change nothing.
  function effective(P) {
    const d = k => P.sliders[k] - P.sliders0[k];
    return { sentenceWords: clamp(P.sentenceWords * (1 - d('direct') / 250), 3, 40), emoji: clamp(P.emojiPerPost + d('playful') / 100, 0, 8), exclaim: clamp(EXCL[P.exclaim] + d('energy') / 100 * 0.4, 0, 0.7), contractions: d('casual') >= 25 ? true : d('casual') <= -25 ? false : P.contractions };
  }
  const EXCL = { rare: 0, sometimes: 0.15, often: 0.4 };

  /* ----- the score ----- */
  function score(text, profile, opts) {
    const P = normProfile(profile); if (!P) return null; opts = opts || {}; const E = effective(P);
    const body = String(text || '').trim(); const f = features(body); if (f.words < 3) return { score: 0, label: 'Too short to judge', reasons: [{ kind: 'warn', text: 'Write a little more and the score will appear.' }] };
    const R = [], add = (kind, t) => R.push({ kind, text: t }); let pts = 0;
    // sentence length (20)
    const ratio = f.avgSentence / E.sentenceWords, off = Math.abs(Math.log(ratio)); const sl = clamp(20 * (1 - (off - 0.18) / 0.5), 0, 20); pts += sl;
    const a = Math.round(f.avgSentence), b = Math.round(E.sentenceWords);
    if (ratio > 1.25) add(sl < 8 ? 'bad' : 'warn', `Longer sentences than you usually write (about ${a} words each; you average ${b}).`); else if (ratio < 0.75) add(sl < 8 ? 'bad' : 'warn', `Shorter, choppier sentences than you usually write (about ${a} words each; you average ${b}).`); else add('good', `Sentence length matches you (about ${a} words; you average ${b}).`);
    // emoji (15)
    const eTarget = opts.emojiOff ? 0 : E.emoji, ed = Math.abs(f.emoji - eTarget); const es = opts.emojiOff ? 15 : clamp(15 * (1 - (ed - 0.6) / 2.4), 0, 15); pts += es;
    if (!opts.emojiOff) { if (ed <= 1) add('good', E.emoji < 0.5 ? 'No emoji, like your usual posts.' : `Emoji use is close to yours (${f.emoji}; you use about ${Math.max(1, Math.round(E.emoji))}).`); else if (f.emoji > eTarget) add('warn', E.emoji < 0.5 ? 'Has emoji; you rarely use them.' : `More emoji than you usually use (${f.emoji}; you use about ${Math.max(1, Math.round(E.emoji))}).`); else add('warn', `Fewer emoji than you usually use (${f.emoji}; you use about ${Math.max(1, Math.round(E.emoji))}).`); }
    // hashtags (10)
    const ht = f.hashtags.length, hd = Math.abs(ht - P.hashtagsPerPost), hs = opts.noHashtags ? 10 : clamp(10 * (1 - (hd - 1) / 5), 0, 10); pts += hs;
    if (!opts.noHashtags) { if (hd <= 1) add('good', P.hashtagsPerPost === 0 ? 'No hashtags, like you.' : `Hashtag count is like yours (${ht}).`); else if (ht > P.hashtagsPerPost) add('warn', P.hashtagsPerPost === 0 ? `${ht} hashtags; you usually skip them.` : `${ht} hashtags is more than you usually use (about ${P.hashtagsPerPost}).`); else add('warn', `Fewer hashtags than you usually use (about ${P.hashtagsPerPost}).`); }
    // punctuation (10)
    const shareTarget = E.exclaim, ex = Math.abs(f.exclaimShare - shareTarget); let ps = clamp(10 * (1 - (ex - 0.1) / 0.4), 0, 10); pts += ps;
    if (ex <= 0.12) add('good', shareTarget < 0.05 ? 'Calm punctuation, like you (few exclamation marks).' : 'Exclamation marks match how you write.'); else if (f.exclaimShare > shareTarget) add('warn', shareTarget < 0.05 ? 'More exclamation marks than you usually use.' : 'A bit more excited than you usually sound (exclamation marks).'); else add('warn', 'Flatter than you usually sound (you use more exclamation marks).');
    // casing (10)
    const lc = P.casing === 'lower', cs = lc ? clamp(f.lowerStart * 10 / 0.8, 0, 10) : clamp(10 * (1 - Math.max(0, f.lowerStart - 0.1) / 0.5), 0, 10); pts += cs;
    if (cs < 6) add('warn', lc ? 'You usually write in all lowercase; this uses capital letters.' : 'Sentences start in lowercase here; you usually capitalize.'); else if (lc) add('good', 'Lowercase style matches yours.');
    // contractions (5)
    const cr = f.contractions / Math.max(1, f.words) * 100, cok = E.contractions ? cr >= 0.7 : cr < 1.2; pts += cok ? 5 : 1.5; if (!cok) add('warn', E.contractions ? 'Sounds more formal than you do (you use contractions like “I’m” and “don’t”).' : 'More contractions than you normally use.');
    // phrases (20): signature phrases, openers, sign-offs, favorite words
    const low = norm(body); let ph = 0, hit = [];
    const sig = P.signature.concat(P.signatureLines.map(norm)), usedSig = sig.filter(g => g && low.includes(norm(g)));
    if (usedSig.length) { ph += 8; hit.push(`your phrase “${usedSig[0].replace(/^./, c => c)}”`); }
    const so = P.signoffs.find(s => { const n = norm(s); return n && low.slice(-Math.max(80, n.length + 30)).includes(n); }); if (so) { ph += 5; hit.push('a sign-off like yours'); }
    const op = P.openers.find(o => low.startsWith(norm(o))); if (op) { ph += 3; hit.push(`your opener “${op}”`); }
    const fav = P.favorites.filter(w => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(low)); if (fav.length) { ph += Math.min(4, fav.length * 2); hit.push(`your word${fav.length > 1 ? 's' : ''} “${fav.slice(0, 2).join('”, “')}”`); }
    const anyPhrases = sig.length || P.signoffs.length || P.openers.length || P.favorites.length; if (!anyPhrases) ph = 20; else ph = Math.min(20, ph * 20 / Math.min(20, 8 * !!sig.length + 5 * !!P.signoffs.length + 3 * !!P.openers.length + 4 * !!P.favorites.length)); pts += ph;
    if (anyPhrases) { if (hit.length) add('good', 'Uses ' + hit.slice(0, 3).join(', ') + '.'); else add('warn', 'None of your signature phrases, openers or sign-offs show up' + (P.signoffs[0] ? ` (try ending with “${P.signoffs[0].replace(/[.!?]+$/, '')}”)` : '') + '.'); }
    // avoid words (10): the user's own + the brand kit's
    const avoid = [...new Set(P.avoid.concat(opts.avoid || []).map(x => String(x).toLowerCase()).filter(Boolean))], flagged = avoid.filter(w => new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(low));
    pts += flagged.length ? 0 : 10; if (flagged.length) add('bad', `Uses ${flagged.length > 1 ? 'words' : 'a word'} you avoid: “${flagged.slice(0, 3).join('”, “')}”.`);
    // reading level (5)
    const gd = Math.abs(f.grade - (P.stats && P.stats.grade || f.grade)), gs = P.stats ? clamp(5 * (1 - (gd - 1.5) / 4), 0, 5) : 5; pts += gs; if (P.stats && gd > 3) add('warn', f.grade > P.stats.grade ? `Reads at a higher level than you usually write (grade ${Math.round(f.grade)} vs your ${Math.round(P.stats.grade)}).` : `Reads simpler than you usually write (grade ${Math.round(f.grade)} vs your ${Math.round(P.stats.grade)}).`);
    let s = Math.round(clamp(pts, 0, 100)); if (flagged.length) s = Math.min(s, 69);
    const label = s >= 85 ? 'Sounds a lot like you' : s >= 70 ? 'Pretty close to you' : s >= 50 ? 'Partly you' : 'Doesn\'t sound much like you';
    R.sort((x, y) => ({ bad: 0, warn: 1, good: 2 })[x.kind] - ({ bad: 0, warn: 1, good: 2 })[y.kind]);
    return { score: s, label, reasons: R };
  }

  /* ----- restyle: nudge a caption toward the profile (deterministic given rng) ----- */
  const CONTRACT = [[/\bdo not\b/gi, "don't"], [/\bdoes not\b/gi, "doesn't"], [/\bit is\b/gi, "it's"], [/\bthat is\b/gi, "that's"], [/\byou are\b/gi, "you're"], [/\bI am\b/g, "I'm"], [/\bcannot\b/gi, "can't"], [/\bwill not\b/gi, "won't"], [/\bwe are\b/gi, "we're"], [/\bhere is\b/gi, "here's"], [/\byou will\b/gi, "you'll"], [/\bis not\b/gi, "isn't"], [/\bare not\b/gi, "aren't"], [/\blet us\b/gi, "let's"]];
  const EXPAND = [[/\bdon['’]t\b/gi, 'do not'], [/\bdoesn['’]t\b/gi, 'does not'], [/\bit['’]s\b/gi, 'it is'], [/\byou['’]re\b/gi, 'you are'], [/\bI['’]m\b/g, 'I am'], [/\bcan['’]t\b/gi, 'cannot'], [/\bwon['’]t\b/gi, 'will not'], [/\bthat['’]s\b/gi, 'that is'], [/\bisn['’]t\b/gi, 'is not']];
  const cap1 = (s, c) => s.replace(/^([^A-Za-z]*)([A-Za-z])/, (m, a, b) => a + (c ? b.toUpperCase() : b.toLowerCase()));
  function splitTail(text) { const m = String(text).match(/^([\s\S]*?)((?:\n\n)?(?:#[\p{L}\p{N}_]+[ \t]*)+)$/u); return m ? { body: m[1], tail: m[2] } : { body: String(text), tail: '' }; }
  function restyle(text, profile, rng, opts) {
    const P = normProfile(profile); if (!P || !text) return text; opts = opts || {}; const E = effective(P); const R = rng || Math.random, pick = a => a[Math.floor(R() * a.length)];
    const { body, tail } = splitTail(text); let paras = body.replace(/\s+$/, '').split(/\n\n/);
    const curAvg = features(body.replace(EMOJI, '')).avgSentence || 0;
    const touch = p => !/\[|https?:|^\d+:\d\d|^In this video|^Follow\b/m.test(p);
    paras = paras.map(p => { if (!touch(p)) return p; let s = p;
      s = s.replace(EMOJI, '').replace(/[ \t]+$/gm, '').replace(/ {2,}/g, ' ').replace(/ +([.!?,])/g, '$1');
      (E.contractions ? CONTRACT : EXPAND).forEach(([a, b]) => { s = s.replace(a, (m) => (/^[A-Z]/.test(m) && m !== 'I am') ? b.charAt(0).toUpperCase() + b.slice(1) : b); });
      // sentence length: split long sentences for short writers, join choppy ones for long writers
      if (curAvg > E.sentenceWords * 1.3) s = s.replace(/([^.!?\n]{50,}?),\s+(and|but|so|because)\s+([^.!?\n]{16,}[.!?])/g, (m, a, c, d) => a + '. ' + cap1(c === 'and' ? d : c + ' ' + d, true));
      else if (curAvg < E.sentenceWords * 0.8) s = s.split('\n').map(line => { let n = 0; return /^[•–-]/.test(line) && false ? line : line.replace(/\b([A-Z][A-Za-z']*(?: [A-Za-z']+){1,4})\.\s+(?!I\b)([A-Z][a-z']+)((?: [A-Za-z',]+){3,12}[.!?])/g, (m, a, b, c) => (n++ < 2 && !/^(But|And|Real)\b/.test(a)) ? a + ', and ' + b.toLowerCase() + c : m); }).join('\n');
      // exclamation habit
      const target = E.exclaim; const ss = s.split(/(?<=[.!?])(\s+)/); let done = 0, tot = ss.filter(x => /[.!?]$/.test(x)).length || 1;
      s = ss.map(x => { if (/^\s+$/.test(x) || !/[.!?]$/.test(x)) return x; if (target < 0.05 && /!$/.test(x)) return x.replace(/!$/, '.'); if (/\.$/.test(x) && !/\b[A-Z]\.$|\b(vs|etc)\.$/.test(x) && done / tot < target && R() < 0.6 && !/^(But|And|If|When|What|Because)\b/.test(x)) { done++; return x.replace(/\.$/, '!'); } return x; }).join('');
      if (P.casing === 'lower') s = s.replace(/(^|[.!?]\s+|\n)([A-Z])(?![A-Z])/g, (m, a, b) => a + (/^I\b/.test(s.slice(s.indexOf(m) + a.length)) ? b : b.toLowerCase())).replace(/\bI\b(?!['’])/g, 'I');
      return s; });
    // opener (their short lead-in) on the hook line
    if (!opts.short && P.openers.length && touch(paras[0]) && !/[:?]/.test(paras[0]) && R() < 0.7 && !P.openers.some(o => norm(paras[0]).startsWith(norm(o)))) { const o = pick(P.openers); paras[0] = o.replace(/[,:]+$/, '') + (/^(okay|ok|so|well|honestly)$/i.test(o) ? ', ' : ': ') + cap1(paras[0], P.casing !== 'lower' && !/^(okay|ok|so|well|honestly)$/i.test(o) ? true : false); if (P.casing === 'lower') paras[0] = cap1(paras[0], false); }
    // one closing touch: their sign-off, or one of their own signature lines
    const idx = Math.max(1, paras.length - 1), roll = R();
    if (!opts.short && paras.length >= 2) {
      if (P.signoffs.length && roll < 0.65) { const so = pick(P.signoffs); if (!norm(paras[paras.length - 1]).includes(norm(so))) paras.splice(/\[|link/i.test(paras[paras.length - 1]) ? paras.length - 1 : paras.length, 0, P.casing === 'lower' ? cap1(so, false) : so); }
      else if (P.signatureLines.length && roll < 0.9 && !paras.some(p => P.signatureLines.some(l => norm(p).includes(norm(l))))) paras.splice(idx, 0, P.casing === 'lower' ? cap1(pick(P.signatureLines), false) : pick(P.signatureLines));
    }
    // emoji: the profile decides how many, and which
    const n = opts.emojiOff ? 0 : Math.floor(E.emoji) + (R() < E.emoji - Math.floor(E.emoji) ? 1 : 0), set = P.emojiSet.length ? P.emojiSet : ['✨', '💛'];
    if (n > 0) { const slots = []; const order = [0, paras.length - 1, Math.floor(paras.length / 2), 1].filter((v, i, a) => v >= 0 && v < paras.length && a.indexOf(v) === i); for (let i = 0; i < n; i++) slots.push(order[i % order.length]);
      slots.forEach((pi, i) => { if (touch(paras[pi])) paras[pi] = paras[pi].replace(/\s+$/, '') + ' ' + set[(i + Math.floor(R() * set.length)) % set.length]; }); }
    let newTail = tail; if (tail) { const allTags = (tail.match(/#[\p{L}\p{N}_]+/gu) || []), keep = allTags.filter(x => /^#shorts$/i.test(x)), tags = allTags.filter(x => !/^#shorts$/i.test(x)); const want = opts.noHashtags ? tags.length : clamp(P.hashtagsPerPost, 0, tags.length ? Math.max(tags.length, P.hashtagsPerPost) : 0);
      const fav = P.hashtagFavorites.filter(h => !tags.map(x => x.toLowerCase()).includes(h)); let out = tags.slice(); if (!opts.noHashtags) { if (P.hashtagsPerPost === 0) out = []; else { out = fav.slice(0, 2).concat(out); out = out.slice(0, Math.max(1, P.hashtagsPerPost)); } }
      out = out.concat(keep); newTail = out.length ? '\n\n' + out.join(' ') : ''; void want; }
    return paras.join('\n\n') + newTail;
  }

  function describe(profile) {
    const P = normProfile(profile); if (!P) return [];
    const L = []; L.push(`Sentences average about ${P.sentenceWords} words (${P.sentenceWords <= 9 ? 'short and punchy' : P.sentenceWords >= 18 ? 'long and flowing' : 'medium'}).`);
    L.push(P.emojiPerPost < 0.5 ? 'Uses no emoji.' : `Uses about ${Math.round(P.emojiPerPost) || 1} emoji per post${P.emojiSet.length ? ' (favorites: ' + P.emojiSet.slice(0, 4).join(' ') + ')' : ''}.`);
    L.push(P.hashtagsPerPost === 0 ? 'Uses no hashtags.' : `Uses about ${P.hashtagsPerPost} hashtags${P.hashtagFavorites.length ? ' (favorites: ' + P.hashtagFavorites.slice(0, 3).join(' ') + ')' : ''}.`);
    L.push(P.casing === 'lower' ? 'Writes in lowercase.' : 'Writes in normal sentence case.'); L.push({ rare: 'Rarely uses exclamation marks.', sometimes: 'Uses exclamation marks sometimes.', often: 'Uses exclamation marks often.' }[P.exclaim]); L.push(P.contractions ? 'Uses contractions (I\'m, don\'t).' : 'Rarely uses contractions.');
    if (P.openers.length) L.push('Likes to open with: ' + P.openers.map(x => '“' + x + '”').join(', ') + '.'); if (P.signoffs.length) L.push('Sign-offs: ' + P.signoffs.map(x => '“' + x + '”').join(', ') + '.');
    if (P.signature.length) L.push('Signature phrases: ' + P.signature.map(x => '“' + x + '”').join(', ') + '.'); if (P.favorites.length) L.push('Favorite words: ' + P.favorites.join(', ') + '.');
    if (P.avoid.length) L.push('Never uses: ' + P.avoid.join(', ') + '.'); const s = P.sliders; L.push(`Tone (0-100): casual ${s.casual}, warm ${s.warm}, energetic ${s.energy}, direct ${s.direct}, playful ${s.playful}.`);
    if (P.stats) L.push(`Reading level about grade ${Math.round(P.stats.grade)}.`); return L;
  }
  return { analyze, score, restyle, describe, features, normProfile, effective, sentencesOf };
});

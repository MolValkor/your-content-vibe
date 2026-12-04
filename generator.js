/* Your Content Vibe — MOCK text generator (prototype v4: posts, carousels, ideas, campaigns, audience, ideal-client profile + voice).
 * Brand-voice templates + a seeded random picker. No AI, no network, no keys.
 * Runs the same way in the browser (offline demo) and in server.js (/api/generate).
 * The real AI swap-in point is server.js -> generateWithAI(); the response shape stays the same. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CSGen = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STOP = new Set('a an and are as at be but by can do for from get has have how i if in into is it its just like make more most my of on or our so than that the their them then there these they this to up us was we what when where which who why will with you your about before after over under easy best ways way'.split(' '));

  // Per-archetype flavor: how the voice opens, closes, and which emoji it likes.
  const FLAVOR = {
    Innocent:  { hooks: ['A gentle reminder:', 'Good news:', 'Take a breath. Here\'s something simple:'], closers: ['You\'ve got this, and I\'m right here.', 'Simple, and it counts.', 'Come as you are.'], emoji: ['🌿', '☀️', '🤍'] },
    Everyman:  { hooks: ['Real talk:', 'Let\'s keep it real:', 'You\'re not the only one:'], closers: ['We\'re in this together.', 'No fancy stuff, just what works.', 'Sound familiar? You\'re in good company.'], emoji: ['👋', '🙌', '☕'] },
    Hero:      { hooks: ['Here\'s the move:', 'Time to act on this:', 'Ready to take it on?'], closers: ['Let\'s get it done.', 'Start today. Strong finish.', 'You can do hard things.'], emoji: ['💪', '🔥', '🏁'] },
    Outlaw:    { hooks: ['Unpopular opinion:', 'Break the rule:', 'Nobody tells you this:'], closers: ['Do it your way.', 'Rules are suggestions.', 'Rebel a little.'], emoji: ['⚡', '🖤', '🔥'] },
    Explorer:  { hooks: ['Something I found along the way:', 'Let\'s wander into this:', 'Try this on your next adventure:'], closers: ['Go see what\'s out there.', 'Stay curious.', 'Your next step is waiting.'], emoji: ['🧭', '🌄', '✨'] },
    Creator:   { hooks: ['Fresh off the bench:', 'Here\'s what I\'ve been making:', 'Let\'s build something:'], closers: ['Make something that\'s yours.', 'Your idea deserves to exist.', 'Create it, then share it.'], emoji: ['🎨', '✨', '🧵'] },
    Ruler:     { hooks: ['Here\'s the standard:', 'A clear way to lead:', 'The short version, done right:'], closers: ['Build it properly, and it lasts.', 'Lead with clarity.', 'Excellence is a habit.'], emoji: ['👑', '◆', '📈'] },
    Magician:  { hooks: ['Something shifts when you try this:', 'Here\'s the little bit of magic:', 'Let me show you a transformation:'], closers: ['Watch what changes.', 'The shift is closer than you think.', 'Believe it, then see it.'], emoji: ['✨', '🌙', '🔮'] },
    Lover:     { hooks: ['Soften into this:', 'Let this feel good:', 'You deserve this one:'], closers: ['Savor it. You\'re worth it.', 'Treat yourself with care.', 'Let yourself feel it.'], emoji: ['🕯️', '🌹', '🤍'] },
    Caregiver: { hooks: ['A little care for you today:', 'Let me take some of the weight:', 'You\'re allowed to rest:'], closers: ['I\'ve got you.', 'Be as kind to yourself as you are to everyone else.', 'You\'re not alone in this.'], emoji: ['🫶', '🌸', '🤍'] },
    Jester:    { hooks: ['Okay, hear me out:', 'Plot twist:', 'Quick, fun thing:'], closers: ['Life\'s too short for boring.', 'Go on, have a little fun with it.', 'Laugh first, then do it.'], emoji: ['😄', '🎉', '✨'] },
    Sage:      { hooks: ['Here\'s what the research and experience agree on:', 'The short, clear answer:', 'Let\'s look at why this works:'], closers: ['Understanding changes everything.', 'Ask better questions.', 'Keep learning, keep going.'], emoji: ['📚', '💡', '🌱'] }
  };

  const DESC = {
    Innocent: ['simple', 'gentle', 'honest', 'hopeful'], Everyman: ['honest', 'down-to-earth', 'practical', 'friendly'],
    Hero: ['bold', 'focused', 'steady', 'strong'], Outlaw: ['bold', 'unfiltered', 'fearless', 'fresh'],
    Explorer: ['curious', 'open', 'adventurous', 'free'], Creator: ['creative', 'original', 'playful', 'hands-on'],
    Ruler: ['clear', 'confident', 'steady', 'polished'], Magician: ['intuitive', 'curious', 'meaningful', 'inspired'],
    Lover: ['gentle', 'warm', 'soulful', 'nourishing'], Caregiver: ['gentle', 'kind', 'caring', 'steady'],
    Jester: ['playful', 'light', 'fun', 'easy'], Sage: ['clear', 'thoughtful', 'practical', 'curious']
  };
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const words = s => String(s || '').replace(/[“”"]/g, '').split(/\s+/).filter(Boolean);
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const lowFirst = s => (s && s.length > 1 && /[a-z]/.test(s.charAt(1)) && !/^I\b/.test(s) && !/\s[A-Z][a-z]/.test(s.slice(1))) ? s.charAt(0).toLowerCase() + s.slice(1) : s; // keeps Title Case names ("Spring Energy Reset") intact
  const trimEnd = s => String(s || '').replace(/[\s.,;:!?-]+$/, '');
  const BREAK = new Set('before after for with without when while if and because so that from in on at'.split(' '));
  function shorten(s, n) {
    const w = words(trimEnd(s));
    if (w.length <= n) return w.join(' ');
    let cut = -1;
    for (let i = Math.min(n + 2, w.length - 1); i >= 2; i--) { if (BREAK.has(w[i].toLowerCase())) { cut = i; break; } }
    let out = cut > 0 ? w.slice(0, cut) : w.slice(0, n);
    while (out.length > 1 && STOP.has(out[out.length - 1].toLowerCase()) && !/^\d+$/.test(out[out.length - 1])) out.pop();
    return out.join(' ');
  }
  const fits = (n, ...cands) => cands.find(c => c.length <= n) || clip(cands[cands.length - 1], n);
  function clip(s, n) { s = String(s); if (s.length <= n) return s; const cut = s.slice(0, n - 1); return cut.replace(/\s+\S*$/, '') + '…'; }
  function keywords(s) { return words(s.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ')).map(w => w.replace(/^['-]+|['-]+$/g, '')).filter(w => w.length > 3 && !STOP.has(w)); }
  const tag = s => '#' + String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

  /* ---------- voice profile (optional; voice.js) ---------- */
  const V = (function () { try { if (typeof module === 'object' && module.exports) return require('./voice.js'); } catch (e) { /* not in Node */ } return (typeof self !== 'undefined' ? self : globalThis).CVVoice || null; })();

  /* ---------- audience (from Find Your Frequency, or typed by hand) ---------- */
  const lowYou = s => String(s || '').replace(/^You\b/, 'you');
  function asYou(s) { // "I feel stuck." / "You feel stuck." -> "You feel stuck."
    s = String(s || '').trim(); if (!s) return '';
    if (/^i\b/i.test(s)) s = s.replace(/^I['’]m\b/i, "You're").replace(/^I\b/i, 'You').replace(/\bmy\b/gi, 'your').replace(/\bme\b/gi, 'you').replace(/\bmyself\b/gi, 'yourself');
    return /[.!?]$/.test(s) ? s : s + '.';
  }
  function pluralLabel(s) {
    s = trimEnd(String(s || '')).replace(/^(the|a|an|my)\s+/i, '').trim(); if (!s) return '';
    if (/(s|people|women|men|children|folks|parents|moms|dads)$/i.test(s) || /\b(and|or|who|that|with|in)\b/i.test(s)) return /^[A-Z][a-z]/.test(s) && !/\s[A-Z]/.test(s) ? lowFirst(s) : s;
    const w = s.split(/\s+/); let l = w.pop(); l = /[^aeiou]y$/i.test(l) ? l.slice(0, -1) + 'ies' : /(x|ch|sh|z)$/i.test(l) ? l + 'es' : l + 's'; w.push(l); const out = w.join(' ');
    return /^[A-Z][a-z]/.test(out) && !/\s[A-Z]/.test(out) ? lowFirst(out) : out;
  }
  function audView(kit) {
    const a = kit && kit.audience && typeof kit.audience === 'object' ? kit.audience : null; if (!a) return null;
    const first = a.clients && a.clients[0] && a.clients[0].name;
    const pr = a.profile || {};
    const v = { clients: pluralLabel(a.idealClient || pr.idealClient || first || ''), pains: (a.pains || pr.pains || []).map(asYou).filter(Boolean), desires: (a.desires || pr.desires || []).map(asYou).filter(Boolean),
      words: (a.theirWords || pr.theirWords || []).filter(Boolean), hooks: (a.hooks || []).filter(Boolean), beliefs: (a.beliefs || []).filter(Boolean), lessons: ((a.story && a.story.lessons) || []).filter(Boolean), codes: (a.codes || []).map(c => c.statement).filter(Boolean),
      objections: (pr.objections || []).filter(o => o && o.objection), trigger: pr.trigger || '', platforms: pr.platforms || [], statement: pr.statement || '', personaName: pr.name || '' };
    return (v.clients || v.pains.length || v.desires.length || v.hooks.length || v.beliefs.length || v.statement || v.trigger) ? v : null;
  }
  const audHooks = (AV, goal) => {
    const L = [];
    AV.pains.slice(0, 3).forEach(p => L.push('Sound familiar? ' + p)); AV.desires.slice(0, 2).forEach(d => L.push('Here\'s what I hear a lot: ' + lowYou(d)));
    if (goal !== 'story') AV.hooks.slice(0, 3).forEach(h => L.push(h)); if (AV.clients && /educate|tip|promote|announce/.test(goal)) L.push('For ' + AV.clients + ':');
    if (AV.trigger && /educate|tip|promote|announce/.test(goal)) L.push('You know that moment when ' + lowFirst(String(AV.trigger).replace(/\.$/, '')) + '?');
    if (/educate|tip/.test(goal)) AV.objections.slice(0, 2).forEach(o => L.push('If you\'ve been thinking "' + String(o.objection).replace(/\.$/, '') + '":'));
    return L;
  };
  const audLine = (AV, goal, pick) => {
    if (goal === 'testimonial') return '';
    if ((goal === 'educate' || goal === 'tip') && AV.pains.length) return 'I hear this a lot from ' + (AV.clients || 'the people I work with') + ': ' + lowYou(pick(AV.pains));
    if ((goal === 'promote' || goal === 'announce') && AV.trigger) return 'People usually reach out when ' + lowFirst(String(AV.trigger).replace(/\.$/, '')) + '.';
    if ((goal === 'promote' || goal === 'announce') && AV.desires.length) return 'This is for you if ' + lowYou(pick(AV.desires)).replace(/\.$/, '') + '.';
    if ((goal === 'educate' || goal === 'tip') && AV.objections.length) { const o = pick(AV.objections); return 'If "' + String(o.objection).replace(/\.$/, '') + '" has been on your mind: ' + lowYou(o.answer); }
    if (goal === 'story' && (AV.lessons.length || AV.codes.length)) return 'What I keep coming back to: ' + lowFirst(pick(AV.lessons.length ? AV.lessons : AV.codes)).replace(/\.$/, '') + '.';
    if (AV.desires.length) return 'If this is you: ' + lowYou(pick(AV.desires));
    return '';
  };

  function splitOffer(offer) {
    const o = trimEnd(offer || '');
    const m = o.match(/^(.*?)\s+for\s+(.+)$/i);
    return m ? { service: m[1].trim(), audience: m[2].trim() } : { service: o, audience: '' };
  }

  function generate(input, archetypes) {
    const kit = input.kit || {};
    const A = archetypes || {};
    const p1 = A[kit.primary] ? kit.primary : 'Sage';
    const a1 = A[p1] || {}, a2 = A[kit.secondary] || {};
    const fl = FLAVOR[p1] || FLAVOR.Sage, fl2 = FLAVOR[kit.secondary] || fl;
    const seed = (input.seed | 0) + 1;
    const R = rng(seed * 7919 + (input.topic || '').length * 31 + (input.platform || '').length);
    const pick = arr => arr[Math.floor(R() * arr.length)];

    const biz = kit.biz || kit.name || 'my business';
    const so = splitOffer(kit.offer); const AV = audView(kit);
    const service = input.service ? trimEnd(input.service) : so.service, audience = (AV && AV.clients) || so.audience || '';
    const aud = audience || (typeof kit.audience === 'string' ? kit.audience : '') || 'you';
    const topic = trimEnd((input.topic || '').trim()) || (service || 'something new');
    const t = lowFirst(topic), T = cap(topic);
    const goal = input.goal || 'educate';
    const platform = input.platform || 'instagram';
    const format = input.format || '';
    const vw = (kit.voiceWords && kit.voiceWords.length ? kit.voiceWords : (a1.voice || [])).filter(Boolean);
    const avoid = [...(kit.avoidWords || []), ...(a1.avoid || []), ...((kit.voice && kit.voice.avoid) || [])].map(x => x.toLowerCase()).filter(Boolean);
    const use = [...(kit.useWords || []), ...(a1.use || []), ...(a2.use || [])];
    // Descriptors used inside sentences are curated per archetype, plus any custom words the user typed.
    const defVoice = (a1.voice || []).join('|');
    const custom = (kit.voiceWords || []).join('|') !== defVoice ? (kit.voiceWords || []).filter(w => /^[a-z-]+$/i.test(w) && w.length < 14) : [];
    const pool = [...new Set([...custom, ...(DESC[p1] || DESC.Sage), ...(DESC[kit.secondary] || [])])];
    const v1 = pick(pool), v2 = pick(pool.filter(x => x !== v1)) || 'warm';
    const u1 = pick(pool.filter(x => x !== v1 && x !== v2)) || 'simple', u2 = pick(pool.filter(x => x !== u1)) || 'clear';
    const emo = pick(fl.emoji), emo2 = pick(fl2.emoji);
    const closer = pick(fl.closers);
    const handle = kit.handle ? '@' + String(kit.handle).replace(/^@/, '') : '';
    const cta = (input.cta || '').trim();

    // ---- on-image headline + subline (short, readable) ----
    const isStory = /story|reel|shorts|tiktok/.test(platform + format);
    const maxW = platform === 'youtube' && !/short/.test(format) ? 4 : isStory ? 6 : 8;
    let headline, subline;
    const core = shorten(topic, maxW);
    const room = (pre, str) => { const w = shorten(str, Math.max(2, maxW + 2 - words(pre).length)); return words(pre + ' ' + w).length <= maxW + 3 ? pre + ' ' + w : cap(core); };
    switch (goal) {
      case 'promote':   headline = pick([cap(shorten(service || topic, maxW)), room('Now open:', service || topic)]); subline = aud !== 'you' ? 'Made for ' + aud : 'Made with care, for you'; break;
      case 'story':     headline = pick([room('Something I learned:', t), cap(core)]); subline = 'A little story from ' + biz; break;
      case 'tip':       headline = pick([room('One small shift:', t), cap(core)]); subline = 'One small thing, today'; break;
      case 'testimonial': headline = '“' + cap(shorten(topic, maxW + 2)) + '”'; subline = 'Kind words from a client'; break;
      case 'announce':  headline = pick([room('Big news:', t), room('It\'s here:', t)]); subline = pick(['Come see what\'s new', 'Details in the caption']); break;
      default:          headline = pick([cap(core), room('What to know:', t)]); subline = pick(['A ' + v1 + ' guide', 'Short, ' + u1 + ', and ' + v2]);
    }
    if (input.headline) { headline = shorten(input.headline, maxW + 3); }
    if (platform === 'youtube' && !/short/.test(format)) { headline = cap(shorten(input.headlineCore || topic, 4)); subline = ''; }
    const ctaText = cta || ({ promote: 'Book your spot', announce: 'Learn more', testimonial: 'Read more', story: 'Read the caption', tip: 'Save this', educate: 'Save for later' }[goal] || 'Learn more');

    // ---- body building blocks ----
    const hook = pick(fl.hooks);
    const hookL = AV ? audHooks(AV, goal) : [];   // longer, audience-aware opening lines (feed captions only)
    const hookLong = hookL.length && R() < 0.8 ? pick(hookL) : hook;
    const bodyByGoal = {
      educate: () => `${T} comes up a lot with the people I work with${aud !== 'you' ? ', especially ' + aud : ''}, so here's the short version.\n\n• Start small. One ${u1} step is enough for today.\n• Keep it ${v1}. You don't have to do it all at once.\n• Come back to it. ${cap(u2)} beats perfect.`,
      tip: () => `One small thing that helps with ${t}: pick a single ${u1} step and do only that today.\n\nNo overhaul. Just a ${v1}, ${v2} way to begin.`,
      promote: () => `${service ? cap(service) : 'My latest offer'}${aud !== 'you' ? ' for ' + aud : ''} is open.\n\nI built it to be ${v1} and ${v2}, so you can start without the overwhelm.\n\n${topic !== service ? 'What it\'s about: ' + t + '.' : ''}`.trim(),
      story: () => `I want to share something about ${t}.\n\nIt taught me to stay ${v1} with myself and to keep things ${u1}. Maybe it helps you too.`,
      testimonial: () => `${T}\n\nThose words mean so much. Working with ${aud !== 'you' ? aud : 'each client'} in a ${v1}, ${v2} way is why I do this.`,
      announce: () => `${T}.\n\nI'm so happy to share this with you. It's ${v1}, ${u1}, and made with ${aud !== 'you' ? aud : 'you'} in mind.`
    };
    const aLine = AV ? audLine(AV, goal, pick) : '';
    const body = (bodyByGoal[goal] || bodyByGoal.educate)() + (aLine ? '\n\n' + aLine : '');
    const ctaLine = ({ promote: 'Tap the link in my bio to book', announce: 'Details at the link in my bio', testimonial: 'Want to work together? Message me', story: 'Share this with someone who needs it', tip: 'Save this for later', educate: 'Save this and send it to a friend' }[goal]);
    const callout = cta || ctaLine;

    // ---- hashtags (derived only from the topic, offer and business name) ----
    const kw = keywords(topic);
    let tags = [];
    const addTag = x => { const h = tag(x); if (h.length > 3 && h.length < 30 && !tags.includes(h)) tags.push(h); };
    if (kit.biz) addTag(kit.biz);
    const kt = kw.filter(w => !/ly$/.test(w));
    if (kt.length) addTag(kt[0]);
    if (kt.length > 2) addTag(kt.slice(-2).join('')); else if (kt.length > 1) addTag(kt[1]);
    (service || '').split(/\s+and\s+|,\s*/).forEach(ph => { const k = keywords(ph); if (k.length) addTag(k.slice(0, 2).join('')); });
    const ak = keywords(audience); if (ak.length) addTag(ak.slice(0, 2).join(''));
    if (AV) AV.words.slice(0, 2).forEach(addTag);
    const cnt = { instagram: /story|reel/.test(format) ? 5 : 10, tiktok: 4, facebook: 2, youtube: 3 }[platform] || 5;
    const hashtags = tags.slice(0, cnt);
    const hashLine = hashtags.join(' ');

    const out = { mode: 'mock', platform, format, goal, headline, subline, cta: ctaText, hashtags };
    const emojiOn = input.emoji !== false;
    const E = (e) => emojiOn ? ' ' + e : '';

    if (platform === 'instagram' && format === 'carousel') {
      const total = Math.max(3, Math.min(5, +input.frames || 4)), nPts = total - 2;
      const banks = {
        educate: [`Start small. One ${u1} step is enough for today.`, `Keep it ${v1}. You don't have to do it all at once.`, `Come back to it. ${cap(u2)} beats perfect.`],
        promote: [`What it is: ${service || t}.`, `Who it's for: ${aud !== 'you' ? aud : 'anyone who wants it'}.`, `How it feels: ${v1} and ${v2}.`],
        story: [`Here's what happened.`, `What I noticed about ${t}.`, `What it taught me: stay ${v1} and keep things ${u1}.`],
        testimonial: [`What a client said.`, `Why it matters to me.`, `How we can work together.`],
        announce: [`What's new: ${t}.`, `Who it's for: ${aud !== 'you' ? aud : 'you'}.`, `How to be part of it.`]
      };
      const generic = [`Notice what changes, even a little.`, `Share it with someone who needs it.`];
      const pts = [...(banks[goal === 'tip' ? 'educate' : goal] || banks.educate), ...generic].slice(0, nPts);
      out.slides = [{ kind: 'cover', text: headline, sub: subline }, ...pts.map((p, i) => ({ kind: 'point', n: i + 1, text: p })), { kind: 'cta', text: cta || callout, sub: handle || biz }];
      out.caption = `${hookLong}${E(emo)}\n\n${total - 2} quick ideas on ${t}. Swipe through →\n\n${closer}\n${callout}${E(emo2)}\n\n${hashLine}`;
      out.notes = ['Carousels do best with a bold first slide and a clear last slide. Save-worthy tips work well here.', 'Each slide exports as a numbered PNG (1, 2, 3…).'];
    } else
    if (platform === 'instagram') {
      const short = /story|reel/.test(format);
      out.caption = short
        ? `${hook} ${headline.replace(/[:.]$/, '')}${E(emo)}\n\n${closer}\n\n${hashLine}`
        : `${hookLong}${E(emo)}\n\n${body}\n\n${closer}\n${callout}${E(emo2)}\n\n${hashLine}`;
      out.notes = short ? ['Reel idea: say the headline out loud in the first 2 seconds, then show the photo or a quick clip.', 'Add a "link" sticker or tell people to check your bio.'] : ['Tip: put the first line where people see it before "more". It\'s already a hook.'];
    } else if (platform === 'tiktok') {
      const cap1 = `${hook} ${t}${E(emo)} ${closer}`;
      out.caption = clip(cap1, 120) + '\n' + hashtags.join(' ');
      out.hookLine = clip(`${hook} ${t}`, 70);
      out.notes = ['First 3 seconds: show the headline text, then speak it.', 'Keep the video 15–30 seconds; end with "' + callout + '".'];
    } else if (platform === 'youtube') {
      const isShort = /short/.test(format);
      const tt = shorten(topic, 6), ts = lowFirst(tt);
      const titles = { educate: [`${T}: a ${v1} guide`, `${tt}: a ${v1} guide`, tt], tip: [`One small shift for ${t}`, `One small shift: ${ts}`, tt], promote: [`${cap(service || topic)}${aud !== 'you' ? ' for ' + aud : ''}`, cap(service || tt)], story: [`What I learned about ${t}`, `What I learned about ${ts}`], testimonial: [`Client story: ${t}`, `Client story: ${ts}`], announce: [/^new\b/i.test(t) ? T : `New: ${t}`, /^new\b/i.test(ts) ? cap(ts) : `New: ${ts}`] }[goal] || [T];
      out.title = fits(isShort ? 52 : 60, ...(input.headline ? [cap(input.headline)] : []), ...titles) + (isShort ? ' #Shorts' : '');
      const phrase = [topic.toLowerCase(), ...(service ? service.toLowerCase().split(/\s+and\s+|,\s*/) : []), ...kw.slice(0, 2), ...(AV ? AV.words.slice(0, 2) : []), kit.biz && kit.biz.toLowerCase()].filter(Boolean);
      out.tags = [...new Set(phrase)].slice(0, 12);
      out.description = isShort
        ? `${hook} ${t}\n\n${closer}\n\n${hashtags.slice(0, 3).join(' ')} #Shorts`
        : `${T}${E(emo)}\n\n${body.replace(/^•/gm, '–')}\n\n${closer}\n\n${callout}: [add your link here]\nFollow ${biz}${handle ? ' (' + handle + ')' : ''} for more.\n\nIn this video:\n0:00 Intro\n0:30 ${T}\n[add timestamps]\n\n${hashtags.join(' ')}`;
      out.notes = [isShort ? 'Shorts: keep it under 60 seconds and use the headline as your first line.' : 'Thumbnail: the headline above is kept to 4 words so it\'s readable when small.'];
    } else { // facebook
      out.caption = `${hookLong}${E(emo)}\n\n${body.replace(/^•/gm, '–')}\n\n${closer}\n${callout}: [link]${hashtags.length ? '\n\n' + hashLine : ''}`;
      out.notes = ['Facebook: posts with one clear question get more replies. Try ending with "What has helped you?"'];
    }

    // ---- "Sounds like me": nudge the writing toward the user's trained voice profile ----
    const VP = V && kit.voice && kit.voice.on !== false && input.useVoice !== false ? V.normProfile(kit.voice) : null;
    if (VP) {
      const vo = { emojiOff: !emojiOn, short: platform === 'tiktok' || (platform === 'instagram' && /story|reel/.test(format)) };
      if (platform === 'tiktok') { const parts = out.caption.split('\n'); out.caption = clip(V.restyle(parts[0], VP, R, Object.assign({ noHashtags: true }, vo)), 120) + (parts[1] ? '\n' + parts[1] : ''); }
      else if (out.caption) out.caption = V.restyle(out.caption, VP, R, vo);
      if (out.description) out.description = V.restyle(out.description, VP, R, vo);
      const hs = (out.caption || out.description || '').match(/#[\w]+/g); if (hs) out.hashtags = hs;
      out.voiceApplied = true;
    }

    // ---- brand voice check ----
    const all = [out.headline, out.subline, out.caption, out.title, out.description].filter(Boolean).join(' ').toLowerCase();
    const has = w => new RegExp('(^|[^a-z])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z]|$)').test(all);
    out.voiceCheck = {
      voiceWords: vw.slice(0, 6), useWords: [...new Set(use)].filter(has).slice(0, 8),
      usedVoice: vw.filter(has),
      flagged: [...new Set(avoid)].filter(has)
    };
    if (VP) out.voice = V.score(out.description && platform === 'youtube' ? out.description : out.caption, VP, { avoid: [...avoid], emojiOff: !emojiOn });
    return out;
  }


  /* ---------- content pillars + ideas ---------- */
  const PILLARS = [
    { id: 'teach', name: 'Teach', goal: 'educate', blurb: 'Small, useful wins your people can use today.', where: [['instagram', 'carousel', 'carousel'], ['youtube', 'thumbnail', 'bold'], ['tiktok', 'video', 'cover']],
      ideas: ['3 signs {aud} might be ready for {svc}', 'What {svc} actually involves, step by step', 'A {v1} 5-minute reset anyone can try today', 'The most common questions about {svc}, answered', 'One small habit that makes {svc} work better', 'Myth vs. truth: {svc}', 'How {aud} can fit {svc} into a busy week'] },
    { id: 'story', name: 'Story', goal: 'story', blurb: 'The person behind the brand: why you do this and what you notice.', where: [['tiktok', 'video', 'cover'], ['instagram', 'story', 'overlay'], ['facebook', 'post', 'frame']],
      ideas: ['Why I started offering {svc}', 'A small moment with a client that stays with me', 'What a normal day looks like for me', 'Something I got wrong early on and what I do now', 'What I wish I knew before starting {biz}', 'What I\'m learning about {svc} this month'] },
    { id: 'proof', name: 'Proof', goal: 'testimonial', blurb: 'Kind words and real results, shared with permission.', where: [['instagram', 'feed-4x5', 'quote'], ['facebook', 'post', 'quote'], ['instagram', 'feed-1x1', 'quote']],
      ideas: ['A client\'s kind words about {svc} (with their OK)', 'What clients tell me they feel after {svc}', 'A small win from this week\'s sessions', '3 things people say after trying {svc}', 'Before and after, in feelings instead of photos'] },
    { id: 'offer', name: 'Offer', goal: 'promote', blurb: 'Clear, warm invitations to work with you.', where: [['instagram', 'feed-4x5', 'overlay'], ['facebook', 'post', 'frame'], ['instagram', 'story', 'panel']],
      ideas: ['Now open: {svc} for {aud}', 'What\'s included in {svc}', 'Who {svc} is for (and who it isn\'t)', 'A few spots left this month for {svc}', 'How to book {svc} in 3 steps', 'Questions to ask before you book {svc}'] },
    { id: 'connect', name: 'Connect', goal: 'educate', blurb: 'Invite conversation, show your values, keep it human.', where: [['instagram', 'story', 'center'], ['tiktok', 'video', 'cover'], ['facebook', 'square', 'quote']],
      ideas: ['Ask me anything about {svc}', 'This week\'s {v1} note for {aud}', 'What does {desire} look like for you this week?', 'A question for {aud}: what would feel easier right now?', '{motto}', 'Poll: what would you like more of, {u1} or {v2}?'] }
  ];
  const AUD_IDEAS = {
    teach: ['If {pain}: 3 small things to try', 'Myth: "{belief}" (and what\'s true instead)', 'A {v1} 5-minute reset for {clients}', 'If you\'ve been thinking "{objection}"'],
    story: ['What I learned: {lesson}', 'Why I started working with {clients}'],
    proof: ['What {clients} tell me after {svc}', 'A small win from {clients} this week'],
    offer: ['Is {svc} right for you? A quick check for {clients}', 'This is for you if {want}', 'For you, if you\'re at this point: {trigger}'],
    connect: ['Does this sound like you? {Pain}', 'A question for {clients}: what would feel easier right now?', 'Can I answer this? "{objection}"']
  };
  function ideas(input, archetypes) {
    const kit = input.kit || {}, A = archetypes || {}, AV = audView(kit), a1 = A[kit.primary] || A.Sage || {}, so = splitOffer(kit.offer);
    const R = rng(((input.seed | 0) + 1) * 104729 + (kit.biz || '').length);
    const pick = arr => arr[Math.floor(R() * arr.length)];
    const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pool = [...new Set([...(DESC[kit.primary] || DESC.Sage), ...(DESC[kit.secondary] || [])])];
    const v1 = pick(pool), v2 = pick(pool.filter(x => x !== v1)) || 'warm', u1 = pick(pool.filter(x => x !== v1 && x !== v2)) || 'simple';
    const svc = so.service ? lowFirst(so.service) : (kit.biz || 'my work'), aud = (AV && AV.clients) || so.audience || 'you';
    const pickA = arr => arr.length ? arr[Math.floor(R() * arr.length)] : '';
    const audVars = AV ? { clients: AV.clients || 'you', pain: lowYou(pickA(AV.pains)).replace(/\.$/, '') || 'this feels familiar', belief: (pickA(AV.beliefs) || 'it has to be hard').replace(/\.$/, ''), lesson: (pickA(AV.lessons.length ? AV.lessons : AV.codes) || 'small steps count').replace(/\.$/, ''), want: lowYou(pickA(AV.desires)).replace(/\.$/, '') || 'you want things to feel easier', objection: (pickA(AV.objections) || {}).objection || 'I don\'t have time', trigger: (AV.trigger || 'that Sunday-night feeling').replace(/\.$/, '') } : null; if (audVars) audVars.Pain = cap(audVars.pain) + '.';
    const desire = lowFirst(a1.desire || 'ease'), motto = a1.motto || (a1.lines || [])[0] || 'Small steps count.';
    const fill = tpl => tpl.replace(/\{svc\}/g, svc).replace(/\{aud\}/g, aud).replace(/\{biz\}/g, kit.biz || 'my business').replace(/\{v1\}/g, v1).replace(/\{v2\}/g, v2).replace(/\{u1\}/g, u1).replace(/\{desire\}/g, desire).replace(/\{motto\}/g, motto)
      .replace(/\{(clients|pain|Pain|belief|lesson|want|objection|trigger)\}/g, (m, k) => audVars ? audVars[k] : m);
    const n = Math.max(3, Math.min(5, +input.pillars || 5)), per = Math.max(2, Math.min(5, +input.perPillar || 4));
    const order = ['teach', 'story', 'offer', 'proof', 'connect'].slice(0, n).sort((a, b) => ['teach', 'story', 'proof', 'offer', 'connect'].indexOf(a) - ['teach', 'story', 'proof', 'offer', 'connect'].indexOf(b));
    return { mode: 'mock', pillars: order.map(id => {
      const P = PILLARS.find(p => p.id === id), raw = AV ? (AUD_IDEAS[id] || []).filter(t => !/\{(pain)\}/.test(t) || AV.pains.length).filter(t => !/\{belief\}/.test(t) || AV.beliefs.length).filter(t => !/\{want\}/.test(t) || AV.desires.length).filter(t => !/\{(clients)\}/.test(t) || AV.clients).filter(t => !/\{objection\}/.test(t) || AV.objections.length).filter(t => !/\{trigger\}/.test(t) || AV.trigger) : [], must = raw.filter(t => /\{(objection|trigger)\}/.test(t)), rest = shuffle(raw.filter(t => !must.includes(t))), mine = must.concat(rest), picks = [...mine.slice(0, Math.max(2, must.length)), ...shuffle(P.ideas)].slice(0, per);
      return { id, name: P.name, blurb: P.blurb, goal: P.goal, ideas: picks.map((tpl, i) => {
        const w = P.where[(i + Math.floor(R() * 3)) % P.where.length], title = cap(fill(tpl));
        const isMotto = tpl === '{motto}';
        return { id: id + '-' + i, pillar: id, title, audience: mine.includes(tpl), goal: isMotto ? 'educate' : P.goal, platform: isMotto ? 'instagram' : w[0], format: isMotto ? 'feed-1x1' : w[1], layout: isMotto ? 'quote' : w[2] };
      }) };
    }) };
  }

  /* ---------- campaign planner ---------- */
  const BEATS = {
    tease: { label: 'Tease', goal: 'announce', topic: t => t, head: i => 'Coming soon: ' + i },
    teach: { label: 'Teach', goal: 'educate', topic: t => 'what to know about ' + t, head: i => 'What to know: ' + i },
    story: { label: 'Story', goal: 'story', topic: t => 'why I created ' + t, head: i => 'Why I created ' + i },
    who: { label: 'Who it\'s for', goal: 'educate', topic: t => 'who ' + t + ' is for', head: i => 'Who ' + i + ' is for' },
    faq: { label: 'Your questions', goal: 'tip', topic: t => 'your questions about ' + t + ', answered', head: i => i + ': your questions' },
    offer: { label: 'The offer', goal: 'promote', topic: t => t, head: i => i },
    last: { label: 'Last call', goal: 'announce', topic: t => 'last call for ' + t, head: i => 'Last call: ' + i }
  };
  const BEAT_SETS = { 5: ['tease', 'teach', 'story', 'offer', 'last'], 6: ['tease', 'teach', 'story', 'faq', 'offer', 'last'], 7: ['tease', 'teach', 'story', 'who', 'faq', 'offer', 'last'] };
  const FORMAT_CYCLE = { instagram: ['feed-4x5', 'carousel', 'story', 'feed-1x1'], tiktok: ['video'], youtube: ['thumbnail', 'shorts'], facebook: ['post', 'square'] };
  const LAYOUT_CYCLE = { 'instagram:feed-4x5': ['overlay', 'quote', 'panel'], 'instagram:feed-1x1': ['frame', 'center', 'quote'], 'instagram:story': ['panel', 'overlay', 'center'], 'facebook:post': ['frame', 'overlay'], 'facebook:square': ['center', 'frame'], 'tiktok:video': ['cover'], 'youtube:thumbnail': ['bold'], 'youtube:shorts': ['overlay', 'bold'], 'instagram:carousel': ['carousel'] };
  const GF = { 'instagram:feed-1x1': 'feed', 'instagram:feed-4x5': 'feed', 'instagram:carousel': 'carousel', 'instagram:story': 'story', 'tiktok:video': '', 'youtube:thumbnail': 'thumbnail', 'youtube:shorts': 'shorts', 'facebook:post': 'post', 'facebook:square': 'post' };
  function addDays(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function campaign(input, archetypes) {
    const days = [5, 6, 7].includes(+input.days) ? +input.days : 7, idea = trimEnd((input.topic || '').trim()) || trimEnd(((splitOffer((input.kit || {}).offer)).service) || 'something new');
    const plats = (input.platforms && input.platforms.length ? input.platforms : ['instagram', 'tiktok', 'youtube', 'facebook']).filter(p => FORMAT_CYCLE[p]);
    const t = lowFirst(idea), beats = BEAT_SETS[days], used = {}, start = input.startDate || new Date().toISOString().slice(0, 10);
    const prefer = { tease: ['tiktok', 'instagram', 'youtube', 'facebook'], teach: ['instagram', 'youtube', 'tiktok', 'facebook'], story: ['tiktok', 'instagram', 'facebook', 'youtube'], who: ['facebook', 'instagram', 'youtube', 'tiktok'], faq: ['youtube', 'tiktok', 'facebook', 'instagram'], offer: ['instagram', 'facebook', 'tiktok', 'youtube'], last: ['instagram', 'facebook', 'tiktok', 'youtube'] };
    const AV = audView(input.kit || {}), prefPlats = (AV && AV.platforms && AV.platforms.length) ? AV.platforms : null;
    if (prefPlats) Object.keys(prefer).forEach(k => { prefer[k] = prefPlats.concat(prefer[k].filter(p => !prefPlats.includes(p))); });
    const load = {}; plats.forEach(p => load[p] = 0); const cap0 = Math.ceil(days / plats.length);
    const posts = beats.map((b, i) => {
      const lim = (b === 'offer' || b === 'last') ? cap0 + 1 : cap0, cands = prefer[b].filter(p => plats.includes(p));
      const platform = cands.slice(0, 3).find(p => load[p] === 0) || cands.find(p => load[p] < lim) || cands.slice().sort((x, y) => load[x] - load[y])[0]; load[platform]++;
      const cyc = FORMAT_CYCLE[platform]; let format = cyc[(used[platform] = (used[platform] || 0)) % cyc.length]; used[platform]++;
      if (platform === 'instagram' && b === 'teach') format = 'carousel'; if (platform === 'instagram' && b === 'last') format = 'story'; if (platform === 'instagram' && b === 'offer') format = 'feed-4x5';
      const key = platform + ':' + format, lc = LAYOUT_CYCLE[key] || ['overlay'], layout = lc[i % lc.length];
      const B = BEATS[b], topic = B.topic(t), text = generate({ kit: input.kit, platform, format: GF[key], goal: B.goal, topic, headline: B.head(idea), headlineCore: idea, service: b === 'offer' || b === 'tease' || b === 'last' ? idea : undefined, cta: input.cta, seed: (input.seed | 0) + i, emoji: input.emoji, frames: input.frames || 4 }, archetypes);
      return { id: 'c' + (i + 1), day: i + 1, date: addDays(start, i), beat: b, label: B.label, platform, format, layout, goal: B.goal, topic, text };
    });
    return { mode: 'mock', idea, days, posts };
  }

  return { generate, ideas, campaign, FLAVOR, version: 'mock-4' };
});

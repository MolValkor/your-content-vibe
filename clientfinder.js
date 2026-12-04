/* Your Content Vibe — Ideal Client Finder (no DOM, no network).
 *   CVFinder.STEPS                the 10 short questions
 *   CVFinder.blankAnswers()       empty questionnaire
 *   CVFinder.normAnswers(o)       clean + cap a saved answers object
 *   CVFinder.seedAnswers(kit)     pre-fill from the current kit / a past run
 *   CVFinder.analyze(answers)     -> profile card, or { error }
 *   CVFinder.toAudience(profile, answers, currentAudience)
 *                                 merge the card into the Audience section
 *   CVFinder.extractQuotes(text)  phrases pulled from a pasted testimonial
 * Rule-based and explainable. No AI, no keys. Persona names are made-up labels, not real people.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(typeof require === 'function' ? require('./kitimport.js') : root.CVKit);
  else root.CVFinder = factory(root.CVKit);
})(typeof self !== 'undefined' ? self : this, function (CVKit) {
  'use strict';
  const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 400);
  const lines = s => String(s || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  const list = (v, n, m) => (Array.isArray(v) ? v : lines(v)).map(x => str(x, n)).filter(Boolean).slice(0, m || 12);
  const uniq = arr => { const seen = new Set(), out = []; (arr || []).forEach(x => { const k = String(x || '').toLowerCase(); if (x && !seen.has(k)) { seen.add(k); out.push(x); } }); return out; };
  const end = s => { s = str(s, 300); if (!s) return ''; return /[.!?]$/.test(s) ? s : s + '.'; };
  const lowFirst = s => { s = String(s || ''); return s ? s.charAt(0).toLowerCase() + s.slice(1) : ''; };
  const cap = s => { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; };
  const stripYou = s => end(String(s || '').trim().replace(/^you(?:'re| are)?\s+/i, '').replace(/^you\s+/i, ''));
  const toYou = s => { if (CVKit && CVKit.toYou) { const y = CVKit.toYou(s); if (y) return y; } s = end(s); if (!s) return ''; if (/^you\b/i.test(s)) return cap(s); if (/^i\b/i.test(s)) return cap(s.replace(/^I['’]m\b/i, "You're").replace(/^I\b/i, 'You').replace(/\bmy\b/gi, 'your').replace(/\bme\b/gi, 'you')); return /^[A-Z]/.test(s) ? s : cap(s); };
  const PLATS = ['instagram', 'tiktok', 'youtube', 'facebook'];
  const PLAT_LABEL = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook' };

  const STEPS = [
    { id: 'offer', n: 1, title: 'What do you offer?', hint: 'A short name for your work, and the result people walk away with. Plain words are perfect.' },
    { id: 'loves', n: 2, title: 'Who do you love working with?', hint: 'Up to three past or dream clients. A name, a type, or a quick sketch — whatever you remember.' },
    { id: 'notFor', n: 3, title: 'Who isn’t a fit?', hint: 'People who drain you, or who you would kindly send elsewhere. One per line.' },
    { id: 'struggles', n: 4, title: 'What were they struggling with?', hint: 'What was going on for those clients before they found you. One struggle per line, in their words if you can.' },
    { id: 'wants', n: 5, title: 'What did they want instead?', hint: 'The feeling or result they were hoping for. One per line.' },
    { id: 'quotes', n: 6, title: 'Words they actually used', hint: 'Optional. Paste a testimonial, a DM or a review and I’ll pull out the phrases they used. I won’t make any up.' },
    { id: 'trigger', n: 7, title: 'When do they usually reach out?', hint: 'The moment people typically get in touch. A time of week, a feeling, a life event — whatever you’ve noticed.' },
    { id: 'objections', n: 8, title: 'What stops them saying yes?', hint: 'The worries or hesitations you hear most. One per line, or tap a common one below.' },
    { id: 'demo', n: 9, title: 'A little more about them', hint: 'Optional. Age range, life stage and the kind of work they do, if you know. Skip anything you don’t.' },
    { id: 'platforms', n: 10, title: 'Where do they spend time online?', hint: 'This helps me suggest where to post first. Tick any that apply; the first one you pick is the priority.' }
  ];

  const COMMON_OBJ = [
    'It costs too much',
    "I don't have time",
    "I'm not ready yet",
    "I've tried things like this before",
    "I'm not sure it will work for me",
    "I need to think about it"
  ];

  const LIFE = ['early career', 'mid-career', 'starting over', 'new parent', 'raising kids', 'empty nester', 'retired', 'student', 'caregiver', 'midlife'];

  function blankAnswers() {
    return { offer: '', result: '', loves: [{ name: '', note: '' }, { name: '', note: '' }, { name: '', note: '' }], notFor: [], struggles: [], wants: [], quotes: '', trigger: '', objections: [], ageMin: '', ageMax: '', lifeStage: '', work: '', platforms: [] };
  }
  function normLoves(v) {
    const rows = Array.isArray(v) ? v : [];
    const out = rows.map(r => ({ name: str(r && r.name, 80), note: str(r && r.note, 240) })).filter(r => r.name || r.note).slice(0, 3);
    while (out.length < 3) out.push({ name: '', note: '' });
    return out;
  }
  function normAnswers(o) {
    if (!o || typeof o !== 'object') return blankAnswers();
    const a = blankAnswers();
    a.offer = str(o.offer, 200); a.result = str(o.result, 200);
    a.loves = normLoves(o.loves);
    a.notFor = list(o.notFor, 200, 6); a.struggles = list(o.struggles, 200, 8); a.wants = list(o.wants, 200, 8);
    a.quotes = String(o.quotes || '').trim().slice(0, 4000); a.trigger = str(o.trigger, 240); a.objections = list(o.objections, 200, 8);
    const n = v => { v = parseInt(v, 10); return (v >= 13 && v <= 90) ? v : ''; };
    a.ageMin = n(o.ageMin); a.ageMax = n(o.ageMax); if (a.ageMin && a.ageMax && a.ageMin > a.ageMax) { const t = a.ageMin; a.ageMin = a.ageMax; a.ageMax = t; }
    a.lifeStage = str(o.lifeStage, 40); a.work = str(o.work, 80);
    const seen = new Set(); a.platforms = list(o.platforms, 20, 4).map(p => String(p).toLowerCase()).filter(p => PLATS.includes(p) && (seen.has(p) ? false : seen.add(p)));
    return a;
  }
  function seedAnswers(kit) {
    kit = kit || {};
    const saved = kit.audience && kit.audience.finder ? normAnswers(kit.audience.finder) : null;
    if (saved && (saved.offer || saved.loves.some(r => r.name) || saved.struggles.length || saved.wants.length)) return saved;
    const a = blankAnswers(); const aud = kit.audience || {};
    a.offer = kit.offer || '';
    (aud.clients || []).slice(0, 3).forEach((c, i) => { a.loves[i] = { name: str(c.name, 80), note: str(c.description, 240) }; });
    a.notFor = list(aud.notFor, 200, 6).map(x => String(x).split(':')[0].trim());
    a.struggles = list(aud.pains, 200, 8); a.wants = list(aud.desires, 200, 8);
    if (aud.theirWords && aud.theirWords.length) a.quotes = aud.theirWords.map(w => / /.test(w) ? w : '').filter(Boolean).join('\n');
    if (aud.profile) {
      a.trigger = aud.profile.trigger || '';
      a.objections = (aud.profile.objections || []).map(o => o.objection).filter(Boolean);
      a.work = aud.profile.work || ''; a.lifeStage = aud.profile.lifeStage || '';
      const ag = aud.profile.ageRange || ''; const m = String(ag).match(/(\d{2})\s*[-–to]+\s*(\d{2})/) || String(ag).match(/^(\d{2})$/);
      if (m) { a.ageMin = +m[1]; a.ageMax = +(m[2] || m[1]); }
      a.platforms = list(aud.profile.platforms, 20, 4);
    }
    return a;
  }

  /* ---------- quotes from a pasted testimonial / DM / review ---------- */
  const STOP = new Set('about after again also always another because been before being could does each even every from have into just like make more most much need only other over really same should some still such than that their them then there these they this those through very want what when where which while with without would your yours have been will this that with from they them were said just really very also into about could would should'.split(' '));
  function extractQuotes(text) {
    const out = [];
    // Only typographic / straight double quotes count as quotations; apostrophes in don't / I'm must not split a phrase.
    String(text || '').replace(/[“"]([^”"]{4,160})[”"]/g, (_, q) => { const t = q.trim().replace(/\s+/g, ' '); if (t.split(/\s+/).length >= 2 && t.length >= 8) out.push(t.replace(/[.!\s]+$/, '')); return _; });
    String(text || '').split(/(?<=[.!?])\s+|\n+/).map(x => x.trim()).filter(Boolean).forEach(s => {
      const t = s.replace(/^[“"]|[”"]+$/g, '').replace(/[.!\s]+$/, '');
      if (/^(i|i['’]m|i['’]ve|i['’]ll|my|we|it felt|it was|this is the first|i finally)/i.test(t) && t.length >= 12 && t.length <= 140) out.push(t);
    });
    return uniq(out).slice(0, 8);
  }
  function wordsFromQuotes(text, extra, max) {
    if (CVKit && CVKit.wordsFrom) {
      const quoted = extractQuotes(text);
      return uniq(quoted.filter(q => q.split(/\s+/).length <= 4).concat(CVKit.wordsFrom([text].concat(extra || []), max || 8, quoted))).slice(0, max || 8);
    }
    const f = {};
    String(text || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/\s+/).forEach(w => { if (w.length >= 4 && !STOP.has(w)) f[w] = (f[w] || 0) + 1; });
    return Object.keys(f).sort((a, b) => f[b] - f[a] || a.localeCompare(b)).slice(0, max || 8);
  }

  /* ---------- persona name (a made-up label, never a real person) ---------- */
  const ADJ = [
    ['overwhelmed', /overwhelm|too much on|buried in|drowning|swamped/i],
    ['burned-out', /burned.?out|burnt.?out/i],
    ['exhausted', /exhaust|worn.?out|fatigue|drained|no energy/i],
    ['quiet', /gone quiet|stopped singing|used to sing|don'?t (sing|anymore)|lost (my|their|your) voice|silen/i],
    ['tired', /\btired\b|weary|spent\b/i],
    ['stuck', /\bstuck\b|in a rut|can'?t move|spinning/i],
    ['stretched', /stretch|pulled (in|too)|no time|too busy|maxed/i],
    ['anxious', /anxi|worry|worries|uneasy|on edge/i],
    ['lonely', /lonel|isolated|on my own|no one (to|who)/i],
    ['restless', /restless|itchy|can'?t settle/i],
    ['overgiving', /overgiv|people.?pleas|can'?t say no|everyone else first/i],
    ['busy', /\bbusy\b|packed (day|week)|full calendar/i],
    ['careful', /careful|cautious|worried it won'?t|skeptic/i],
    ['hopeful', /hope|ready for|want to (feel|start|try)/i]
  ];
  const NAMES = {
    overwhelmed: 'Olivia', 'burned-out': 'Brielle', exhausted: 'Elena', quiet: 'Quinn', tired: 'Tessa', stuck: 'Sofia',
    stretched: 'Sage', anxious: 'Ava', lonely: 'Lila', restless: 'Rosa', overgiving: 'Emme',
    busy: 'Bea', careful: 'Cora', hopeful: 'Harper'
  };
  function firstNameOf(s) {
    const m = String(s || '').trim().match(/^([A-Z][a-z]{1,12})(?:\s|,|$)/);
    if (!m) return '';
    if (/^(The|A|An|My|Our|For|And|But|Dr|Mr|Ms|Mx)$/.test(m[1])) return '';
    return m[1];
  }
  function pickAdj(answers) {
    // Struggles, notes and the offer first — "ready for" in a want should not beat "burned-out" or "gone quiet".
    const blob = [answers.struggles, (answers.loves || []).map(r => r.note), answers.offer, answers.work, answers.trigger, answers.quotes].flat().join(' \n ');
    for (const [adj, re] of ADJ) if (re.test(blob)) return adj;
    const wants = (answers.wants || []).join(' ');
    for (const [adj, re] of ADJ) if (re.test(wants)) return adj;
    return '';
  }
  function ageBits(a) {
    const lo = a.ageMin, hi = a.ageMax;
    if (lo && hi && lo === hi) return { mid: lo, label: String(lo), range: String(lo) };
    if (lo && hi) {
      const mid = Math.round((lo + hi) / 2);
      return { mid, label: String(mid), range: lo + '–' + hi };
    }
    if (lo) return { mid: lo, label: lo + ' and up', range: lo + '+' };
    if (hi) return { mid: hi, label: 'up to ' + hi, range: '–' + hi };
    return { mid: '', label: '', range: '' };
  }
  function whoOf(answers, kit) {
    const offer = answers.offer || (kit && kit.offer) || '';
    if (CVKit && CVKit.whoFromWhat) {
      const w = CVKit.whoFromWhat(offer); if (w) return w;
    }
    const m = String(offer).match(/\bfor\s+([^.;,]{4,80})/i);
    if (m) return m[1].replace(/^(?:the|my|all)\s+/i, '').trim();
    const love = (answers.loves || []).map(r => r.name).filter(Boolean)[0];
    if (love && !firstNameOf(love) && love.length > 3) return love.replace(/^the\s+/i, '');
    const bits = [answers.lifeStage, answers.work].filter(Boolean);
    if (bits.length) return bits.join(' ');
    return '';
  }
  function personaOf(answers, who) {
    const adj = pickAdj(answers);
    const given = (answers.loves || []).map(r => firstNameOf(r.name)).filter(Boolean)[0];
    const name = given || (adj && NAMES[adj]) || '';
    const label = (adj && name) ? cap(adj) + ' ' + name : (name || (who ? cap(who.replace(/s$/, '')) : 'Your ideal client'));
    const age = ageBits(answers);
    const work = answers.work || answers.lifeStage || '';
    const snapParts = [label, age.mid || age.label, work].filter(Boolean);
    const snapshot = snapParts.join(', ');
    return { name: label, adj, first: name, snapshot, ageMid: age.mid, ageRange: age.range, lifeStage: answers.lifeStage, work: answers.work };
  }

  /* ---------- objections + how to answer them ---------- */
  const OBJ_RULES = [
    { re: /cost|price|expensive|budget|afford|money|spend/i, answer: (a, r) => r ? 'It’s an investment so you can ' + lowFirst(r).replace(/\btheir\b/g, 'your').replace(/\.$/, '') + ' — we can start in a way that fits.' : 'It’s an investment, and we can find a starting point that fits.' },
    { re: /time|busy|bandwidth|schedule|overwhelmed already|too much on/i, answer: () => 'This is built for people who are already stretched. We start small, on your schedule.' },
    { re: /ready|later|not now|someday|timing|next year|after /i, answer: (a) => a.trigger ? 'You don’t have to feel ready. People usually reach out when ' + lowFirst(stripYou(a.trigger)).replace(/\.$/, '') + '.' : 'You don’t have to feel ready. We start where you are.' },
    { re: /tried|didn['’]?t work|doesn['’]?t work|skeptic|doubt|waste|failed|before and/i, answer: () => 'You’ve tried things that didn’t stick. This is a practice, not a one-session fix, and we go at your pace.' },
    { re: /sing|talent|good enough|qualified|beginner|can['’]?t |not creative|no (voice|experience)/i, answer: () => 'You don’t need to be “good at it” to begin. We start with what’s already yours.' },
    { re: /spouse|partner|family|they (won['’]?t|don['’]?t)|permission|what will people/i, answer: () => 'This is your decision. Plenty of people start quietly, just for themselves, and tell others when they’re ready.' },
    { re: /online|tech|zoom|not (good|great) with (computers|tech)/i, answer: () => 'If you can open a link, you can do this. I’ll walk you through the practical bits.' }
  ];
  function answerObjection(obj, answers) {
    const result = answers.result || '';
    for (const r of OBJ_RULES) if (r.re.test(obj)) return r.answer(answers, result);
    return result ? 'I hear this a lot. We start where you are, and keep our eyes on ' + lowFirst(result).replace(/\.$/, '') + '.' : 'I hear this a lot. We start where you are and go at your pace.';
  }

  /* ---------- the one-line statement ---------- */
  function shortClause(s, max) {
    s = stripYou(s).replace(/\.$/, '');
    if (!s) return '';
    s = s.replace(/^(feel|felt|are|were|was|get|got|have|had|been)\s+/i, '');
    if (s.length > (max || 90)) s = s.slice(0, max || 90).replace(/\s+\S*$/, '');
    return lowFirst(s);
  }
  function statementOf(who, answers) {
    const struggle = shortClause(answers.struggles[0] || '', 80);
    const want = shortClause(answers.result || answers.wants[0] || 'feel more like themselves again', 80);
    const whoBit = who || 'the people I love working with';
    const mid = struggle ? ' who ' + struggle : '';
    return 'I help ' + whoBit + mid + ' so they can ' + want + '.';
  }

  /* ---------- analyze ---------- */
  function analyze(raw, kit) {
    const answers = normAnswers(raw);
    const has = answers.offer || answers.result || answers.loves.some(r => r.name) || answers.struggles.length || answers.wants.length || answers.quotes || answers.trigger;
    if (!has) return { error: 'Tell me a little more — your offer, who you love working with, or what they were struggling with — and I’ll shape a profile.' };
    const who = whoOf(answers, kit) || (answers.work ? answers.work + (answers.work.endsWith('s') ? '' : 's') : '');
    const persona = personaOf(answers, who);
    const pains = uniq(answers.struggles.map(toYou)).slice(0, 8);
    const desires = uniq(answers.wants.map(toYou)).slice(0, 8);
    const quoted = extractQuotes(answers.quotes).filter(q => q.split(/\s+/).length >= 2 && q.length >= 8);
    const phrases = quoted.filter(q => q.split(/\s+/).length <= 10);
    const weak = /^(used|already|this|first|time|just|really|even|also|have|been|were|from|with|that|they|them|your|their|about)$/i;
    const words = wordsFromQuotes(answers.quotes, answers.struggles.concat(answers.wants), 8).filter(w => !weak.test(w) && w.length >= 4);
    const theirWords = uniq(phrases.concat(words)).slice(0, 10);
    const objections = uniq(answers.objections).slice(0, 6).map(objection => ({ objection: end(objection).replace(/\.$/, ''), answer: answerObjection(objection, answers) }));
    const notFor = uniq(answers.notFor).slice(0, 6);
    const platforms = answers.platforms.length ? answers.platforms.slice() : ['instagram'];
    const statement = statementOf(who, answers);
    return {
      v: 1,
      name: persona.name,
      snapshot: persona.snapshot,
      statement,
      idealClient: who,
      pains, desires, theirWords, quoted, notFor, objections,
      trigger: end(answers.trigger),
      platforms,
      ageRange: persona.ageRange,
      ageMid: persona.ageMid || '',
      lifeStage: answers.lifeStage,
      work: answers.work,
      offer: answers.offer,
      result: answers.result
    };
  }

  function normProfile(p) {
    if (!p || typeof p !== 'object') return null;
    const o = {
      v: 1,
      name: str(p.name, 80), snapshot: str(p.snapshot, 160), statement: str(p.statement, 280),
      idealClient: str(p.idealClient, 200),
      pains: list(p.pains, 200, 8), desires: list(p.desires, 200, 8), theirWords: list(p.theirWords, 80, 10),
      quoted: list(p.quoted, 140, 8), notFor: list(p.notFor, 200, 6),
      objections: (Array.isArray(p.objections) ? p.objections : []).slice(0, 6).map(x => ({ objection: str(x && (x.objection || x), 200), answer: str(x && x.answer, 280) })).filter(x => x.objection),
      trigger: str(p.trigger, 240),
      platforms: list(p.platforms, 20, 4).map(x => String(x).toLowerCase()).filter(x => PLATS.includes(x)),
      ageRange: str(p.ageRange, 20), ageMid: (parseInt(p.ageMid, 10) >= 13 && parseInt(p.ageMid, 10) <= 90) ? parseInt(p.ageMid, 10) : '',
      lifeStage: str(p.lifeStage, 40), work: str(p.work, 80), offer: str(p.offer, 200), result: str(p.result, 200)
    };
    return (o.name || o.statement || o.idealClient) ? o : null;
  }

  function sourceLabel(cur, adding) {
    const s = [cur && cur.source, adding].filter(Boolean).join(' ');
    const fyf = /Find Your Frequency/i.test(s), icf = /Ideal Client Finder/i.test(s);
    if (fyf && icf) return 'Ideal Client Finder + Find Your Frequency';
    if (icf) return 'Ideal Client Finder';
    if (fyf) return 'Find Your Frequency';
    return adding || (cur && cur.source) || '';
  }

  function toAudience(profile, answers, current) {
    const p = normProfile(profile); if (!p) return current || null;
    const inc = {
      source: 'Ideal Client Finder',
      idealClient: p.idealClient,
      pains: p.pains, desires: p.desires, theirWords: p.theirWords, notFor: p.notFor,
      profile: p, finder: normAnswers(answers)
    };
    if (CVKit && CVKit.mergeAudience) return CVKit.mergeAudience(current, inc);
    if (!current) {
      const a = (CVKit && CVKit.blankAudience) ? CVKit.blankAudience() : inc;
      return Object.assign(a, inc, { source: 'Ideal Client Finder' });
    }
    const a = Object.assign({}, current);
    a.idealClient = inc.idealClient || a.idealClient;
    a.pains = uniq([].concat(inc.pains, a.pains || [])).slice(0, 8);
    a.desires = uniq([].concat(inc.desires, a.desires || [])).slice(0, 8);
    a.theirWords = uniq([].concat(inc.theirWords, a.theirWords || [])).slice(0, 12);
    a.notFor = uniq([].concat(inc.notFor, a.notFor || [])).slice(0, 6);
    a.profile = p; a.finder = inc.finder; a.source = sourceLabel(current, 'Ideal Client Finder');
    return a;
  }

  return { STEPS, COMMON_OBJ, LIFE, PLATS, PLAT_LABEL, blankAnswers, normAnswers, seedAnswers, analyze, normProfile, extractQuotes, toAudience, sourceLabel, answerObjection, whoOf };
});

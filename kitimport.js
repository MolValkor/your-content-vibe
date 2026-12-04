/* Your Content Vibe — brand-kit importers (no DOM, no network). Works in the browser and in Node tests.
 *   CVKit.parse(text)            -> { type: 'vv'|'fyf'|'native', kit?, audience?, person?, label }   (throws a friendly Error)
 *   CVKit.readHash(location.hash)-> same shape, or { error } / null          (#kit=… from Your Visual Vibe, #fyf=… from Find Your Frequency)
 *   CVKit.applyLook / applyAudience  merge an import into the current kit without throwing away the other half
 * Understands: the Visual Vibe board "Export / Backup file (.json)", its "Copy / Download brand kit (.txt)",
 * the hand-off payload (#kit=), a Find Your Frequency profile (.json, #fyf=) and FYF's labeled text. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CVKit = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ROLES = ['main', 'accent', 'support', 'deep', 'light', 'extra'];
  const ARCH_FIX = { Rebel: 'Outlaw', Everyperson: 'Everyman' };
  const hex6 = h => { h = String(h || '').trim(); if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h.slice(1).split('').map(c => c + c).join(''); return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : null; };
  const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n || 400);
  const list = (v, n, m) => (Array.isArray(v) ? v : []).map(x => str(x, n)).filter(Boolean).slice(0, m || 20);
  const arch = n => { n = String(n || '').replace(/^the\s+/i, '').trim(); n = n.charAt(0).toUpperCase() + n.slice(1).toLowerCase(); return ARCH_FIX[n] || n; };

  const blankKit = () => ({ biz: '', person: '', offer: '', handle: '', primary: 'Creator', secondary: 'Sage', voiceWords: [], avoidWords: [], useWords: [], colors: [
    { role: 'main', name: 'Brand main', hex: '#5a3982' }, { role: 'accent', name: 'Accent', hex: '#f8a599' }, { role: 'deep', name: 'Dark', hex: '#222234' }, { role: 'light', name: 'Light', hex: '#f1e5d0' }],
    fonts: { headline: { family: 'Fraunces', weight: 500 }, body: { family: 'Lato', weight: 400 }, accent: { family: 'Lora', weight: 600 } }, audience: null, voice: null, source: 'manual' });

  /* ---------- Audience helpers ---------- */
  const blankAudience = () => ({ source: '', idealClient: '', pains: [], desires: [], theirWords: [], notFor: [], beliefs: [], hooks: [], clients: [], persona: '', iam: '', keywords: [], superpowers: [], story: null, codes: [], profile: null, finder: null });
  function normAudience(a) {
    if (!a || typeof a !== 'object') return null;
    const o = blankAudience();
    o.source = str(a.source, 60); o.idealClient = str(a.idealClient, 200);
    o.pains = list(a.pains, 200, 8); o.desires = list(a.desires, 200, 8); o.theirWords = list(a.theirWords, 40, 12);
    o.notFor = list(a.notFor, 200, 6); o.beliefs = list(a.beliefs, 200, 8); o.hooks = list(a.hooks, 200, 8);
    o.clients = (Array.isArray(a.clients) ? a.clients : []).slice(0, 5).map(c => ({ name: str(c && c.name, 80), description: str(c && c.description, 300) })).filter(c => c.name);
    o.persona = str(a.persona, 80); o.iam = str(a.iam, 240); o.keywords = list(a.keywords, 40, 8);
    o.superpowers = (Array.isArray(a.superpowers) ? a.superpowers : []).slice(0, 6).map(s => ({ title: str(s && (s.title || s), 80), description: str(s && s.description, 240) })).filter(s => s.title);
    const s = a.story; if (s && typeof s === 'object') o.story = { before: str(s.before, 700), turn: str(s.turn, 500), helped: str(s.helped, 700), after: str(s.after, 700), lessons: list(s.lessons, 200, 4) };
    o.codes = (Array.isArray(a.codes) ? a.codes : []).slice(0, 6).map(c => ({ statement: str(c && (c.statement || c.s || c), 200), challenges: str(c && (c.challenges || c.c), 200), hooks: list(c && c.hooks, 200, 3) })).filter(c => c.statement);
    o.profile = normProfile(a.profile); o.finder = a.finder && typeof a.finder === 'object' ? a.finder : null;
    const any = o.idealClient || o.pains.length || o.desires.length || o.theirWords.length || o.clients.length || o.hooks.length || o.persona || o.beliefs.length || o.profile;
    return any ? o : null;
  }
  function normProfile(p) {
    if (!p || typeof p !== 'object') return null;
    const PL = ['instagram', 'tiktok', 'youtube', 'facebook'];
    const o = { v: 1, name: str(p.name, 80), snapshot: str(p.snapshot, 160), statement: str(p.statement, 280), idealClient: str(p.idealClient, 200),
      pains: list(p.pains, 200, 8), desires: list(p.desires, 200, 8), theirWords: list(p.theirWords, 80, 10), quoted: list(p.quoted, 140, 8), notFor: list(p.notFor, 200, 6),
      objections: (Array.isArray(p.objections) ? p.objections : []).slice(0, 6).map(x => ({ objection: str(x && (x.objection || x), 200), answer: str(x && x.answer, 280) })).filter(x => x.objection),
      trigger: str(p.trigger, 240), platforms: list(p.platforms, 20, 4).map(x => String(x).toLowerCase()).filter(x => PL.includes(x)),
      ageRange: str(p.ageRange, 20), ageMid: (parseInt(p.ageMid, 10) >= 13 && parseInt(p.ageMid, 10) <= 90) ? parseInt(p.ageMid, 10) : '',
      lifeStage: str(p.lifeStage, 40), work: str(p.work, 80), offer: str(p.offer, 200), result: str(p.result, 200) };
    return (o.name || o.statement || o.idealClient) ? o : null;
  }
  function uniqAud(arr, n) { const seen = new Set(), out = []; (arr || []).forEach(x => { const k = String(x == null ? '' : x).toLowerCase(); if (x && !seen.has(k)) { seen.add(k); out.push(x); } }); return out.slice(0, n || 8); }
  function sourceLabel(cur, inc) {
    const s = [cur && cur.source, inc && inc.source].filter(Boolean).join(' ');
    const fyf = /Find Your Frequency/i.test(s), icf = /Ideal Client Finder/i.test(s);
    if (fyf && icf) return 'Ideal Client Finder + Find Your Frequency';
    if (icf) return 'Ideal Client Finder';
    if (fyf) return 'Find Your Frequency';
    return (inc && inc.source) || (cur && cur.source) || '';
  }
  // Combine two audience objects (Ideal Client Finder + Find Your Frequency, or a re-import) without throwing either half away.
  function mergeAudience(cur, inc) {
    if (!inc) return normAudience(cur);
    if (!cur) { const a = normAudience(inc); return a ? Object.assign(a, { source: sourceLabel(null, inc) || (a.source || '') }) : null; }
    const A = cur, B = inc, pick = (b, a) => (b && (Array.isArray(b) ? b.length : (typeof b === 'object' ? (b.name || b.statement || b.before || Object.keys(b).length) : String(b).trim())) ? b : a);
    const merged = {
      source: sourceLabel(A, B),
      idealClient: B.idealClient || A.idealClient,
      pains: uniqAud([].concat(B.pains || [], A.pains || []), 8),
      desires: uniqAud([].concat(B.desires || [], A.desires || []), 8),
      theirWords: uniqAud([].concat(B.theirWords || [], A.theirWords || []), 12),
      notFor: uniqAud([].concat(B.notFor || [], A.notFor || []), 6),
      beliefs: uniqAud([].concat(B.beliefs || [], A.beliefs || []), 8),
      hooks: uniqAud([].concat(B.hooks || [], A.hooks || []), 8),
      clients: (B.clients && B.clients.length ? B.clients : A.clients) || [],
      persona: B.persona || A.persona, iam: B.iam || A.iam,
      keywords: uniqAud([].concat(B.keywords || [], A.keywords || []), 8),
      superpowers: (B.superpowers && B.superpowers.length ? B.superpowers : A.superpowers) || [],
      story: pick(B.story, A.story), codes: (B.codes && B.codes.length ? B.codes : A.codes) || [],
      profile: pick(B.profile, A.profile), finder: pick(B.finder, A.finder)
    };
    return normAudience(merged);
  }

  // "Feels Monday arrive early." -> "You feel Monday arrive early."  (FYF writes its client types in the third person; posts speak to "you")
  const VERBS = new Set('feel want need get keep try think love hate see know take make find say go do have worry dread fear let put rest stay sit stand wait hope miss come look struggle push give hold carry avoid forget remember wonder wish believe tell ask start stop sing teach work play run cry laugh sleep eat drink breathe move notice show use help care compare doubt second-guess apologize hide shrink pretend overthink overgive'.split(' '));
  function verbBase(w) { if (w === 'has') return 'have'; if (w === 'does') return 'do'; if (w === 'goes') return 'go'; const c = [/ies$/.test(w) ? w.slice(0, -3) + 'y' : null, /es$/.test(w) ? w.slice(0, -2) : null, /s$/.test(w) ? w.slice(0, -1) : null]; return c.find(x => x && VERBS.has(x)) || null; }
  const IRREG = { has: 'have', is: 'are', does: 'do', goes: 'go', was: 'were', isn: 'aren' };
  function toYou(s) {
    s = str(s, 300).replace(/[.!\s]+$/, ''); if (!s) return '';
    s = s.replace(/\bdoesn't\b/gi, "don't").replace(/\bisn't\b/gi, "aren't").replace(/\b(their|her|his)\b/gi, 'your').replace(/\bthemselves\b/gi, 'yourselves').replace(/\bthem\b/gi, 'you').replace(/\bthey\b/gi, 'you').replace(/\b(he|she)\b/gi, 'you');
    s = s.replace(/\b(and|but|then|or)(\s+(?:never|always|still|also|just|only)?\s*)([a-z]{3,})\b/gi, (all, c, mid, w) => { const b = verbBase(w.toLowerCase()); return b ? c + mid.replace(/\s+$/, ' ') + b : all; });
    if (/^(ready|tired|done|open|looking|hungry|curious|craving|longing|worn)\b/i.test(s)) return "You're " + s.charAt(0).toLowerCase() + s.slice(1) + '.';
    const m = s.match(/^([A-Za-z']+)(\s.*)?$/); if (!m) return s + '.';
    const w = m[1], rest = m[2] || '', lw = w.toLowerCase();
    let v = null;
    if (lw === 'used') v = 'used'; // "Used to sing…"
    else if (IRREG[lw]) v = IRREG[lw];
    else if (/^(you|i|we)$/.test(lw)) v = null;
    else if (/ies$/.test(lw)) v = lw.slice(0, -3) + 'y';
    else if (/(ss|sh|ch|x|z)es$/.test(lw)) v = lw.slice(0, -2);
    else if (/[a-z]s$/.test(lw) && !/ss$/.test(lw) && !/^(this|was|his|its|always|sometimes|perhaps)$/.test(lw)) v = lw.slice(0, -1);
    const out = v ? 'You ' + v + rest : s;
    return out.charAt(0).toUpperCase() + out.slice(1) + '.';
  }
  const WANT = /^you(?:'re| are)? (?:ready|looking|craving|longing|hungry)\b|^you (?:want|need|crave|hope|long|miss|come for|look for)\b/i;
  const sentences = t => String(t || '').split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
  const STOPW = new Set('about after again also always another because been before being could does doesn each even every from have into just like make more most much need only other over really same should some still such than that their them then there these they this those through very want wants what when where which while with without would your yours anymore'.split(' '));
  const STOP2 = new Set('people afternoon arrive believe audience anymore something another program really never always where there their about because maybe every those these gentler often again sunday monday'.split(' '));
  function wordsFrom(texts, max, heavy) {
    const f = {}, bump = (txt, w8) => String(txt || '').toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/\s+/).forEach(w => { w = w.replace(/^-+|-+$/g, ''); if (w.length >= 4 && !STOPW.has(w) && !STOP2.has(w)) f[w] = (f[w] || 0) + w8; });
    (heavy || []).forEach(t => bump(t, 3)); (texts || []).forEach(t => bump(t, 1));
    const keys = Object.keys(f).filter(w => !(w.endsWith('s') && f[w.slice(0, -1)]));   // teacher + teachers -> teacher
    keys.forEach(w => { if (f[w + 's']) f[w] += f[w + 's']; });
    return keys.sort((a, b) => f[b] - f[a] || a.localeCompare(b)).slice(0, max || 8);
  }
  function whoFromWhat(what) {
    const m = String(what || '').match(/\b(?:for|helping|help|serve|serving|supporting|support)\s+([^.;,]{4,90}?)(?=\s*(?:[.;,]|\bplus\b|\band\b\s+(?:a|an|the|my)\b|$))/i);
    return m ? m[1].replace(/^(?:the|my|all)\s+/i, '').trim() : '';
  }

  /* Find Your Frequency profile -> kit pieces */
  function fromFyfProfile(p) {
    p = p && p.profile && !p.person ? p.profile : p; if (!p || typeof p !== 'object') return null;
    const per = p.person || {}, bp = p.blueprint || {}, st = p.story || null;
    const mk = x => ({ name: str(x && (x.name || x.t), 80), description: str(x && (x.description || x.d), 300) });
    const clients = (Array.isArray(bp.magnetize) ? bp.magnetize : []).map(mk).filter(c => c.name).slice(0, 5);
    const notFor = (Array.isArray(bp.repel) ? bp.repel : []).map(mk).filter(c => c.name).slice(0, 5).map(c => c.name + (c.description ? ': ' + c.description : ''));
    const pains = [], desires = [];
    clients.forEach(c => sentences(c.description).forEach(s => { const y = toYou(s); if (!y) return; (WANT.test(y) ? desires : pains).push(y); }));
    const codes = (Array.isArray(p.codes) ? p.codes : []).slice(0, 6).map(c => ({ statement: str(c && (c.statement || c.s), 200), challenges: str(c && (c.challenges || c.c), 200), hooks: list(((c && c.hooks) || []).map(h => Array.isArray(h) ? h[1] : h), 200, 3) })).filter(c => c.statement);
    const beliefs = codes.map(c => c.challenges).filter(Boolean);
    const hooks = codes.map(c => c.hooks[0]).filter(Boolean);
    const who = whoFromWhat(per.what || per.offer);
    const a = {
      source: 'Find Your Frequency', idealClient: who || (clients[0] ? clients[0].name.replace(/^the\s+/i, '') : ''),
      pains, desires, theirWords: wordsFrom(pains.concat(desires, beliefs), 8, clients.map(c => c.name.replace(/^the\s+/i, '')).concat([who])), notFor, beliefs, hooks, clients,
      persona: str(bp.persona, 80), iam: str(bp.iam, 240), keywords: list(bp.keywords || bp.keywordsEcho, 40, 8), superpowers: (bp.superpowers || bp.powers || []).map(s => ({ title: str(s && (s.title || s.t || s), 80), description: str(s && (s.description || s.d), 240) })),
      story: st ? { before: st.before, turn: st.turn, helped: st.helped, after: st.after, lessons: st.lessons } : null, codes
    };
    return { audience: normAudience(a), person: { name: str(per.name, 80), biz: str(per.biz, 100), offer: str(per.offer || per.what, 240) }, label: 'Find Your Frequency' };
  }

  /* FYF labeled text ("Name: …", "Brand Persona: …", "Who I magnetize: a; b") and the downloaded Bundle .txt (best effort) */
  function fromFyfText(t) {
    const L = {}; String(t).split(/\r?\n/).forEach(line => { const m = line.match(/^\s*([A-Za-z][A-Za-z '()\-]{1,60}?):\s*(.+)$/); if (m) L[m[1].trim().toLowerCase()] = m[2].trim(); });
    const split = s => String(s || '').split(/\s*[;|]\s*/).map(x => x.trim()).filter(Boolean);
    const persona = L['brand persona'] || '', iam = (L['i am'] || '').replace(/^[“"]|[”".]$/g, '');
    let p2 = persona, i2 = iam;
    if (!p2) { const m = String(t).match(/Your Brand Persona\s*\n+\s*(.+?)\s*[·•]\s*[“"](.+?)[”"]/); if (m) { p2 = m[1]; i2 = m[2]; } }
    const mag = split(L['who i magnetize']), rep = split(L['who i repel']), codesTxt = split(L['my kept brand codes']);
    const kw = String(L['brand energy keywords'] || '').split(/\s*,\s*/).filter(Boolean);
    if (!p2 && !mag.length && !kw.length && !L['business']) return null;
    return fromFyfProfile({ person: { name: L['name'], biz: L['business'], what: L['what i do'], offer: L['offer'] },
      blueprint: { persona: p2, iam: i2, keywords: kw, superpowers: split(L['superpowers']).map(x => ({ title: x })), magnetize: mag.map(x => ({ name: x })), repel: rep.map(x => ({ name: x })) },
      story: null, codes: codesTxt.map(x => ({ statement: x })) });
  }

  /* ---------- Visual Vibe ---------- */
  function fromVibeExport(o) {
    if (o && o.design && !o.current) o = o.design;
    let cur = o.current || (o.directions && (o.directions.find(d => d.id === o.selectedDirectionId) || o.directions[0])) || null;
    if (!cur || !Array.isArray(cur.palette)) return null;
    const k = blankKit(); const per = o.person || {};
    k.person = str(per.name, 80); k.biz = str(per.biz || per.name, 100); k.offer = str(per.offer, 240);
    if (o.archetypes) { k.primary = arch(o.archetypes.primary) || k.primary; k.secondary = arch(o.archetypes.secondary) || k.secondary; }
    k.colors = cur.palette.map(p => ({ role: ROLES.includes(p.role) ? p.role : 'extra', name: str(p.name || p.role || 'Color', 40), hex: hex6(p.hex) })).filter(c => c.hex);
    const F = cur.fonts || {}, pick = (...keys) => { for (const x of keys) if (F[x] && F[x].family) return F[x]; return null; };
    const fh = pick('headline', 'headings', 'heading'), fb = pick('body'), fa = pick('accent', 'subheadings', 'subheading', 'sub');
    if (fh) k.fonts.headline = { family: fh.family, weight: +fh.weight || 400 }; if (fb) k.fonts.body = { family: fb.family, weight: +fb.weight || 400 }; if (fa) k.fonts.accent = { family: fa.family, weight: +fa.weight || 400 };
    const m = cur.mockups && cur.mockups.text; k.handle = str(o.handle || (m && m.handle) || '', 40).replace(/^@/, '');
    const bv = o.brandVoice; if (bv) { k.voiceWords = list(bv.voice, 40, 8); k.avoidWords = list(bv.avoid, 40, 12); k.useWords = list(bv.use, 40, 12); }
    k.source = o.source === 'your-visual-vibe' ? 'Your Visual Vibe (sent over)' : 'Visual Vibe export'; return k;
  }
  function roleOf(label) { const l = String(label || '').toLowerCase(); return /signature/.test(l) ? 'main' : /button/.test(l) ? 'accent' : /supporting/.test(l) ? 'support' : /dark/.test(l) ? 'deep' : /light|background/.test(l) ? 'light' : ROLES.find(r => l.includes(r)) || 'extra'; }
  function fromKitText(t) {
    const k = blankKit(); let hits = 0; t = String(t).replace(/\r/g, '');
    const biz = t.match(/^VISUAL VIBE\s*[·•-].*\n(.+)$/m); if (biz) { k.biz = biz[1].trim(); hits++; }
    const off = t.match(/^Offer:\s*(.+)$/m); if (off) k.offer = off[1].trim();
    const p1 = t.match(/Primary\s*[·•-]\s*(?:The\s+)?([A-Za-z]+)/), p2 = t.match(/Secondary\s*[·•-]\s*(?:The\s+)?([A-Za-z]+)/); if (p1) { k.primary = arch(p1[1]); hits++; } if (p2) k.secondary = arch(p2[1]);
    if (!p1) { const hd = t.match(/^VISUAL VIBE\s*[·•-]\s*Your\s+([A-Za-z]+)(?:\s*\+\s*([A-Za-z]+))?\s+brand/m); if (hd) { k.primary = arch(hd[1]); if (hd[2]) k.secondary = arch(hd[2]); } }
    const colorPart = t.split(/^SIGN VIBES|^SOURCES/m)[0], cols = []; const re = /^[ \t]*(#[0-9A-Fa-f]{6})[ \t]+([^(:\n]+?)[ \t]*(?:\(([^)\n]*)\))?[ \t]*(?::.*)?$/gm; let m;
    while ((m = re.exec(colorPart))) cols.push({ role: roleOf(m[3] || ''), name: m[2].trim(), hex: m[1].toLowerCase() });
    if (cols.length) { // the first colour of each role keeps the role; extra duplicates become "extra" so the kit has one main/accent/etc.
      const seen = new Set(); cols.forEach(c => { if (c.role !== 'extra' && seen.has(c.role)) c.role = 'extra'; seen.add(c.role); }); k.colors = cols; hits++;
    }
    const F = [['headline', 'Headings|Headline'], ['accent', 'Subheadings|Subheading|Accent'], ['body', 'Body']];
    for (const [key, label] of F) { const f = t.match(new RegExp('^[ \\t]*(?:' + label + ')\\b[^\\n:]*:\\s*([^,\\n]+),\\s*weight\\s*(\\d+)', 'im')); if (f) { k.fonts[key] = { family: f[1].trim(), weight: +f[2] }; hits++; } }
    const wl = l => t.match(new RegExp('^' + l + ':\\s*(.+)$', 'm')), clean = s => [...new Set(s.split(',').map(x => x.replace(/\s*\(.*?\)\s*/g, '').trim()).filter(Boolean))];
    const v = wl('VOICE'), a = wl('AVOID'), u = wl('USE'); if (v) k.voiceWords = clean(v[1]).slice(0, 8); if (a) k.avoidWords = clean(a[1]).slice(0, 12); if (u) k.useWords = clean(u[1]).slice(0, 12);
    k.source = 'Visual Vibe brand kit text'; return hits >= 2 ? k : null;
  }
  function fromNative(o) { if (!o || !['content-studio-brand-kit', 'your-content-vibe-kit'].includes(o.format)) return null; const k = Object.assign(blankKit(), o); delete k.format; delete k.v; k.audience = normAudience(o.audience); k.source = 'Saved kit'; return k; }

  /* ---------- detect + parse ---------- */
  function parse(text) {
    text = String(text == null ? '' : text).replace(/^\ufeff/, '').trim(); if (!text) throw new Error('That was empty. Paste an export or drop a file.');
    let o = null; try { o = JSON.parse(text); } catch (e) { /* plain text */ }
    if (o && typeof o === 'object') {
      const n = fromNative(o); if (n) return { type: 'native', kit: n, audience: n.audience, label: 'saved kit' };
      if (o.format === 'your-content-vibe-fyf' || o.source === 'find-your-frequency' || (o.blueprint && (o.person || o.story || o.codes))) {
        const f = fromFyfProfile(o); if (f && (f.audience || f.person.biz)) return { type: 'fyf', audience: f.audience, person: f.person, label: 'Find Your Frequency' };
        throw new Error('I found a Find Your Frequency file but nothing about your audience in it yet. Finish Your Frequency (the Blueprint) first, then export again.');
      }
      const k = fromVibeExport(o); if (k) return { type: 'vv', kit: k, label: 'Your Visual Vibe' };
      if (Array.isArray(o.colors || o.palette)) { const k2 = blankKit(); k2.colors = (o.colors || o.palette).map(c => ({ role: 'extra', name: c.name || 'Color', hex: hex6(c.hex || c) })).filter(c => c.hex); k2.biz = o.biz || o.name || ''; return { type: 'vv', kit: k2, label: 'colors' }; }
      throw new Error('That JSON isn\'t a Visual Vibe or Find Your Frequency export I recognise. In Visual Vibe use Export ▾ → Backup file (.json) or Download brand kit (.txt).');
    }
    if (/^VISUAL VIBE\s*[·•-]|Primary\s*[·•-]\s*(?:The\s+)?[A-Za-z]+\s*:|SIGNATURE & SUPPORTING COLORS/m.test(text)) { const k = fromKitText(text); if (k) return { type: 'vv', kit: k, label: 'Your Visual Vibe' }; }
    if (/Brand Persona|Who I magnetize|Brand Broadcast Bundle|PIECE \d OF 5|Brand Energy Keywords/i.test(text)) { const f = fromFyfText(text); if (f) return { type: 'fyf', audience: f.audience, person: f.person, label: 'Find Your Frequency' }; }
    const k = fromKitText(text); if (k) return { type: 'vv', kit: k, label: 'Your Visual Vibe' };
    throw new Error('I couldn\'t find a brand kit or Find Your Frequency profile in that. Visual Vibe: Export ▾ → Download brand kit (.txt) or Backup file (.json). Find Your Frequency: the profile file from Download ▾.');
  }

  /* ---------- URL-hash hand-off (the hash is never sent to a server) ---------- */
  const b64e = s => { const bytes = new TextEncoder().encode(s); let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b)); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const b64d = s => { const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))); };
  function encodeHash(key, obj) { return '#' + key + '=' + b64e(JSON.stringify(obj)); }
  function readHash(hash) {
    const m = String(hash || '').match(/^#(kit|fyf)=([^&]*)/); if (!m) return null;
    try { const r = parse(b64d(m[2])); r.via = m[1]; return r; }
    catch (e) { return { error: m[1] === 'fyf' ? 'The profile sent from Find Your Frequency could not be read. Try the button again, or download the profile file and drop it here.' : 'The kit sent from Your Visual Vibe could not be read. Try the button again, or upload the export.', via: m[1] }; }
  }

  /* ---------- merging ---------- */
  function normalizeKit(k, A) {
    A = A || {}; const base = blankKit(); k = Object.assign(base, k || {});
    const def = (A[k.primary] || {});
    k.voiceWords = (k.voiceWords && k.voiceWords.length) ? k.voiceWords : (def.voice || []).slice();
    k.avoidWords = (k.avoidWords && k.avoidWords.length) ? k.avoidWords : (def.avoid || []).slice(0, 5);
    k.useWords = Array.isArray(k.useWords) ? k.useWords : [];
    if (!k.colors || !k.colors.length) k.colors = blankKit().colors; k.fonts = Object.assign(blankKit().fonts, k.fonts || {});
    k.audience = normAudience(k.audience); if (typeof k.voice !== 'object') k.voice = null; return k;
  }
  // Visual Vibe replaces the look (colors, fonts, archetypes, voice words, names) and keeps the audience + trained voice the user already has.
  function applyLook(cur, incoming, A) { const k = Object.assign({}, incoming); if (cur) { k.audience = incoming.audience || cur.audience || null; k.voice = incoming.voice || cur.voice || null; if (!k.handle && cur.handle) k.handle = cur.handle; } return normalizeKit(k, A); }
  // Find Your Frequency adds/replaces the audience, and fills blanks (name, business, offer) without touching the look.
  function applyAudience(cur, aud, person, A) {
    const k = Object.assign({}, cur || blankKit()); k.audience = aud ? mergeAudience(k.audience, aud) : (k.audience || null);
    if (person) { if (!k.biz && person.biz) k.biz = person.biz; if (!k.person && person.name) k.person = person.name; if (!k.offer && person.offer) k.offer = person.offer; }
    return normalizeKit(k, A);
  }
  const hasLook = k => !!k && k.source && !/^(starter|manual)$/.test(k.source);
  return { ROLES, hex6, blankKit, blankAudience, normAudience, normProfile, normalizeKit, mergeAudience, sourceLabel, fromVibeExport, fromKitText, fromNative, fromFyfProfile, fromFyfText, parse, readHash, encodeHash, applyLook, applyAudience, hasLook, toYou, whoFromWhat, wordsFrom, b64e, b64d };
});

/* Your Content Vibe — static browser-only preview (prototype v4, GitHub Pages). No server, no keys. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const { PLATFORMS, LAYOUTS, fmtOf, roles, hex6 } = CVRender;
  const ROLES = ['main', 'accent', 'support', 'deep', 'light', 'extra'];
  const S = { kit: null, archetypes: {}, fontList: [], photos: [], sel: null, platform: 'instagram', format: 'feed-1x1', seed: 0, generated: null, serverMode: 'checking',
    view: 'create', slides: null, slideIdx: 0, ideas: null, ideasSeed: 0, camp: null, campSeed: 0, campaigns: [], cal: [], calCursor: new Date(), calMode: 'month', calEdit: null,
    wm: { mode: 'none', pos: 'br', size: 1, opacity: .85, logoUrl: null, logo: null },
    prefs: CVSched.normalizePrefs(), prefsAt: '', kitAt: '', settingsAt: '', tombstones: {}, remind: { daily: null, items: {} }, _applying: false, syncClient: null };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addD = (isoS, n) => { const d = new Date(isoS + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const todayIso = () => iso(new Date());
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'post';
  const setMsg = (sel, t, cls) => { const e = $(sel); if (!e) return; e.textContent = t || ''; e.className = 'msg' + (cls ? ' ' + cls : ''); };
  const splitList = s => s.split(',').map(x => x.trim()).filter(Boolean);
  const fmt = () => fmtOf(S.platform, S.format);

  /* ================= brand kit ================= */
  // Importers live in kitimport.js (shared with the Node tests). Real Visual Vibe backup + kit text, Find Your Frequency profile, hash hand-offs.
  const blankKit = () => CVKit.blankKit();
  const parseKit = text => { const r = CVKit.parse(text); if (r.kit) return r.kit; throw new Error('That is a Find Your Frequency profile, not a brand kit. Use the Find Your Frequency import.'); };
  const defaultVoice = k => { const a = S.archetypes[k.primary]; return a ? a.voice.slice() : []; };
  function normalizeKit(k) { k = CVKit.normalizeKit(k, S.archetypes); k.voice = k.voice ? CVVoice.normProfile(k.voice) : null; return k; }
  const nowIso = () => new Date().toISOString();
  const metaOut = () => ({ kitAt: S.kitAt, prefsAt: S.prefsAt, settingsAt: S.settingsAt, tombstones: S.tombstones });
  const saveMeta = () => { try { localStorage.setItem('cvibe-meta', JSON.stringify(metaOut())); } catch (e) { /* ignore */ } };
  function noteChange() { if (S._applying) return; if (S.syncClient && S.syncClient._note) S.syncClient._note(); }
  const saveKit = () => { try { localStorage.setItem('cvibe-kit', JSON.stringify(S.kit)); if (!S._applying) { S.kitAt = nowIso(); saveMeta(); } } catch (e) { /* ignore */ } noteChange(); };
  const savePrefs = () => { try { localStorage.setItem('cvibe-prefs', JSON.stringify(S.prefs)); if (!S._applying) S.prefsAt = nowIso(); saveMeta(); } catch (e) { /* ignore */ } noteChange(); };
  const saveCampaigns = () => { try { localStorage.setItem('cvibe-campaigns', JSON.stringify(S.campaigns)); } catch (e) { /* ignore */ } noteChange(); };

  /* ================= env + specs ================= */
  const photoOf = id => (S.photos.find(p => p.id === id) || {}).img || null;
  const wmSpec = () => ({ mode: S.wm.mode, pos: S.wm.pos, size: S.wm.size, opacity: S.wm.opacity });
  const envFor = id => ({ kit: S.kit, photo: photoOf(id), logo: S.wm.logo });
  function slideSpec(base, slides, i) {
    const s = slides[i], sp = Object.assign({}, base, { slide: Object.assign({}, s, { index: i, total: slides.length }) });
    if (s.kind === 'cover') sp.cta = ''; else if (s.kind === 'cta') { sp.head = s.text; sp.sub = s.sub || ''; sp.cta = ''; }
    return sp;
  }
  function createSpec() {
    const base = { platform: S.platform, format: S.format, layout: $('#layout').value, head: $('#tHead').value, sub: $('#tSub').value, cta: $('#tCta').value, zoom: +$('#zoom').value, panX: +$('#panX').value, panY: +$('#panY').value, wm: wmSpec(), safe: $('#safe').checked };
    if (S.format === 'carousel' && S.slides) { if (S.slideIdx >= S.slides.length) S.slideIdx = 0; return slideSpec(base, S.slides, S.slideIdx); }
    return base;
  }
  let drawQ = 0;
  const redraw = () => { const n = ++drawQ; requestAnimationFrame(async () => { if (n !== drawQ || !S.kit) return; const sp = createSpec(); const r = await CVRender.draw($('#cv'), sp, envFor(S.sel)); $('#sizePx').textContent = `${r.w} × ${r.h}px`; }); };
  async function toPng(spec, photoId) { const c = document.createElement('canvas'); await CVRender.draw(c, spec, envFor(photoId)); const b = await new Promise(r => c.toBlob(r, 'image/png')); return new Uint8Array(await b.arrayBuffer()); }
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); }
  async function copy(text, label) { try { await navigator.clipboard.writeText(text); } catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } setMsg('#copyMsg', label + ' copied', 'ok'); }
  const csvCell = v => { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const toCsv = (head, rows) => '\ufeff' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

  /* ================= API (server, with in-browser fallback) ================= */
  const voiceOn = () => !!(S.kit && S.kit.voice && S.kit.voice.on !== false);
  const kitBody = () => ({ biz: S.kit.biz, offer: S.kit.offer, handle: S.kit.handle, primary: S.kit.primary, secondary: S.kit.secondary, voiceWords: S.kit.voiceWords, avoidWords: S.kit.avoidWords, useWords: S.kit.useWords || [], audience: S.kit.audience || null, voice: voiceOn() ? S.kit.voice : null });
  async function api(path, body) {
    // Static preview: always use the in-browser mock writer. No server, no keys.
    S.serverMode = 'browser';
    return CSGen[path](body, S.archetypes);
  }
  const modeLabel = o => (o && o.mode === 'ai') ? 'AI writer' : ('Mock writer · ' + (S.serverMode === 'server' ? 'local server' : 'in your browser'));

  /* ================= kit editor ================= */
  function renderKit() {
    const k = S.kit; if (!k) return;
    $('#kBiz').value = k.biz; $('#kHandle').value = k.handle; $('#kOffer').value = k.offer;
    const names = Object.keys(S.archetypes).sort(), opt = sel => names.map(n => `<option ${n === sel ? 'selected' : ''}>${n}</option>`).join('');
    $('#kPrimary').innerHTML = opt(k.primary); $('#kSecondary').innerHTML = opt(k.secondary);
    $('#kVoice').value = k.voiceWords.join(', '); $('#kAvoid').value = k.avoidWords.join(', ');
    $('#colorRows').innerHTML = k.colors.map((c, i) => `<div class="crow" data-i="${i}"><input type="color" value="${c.hex}" aria-label="Color ${i + 1}" data-f="hex"><input type="text" value="${esc(c.name)}" aria-label="Color name" data-f="name"><input type="text" value="${c.hex}" aria-label="Hex" data-f="hextxt" maxlength="7"><select aria-label="Role" data-f="role">${ROLES.map(r => `<option ${r === c.role ? 'selected' : ''}>${r}</option>`).join('')}</select><button class="x" type="button" aria-label="Remove color" data-f="rm">×</button></div>`).join('');
    const fams = S.fontList.map(f => f.family); for (const r of ['headline', 'body', 'accent']) if (!fams.includes(k.fonts[r].family)) { fams.push(k.fonts[r].family); S.fontList.push({ family: k.fonts[r].family, weights: [400, 500, 600, 700] }); }
    CVRender.setFontList(S.fontList);
    const ids = { headline: ['fHeadFam', 'fHeadW'], body: ['fBodyFam', 'fBodyW'], accent: ['fAccFam', 'fAccW'] };
    for (const r in ids) { const f = k.fonts[r]; $('#' + ids[r][0]).innerHTML = [...new Set(fams)].sort().map(n => `<option ${n === f.family ? 'selected' : ''}>${esc(n)}</option>`).join(''); f.weight = CVRender.nearestWeight(f.family, f.weight); $('#' + ids[r][1]).innerHTML = CVRender.weightsFor(f.family).map(x => `<option ${x === f.weight ? 'selected' : ''}>${x}</option>`).join(''); }
    $('#kitStatus').textContent = (k.biz || 'Brand kit') + ' · ' + k.source; $('#kitStatus').classList.add('ok');
    renderAudience(); renderVoice(); renderScore();
  }
  function setKit(k, msg) {
    $('#pasteBox').hidden = true; setMsg('#pasteMsg', ''); $('#kitPaste').value = '';
    S.kit = normalizeKit(k); renderKit(); saveKit(); S.generated = null; if (msg) setMsg('#kitMsg', msg, 'ok'); redraw(); refreshCamp();
  }
  function bindKit() {
    const upd = () => { saveKit(); redraw(); refreshCamp(); };
    $('#kBiz').oninput = e => { S.kit.biz = e.target.value; $('#kitStatus').textContent = (S.kit.biz || 'Brand kit') + ' · ' + S.kit.source; upd(); };
    $('#kHandle').oninput = e => { S.kit.handle = e.target.value.replace(/^@/, ''); upd(); };
    $('#kOffer').oninput = e => { S.kit.offer = e.target.value; saveKit(); };
    $('#kPrimary').onchange = e => { S.kit.primary = e.target.value; S.kit.voiceWords = defaultVoice(S.kit); S.kit.avoidWords = ((S.archetypes[S.kit.primary] || {}).avoid || []).slice(0, 5); renderKit(); saveKit(); };
    $('#kSecondary').onchange = e => { S.kit.secondary = e.target.value; saveKit(); };
    $('#kVoice').onchange = e => { S.kit.voiceWords = splitList(e.target.value); saveKit(); };
    $('#kAvoid').onchange = e => { S.kit.avoidWords = splitList(e.target.value); saveKit(); };
    $('#colorRows').addEventListener('input', e => {
      const row = e.target.closest('.crow'); if (!row) return; const c = S.kit.colors[+row.dataset.i], f = e.target.dataset.f;
      if (f === 'hex') { c.hex = e.target.value; row.querySelector('[data-f=hextxt]').value = c.hex; } else if (f === 'hextxt') { const h = hex6(e.target.value); if (!h) return; c.hex = h; row.querySelector('[data-f=hex]').value = h; } else if (f === 'name') c.name = e.target.value; upd();
    });
    $('#colorRows').addEventListener('change', e => { const row = e.target.closest('.crow'); if (row && e.target.dataset.f === 'role') { S.kit.colors[+row.dataset.i].role = e.target.value; upd(); } });
    $('#colorRows').addEventListener('click', e => { const b = e.target.closest('[data-f=rm]'); if (!b) return; if (S.kit.colors.length <= 2) return setMsg('#kitMsg', 'Keep at least two colors.', 'err'); S.kit.colors.splice(+b.closest('.crow').dataset.i, 1); renderKit(); upd(); });
    $('#addColor').onclick = () => { S.kit.colors.push({ role: 'extra', name: 'New color', hex: '#c9a66b' }); renderKit(); upd(); };
    for (const [r, ids] of Object.entries({ headline: ['fHeadFam', 'fHeadW'], body: ['fBodyFam', 'fBodyW'], accent: ['fAccFam', 'fAccW'] })) {
      $('#' + ids[0]).onchange = e => { S.kit.fonts[r].family = e.target.value; S.kit.fonts[r].weight = CVRender.nearestWeight(e.target.value, S.kit.fonts[r].weight); renderKit(); upd(); };
      $('#' + ids[1]).onchange = e => { S.kit.fonts[r].weight = +e.target.value; upd(); };
    }
    $('#kitFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; await importText(await f.text(), '#kitMsg', f.name); e.target.value = ''; };
    $('#kitPasteToggle').onclick = () => { const b = $('#pasteBox'); b.hidden = !b.hidden; if (!b.hidden) $('#kitPaste').focus(); };
    $('#kitPasteGo').onclick = async () => { if (await importText($('#kitPaste').value, '#pasteMsg')) { $('#pasteBox').hidden = true; $('#kitPaste').value = ''; } };
    $('#kitSample').onclick = async () => { await importSample('sample/sample-visual-vibe-kit-lumen-loam.txt', '#kitMsg', 'the sample Visual Vibe kit (Lumen & Loam Studio)'); };
    $('#fyfFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; await importText(await f.text(), '#kitMsg', f.name); e.target.value = ''; };
    $('#fyfPasteToggle').onclick = () => { const b = $('#fyfPasteBox'); b.hidden = !b.hidden; if (!b.hidden) $('#fyfPaste').focus(); };
    $('#fyfPasteGo').onclick = async () => { if (await importText($('#fyfPaste').value, '#fyfPasteMsg')) { $('#fyfPasteBox').hidden = true; $('#fyfPaste').value = ''; } };
    $('#fyfSample').onclick = async () => { await importSample('sample/sample-find-your-frequency-profile.json', '#kitMsg', 'the sample Find Your Frequency profile (Rae, Lumen & Loam Studio)'); };
    $('#kitSave').onclick = () => { if (S.kit) download(new Blob([JSON.stringify(Object.assign({ format: 'your-content-vibe-kit', v: 1 }, S.kit), null, 1)], { type: 'application/json' }), slug(S.kit.biz || 'brand') + '-your-content-vibe-kit.json'); };
    $('#kitReset').onclick = () => { localStorage.removeItem('cvibe-kit'); setKit(blankKit(), 'Cleared. Import a Visual Vibe kit or edit the starter colors.'); };
    bindAudience(); bindVoice(); bindSetup(); bindFinder();
  }


  /* ================= one-click import (Visual Vibe + Find Your Frequency) ================= */
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  function describeImport(r, k) {
    if (r.type === 'fyf') { const a = r.audience || {}; return `Audience imported from Find Your Frequency${a.idealClient ? ': ' + a.idealClient : ''}. These are suggestions drawn from your Blueprint, so edit them to sound like your people.`; }
    if (r.type === 'native') return `Loaded your saved kit${k.biz ? ' (' + k.biz + ')' : ''}.`;
    return `Imported ${k.biz ? k.biz + ' ' : ''}from ${r.label}: ${plural(k.colors.length, 'color')}, 3 fonts (${k.fonts.headline.family}, ${k.fonts.accent.family}, ${k.fonts.body.family}), ${k.primary} + ${k.secondary}, and ${plural(k.voiceWords.length, 'voice word')}. Edit anything below.`;
  }
  function applyImportResult(r, msgSel) {
    let k;
    if (r.type === 'fyf') k = CVKit.applyAudience(S.kit, r.audience, r.person, S.archetypes);
    else if (r.type === 'native') k = CVKit.applyLook(S.kit, r.kit, S.archetypes);
    else k = CVKit.applyLook(S.kit, r.kit, S.archetypes);
    S.ideas = null; setKit(k, ''); const text = describeImport(r, S.kit); if (msgSel) setMsg(msgSel, text, 'ok'); if (msgSel !== '#kitMsg') setMsg('#kitMsg', text, 'ok'); setupRefresh(); return text;
  }
  async function importText(text, msgSel, fileName) {
    try { applyImportResult(CVKit.parse(text), msgSel); return true; }
    catch (err) { setMsg(msgSel, (fileName ? '“' + fileName + '”: ' : '') + err.message, 'err'); return false; }
  }
  async function importSample(url, msgSel, what) {
    try { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); const res = CVKit.parse(await r.text()); applyImportResult(res, msgSel); setMsg(msgSel, 'Loaded ' + what + '. ' + describeImport(res, S.kit), 'ok'); return true; }
    catch (err) { setMsg(msgSel, 'Could not load the sample: ' + err.message, 'err'); return false; }
  }
  // Hand-offs: #kit=… (from Your Visual Vibe) and #fyf=… (from Find Your Frequency). The hash never goes to a server.
  function handleHash() {
    const ho = CVKit.readHash(location.hash); if (!ho) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
    if (ho.error) { setMsg('#kitMsg', ho.error, 'err'); $('#cardKit').open = true; return true; }
    S.handoff = ho.via; const text = applyImportResult(ho, '#kitMsg'); setMsg('#kitMsg', (ho.via === 'fyf' ? 'Received from Find Your Frequency. ' : 'Received from Your Visual Vibe. ') + text, 'ok');
    $('#cardKit').open = true; if (ho.type === 'fyf') $('#cardAud').open = true; return true;
  }

  /* ================= audience ================= */
  const lines = s => String(s || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
  function renderAudience() {
    const a = (S.kit && S.kit.audience) || null, set = (id, v) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; };
    set('#aIdeal', a ? a.idealClient : ''); set('#aPains', a ? a.pains.join('\n') : ''); set('#aDesires', a ? a.desires.join('\n') : ''); set('#aWords', a ? a.theirWords.join(', ') : '');
    const st = $('#audStatus'); const label = a ? ((a.profile && a.profile.name) || a.idealClient || 'Audience set') : 'Not set';
    st.textContent = label; st.classList.toggle('ok', !!a);
    const more = $('#audMore'), fyf = a && /Find Your Frequency/.test(a.source || '');
    more.hidden = !fyf; if (fyf) {
      const bits = []; if (a.persona) bits.push(`<span>Brand persona: <b>${esc(a.persona)}</b>${a.iam ? ' · “' + esc(a.iam) + '”' : ''}</span>`);
      if (a.keywords.length) bits.push(`<span>Energy: ${a.keywords.map(k => `<span class="pill">${esc(k)}</span>`).join(' ')}</span>`);
      const n = [a.hooks.length && plural(a.hooks.length, 'hook'), a.beliefs.length && plural(a.beliefs.length, 'belief you challenge'), a.story && a.story.lessons.length && plural(a.story.lessons.length, 'story lesson'), a.clients.length && plural(a.clients.length, 'client type')].filter(Boolean);
      if (n.length) bits.push(`<span>Also feeding your posts: ${n.join(', ')}.</span>`); if (a.notFor.length && !(a.profile && a.profile.notFor && a.profile.notFor.length)) bits.push(`<span>Not for: ${esc(a.notFor.map(x => x.split(':')[0]).join(', '))}</span>`);
      more.innerHTML = `<b>From Find Your Frequency</b>` + bits.join('');
    }
    const card = $('#icCard');
    if (card) {
      if (a && a.profile) { card.hidden = false; card.innerHTML = profileCardHtml(a.profile, a.source || 'Ideal Client Finder'); }
      else { card.hidden = true; card.innerHTML = ''; }
    }
  }
  function bindAudience() {
    const upd = () => {
      let a = S.kit.audience; const vals = { idealClient: $('#aIdeal').value.trim(), pains: lines($('#aPains').value), desires: lines($('#aDesires').value), theirWords: splitList($('#aWords').value) };
      if (!a) a = CVKit.blankAudience(); Object.assign(a, vals); if (!a.source) a.source = 'Typed by hand';
      S.kit.audience = (a.idealClient || a.pains.length || a.desires.length || a.theirWords.length || a.hooks.length || a.clients.length || a.persona || a.profile) ? a : null;
      S.ideas = null; saveKit(); const st = $('#audStatus'); st.textContent = S.kit.audience ? (a.idealClient || 'Audience set') : 'Not set'; st.classList.toggle('ok', !!S.kit.audience);
    };
    ['#aIdeal', '#aPains', '#aDesires', '#aWords'].forEach(id => $(id).addEventListener('input', upd));
    $('#audClear').onclick = () => { S.kit.audience = null; S.ideas = null; saveKit(); renderAudience(); setupRefresh(); setMsg('#audMsg', 'Audience cleared.', 'ok'); };
    $('#audFind').onclick = () => openFinder();
    $('#icCard').addEventListener('input', onProfileEdit);
    $('#icCard').addEventListener('click', e => {
      const plat = e.target.closest('[data-ic-plat]'); if (plat) { toggleProfilePlat(plat.dataset.icPlat); return; }
      if (e.target.id === 'icEdit') openFinder(true);
      if (e.target.id === 'icClear') { if (S.kit.audience) { S.kit.audience.profile = null; S.kit.audience.finder = null; if (S.kit.audience.source) S.kit.audience.source = S.kit.audience.source.replace(/Ideal Client Finder( \+ )?/, '').replace(/^ \+ /, '') || (S.kit.audience.persona ? 'Find Your Frequency' : 'Typed by hand'); } S.ideas = null; saveKit(); renderAudience(); setupRefresh(); }
    });
  }

  /* ================= "Sounds like me": voice training + score ================= */
  const postsFrom = t => String(t || '').split(/\n\s*\n+/).map(x => x.trim()).filter(x => x.split(/\s+/).length >= 5);
  const EMO = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;
  function trainVoice(text) {
    const prior = S.kit.voice; const prof = CVVoice.analyze(postsFrom(text)); if (prior) { prof.avoid = prior.avoid || []; }
    prof.on = true; S.kit.voice = CVVoice.normProfile(prof); saveKit(); S._retrain = false; renderVoice(); renderScore(); refreshCamp(); return S.kit.voice;
  }
  const vlist = (a) => (a || []).join(', ');
  function renderVoice() {
    const v = S.kit && S.kit.voice, st = $('#voiceStatus'); if (!v) { $('#voiceTrain').hidden = false; $('#voiceCard').hidden = true; st.textContent = 'Not trained'; st.classList.remove('ok'); $('#useVoiceWrap').hidden = true; return; }
    st.textContent = `Trained on ${v.trainedOn} posts`; st.classList.add('ok'); $('#voiceTrain').hidden = !S._retrain; $('#voiceCard').hidden = false; $('#useVoiceWrap').hidden = false; $('#useVoice').checked = v.on !== false;
    const stt = v.stats || {}, pill = x => `<span class="pill good">${x}</span>`;
    const sl = (k, lbl) => `<div class="vsl"><b>${lbl}</b><input type="range" min="0" max="100" value="${v.sliders[k]}" data-vs="${k}" aria-label="${lbl} tone"><span id="vs-${k}">${v.sliders[k]}</span></div>`;
    $('#voiceCard').innerHTML = `<div class="vcard">
      <div class="row wrap between"><b>Your voice card</b><label class="chk"><input type="checkbox" id="vOn" ${v.on !== false ? 'checked' : ''}> Write in my voice</label></div>
      <div class="vstats">${pill('about ' + v.sentenceWords + ' words per sentence')}${pill(stt.grade != null ? 'reads at grade ' + Math.round(stt.grade) : 'plain reading level')}${pill(v.emojiPerPost < 0.5 ? 'no emoji' : '~' + Math.max(1, Math.round(v.emojiPerPost)) + ' emoji per post')}${pill(v.hashtagsPerPost ? '~' + v.hashtagsPerPost + ' hashtags' : 'few hashtags')}${pill(v.casing === 'lower' ? 'all lowercase' : 'sentence case')}${pill({ rare: 'calm punctuation', sometimes: 'some exclamation marks', often: 'lots of exclamation marks' }[v.exclaim])}</div>
      <p class="hint">Measured from your posts. Everything here is editable, and the writer and the score follow your changes.</p>
      <div class="vgrid">
        <label>Words per sentence<input type="text" inputmode="numeric" data-vf="sentenceWords" value="${v.sentenceWords}"></label>
        <label>Emoji per post<input type="text" inputmode="decimal" data-vf="emojiPerPost" value="${v.emojiPerPost}"></label>
        <label>Hashtags per post<input type="text" inputmode="numeric" data-vf="hashtagsPerPost" value="${v.hashtagsPerPost}"></label>
        <label>Casing<select data-vf="casing"><option value="sentence" ${v.casing === 'sentence' ? 'selected' : ''}>Sentence case</option><option value="lower" ${v.casing === 'lower' ? 'selected' : ''}>all lowercase</option></select></label>
        <label>Exclamation marks<select data-vf="exclaim"><option value="rare" ${v.exclaim === 'rare' ? 'selected' : ''}>Rarely</option><option value="sometimes" ${v.exclaim === 'sometimes' ? 'selected' : ''}>Sometimes</option><option value="often" ${v.exclaim === 'often' ? 'selected' : ''}>Often</option></select></label>
        <label>Contractions (I’m, don’t)<select data-vf="contractions"><option value="1" ${v.contractions ? 'selected' : ''}>Yes</option><option value="0" ${!v.contractions ? 'selected' : ''}>Rarely</option></select></label>
      </div>
      <label>Favorite emoji <small>(separate with spaces)</small><input type="text" data-vf="emojiSet" value="${esc(v.emojiSet.join(' '))}"></label>
      <label>Signature phrases <small>(comma separated)</small><input type="text" data-vf="signature" value="${esc(vlist(v.signature))}"></label>
      <label>Sign-offs <small>(one per line)</small><textarea rows="2" data-vf="signoffs">${esc(v.signoffs.join('\n'))}</textarea></label>
      <label>Lines you often write <small>(one per line, I may reuse them)</small><textarea rows="2" data-vf="signatureLines">${esc(v.signatureLines.join('\n'))}</textarea></label>
      <label>Opens with <small>(comma separated)</small><input type="text" data-vf="openers" value="${esc(vlist(v.openers))}"></label>
      <label>Favorite words <small>(comma separated)</small><input type="text" data-vf="favorites" value="${esc(vlist(v.favorites))}"></label>
      <label>Words I never use <small>(comma separated)</small><input type="text" data-vf="avoid" value="${esc(vlist(v.avoid))}" placeholder="e.g. journey, transformative"></label>
      <h3 style="margin:6px 0 2px">Tone</h3>
      ${sl('casual', 'Casual')}${sl('warm', 'Warm')}${sl('energy', 'Energetic')}${sl('direct', 'Direct')}${sl('playful', 'Playful')}
      <div class="row wrap top"><button class="btn ghost sm" id="vRetrain" type="button">Train again with new posts</button><button class="btn ghost sm" id="vRemove" type="button">Remove my voice</button></div>
    </div>`;
  }
  function bindVoice() {
    const count = () => { const n = postsFrom($('#vPosts').value).length; $('#vCount').textContent = n ? `${plural(n, 'post')} found${n < 3 ? ' (need at least 3)' : n < 5 ? ' (5 to 10 works best)' : ''}` : ''; };
    $('#vPosts').addEventListener('input', count);
    $('#vLearn').onclick = () => { try { const v = trainVoice($('#vPosts').value); setMsg('#vMsg', `Learned your voice from ${plural(v.trainedOn, 'post')}. New posts will sound more like you.`, 'ok'); S.generated && regen(true); } catch (e) { setMsg('#vMsg', e.message, 'err'); } };
    $('#vSample').onclick = async () => { try { const t = await (await fetch('sample/sample-voice-posts.txt')).text(); $('#vPosts').value = t.trim(); count(); const v = trainVoice(t); setMsg('#vMsg', `Learned a voice from ${plural(v.trainedOn, 'sample post')} (Rae, a sound-bath teacher).`, 'ok'); S.generated && regen(true); } catch (e) { setMsg('#vMsg', 'Could not load the sample: ' + e.message, 'err'); } };
    const card = $('#voiceCard'), save = () => { saveKit(); renderScore(); refreshCamp(); };
    card.addEventListener('input', e => {
      const v = S.kit.voice; if (!v) return; const f = e.target.dataset.vf, sl = e.target.dataset.vs;
      if (sl) { v.sliders[sl] = +e.target.value; $('#vs-' + sl).textContent = e.target.value; return save(); }
      if (!f) return; const val = e.target.value;
      if (['sentenceWords', 'emojiPerPost', 'hashtagsPerPost'].includes(f)) { const n = parseFloat(val); if (!Number.isFinite(n)) return; v[f] = f === 'hashtagsPerPost' ? Math.round(n) : n; }
      else if (f === 'casing' || f === 'exclaim') v[f] = val; else if (f === 'contractions') v[f] = val === '1';
      else if (f === 'emojiSet') v[f] = val.match(EMO) || [];
      else if (f === 'signoffs' || f === 'signatureLines') v[f] = lines(val); else v[f] = splitList(val);
      save();
    });
    card.addEventListener('change', e => { if (e.target.id === 'vOn') { S.kit.voice.on = e.target.checked; $('#useVoice').checked = e.target.checked; saveKit(); S.generated && regen(true); } if (e.target.dataset && e.target.dataset.vf) { S.kit.voice = CVVoice.normProfile(S.kit.voice); } });
    card.addEventListener('click', e => {
      if (e.target.id === 'vRetrain') { S._retrain = true; renderVoice(); $('#vPosts').focus(); }
      if (e.target.id === 'vRemove') { S.kit.voice = null; S._retrain = false; saveKit(); renderVoice(); renderScore(); refreshCamp(); setMsg('#vMsg', 'Voice removed.', 'ok'); }
    });
    $('#useVoice').onchange = e => { if (!S.kit.voice) return; S.kit.voice.on = e.target.checked; saveKit(); renderVoice(); S.generated && regen(true); };
  }
  const scoreOpts = () => ({ avoid: [...(S.kit.avoidWords || []), ...(((S.archetypes[S.kit.primary]) || {}).avoid || [])], emojiOff: !$('#emoji').checked });
  function scoreMarkup(r, max) {
    const cls = r.score >= 80 ? 'hi' : r.score >= 60 ? 'mid' : 'lo';
    return { cls, html: `<div class="vs-top"><span class="vs-num" aria-label="Voice score ${r.score} out of 100">${r.score}<small>/100</small></span><div class="vs-bar" aria-hidden="true"><i style="width:${r.score}%"></i></div><span class="vs-label">${esc(r.label)}</span></div><ul>${r.reasons.slice(0, max || 6).map(x => `<li class="${x.kind}">${esc(x.text)}</li>`).join('')}</ul>` };
  }
  function renderScore() {
    const el = $('#voiceScore'); if (!el || !S.kit) return; const text = $('#tCap').value.trim();
    if (!S.kit.voice) { el.className = 'vscore'; el.innerHTML = text ? '<span>Voice score: <button type="button" class="vs-nudge" data-go="voice">train your voice</button> to see how much this sounds like you.</span>' : ''; return; }
    if (!text) { el.className = 'vscore'; el.innerHTML = ''; return; }
    const r = CVVoice.score(text, S.kit.voice, scoreOpts()); const m = scoreMarkup(r); el.className = 'vscore ' + m.cls; el.innerHTML = '<b style="color:var(--gold);font-weight:500">Sounds like you?</b>' + m.html;
  }
  function campScore(i) {
    const card = $(`#campOut .pc[data-i="${i}"] .vscore`); if (!card) return; const p = S.camp.posts[i], text = capOf(p) || '';
    if (!S.kit.voice || text.split(/\s+/).length < 8) { card.className = 'vscore'; card.innerHTML = ''; return; } const r = CVVoice.score(text, S.kit.voice, scoreOpts()), m = scoreMarkup(r, 3); card.className = 'vscore ' + m.cls; card.innerHTML = m.html;
  }

  /* ================= Ideal Client Finder ================= */
  function profileCardHtml(p, src) {
    const objs = (p.objections || []).map((o, i) => `<div class="ic-obj"><label>What they say<input data-ic-obj="${i}" data-f="objection" value="${esc(o.objection)}"></label><label>How you answer it<input data-ic-obj="${i}" data-f="answer" value="${esc(o.answer)}"></label></div>`).join('');
    const plats = CVFinder.PLATS.map(id => `<button type="button" data-ic-plat="${id}" class="${(p.platforms || []).includes(id) ? 'on' : ''}" aria-pressed="${(p.platforms || []).includes(id)}">${esc(CVFinder.PLAT_LABEL[id])}</button>`).join('');
    return `<div class="ic-kicker">Your ideal client</div>
      <h3 class="ic-name" id="icNameLive">${esc(p.name || 'Your ideal client')}</h3>
      <p class="ic-snap">${esc(p.snapshot || '')}</p>
      <label>Name<input data-ic="name" value="${esc(p.name || '')}" autocomplete="off"></label>
      <label>Snapshot <small>(a short picture of them)</small><input data-ic="snapshot" value="${esc(p.snapshot || '')}" autocomplete="off"></label>
      <label>The one-line statement<textarea data-ic="statement" rows="2">${esc(p.statement || '')}</textarea></label>
      <div class="ic-block"><b>Objections, and how you answer them</b>${objs || '<p class="hint">None yet. Run the finder or add them by typing in Your Audience.</p>'}</div>
      <label>The moment they usually reach out<textarea data-ic="trigger" rows="2">${esc(p.trigger || '')}</textarea></label>
      <div class="ic-block"><b>Where to reach them</b><div class="ic-plats">${plats}</div></div>
      <label>Not for <small>(one per line)</small><textarea data-ic="notFor" rows="2">${esc((p.notFor || []).join('\n'))}</textarea></label>
      <p class="ic-src">${src ? 'Source: ' + esc(src) + '. ' : ''}Everything here is editable.</p>
      <div class="row wrap"><button class="btn ghost sm" id="icEdit" type="button">Edit my answers</button><button class="btn ghost sm" id="icClear" type="button">Remove this profile</button></div>`;
  }
  function currentProfile() { return (S.kit.audience && S.kit.audience.profile) || null; }
  function onProfileEdit() {
    const p = currentProfile(); if (!p) return;
    $('#icCard').querySelectorAll('[data-ic]').forEach(el => {
      const k = el.dataset.ic;
      if (k === 'notFor') p.notFor = lines(el.value);
      else p[k] = el.value;
    });
    const objs = [];
    $('#icCard').querySelectorAll('[data-ic-obj]').forEach(el => {
      const i = +el.dataset.icObj; if (!objs[i]) objs[i] = { objection: '', answer: '' };
      objs[i][el.dataset.f] = el.value;
    });
    if (objs.length) p.objections = objs.filter(o => o && (o.objection || o.answer));
    S.kit.audience.profile = CVFinder.normProfile(p) || p;
    if (p.notFor) S.kit.audience.notFor = p.notFor.slice();
    const live = $('#icNameLive'); if (live && document.activeElement && document.activeElement.dataset.ic === 'name') live.textContent = p.name || 'Your ideal client';
    S.ideas = null; saveKit();
  }
  function toggleProfilePlat(id) {
    const p = currentProfile(); if (!p) return;
    const i = (p.platforms || []).indexOf(id);
    p.platforms = (p.platforms || []).slice();
    if (i >= 0) p.platforms.splice(i, 1); else p.platforms.push(id);
    S.kit.audience.profile = CVFinder.normProfile(p) || p; S.ideas = null; saveKit(); renderAudience();
  }
  function collectFinderStep() {
    const a = S.finderAnswers || CVFinder.blankAnswers(), step = (CVFinder.STEPS[S.finderI] || {}).id, box = $('#finderStep'); if (!box) return a;
    const v = id => { const e = box.querySelector(id); return e ? e.value : ''; };
    if (step === 'offer') { a.offer = v('#fOffer'); a.result = v('#fResult'); }
    if (step === 'loves') { a.loves = [0, 1, 2].map(i => ({ name: v('#fLove' + i), note: v('#fLoveNote' + i) })); }
    if (step === 'notFor') a.notFor = lines(v('#fNotFor'));
    if (step === 'struggles') a.struggles = lines(v('#fStruggles'));
    if (step === 'wants') a.wants = lines(v('#fWants'));
    if (step === 'quotes') a.quotes = v('#fQuotes');
    if (step === 'trigger') a.trigger = v('#fTrigger');
    if (step === 'objections') a.objections = uniqLines(lines(v('#fObjections')));
    if (step === 'demo') { a.ageMin = v('#fAgeMin'); a.ageMax = v('#fAgeMax'); a.lifeStage = v('#fLife'); a.work = v('#fWork'); }
    if (step === 'platforms') a.platforms = [...box.querySelectorAll('.plat-pick button.on')].map(b => b.dataset.plat);
    S.finderAnswers = CVFinder.normAnswers(a); return S.finderAnswers;
  }
  const uniqLines = arr => { const s = new Set(), o = []; arr.forEach(x => { const k = x.toLowerCase(); if (!s.has(k)) { s.add(k); o.push(x); } }); return o; };
  function renderFinderStep() {
    const steps = CVFinder.STEPS, i = S.finderI || 0, st = steps[i], a = S.finderAnswers || CVFinder.blankAnswers();
    S.finderReview = false;
    $('#finderReview').hidden = true; $('#finderStep').hidden = false; $('#finderProgWrap').hidden = false;
    $('#finderHint').textContent = st.hint;
    $('#finderTitle').textContent = st.title;
    $('#finderProgLab').textContent = (i + 1) + ' of ' + steps.length;
    $('#finderBar').style.width = (((i + 1) / steps.length) * 100) + '%';
    $('#finderBack').disabled = i === 0; $('#finderBack').hidden = false;
    $('#finderSkip').hidden = false; $('#finderNext').textContent = i === steps.length - 1 ? 'Build my profile' : 'Next';
    $('#finderNext').hidden = false; $('#finderSample').hidden = false;
    const ta = (id, rows, ph, val) => `<textarea id="${id}" rows="${rows}" placeholder="${esc(ph)}">${esc(val || '')}</textarea>`;
    const inp = (id, ph, val) => `<input id="${id}" type="text" placeholder="${esc(ph)}" value="${esc(val || '')}" autocomplete="off">`;
    let html = '';
    if (st.id === 'offer') html = `<label>What you offer${inp('fOffer', 'e.g. sound-bath evenings and small songwriting circles', a.offer)}</label><label>The result people walk away with${inp('fResult', 'e.g. rest and find their voice again', a.result)}</label>`;
    if (st.id === 'loves') html = `<p class="hint" style="margin:0">A name, a type (“the Sunday-night dreader”), or both.</p>` + [0, 1, 2].map(n => `<div class="love-row"><label>${n === 0 ? 'Name or type' : 'Another (optional)'}${inp('fLove' + n, n === 0 ? 'e.g. Maya, or “tired teachers”' : '', (a.loves[n] || {}).name)}</label><label>${n === 0 ? 'What you loved, or a quick sketch' : 'A note'}${inp('fLoveNote' + n, 'What were they like to work with?', (a.loves[n] || {}).note)}</label></div>`).join('');
    if (st.id === 'notFor') html = `<label>Who isn’t a fit${ta('fNotFor', 5, 'One per line, e.g. people who want a one-session cure', (a.notFor || []).join('\n'))}</label>`;
    if (st.id === 'struggles') html = `<label>What they were struggling with${ta('fStruggles', 6, 'One per line. “You feel Monday arrive on Sunday afternoon.” is a good shape.', (a.struggles || []).join('\n'))}</label>`;
    if (st.id === 'wants') html = `<label>What they wanted instead${ta('fWants', 6, 'One per line, e.g. You want permission, not another program.', (a.wants || []).join('\n'))}</label>`;
    if (st.id === 'quotes') html = `<label>Paste a testimonial, a DM or a review${ta('fQuotes', 8, 'Optional. I’ll only use phrases that are actually in what you paste.', a.quotes)}</label>`;
    if (st.id === 'trigger') html = `<label>The moment they usually get in touch${ta('fTrigger', 3, 'e.g. Sunday night, when the week already feels heavy', a.trigger)}</label>`;
    if (st.id === 'objections') {
      const on = (a.objections || []).map(x => x.toLowerCase());
      html = `<label>What stops them saying yes${ta('fObjections', 5, 'One per line, in their words', (a.objections || []).join('\n'))}</label>
        <div class="obj-chips" role="group" aria-label="Common worries">${CVFinder.COMMON_OBJ.map(t => `<button type="button" data-obj="${esc(t)}" class="${on.includes(t.toLowerCase()) ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>`;
    }
    if (st.id === 'demo') html = `<div class="age-row"><label>Age from <small>(optional)</small><input id="fAgeMin" type="number" min="13" max="90" inputmode="numeric" placeholder="32" value="${esc(a.ageMin || '')}"></label><label>Age to<input id="fAgeMax" type="number" min="13" max="90" inputmode="numeric" placeholder="44" value="${esc(a.ageMax || '')}"></label></div>
      <label>Life stage <small>(optional)</small><input id="fLife" type="text" list="fLifeList" placeholder="e.g. mid-career" value="${esc(a.lifeStage || '')}" autocomplete="off"></label>
      <datalist id="fLifeList">${CVFinder.LIFE.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="life-chips">${CVFinder.LIFE.map(t => `<button type="button" data-life="${esc(t)}" class="${(a.lifeStage || '') === t ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
      <label>The work they do <small>(optional)</small><input id="fWork" type="text" placeholder="e.g. public-school teacher" value="${esc(a.work || '')}" autocomplete="off"></label>`;
    if (st.id === 'platforms') html = `<p class="hint" style="margin:0">Tap in order — the first one you pick is the priority. Tap again to remove.</p><div class="plat-pick" role="group" aria-label="Platforms">${CVFinder.PLATS.map(id => `<button type="button" data-plat="${id}" class="${(a.platforms || []).includes(id) ? 'on' : ''}">${esc(CVFinder.PLAT_LABEL[id])}${(a.platforms || []).indexOf(id) >= 0 ? ' · ' + (a.platforms.indexOf(id) + 1) : ''}</button>`).join('')}</div>`;
    $('#finderStep').innerHTML = html;
  }
  function renderFinderReview(profile) {
    S.finderReview = true; S.finderDraft = profile;
    $('#finderStep').hidden = true; $('#finderReview').hidden = false; $('#finderProgWrap').hidden = true;
    $('#finderTitle').textContent = 'Here’s the profile I found';
    $('#finderHint').textContent = 'A starting point, not a verdict. Edit anything, then save it to your Audience. Persona names are made-up labels, not real people.';
    $('#finderBack').hidden = false; $('#finderBack').disabled = false;
    $('#finderSkip').hidden = true; $('#finderSample').hidden = true;
    $('#finderNext').textContent = 'Save to my Audience';
    $('#finderReview').innerHTML = `<div class="icard">${profileCardHtml(profile, 'Ideal Client Finder')}</div>`;
    // The card's edit/remove buttons don't apply in the review (answers are behind Back; remove would be odd before save)
    const edit = $('#finderReview #icEdit'), clr = $('#finderReview #icClear'); if (edit) edit.remove(); if (clr) clr.remove();
  }
  function openFinder(resume) {
    S.finderAnswers = CVFinder.seedAnswers(S.kit);
    S.finderI = resume && S.finderAnswers ? 0 : 0;
    S.finderReview = false; S.finderDraft = null;
    setMsg('#finderMsg', '');
    renderFinderStep();
    const dlg = $('#finderDlg'); if (!dlg.open) dlg.showModal();
    const first = $('#finderStep input, #finderStep textarea'); if (first) first.focus({ preventScroll: true });
  }
  function applyFinder(answers, msgSel) {
    const profile = CVFinder.analyze(answers, S.kit);
    if (profile.error) { setMsg(msgSel || '#finderMsg', profile.error, 'err'); return null; }
    S.kit.audience = CVFinder.toAudience(profile, answers, S.kit.audience);
    if (!S.kit.offer && answers.offer) { S.kit.offer = answers.offer; renderKit(); }
    S.ideas = null; saveKit(); renderAudience(); setupRefresh();
    $('#cardAud').open = true;
    return profile;
  }
  async function loadFinderSample(msgSel) {
    try {
      const ans = JSON.parse(await (await fetch('sample/sample-ideal-client-answers.json')).text());
      const profile = applyFinder(ans, msgSel || '#finderMsg'); if (!profile) return;
      setMsg(msgSel || '#audMsg', 'Loaded the sample (Maya, a mid-career public-school teacher). Edit anything — it’s a starting point.', 'ok');
      if ($('#finderDlg').open) { S.finderAnswers = CVFinder.normAnswers(ans); renderFinderReview(profile); }
      if ($('#setupDlg').open) setupRefresh();
    } catch (e) { setMsg(msgSel || '#finderMsg', 'Could not load the sample. Check your connection and try again.', 'err'); }
  }
  function bindFinder() {
    $('#finderClose').onclick = () => $('#finderDlg').close();
    $('#finderBack').onclick = () => {
      if (S.finderReview) { S.finderReview = false; S.finderI = CVFinder.STEPS.length - 1; renderFinderStep(); return; }
      collectFinderStep(); if (S.finderI > 0) { S.finderI--; renderFinderStep(); }
    };
    $('#finderSkip').onclick = () => { collectFinderStep(); if (S.finderI < CVFinder.STEPS.length - 1) { S.finderI++; renderFinderStep(); } else $('#finderNext').click(); };
    $('#finderNext').onclick = () => {
      if (S.finderReview) {
        const box = $('#finderReview');
        // pull any edits made on the review card
        const p = S.finderDraft || {};
        box.querySelectorAll('[data-ic]').forEach(el => { const k = el.dataset.ic; if (k === 'notFor') p.notFor = lines(el.value); else p[k] = el.value; });
        const objs = []; box.querySelectorAll('[data-ic-obj]').forEach(el => { const i = +el.dataset.icObj; if (!objs[i]) objs[i] = { objection: '', answer: '' }; objs[i][el.dataset.f] = el.value; });
        if (objs.length) p.objections = objs.filter(o => o && (o.objection || o.answer));
        const plats = [...box.querySelectorAll('[data-ic-plat].on')].map(b => b.dataset.icPlat); if (plats.length) p.platforms = plats;
        const answers = S.finderAnswers || CVFinder.blankAnswers();
        const saved = applyFinder(answers, '#finderMsg'); if (!saved) return;
        if (S.kit.audience && S.kit.audience.profile) S.kit.audience.profile = CVFinder.normProfile(Object.assign({}, S.kit.audience.profile, p)) || S.kit.audience.profile;
        if (p.notFor) S.kit.audience.notFor = p.notFor; saveKit(); renderAudience();
        $('#finderDlg').close(); setMsg('#audMsg', 'Saved to your Audience. Ideas, hooks and captions will speak to this person.', 'ok');
        $('#cardAud').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      collectFinderStep();
      if (S.finderI < CVFinder.STEPS.length - 1) { S.finderI++; renderFinderStep(); return; }
      const profile = CVFinder.analyze(S.finderAnswers, S.kit);
      if (profile.error) { setMsg('#finderMsg', profile.error, 'err'); return; }
      setMsg('#finderMsg', ''); renderFinderReview(profile);
    };
    $('#finderSample').onclick = () => loadFinderSample('#finderMsg');
    $('#finderDlg').addEventListener('click', e => {
      const obj = e.target.closest('[data-obj]');
      if (obj) {
        collectFinderStep();
        const t = obj.dataset.obj, cur = S.finderAnswers.objections.slice(), i = cur.map(x => x.toLowerCase()).indexOf(t.toLowerCase());
        if (i >= 0) cur.splice(i, 1); else cur.push(t);
        S.finderAnswers.objections = cur; renderFinderStep(); return;
      }
      const life = e.target.closest('[data-life]');
      if (life) { collectFinderStep(); S.finderAnswers.lifeStage = S.finderAnswers.lifeStage === life.dataset.life ? '' : life.dataset.life; renderFinderStep(); return; }
      const plat = e.target.closest('.plat-pick [data-plat]');
      if (plat) {
        collectFinderStep();
        const id = plat.dataset.plat, cur = (S.finderAnswers.platforms || []).slice(), i = cur.indexOf(id);
        if (i >= 0) cur.splice(i, 1); else cur.push(id);
        S.finderAnswers.platforms = cur; renderFinderStep(); return;
      }
      const icp = e.target.closest('#finderReview [data-ic-plat]');
      if (icp && S.finderDraft) {
        const id = icp.dataset.icPlat, cur = (S.finderDraft.platforms || []).slice(), i = cur.indexOf(id);
        if (i >= 0) cur.splice(i, 1); else cur.push(id);
        S.finderDraft.platforms = cur; icp.classList.toggle('on', i < 0); icp.setAttribute('aria-pressed', String(i < 0));
      }
    });
  }

  /* ================= first-run: "Set up from your hub" ================= */
  const setupDone = () => { try { return !!localStorage.getItem('cvibe-setup'); } catch (e) { return false; } };
  function setupRefresh() {
    if (!S.kit) return; const vv = CVKit.hasLook(S.kit), src = (S.kit.audience && S.kit.audience.source) || '', fy = /Find Your Frequency/.test(src), ic = !!(S.kit.audience && S.kit.audience.profile);
    $('#scVV').classList.toggle('done', vv); $('#scVVdone').hidden = !vv; $('#scFYF').classList.toggle('done', fy); $('#scFYFdone').hidden = !fy;
    const scIC = $('#scIC'); if (scIC) { scIC.classList.toggle('done', ic); const d = $('#scICdone'); if (d) d.hidden = !ic; }
    $('#setupDone').textContent = (vv || fy || ic) ? 'Continue to the studio →' : 'Skip for now →';
  }
  function openSetup() { setupRefresh(); if (!$('#setupDlg').open) $('#setupDlg').showModal(); }
  function bindSetup() {
    const dlg = $('#setupDlg'); dlg.addEventListener('close', () => { try { localStorage.setItem('cvibe-setup', '1'); } catch (e) { /* ignore */ } });
    $('#setupBtn').onclick = openSetup; $('#setupDone').onclick = () => dlg.close(); $('#setupManual').onclick = () => { dlg.close(); $('#cardKit').open = true; $('#kBiz').focus(); };
    const wire = (kind, sel) => {
      $('#setup' + kind + 'File').onchange = async e => { const f = e.target.files[0]; if (!f) return; await importText(await f.text(), sel, f.name); e.target.value = ''; };
      $('#setup' + kind + 'Paste').onclick = () => { const b = $('#setup' + kind + 'Box'); b.hidden = !b.hidden; if (!b.hidden) $('#setup' + kind + 'Text').focus(); };
      $('#setup' + kind + 'Go').onclick = async () => { if (await importText($('#setup' + kind + 'Text').value, sel)) { $('#setup' + kind + 'Box').hidden = true; $('#setup' + kind + 'Text').value = ''; } };
    };
    wire('VV', '#setupVVMsg'); wire('FYF', '#setupFYFMsg');
    $('#setupVVSample').onclick = () => importSample('sample/sample-visual-vibe-kit-lumen-loam.txt', '#setupVVMsg', 'the sample Visual Vibe kit (Lumen & Loam Studio)');
    $('#setupFYFSample').onclick = () => importSample('sample/sample-find-your-frequency-profile.json', '#setupFYFMsg', 'the sample Find Your Frequency profile (Rae)');
    $('#setupFinder').onclick = () => { openFinder(); };
    $('#setupFinderSample').onclick = () => loadFinderSample('#setupICMsg');
    window.addEventListener('hashchange', () => { if (handleHash()) { if (!setupDone()) openSetup(); else setupRefresh(); } });
    document.addEventListener('click', e => { const b = e.target.closest('[data-go=voice]'); if (b) { $('#cardVoice').open = true; $('#cardVoice').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#vPosts').focus({ preventScroll: true }); } });
  }

  /* ================= photos + watermark ================= */
  function addPhotoFile(file) {
    return new Promise(res => {
      if (!/^image\//.test(file.type)) { setMsg('#photoMsg', `“${file.name}” isn't an image.`, 'err'); return res(); }
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { const id = 'p' + Date.now() + Math.random().toString(36).slice(2, 6); S.photos.push({ id, name: file.name, img, url, type: file.type }); S.sel = id; renderPhotos(); redraw(); refreshCamp(); if (window.CVPhotos) CVPhotos.save({ id, name: file.name, type: file.type || file.type, blob: file }).catch(() => {}); res(); };
      img.onerror = () => { setMsg('#photoMsg', `Couldn't read “${file.name}”.`, 'err'); res(); }; img.src = url;
    });
  }
  async function addPhotos(files) { setMsg('#photoMsg', ''); for (const f of files) await addPhotoFile(f); }
  function renderPhotos() {
    $('#thumbs').innerHTML = S.photos.map(p => `<button type="button" class="thumb ${p.id === S.sel ? 'sel' : ''}" data-id="${p.id}" aria-label="Use photo ${esc(p.name)}" aria-pressed="${p.id === S.sel}"><img src="${p.url}" alt=""><span class="rm" data-rm="${p.id}" role="button" aria-label="Remove ${esc(p.name)}">✕</span></button>`).join('');
    const n = S.photos.length; $('#photoStatus').textContent = n ? n + ' photo' + (n > 1 ? 's' : '') : 'None yet'; $('#photoStatus').classList.toggle('ok', !!n);
  }
  function bindPhotos() {
    const d = $('#drop'), inp = $('#photoFile');
    d.onclick = () => inp.click(); d.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } };
    inp.onchange = () => { addPhotos([...inp.files]); inp.value = ''; };
    ['dragenter', 'dragover'].forEach(t => d.addEventListener(t, e => { e.preventDefault(); d.classList.add('over'); })); ['dragleave', 'drop'].forEach(t => d.addEventListener(t, e => { e.preventDefault(); d.classList.remove('over'); }));
    d.addEventListener('drop', e => addPhotos([...e.dataTransfer.files]));
    const st = $('.stage'); st.addEventListener('dragover', e => e.preventDefault()); st.addEventListener('drop', e => { e.preventDefault(); addPhotos([...e.dataTransfer.files]); });
    $('#thumbs').addEventListener('click', e => {
      const rm = e.target.closest('[data-rm]'); if (rm) { e.stopPropagation(); const i = S.photos.findIndex(p => p.id === rm.dataset.rm); if (i > -1) { URL.revokeObjectURL(S.photos[i].url); S.photos.splice(i, 1); if (window.CVPhotos) CVPhotos.remove(rm.dataset.rm).catch(() => {}); if (S.sel === rm.dataset.rm) S.sel = S.photos.length ? S.photos[0].id : null; renderPhotos(); redraw(); refreshCamp(); } return; }
      const b = e.target.closest('.thumb'); if (b) { S.sel = b.dataset.id; renderPhotos(); redraw(); }
    });
    $('#photoSample').onclick = async () => { for (const n of ['sample-photo-1.jpg', 'sample-photo-2.jpg']) { const b = await (await fetch('sample/' + n)).blob(); await addPhotoFile(new File([b], n, { type: 'image/jpeg' })); } S.sel = S.photos[0].id; renderPhotos(); redraw(); };
    ['zoom', 'panX', 'panY', 'safe', 'layout'].forEach(id => $('#' + id).addEventListener('input', redraw));
  }
  function bindWm() {
    const sync = () => { S.wm.mode = $('#wmMode').value; S.wm.pos = $('#wmPos').value; S.wm.size = +$('#wmSize').value; S.wm.opacity = +$('#wmOp').value; $('#wmStatus').textContent = { none: 'Off', handle: 'Handle', name: 'Business name', logo: S.wm.logo ? 'Logo' : 'Logo (upload one)' }[S.wm.mode]; $('#wmStatus').classList.toggle('ok', S.wm.mode !== 'none'); try { localStorage.setItem('cvibe-wm', JSON.stringify({ mode: S.wm.mode, pos: S.wm.pos, size: S.wm.size, opacity: S.wm.opacity, logoUrl: S.wm.logoUrl && S.wm.logoUrl.length < 600000 ? S.wm.logoUrl : null })); } catch (e) { /* ignore */ } if (!S._applying) { S.settingsAt = nowIso(); saveMeta(); } noteChange(); redraw(); refreshCamp(); };
    ['wmMode', 'wmPos', 'wmSize', 'wmOp'].forEach(id => $('#' + id).addEventListener('input', sync));
    const loadLogo = url => new Promise(r => { const i = new Image(); i.onload = () => { S.wm.logo = i; S.wm.logoUrl = url; r(true); }; i.onerror = () => r(false); i.src = url; });
    $('#logoFile').onchange = e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = async () => { if (await loadLogo(rd.result)) { $('#wmMode').value = 'logo'; setMsg('#logoMsg', 'Logo added', 'ok'); sync(); } else setMsg('#logoMsg', 'Could not read that image', 'err'); }; rd.readAsDataURL(f); e.target.value = ''; };
    S._wmSync = sync; S._loadLogo = loadLogo;
  }

  /* ================= views ================= */
  function showView(v) {
    S.view = v; $$('#viewTabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v)); $$('.view').forEach(x => x.hidden = x.id !== 'view-' + v);
    if (v === 'calendar') renderCal(); if (v === 'create') redraw(); if (v === 'campaign') refreshCamp();
    if (v === 'ideas' && !S.ideas) runIdeas();
  }

  /* ================= CREATE ================= */
  function renderPlatform() {
    $('#platTabs').innerHTML = Object.entries(PLATFORMS).map(([k, p]) => `<button type="button" role="tab" class="tab" data-p="${k}" aria-selected="${k === S.platform}">${p.label}</button>`).join('');
    const P = PLATFORMS[S.platform]; $('#fmtChips').innerHTML = P.formats.map(f => `<button type="button" class="chip" data-f="${f.id}" aria-pressed="${f.id === S.format}">${f.label}</button>`).join('');
    const F = fmt(); $('#sizeLbl').textContent = P.label + ' · ' + F.label;
    const isCar = F.id === 'carousel'; $('#layout').innerHTML = (isCar ? LAYOUTS.filter(l => l[0] === 'carousel') : LAYOUTS.filter(l => l[0] !== 'carousel')).map(l => `<option value="${l[0]}">${l[1]}</option>`).join(''); $('#layout').value = isCar ? 'carousel' : (S._layoutWanted || F.layout); S._layoutWanted = null; $('#layout').disabled = isCar;
    $('#frameBox').hidden = !isCar; $('#slideBar').hidden = !isCar; $('#slideEdit').hidden = !isCar;
    const yt = S.platform === 'youtube'; $('#ytFields').hidden = !yt; $('#ytTags').hidden = !yt; $('#copyTitle').hidden = !yt; $('#copyTags').hidden = !yt;
    $('#capLbl').textContent = yt ? 'Description' : S.platform === 'tiktok' ? 'TikTok caption' : S.platform === 'facebook' ? 'Facebook post text' : 'Instagram caption';
    $('#stageHint').textContent = F.h / F.w > 1.3 ? 'Tip: turn on safe zones to see where app buttons will cover the post.' : '';
    if (F.h / F.w <= 1.3) $('#safe').checked = false;
    $('#dlBtn').textContent = isCar ? '⬇ This slide (PNG)' : '⬇ Download PNG';
    if (isCar) { ensureSlides(); renderSlideUi(); }
  }
  function ensureSlides() {
    const n = +$('#frames').value || 4; if (S.slides && S.slides.length === n) return;
    const pts = ['Your first tip goes here.', 'Your second tip goes here.', 'Your third tip goes here.'].slice(0, n - 2);
    S.slides = [{ kind: 'cover' }, ...pts.map((t, i) => ({ kind: 'point', n: i + 1, text: t })), { kind: 'cta', text: $('#tCta').value || 'Save this for later', sub: S.kit && S.kit.handle ? '@' + S.kit.handle : '' }]; S.slideIdx = 0;
  }
  function renderSlideUi() {
    if (!S.slides) return;
    $('#slideTabs').innerHTML = S.slides.map((s, i) => `<button type="button" class="chip" data-s="${i}" aria-pressed="${i === S.slideIdx}">${i + 1} · ${s.kind === 'cover' ? 'Cover' : s.kind === 'cta' ? 'Last' : 'Tip'}</button>`).join('');
    $('#slideEdit').innerHTML = S.slides.map((s, i) => s.kind === 'cover' ? '' : `<label><span>Slide ${i + 1}</span><input type="text" data-se="${i}" value="${esc(s.text || '')}"></label>`).join('');
  }
  function bindCreate() {
    $('#platTabs').onclick = e => { const b = e.target.closest('.tab'); if (!b) return; S.platform = b.dataset.p; S.format = PLATFORMS[S.platform].formats[0].id; S.slides = null; renderPlatform(); S.generated ? regen(true) : redraw(); };
    $('#fmtChips').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; S.format = b.dataset.f; S.slides = null; renderPlatform(); S.generated ? regen(true) : redraw(); };
    ['tHead', 'tSub', 'tCta'].forEach(id => $('#' + id).addEventListener('input', redraw));
    $('#tCap').addEventListener('input', () => { clearTimeout(S._sc); S._sc = setTimeout(renderScore, 150); }); $('#emoji').addEventListener('change', renderScore);
    $('#tTitle').addEventListener('input', () => { $('#titleCount').textContent = $('#tTitle').value.length + ' / 100 characters'; });
    $('#genBtn').onclick = () => regen(); $('#regenBtn').onclick = () => { S.seed++; regen(); }; $('#emoji').onchange = () => S.generated && regen();
    $('#frames').onchange = () => { S.slides = null; if (S.generated) regen(true); else { ensureSlides(); renderSlideUi(); redraw(); } };
    $('#slideTabs').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; S.slideIdx = +b.dataset.s; renderSlideUi(); redraw(); };
    $('#slideEdit').addEventListener('input', e => { const i = e.target.dataset.se; if (i == null) return; S.slides[+i].text = e.target.value; redraw(); });
    $('#dlBtn').onclick = async () => { if (!S.kit) return; const sp = createSpec(); sp.safe = false; const png = await toPng(sp, S.sel); download(new Blob([png], { type: 'image/png' }), `${slug(S.kit.biz)}-${S.platform}-${S.format}${S.format === 'carousel' ? '-slide' + (S.slideIdx + 1) : ''}.png`); };
    $('#dlSlides').onclick = async () => {
      if (!S.slides) return; const base = createSpec(); base.safe = false; delete base.slide; const files = [];
      for (let i = 0; i < S.slides.length; i++) files.push({ name: `slide-${String(i + 1).padStart(2, '0')}.png`, data: await toPng(slideSpec(base, S.slides, i), S.sel) });
      files.push({ name: 'caption.txt', data: $('#tCap').value }); download(CVZip.build(files), `${slug(S.kit.biz)}-carousel-slides.zip`);
    };
    $('#copyAll').onclick = () => { const yt = S.platform === 'youtube'; copy(yt ? 'TITLE: ' + $('#tTitle').value + '\n\nDESCRIPTION:\n' + $('#tCap').value + '\n\nTAGS: ' + $('#tTags').value : $('#tCap').value, 'Text'); };
    $('#copyCap').onclick = () => copy($('#tCap').value, 'Caption'); $('#copyTitle').onclick = () => copy($('#tTitle').value, 'Title'); $('#copyTags').onclick = () => copy($('#tTags').value, 'Tags');
    $('#addCal').onclick = () => openCalDlg(snapshotItem('draft'));
  }
  async function regen(keepSeed) {
    if (!S.kit) return; const topic = $('#topic').value.trim();
    if (!topic && !S.kit.offer) { setMsg('#copyMsg', 'Tell me what the post is about first (or add what you offer in your brand kit).', 'err'); $('#topic').focus(); return; }
    const F = fmt(), body = { kit: kitBody(), platform: S.platform, format: F.gf, goal: $('#goal').value, topic, cta: $('#cta').value, seed: S.seed, emoji: $('#emoji').checked, frames: +$('#frames').value };
    $('#genBtn').disabled = true; const out = await api('generate', body); $('#genBtn').disabled = false; S.generated = out; S.slides = out.slides || null; S.slideIdx = 0; showText(out);
  }
  function showText(o) {
    if (S.format === 'carousel' && !o.slides) ensureSlides();
    $('#tHead').value = o.headline || ''; $('#tSub').value = o.subline || ''; $('#tCta').value = o.cta || '';
    $('#tCap').value = o.platform === 'youtube' ? (o.description || '') : (o.caption || '');
    if (o.platform === 'youtube') { $('#tTitle').value = o.title || ''; $('#tTags').value = (o.tags || []).join(', '); $('#titleCount').textContent = $('#tTitle').value.length + ' / 100 characters'; }
    const v = o.voiceCheck || {}, used = (v.usedVoice || []).concat((v.useWords || []).filter(x => !(v.usedVoice || []).includes(x)));
    $('#voiceCheck').innerHTML = `<span>Brand voice:</span>` + (v.voiceWords || []).map(w => `<span class="pill ${(v.usedVoice || []).includes(w) ? 'good' : ''}">${esc(w)}</span>`).join('') + (used.length ? `<span>· also used:</span>${(v.useWords || []).map(w => `<span class="pill good">${esc(w)}</span>`).join('')}` : '') + ((v.flagged || []).length ? `<span>· ⚠ words you avoid:</span>${v.flagged.map(w => `<span class="pill bad">${esc(w)}</span>`).join('')}` : `<span class="pill good">no avoid-words found</span>`);
    $('#notes').innerHTML = (o.notes || []).map(n => `<li>${esc(n)}</li>`).join('');
    $('#regenBtn').disabled = false; setMsg('#copyMsg', ''); $('#genMode').textContent = modeLabel(o); renderScore();
    if (S.format === 'carousel') renderSlideUi(); redraw();
  }
  function loadIntoCreate(o) { // o: {platform, format, layout, topic, goal, text, photoId, zoom, pan, wm}
    S.platform = o.platform; S.format = o.format; S.slides = o.text && o.text.slides ? o.text.slides.map(s => Object.assign({}, s)) : null; S._layoutWanted = o.layout;
    $('#topic').value = o.topic || $('#topic').value; if (o.goal) $('#goal').value = o.goal; renderPlatform(); if (o.layout && S.format !== 'carousel') $('#layout').value = o.layout;
    if (o.zoom != null) $('#zoom').value = o.zoom; if (o.panX != null) $('#panX').value = o.panX; if (o.panY != null) $('#panY').value = o.panY;
    if (o.wm) { Object.assign(S.wm, { mode: o.wm.mode || S.wm.mode, pos: o.wm.pos || S.wm.pos, size: o.wm.size != null ? o.wm.size : S.wm.size, opacity: o.wm.opacity != null ? o.wm.opacity : S.wm.opacity }); $('#wmMode').value = S.wm.mode; $('#wmPos').value = S.wm.pos; $('#wmSize').value = S.wm.size; $('#wmOp').value = S.wm.opacity; if (S._wmSync) S._wmSync(); }
    if (o.text) { S.generated = o.text; showText(o.text); } else { S.generated = null; redraw(); }
    if (o.photoId) { S.sel = o.photoId; renderPhotos(); redraw(); }
    showView('create'); window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= IDEAS ================= */
  async function runIdeas() {
    if (!S.kit) return; $('#ideasGo').disabled = true;
    const out = await api('ideas', { kit: kitBody(), pillars: +$('#pillarN').value, seed: S.ideasSeed }); $('#ideasGo').disabled = false; S.ideas = out;
    $('#ideasOut').innerHTML = out.pillars.map(p => `<div class="pillar"><h3>${esc(p.name)}</h3><p class="blurb">${esc(p.blurb)}</p>${p.ideas.map(i => `<div class="idea"><b>${esc(i.title)}</b><div class="meta"><span class="tagp">${esc(PLATFORMS[i.platform].label)} · ${esc(fmtOf(i.platform, i.format).label)}</span>${i.audience ? '<span class="tag-aud">for your audience</span>' : ''}</div><div class="row wrap"><button class="btn gold sm" type="button" data-make="${i.id}">Make this post</button><button class="btn ghost sm" type="button" data-cal="${i.id}">+ Calendar</button></div></div>`).join('')}</div>`).join('');
    $('#ideasGo').textContent = '↻ New ideas';
  }
  const findIdea = id => S.ideas && S.ideas.pillars.flatMap(p => p.ideas).find(i => i.id === id);
  function bindIdeas() {
    $('#ideasGo').onclick = () => { if (S.ideas) S.ideasSeed++; runIdeas(); }; $('#pillarN').onchange = () => runIdeas();
    $('#ideasOut').addEventListener('click', async e => {
      const mk = e.target.closest('[data-make]'), cl = e.target.closest('[data-cal]');
      if (mk) { const i = findIdea(mk.dataset.make); $('#cta').value = ''; S.platform = i.platform; S.format = i.format; S.slides = null; S._layoutWanted = i.layout; $('#topic').value = i.title; $('#goal').value = i.goal; renderPlatform(); showView('create'); await regen(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      if (cl) { const i = findIdea(cl.dataset.cal); let d = addD(todayIso(), 1); while (S.cal.some(x => x.date === d)) d = addD(d, 1); addCalItem({ date: d, platform: i.platform, format: i.format, status: 'idea', headline: i.title, caption: '', snap: { platform: i.platform, format: i.format, layout: i.layout, topic: i.title, goal: i.goal } }); cl.textContent = 'Added ✓'; cl.disabled = true; }
    });
  }

  /* ================= CAMPAIGN ================= */
  const campPlats = () => $$('[name=cPlat]:checked').map(x => x.value);
  async function runCampaign(again) {
    if (!S.kit) return; const idea = $('#cIdea').value.trim();
    if (!idea && !S.kit.offer) { setMsg('#campMsg', 'Add an idea or offer first.', 'err'); $('#campBar').hidden = false; $('#cIdea').focus(); return; }
    if (!campPlats().length) { setMsg('#campMsg', 'Pick at least one platform.', 'err'); $('#campBar').hidden = false; return; }
    if (again) S.campSeed++; $('#campGo').disabled = true; $('#campBar').hidden = false; setMsg('#campMsg', 'Building…');
    const out = await api('campaign', { kit: kitBody(), topic: idea, days: +$('#cDays').value, platforms: campPlats(), startDate: $('#cStart').value || todayIso(), cta: $('#cCta').value, seed: S.campSeed, emoji: $('#emoji').checked, frames: 4 });
    $('#campGo').disabled = false; $('#campAgain').disabled = false; S.camp = out; if (!S.camp.id) S.camp.id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); S.camp.updatedAt = nowIso();
    const rec = { id: S.camp.id, idea: out.idea, days: out.days, startDate: (out.posts[0] && out.posts[0].date) || '', posts: out.posts, updatedAt: S.camp.updatedAt };
    const ix = S.campaigns.findIndex(x => x.id === rec.id); if (ix >= 0) S.campaigns[ix] = rec; else S.campaigns = [rec].concat(S.campaigns).slice(0, 10); saveCampaigns();
    $('#campTitle').textContent = `${out.days}-day campaign: ${out.idea}`; setMsg('#campMsg', ''); renderCamp();
  }
  const postSpec = (p) => ({ platform: p.platform, format: p.format, layout: p.layout, head: p.text.headline, sub: p.text.subline, cta: p.text.cta, zoom: 1, panX: 50, panY: 50, wm: wmSpec(), safe: false });
  const postPhoto = i => S.photos.length ? S.photos[i % S.photos.length].id : null;
  const capOf = p => p.platform === 'youtube' ? p.text.description : p.text.caption;
  async function renderCamp() {
    if (!S.camp) return;
    $('#campOut').innerHTML = S.camp.posts.map((p, i) => `<div class="pc" data-i="${i}"><div class="top"><span><b>Day ${p.day}</b> · ${esc(p.label)}</span><span>${esc(p.date.slice(5))}</span></div>
      <div class="thumb-c"><canvas aria-label="Day ${p.day} design"></canvas></div>
      <div class="muted" style="font-size:12.5px">${esc(PLATFORMS[p.platform].label)} · ${esc(fmtOf(p.platform, p.format).label)}${p.text.slides ? `<span class="badge2">${p.text.slides.length} slides</span>` : ''}</div>
      <div class="hl">${esc(p.text.headline)}</div><textarea rows="5" data-cap="${i}" aria-label="Caption day ${p.day}">${esc(capOf(p))}</textarea><div class="vscore" data-score="${i}" aria-live="polite"></div>
      <div class="row wrap"><button class="btn ghost sm" type="button" data-edit="${i}">Edit in Create</button></div></div>`).join('');
    const cards = $$('#campOut .pc'); for (let i = 0; i < cards.length; i++) { campScore(i); const p = S.camp.posts[i]; const sp = postSpec(p); const spec = p.text.slides ? slideSpec(sp, p.text.slides, 0) : sp; await CVRender.draw(cards[i].querySelector('canvas'), spec, envFor(postPhoto(i))); }
  }
  const refreshCamp = () => { if (S.view === 'campaign' && S.camp) renderCamp(); };
  async function exportCampaign() {
    if (!S.camp) return; setMsg('#campMsg', 'Rendering PNGs…'); $('#campZip').disabled = true; const files = [], rows = [], txt = [`${S.kit.biz || 'Your brand'} · ${S.camp.days}-day campaign: ${S.camp.idea}`, ''];
    for (let i = 0; i < S.camp.posts.length; i++) {
      const p = S.camp.posts[i], base = `day${String(p.day).padStart(2, '0')}-${p.platform}-${p.format}`, sp = postSpec(p), pid = postPhoto(i), names = [];
      if (p.text.slides) { for (let s = 0; s < p.text.slides.length; s++) { const nm = `${base}-slide${String(s + 1).padStart(2, '0')}.png`; files.push({ name: 'images/' + nm, data: await toPng(slideSpec(sp, p.text.slides, s), pid) }); names.push(nm); } }
      else { const nm = base + '.png'; files.push({ name: 'images/' + nm, data: await toPng(sp, pid) }); names.push(nm); }
      const cap = capOf(p), t = p.text;
      rows.push([p.day, p.date, PLATFORMS[p.platform].label, fmtOf(p.platform, p.format).label, p.label, t.headline, t.title || '', cap, (t.hashtags || []).join(' '), (t.tags || []).join(', '), names.join(' | ')]);
      txt.push(`DAY ${p.day} · ${p.date} · ${PLATFORMS[p.platform].label} (${fmtOf(p.platform, p.format).label}) · ${p.label}`, `Image: ${names.join(', ')}`, t.title ? 'Title: ' + t.title : '', cap, t.tags ? 'Tags: ' + t.tags.join(', ') : '', '', '----------', '');
    }
    files.unshift({ name: 'captions.csv', data: toCsv(['day', 'date', 'platform', 'format', 'post_type', 'headline', 'youtube_title', 'caption_or_description', 'hashtags', 'youtube_tags', 'image_files'], rows) }, { name: 'captions.txt', data: txt.filter((x, i) => x !== '' || txt[i - 1] !== '').join('\n') });
    download(CVZip.build(files), `${slug(S.kit.biz)}-${slug(S.camp.idea)}-campaign.zip`); $('#campZip').disabled = false; setMsg('#campMsg', `Exported ${files.length - 2} images + captions.csv + captions.txt`, 'ok');
  }
  function bindCampaign() {
    $('#cStart').value = todayIso(); $('#campGo').onclick = () => runCampaign(false); $('#campAgain').onclick = () => runCampaign(true); $('#campZip').onclick = exportCampaign;
    $('#campOut').addEventListener('input', e => { const i = e.target.dataset.cap; if (i == null) return; const p = S.camp.posts[+i]; if (p.platform === 'youtube') p.text.description = e.target.value; else p.text.caption = e.target.value; clearTimeout(S._cs); S._cs = setTimeout(() => campScore(+i), 150); });
    $('#campOut').addEventListener('click', e => { const b = e.target.closest('[data-edit]'); if (!b) return; const i = +b.dataset.edit, p = S.camp.posts[i]; loadIntoCreate({ platform: p.platform, format: p.format, layout: p.layout, topic: p.topic, goal: p.goal, text: JSON.parse(JSON.stringify(p.text)), photoId: postPhoto(i) }); });
    $('#campSked').onclick = () => openSked();
  }

  /* ================= CALENDAR ================= */
  const loadCal = () => { try { S.cal = JSON.parse(localStorage.getItem('cvibe-cal') || '[]'); } catch (e) { S.cal = []; } };
  const saveCal = () => { try { localStorage.setItem('cvibe-cal', JSON.stringify(S.cal)); saveMeta(); } catch (e) { /* ignore */ } $('#calCount').textContent = S.cal.length ? S.cal.length : ''; noteChange(); };
  function addCalItem(it) { it.id = it.id && !S.cal.some(x => x.id === it.id) ? it.id : 'i' + Date.now() + Math.random().toString(36).slice(2, 6); it.time = it.time || ''; it.updatedAt = nowIso(); S.cal.push(it); saveCal(); if (S.view === 'calendar') renderCal(); return it; }
  function snapshotItem(status) {
    const t = { headline: $('#tHead').value, subline: $('#tSub').value, cta: $('#tCta').value, platform: S.platform, format: fmt().gf, hashtags: S.generated && S.generated.hashtags, slides: S.slides, title: $('#tTitle').value, tags: splitList($('#tTags').value), caption: S.platform === 'youtube' ? undefined : $('#tCap').value, description: S.platform === 'youtube' ? $('#tCap').value : undefined, notes: [], voiceCheck: S.generated && S.generated.voiceCheck };
    let d = addD(todayIso(), 1); while (S.cal.some(x => x.date === d)) d = addD(d, 1);
    return { date: d, platform: S.platform, format: S.format, status, headline: S.platform === 'youtube' ? ($('#tTitle').value || $('#tHead').value) : $('#tHead').value, title: $('#tTitle').value, caption: $('#tCap').value, snap: { platform: S.platform, format: S.format, layout: $('#layout').value, topic: $('#topic').value, goal: $('#goal').value, text: t, photoId: S.sel, zoom: +$('#zoom').value, panX: +$('#panX').value, panY: +$('#panY').value, wm: wmSpec() }, _new: true };
  }
  function weekStart(d) { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - x.getDay()); return x; }
  function specFromSnap(sn) {
    if (!sn) return null;
    const tx = sn.text || {};
    const base = { platform: sn.platform, format: sn.format, layout: sn.layout || 'overlay', head: tx.headline || '', sub: tx.subline || '', cta: tx.cta || '', zoom: sn.zoom != null ? sn.zoom : 1, panX: sn.panX != null ? sn.panX : 50, panY: sn.panY != null ? sn.panY : 50, wm: sn.wm || wmSpec(), safe: false };
    if (sn.format === 'carousel' && tx.slides) return slideSpec(base, tx.slides, 0);
    return base;
  }
  async function previewItem(it) {
    const wrap = $('#dPrevWrap'), note = $('#dPhotoNote');
    if (!it || !it.snap) { wrap.hidden = true; return; }
    wrap.hidden = false;
    const missing = !!(it.snap.photoId && !photoOf(it.snap.photoId));
    note.textContent = missing ? "The original photo isn't on this device. Add it in Photos to redraw the design exactly." : '';
    note.className = 'msg' + (missing ? ' err' : '');
    await CVRender.draw($('#dPrev'), specFromSnap(it.snap), envFor(it.snap.photoId));
  }
  function renderCal() {
    const cur = S.calCursor, monthMode = S.calMode === 'month'; let start, n;
    if (monthMode) { const f = new Date(cur.getFullYear(), cur.getMonth(), 1, 12); start = weekStart(f); const last = new Date(cur.getFullYear(), cur.getMonth() + 1, 0, 12); n = Math.ceil(((weekStart(last) - start) / 864e5 + 7) / 7) * 7; $('#calTitle').textContent = cur.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); }
    else { start = weekStart(cur); n = 7; const e = new Date(start); e.setDate(e.getDate() + 6); $('#calTitle').textContent = start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ' – ' + e.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
    $('#calGrid').className = 'cal' + (monthMode ? '' : ' week'); $('#calMonth').setAttribute('aria-pressed', monthMode); $('#calWeek').setAttribute('aria-pressed', !monthMode);
    let h = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="dow">${d}</div>`).join(''); const td = todayIso();
    for (let i = 0; i < n; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i); const ds = iso(d), items = S.cal.filter(x => x.date === ds).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      h += `<div class="day${monthMode && d.getMonth() !== cur.getMonth() ? ' out' : ''}${ds === td ? ' today' : ''}" data-date="${ds}"><div class="dn"><span>${d.getDate()}</span><button class="plus" type="button" data-add="${ds}" aria-label="Add item on ${ds}">＋</button></div>${items.map(it => `<button type="button" class="citem p-${it.platform} st-${it.status}" draggable="true" data-id="${it.id}" title="${esc(it.headline)}"><small>${esc(PLATFORMS[it.platform].label)}${it.time ? ' · ' + it.time : ''} · ${esc(it.status)}</small><span class="t">${esc(it.headline || '(untitled)')}</span></button>`).join('')}</div>`;
    }
    $('#calGrid').innerHTML = h;
    renderDue();
  }
  function renderDue() {
    const el = $('#duePanel'); if (!el) return;
    const today = todayIso(), due = CVRemind.dueToday(S.cal, today), late = CVRemind.overdue(S.cal, today);
    if (!due.length && !late.length) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    const perm = typeof Notification === 'undefined' ? 'denied' : Notification.permission;
    const row = it => `<button type="button" class="ditem p-${it.platform}" data-id="${it.id}"><span class="when">${esc(it.date === today ? (it.time || 'Today') : it.date + (it.time ? ' · ' + it.time : ''))}</span><span><b>${esc(it.headline || '(untitled)')}</b><small>${esc((PLATFORMS[it.platform] || {}).label || '')} · ${esc(it.status || '')}</small></span></button>`;
    const remind = perm === 'granted' ? '<span class="hint">Reminders on · we\'ll nudge you when this tab is open.</span>'
      : perm === 'denied' ? '<span class="hint">Browser reminders are blocked for this site. You can still export a .ics file to Google, Apple or Outlook.</span>'
      : '<button type="button" class="btn gold sm" id="remindBtn">Enable posting reminders</button><span class="hint">We\'ll remind you here when this tab is open. Export .ics for reminders in your calendar app.</span>';
    el.innerHTML = `<div class="row wrap between"><h3>Due today${due.length ? ' · ' + due.length : ''}</h3></div>` +
      (due.length ? `<div class="due-list">${due.map(row).join('')}</div>` : '<p class="hint">Nothing due today. Overdue posts are listed below.</p>') +
      (late.length ? `<div class="overdue-lab">Still to post</div><div class="due-list">${late.map(row).join('')}</div>` : '') +
      `<div class="dactions">${remind}</div>`;
  }
  function openCalDlg(it) {
    S.calEdit = it; $('#dPlat').innerHTML = Object.entries(PLATFORMS).map(([k, p]) => `<option value="${k}" ${k === it.platform ? 'selected' : ''}>${p.label}</option>`).join('');
    $('#dDate').value = it.date; $('#dTime').value = it.time || ''; $('#dStatus').value = it.status || 'draft'; $('#dHead').value = it.headline || ''; $('#dCap').value = it.caption || ''; calScore();
    $('#dDel').hidden = !!it._new; $('#dOpen').hidden = !it.snap; $('#dIcs').hidden = !!it._new; $('#calDlgTitle').textContent = it._new ? 'Add to calendar' : 'Calendar item'; $('#calDlg').showModal();
    previewItem(it);
  }
  function calScore() {
    const el = $('#dScore'); if (!el) return; const t = $('#dCap').value.trim(); if (!S.kit || !S.kit.voice || t.split(/\s+/).length < 8) { el.className = 'vscore sm'; el.innerHTML = ''; return; }
    const r = CVVoice.score(t, S.kit.voice, scoreOpts()), m = scoreMarkup(r, 3); el.className = 'vscore sm ' + m.cls; el.innerHTML = m.html;
  }
  function downloadIcs(items, name) {
    const body = CVIcs.calendar(items, { name: ((S.kit && S.kit.biz) ? S.kit.biz + ' · ' : '') + 'Your Content Vibe' });
    download(new Blob([body], { type: 'text/calendar' }), name);
  }
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function renderPrefRows(el) {
    if (!el) return;
    const prefs = CVSched.normalizePrefs(S.prefs);
    el.innerHTML = CVSched.PLATS.map(k => {
      const p = prefs[k];
      const days = DOW.map((n, i) => `<label><input type="checkbox" data-plat="${k}" data-dow="${i}" ${p.days.indexOf(i) >= 0 ? 'checked' : ''}> ${n}</label>`).join('');
      return `<div class="pref-row"><b>${PLATFORMS[k].label}</b><div class="dows">${days}</div><input type="time" data-time="${k}" value="${p.time}" aria-label="${PLATFORMS[k].label} time"></div>`;
    }).join('');
  }
  function onPrefChange(e, other) {
    const d = e.target.dataset;
    if (d.dow != null) {
      const days = new Set((S.prefs[d.plat] || { days: [] }).days);
      if (e.target.checked) days.add(+d.dow); else days.delete(+d.dow);
      S.prefs[d.plat] = S.prefs[d.plat] || { days: [], time: '12:00' }; S.prefs[d.plat].days = [...days].sort(); savePrefs();
    }
    if (d.time) { S.prefs[d.time] = S.prefs[d.time] || { days: [], time: '12:00' }; S.prefs[d.time].time = e.target.value || S.prefs[d.time].time; savePrefs(); }
    if (other) renderPrefRows(other);
    if ($('#skedDlg').open) renderSkedPrev();
  }
  function campId(c) { if (!c.id) c.id = 'c' + Date.now().toString(36); return c.id; }
  function planCamp() {
    const c = S.camp, keepId = campId(c);
    const existing = ($('#skedReplaceCb') && $('#skedReplaceCb').checked) ? S.cal.filter(x => x.campaignId !== keepId) : S.cal;
    return CVSched.plan(c.posts, { startDate: ($('#skedStart') && $('#skedStart').value) || todayIso(), prefs: S.prefs, existing, photoIds: S.photos.map(p => p.id), wm: wmSpec(), campaignId: keepId });
  }
  function renderSkedPrev() {
    const plan = planCamp();
    $('#skedPrev').innerHTML = plan.map(p => `<div class="rowp"><span>${esc(DOW[CVSched.weekday(p.date)])} ${esc(p.date.slice(5))}${p.time ? ' · ' + p.time : ''}</span><span><b>Day ${p.day}</b> · ${esc(p.headline)}</span><span class="muted">${esc(PLATFORMS[p.platform].label)}</span></div>`).join('');
    $('#skedGo').textContent = 'Add ' + plan.length + ' post' + (plan.length === 1 ? '' : 's') + ' to calendar';
  }
  function openSked() {
    if (!S.camp) return;
    $('#skedStart').value = $('#cStart').value || todayIso();
    renderPrefRows($('#skedPrefs'));
    const existing = S.cal.filter(x => x.campaignId && x.campaignId === campId(S.camp));
    $('#skedReplace').hidden = !existing.length; $('#skedRepLab').hidden = !existing.length;
    $('#skedReplace').textContent = existing.length ? ('This campaign already has ' + existing.length + ' posts on your calendar.') : '';
    $('#skedReplaceCb').checked = !!existing.length;
    setMsg('#skedMsg', ''); renderSkedPrev(); $('#skedDlg').showModal();
  }
  function applySked() {
    const c = S.camp, id = campId(c);
    if ($('#skedReplaceCb').checked) {
      S.cal.filter(x => x.campaignId === id).forEach(it => { S.tombstones[it.id] = nowIso(); });
      S.cal = S.cal.filter(x => x.campaignId !== id); saveCal();
    }
    const plan = planCamp();
    plan.forEach(it => addCalItem(it));
    $('#skedDlg').close();
    setMsg('#campMsg', 'Scheduled ' + plan.length + ' posts on your calendar', 'ok');
    showView('calendar');
  }
  function bindCal() {
    $('#dCap').addEventListener('input', () => { clearTimeout(S._cc); S._cc = setTimeout(calScore, 150); });
    loadCal(); saveCal();
    $('#calPrev').onclick = () => { const c = S.calCursor; S.calMode === 'month' ? c.setMonth(c.getMonth() - 1, 1) : c.setDate(c.getDate() - 7); renderCal(); };
    $('#calNext').onclick = () => { const c = S.calCursor; S.calMode === 'month' ? c.setMonth(c.getMonth() + 1, 1) : c.setDate(c.getDate() + 7); renderCal(); };
    $('#calToday').onclick = () => { S.calCursor = new Date(); renderCal(); };
    $('#calMonth').onclick = () => { S.calMode = 'month'; renderCal(); }; $('#calWeek').onclick = () => { S.calMode = 'week'; renderCal(); };
    $('#calAdd').onclick = () => openCalDlg({ date: todayIso(), platform: 'instagram', format: 'feed-1x1', status: 'idea', headline: '', caption: '', _new: true });
    $('#calCsv').onclick = () => {
      const rows = S.cal.slice().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).map(i => [i.date, i.time || '', PLATFORMS[i.platform].label, fmtOf(i.platform, i.format).label, i.status, i.headline, i.title || '', i.caption || '']);
      download(new Blob([toCsv(['date', 'time', 'platform', 'format', 'status', 'headline', 'youtube_title', 'caption'], rows)], { type: 'text/csv' }), `${slug(S.kit.biz)}-content-calendar.csv`);
    };
    $('#calIcs').onclick = () => { if (!S.cal.length) return; downloadIcs(S.cal.slice().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))), slug(S.kit.biz) + '-content-calendar.ics'); };
    $('#calGrid').addEventListener('click', e => { const a = e.target.closest('[data-add]'); if (a) return openCalDlg({ date: a.dataset.add, platform: 'instagram', format: 'feed-1x1', status: 'idea', headline: '', caption: '', _new: true }); const c = e.target.closest('.citem'); if (c) openCalDlg(S.cal.find(x => x.id === c.dataset.id)); });
    $('#calGrid').addEventListener('dragstart', e => { const c = e.target.closest('.citem'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.id); e.dataTransfer.effectAllowed = 'move'; } });
    $('#calGrid').addEventListener('dragover', e => { const d = e.target.closest('.day'); if (d) { e.preventDefault(); $$('.day.over').forEach(x => x.classList.remove('over')); d.classList.add('over'); } });
    $('#calGrid').addEventListener('drop', e => { const d = e.target.closest('.day'); if (!d) return; e.preventDefault(); const it = S.cal.find(x => x.id === e.dataTransfer.getData('text/plain')); if (it) { it.date = d.dataset.date; it.updatedAt = nowIso(); saveCal(); } renderCal(); });
    $('#dSave').onclick = e => {
      e.preventDefault(); const it = S.calEdit; if (!$('#dDate').value) return; it.date = $('#dDate').value; it.time = $('#dTime').value; it.platform = $('#dPlat').value; it.status = $('#dStatus').value; it.headline = $('#dHead').value; it.caption = $('#dCap').value; it.updatedAt = nowIso();
      if (it._new) { delete it._new; if (it.snap) { it.snap.platform = it.platform; } addCalItem(it); } else saveCal(); $('#calDlg').close(); if (S.view === 'calendar') renderCal();
    };
    $('#dDel').onclick = () => { if (S.calEdit && S.calEdit.id) S.tombstones[S.calEdit.id] = nowIso(); S.cal = S.cal.filter(x => x.id !== S.calEdit.id); saveCal(); $('#calDlg').close(); renderCal(); };
    $('#dOpen').onclick = () => { const it = S.calEdit, sn = it.snap; $('#calDlg').close(); if (!sn) return; loadIntoCreate(Object.assign({}, sn, { platform: sn.platform || it.platform, format: sn.format || it.format })); };
    $('#dIcs').onclick = e => { e.preventDefault(); if (S.calEdit && S.calEdit.date) downloadIcs([S.calEdit], slug((S.calEdit.headline || 'post')) + '.ics'); };
    $('#duePanel').addEventListener('click', e => {
      const b = e.target.closest('#remindBtn'); if (b) { requestReminders(); return; }
      const it = e.target.closest('[data-id]'); if (it) openCalDlg(S.cal.find(x => x.id === it.dataset.id));
    });
    $('#prefRows').addEventListener('change', e => onPrefChange(e, $('#skedPrefs')));
    $('#skedPrefs').addEventListener('change', e => onPrefChange(e, $('#prefRows')));
    $('#skedStart').addEventListener('change', renderSkedPrev);
    $('#skedReplaceCb').addEventListener('change', renderSkedPrev);
    $('#skedGo').onclick = applySked;
  }

  /* ================= reminders ================= */
  function fireNotices(notices) {
    if (!notices.length || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    notices.forEach(n => { try { new Notification(n.title, { body: n.body || '', tag: 'cvibe-' + (n.id || n.kind) }); } catch (e) { /* ignore */ } });
  }
  function remindTick() {
    const r = CVRemind.tick(S.cal, new Date(), S.remind);
    S.remind = r.already;
    try { localStorage.setItem('cvibe-remind', JSON.stringify(S.remind)); } catch (e) { /* ignore */ }
    fireNotices(r.notices);
    if (S.view === 'calendar') renderDue();
    return r;
  }
  async function requestReminders() {
    if (typeof Notification === 'undefined') return;
    try { await Notification.requestPermission(); } catch (e) { /* ignore */ }
    renderDue(); remindTick();
  }

  /* ================= photos from IndexedDB ================= */
  async function restorePhotos() {
    if (!window.CVPhotos) return;
    try {
      const rows = await CVPhotos.loadAll();
      for (const r of rows) {
        if (!r.blob || S.photos.some(p => p.id === r.id)) continue;
        const url = URL.createObjectURL(r.blob), img = new Image();
        await new Promise(ok => { img.onload = ok; img.onerror = ok; img.src = url; });
        S.photos.push({ id: r.id, name: r.name, img, url, type: r.type });
      }
      if (S.photos.length && !S.sel) S.sel = S.photos[0].id;
      renderPhotos();
    } catch (e) { /* ignore */ }
  }

  /* ================= sync ================= */
  function snapshotState() { return null; }
  function applyState(st) { /* static preview: no remote snapshot */ }
  function renderSyncInd() {
    const btn = $('#syncBtn'), lbl = $('#syncLbl'); if (!btn) return;
    btn.className = 'sync-ind off';
    if (lbl) lbl.textContent = 'On this device';
    btn.title = 'Account sync is coming soon. Your kit, photos and calendar stay on this device.';
  }
  function initSync() { renderSyncInd(); /* no server, no sign-in */ }

  /* ================= boot ================= */
  async function boot() {
    try { S.archetypes = await (await fetch('data/archetypes.json')).json(); S.fontList = await (await fetch('data/fonts.json')).json(); CVRender.setFontList(S.fontList); } catch (e) { setMsg('#kitMsg', 'Could not load built-in data. Check your connection and refresh.', 'err'); }
    bindKit(); bindPhotos(); bindWm(); bindCreate(); bindIdeas(); bindCampaign(); bindCal();
    $('#viewTabs').onclick = e => { const b = e.target.closest('[data-view]'); if (b) showView(b.dataset.view); };
    try { const w = JSON.parse(localStorage.getItem('cvibe-wm') || 'null'); if (w && !new URLSearchParams(location.search).has('fresh')) { Object.assign(S.wm, w); $('#wmMode').value = w.mode; $('#wmPos').value = w.pos; $('#wmSize').value = w.size; $('#wmOp').value = w.opacity; if (w.logoUrl) await S._loadLogo(w.logoUrl); } } catch (e) { /* ignore */ }
    renderPlatform(); renderPhotos(); S._applying = true; S._wmSync(); S._applying = false;
    let saved = null; try { saved = JSON.parse(localStorage.getItem('cvibe-kit') || 'null'); } catch (e) { /* ignore */ }
    if (new URLSearchParams(location.search).has('fresh')) {
      saved = null; S.cal = []; S.campaigns = []; S.tombstones = {}; S.kitAt = ''; S.prefsAt = ''; S.settingsAt = ''; S.prefs = CVSched.normalizePrefs(); S.remind = { daily: null, items: {} };
      try { ['cvibe-kit', 'cvibe-cal', 'cvibe-campaigns', 'cvibe-prefs', 'cvibe-meta', 'cvibe-remind', 'cvibe-sync', 'cvibe-setup'].forEach(k => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
      if (window.CVPhotos) await CVPhotos.clear().catch(() => {});
      S.photos.forEach(p => URL.revokeObjectURL(p.url)); S.photos = []; S.sel = null;
      saveCal(); saveCampaigns(); savePrefs();
    } else {
      await restorePhotos();
      try { S.campaigns = JSON.parse(localStorage.getItem('cvibe-campaigns') || '[]'); } catch (e) { S.campaigns = []; }
      try { const pr = JSON.parse(localStorage.getItem('cvibe-prefs') || 'null'); if (pr) S.prefs = CVSched.normalizePrefs(pr); } catch (e) { /* ignore */ }
      try { const meta = JSON.parse(localStorage.getItem('cvibe-meta') || 'null'); if (meta) { S.kitAt = meta.kitAt || ''; S.prefsAt = meta.prefsAt || ''; S.settingsAt = meta.settingsAt || ''; S.tombstones = meta.tombstones || {}; } } catch (e) { /* ignore */ }
      try { const rm = JSON.parse(localStorage.getItem('cvibe-remind') || 'null'); if (rm) S.remind = rm; } catch (e) { /* ignore */ }
    }
    S.kit = normalizeKit(saved && saved.colors ? saved : blankKit()); if (!saved) S.kit.source = 'starter'; renderKit();
    $('#kitStatus').classList.toggle('ok', !!saved); if (!saved) $('#kitStatus').textContent = 'Starter · import yours';
    const got = handleHash(); const q = new URLSearchParams(location.search);
    if (!setupDone() && !q.has('nosetup') && (!saved || got)) openSetup(); else setupRefresh();
    S.serverMode = 'browser';
    $('#genMode').textContent = modeLabel(); renderPrefRows($('#prefRows')); initSync(); redraw(); remindTick(); setInterval(remindTick, 30000);
    window.__cv = { S, parseKit, applyImportResult, importText, handleHash, trainVoice, renderScore, openSetup, openFinder, applyFinder, loadFinderSample, setKit, regen, showView, loadIntoCreate, runCampaign, renderCal, slideSpec, specFromSnap, snapshotState, applyState, planCamp, remindTick, openSked, downloadIcs };
  }
  boot();
})();

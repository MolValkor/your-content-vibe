/* Your Content Vibe — post renderer (spec -> canvas). Used by Create, Campaign and exports.
 * spec: { platform, format, layout, head, sub, cta, zoom, panX, panY, wm, safe, slide }
 * env:  { kit, photo (Image|null), logo (Image|null) } */
(function (root) {
  'use strict';
  const PLATFORMS = {
    instagram: { label: 'Instagram', formats: [
      { id: 'feed-1x1', label: 'Feed 1:1', w: 1080, h: 1080, gf: 'feed', layout: 'overlay' },
      { id: 'feed-4x5', label: 'Feed 4:5', w: 1080, h: 1350, gf: 'feed', layout: 'overlay' },
      { id: 'carousel', label: 'Carousel 4:5', w: 1080, h: 1350, gf: 'carousel', layout: 'carousel' },
      { id: 'story', label: 'Story / Reel 9:16', w: 1080, h: 1920, gf: 'story', layout: 'overlay' }] },
    tiktok: { label: 'TikTok', formats: [{ id: 'video', label: 'Video cover 9:16', w: 1080, h: 1920, gf: '', layout: 'cover' }] },
    youtube: { label: 'YouTube', formats: [
      { id: 'thumbnail', label: 'Thumbnail 16:9', w: 1280, h: 720, gf: 'thumbnail', layout: 'bold' },
      { id: 'shorts', label: 'Shorts 9:16', w: 1080, h: 1920, gf: 'shorts', layout: 'overlay' }] },
    facebook: { label: 'Facebook', formats: [
      { id: 'post', label: 'Post 1.91:1', w: 1200, h: 630, gf: 'post', layout: 'frame' },
      { id: 'square', label: 'Square 1:1', w: 1080, h: 1080, gf: 'post', layout: 'frame' }] }
  };
  const LAYOUTS = [['overlay', 'Photo with text overlay'], ['panel', 'Photo + color panel'], ['frame', 'Framed photo'], ['center', 'Centered statement'], ['quote', 'Quote card'], ['bold', 'Bold text (thumbnail style)'], ['cover', 'TikTok cover sticker'], ['carousel', 'Carousel slides']];
  const fmtOf = (platform, format) => { const P = PLATFORMS[platform] || PLATFORMS.instagram; return P.formats.find(f => f.id === format) || P.formats[0]; };

  /* ---- colour helpers ---- */
  const hex6 = h => { h = String(h || '').trim(); if (/^#[0-9a-f]{3}$/i.test(h)) h = '#' + h.slice(1).split('').map(c => c + c).join(''); return /^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : null; };
  const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const bestText = (bg, cands) => cands.map(c => [c, contrast(bg, c)]).sort((a, b) => b[1] - a[1])[0][0];
  function roles(k) {
    const cs = k.colors.filter(c => hex6(c.hex)); const by = r => (cs.find(c => c.role === r) || {}).hex;
    const sorted = cs.map(c => c.hex).sort((a, b) => lum(a) - lum(b));
    const deep = by('deep') || sorted[0] || '#1c1c1c', light = by('light') || sorted[sorted.length - 1] || '#f5f0e8';
    const mids = cs.map(c => c.hex).filter(h => h !== deep && h !== light);
    const main = by('main') || mids[0] || deep, accent = by('accent') || mids.find(h => h !== main) || light, support = by('support') || mids.find(h => h !== main && h !== accent) || main;
    return { main, accent, support, deep, light };
  }

  /* ---- fonts ---- */
  let fontList = []; const ready = new Set();
  const setFontList = l => { fontList = l; };
  const weightsFor = fam => { const f = fontList.find(x => x.family === fam); return f ? f.weights : [400, 700]; };
  const nearestWeight = (fam, w) => weightsFor(fam).reduce((a, b) => Math.abs(b - w) < Math.abs(a - w) ? b : a, weightsFor(fam)[0]);
  function loadFont(fam, w) {
    const key = fam + '@' + w; if (ready.has(key)) return Promise.resolve();
    const id = 'gf-' + fam.replace(/\W/g, '');
    if (!document.getElementById(id)) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.id = id; const known = fontList.find(x => x.family === fam);
      l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(fam).replace(/%20/g, '+') + (known ? ':wght@' + known.weights.join(';') : '') + '&display=swap'; document.head.appendChild(l);
    }
    const p = document.fonts.load(`${w} 40px "${fam}"`).catch(() => { });
    return Promise.race([p, new Promise(r => setTimeout(r, 4500))]).then(() => ready.add(key));
  }
  const ensureFonts = kit => Promise.all(['headline', 'body', 'accent'].map(r => loadFont(kit.fonts[r].family, kit.fonts[r].weight)).concat([loadFont(kit.fonts.headline.family, nearestWeight(kit.fonts.headline.family, Math.max(kit.fonts.headline.weight, 700))), loadFont(kit.fonts.headline.family, nearestWeight(kit.fonts.headline.family, 900))]));

  /* ---- drawing helpers ---- */
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function cover(c, img, x, y, w, h, sp) {
    const z = +sp.zoom || 1, px = (sp.panX == null ? 50 : sp.panX) / 100, py = (sp.panY == null ? 50 : sp.panY) / 100;
    const s = Math.max(w / img.width, h / img.height) * z, dw = img.width * s, dh = img.height * s;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(img, x + (w - dw) * px, y + (h - dh) * py, dw, dh); c.restore();
  }
  function wrap(c, text, maxW) { const out = []; let line = ''; for (const w of String(text).split(/\s+/).filter(Boolean)) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width <= maxW || !line) line = t; else { out.push(line); line = w; } } if (line) out.push(line); return out; }
  function fitText(c, text, fontFn, maxW, maxH, start, min, maxLines, lh) {
    for (let s = start; s >= min; s -= 2) { c.font = fontFn(s); const lines = wrap(c, text, maxW); if (lines.length <= maxLines && lines.length * s * lh <= maxH && lines.every(l => c.measureText(l).width <= maxW + 1)) return { lines, size: s }; }
    c.font = fontFn(min); return { lines: wrap(c, text, maxW).slice(0, maxLines), size: min };
  }
  function fallbackBg(c, w, h, R) {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, R.main); g.addColorStop(1, R.support); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalAlpha = .12; c.fillStyle = R.light; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w * (.15 + i * .17), h * (i % 2 ? .3 : .7), Math.min(w, h) * .22, 0, 7); c.fill(); } c.globalAlpha = 1;
  }

  async function draw(canvas, spec, env) {
    const kit = env.kit, F = fmtOf(spec.platform, spec.format), w = F.w, h = F.h, R = roles(kit), vertical = h / w > 1.3, wide = w / h > 1.5, u = Math.min(w, h) / 1080;
    const isThumb = spec.platform === 'youtube' && F.id === 'thumbnail';
    await ensureFonts(kit);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.textAlign = 'left'; c.textBaseline = 'top'; if ('letterSpacing' in c) c.letterSpacing = '0px';
    const photo = env.photo || null, sp = spec;
    const head = (spec.head || '').trim() || 'Your headline here', sub = (spec.sub || '').trim(), cta = (spec.cta || '').trim(), biz = kit.biz || 'Your brand';
    const layout = F.id === 'carousel' ? 'carousel' : (spec.layout === 'carousel' ? 'overlay' : spec.layout || 'overlay');
    const hwBase = kit.fonts.headline.weight;
    const hw = isThumb || layout === 'bold' ? nearestWeight(kit.fonts.headline.family, Math.max(hwBase, layout === 'bold' ? 800 : 700)) : hwBase;
    const headFont = s => `${hw} ${s}px "${kit.fonts.headline.family}", Georgia, serif`;
    const fontCss = (r, s, wt) => `${wt || kit.fonts[r].weight} ${s}px "${kit.fonts[r].family}", ${r === 'body' ? 'system-ui, sans-serif' : 'Georgia, serif'}`;
    const accFont = s => fontCss('accent', s);
    const safeT = vertical ? h * .13 : h * .05, safeB = vertical ? h * .24 : h * .05, pad = Math.round(w * (wide ? .05 : .075));
    const startHead = isThumb ? h * .24 : (vertical ? 150 : 108) * u, vs = vertical ? 1.3 : 1;

    const pill = (text, x, y, size, bg, fg, align) => {
      c.font = fontCss('body', size, 600); const tw = c.measureText(text).width, pw = tw + size * 2.2, ph = size * 2.3, px = align === 'center' ? x - pw / 2 : x;
      c.fillStyle = bg; rr(c, px, y, pw, ph, ph / 2); c.fill(); c.fillStyle = fg; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(text, px + size * 1.1, y + ph / 2 + size * .04); c.textBaseline = 'top'; return { w: pw, h: ph };
    };
    const brandTag = (text, x, y, size, color, align, chip) => {
      c.font = fontCss('body', size, 500); c.textBaseline = 'top'; c.textAlign = align || 'left'; if ('letterSpacing' in c) c.letterSpacing = (size * .22) + 'px';
      if (chip) { const tw = c.measureText(String(text).toUpperCase()).width, bx = align === 'center' ? x - tw / 2 : x; c.fillStyle = chip; rr(c, bx - size * .8, y - size * .5, tw + size * 1.6, size * 2, size); c.fill(); }
      c.fillStyle = color; c.fillText(String(text).toUpperCase(), x, y); if ('letterSpacing' in c) c.letterSpacing = '0px'; c.textAlign = 'left';
    };
    const photoOrFallback = (x, y, pw, ph) => { if (photo) cover(c, photo, x, y, pw, ph, sp); else { c.save(); c.beginPath(); c.rect(x, y, pw, ph); c.clip(); fallbackBg(c, w, h, R); c.restore(); } };

    // headline + sub + cta block in a box
    function textBlock(box, anchor, hc, sc, ctaBg, ctaFg, align, opts) {
      opts = opts || {}; const ta = align || 'left', ax = ta === 'center' ? box.x + box.w / 2 : box.x, H = opts.upper ? head.toUpperCase() : head;
      const subSize = Math.round((isThumb ? 44 : 40) * u * (isThumb ? 1.3 : vs)), ctaSize = Math.round(30 * u * (isThumb ? 1.3 : vs));
      const ctaH = cta ? ctaSize * 2.3 + 30 * u : 0, subH = sub ? subSize * 1.5 + 12 * u : 0, barH = opts.noBar || isThumb ? 0 : 22 * u;
      const t = fitText(c, H, headFont, box.w, Math.max(box.h - ctaH - subH - barH, 120 * u), opts.start || startHead, 40 * u, isThumb ? 3 : (vertical ? 6 : 4), 1.08);
      const hH = t.lines.length * t.size * 1.08, total = barH + hH + subH + ctaH;
      let y = anchor === 'bottom' ? box.y + box.h - total : anchor === 'middle' ? box.y + (box.h - total) / 2 : box.y;
      if (barH) { c.fillStyle = sc; c.fillRect(ta === 'center' ? ax - 40 * u : ax, y, 80 * u, 6 * u); }
      y += barH; c.textBaseline = 'top'; c.textAlign = ta; c.font = headFont(t.size);
      c.save(); if (hc !== R.deep && !opts.noShadow) { c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 18 * u; c.shadowOffsetY = 3 * u; }
      c.fillStyle = hc; for (const ln of t.lines) { if (opts.stroke) { c.lineJoin = 'round'; c.lineWidth = opts.stroke; c.strokeStyle = opts.strokeColor; c.strokeText(ln, ax, y); } c.fillText(ln, ax, y); y += t.size * 1.08; } c.restore();
      if (sub) { y += 10 * u; c.font = accFont(subSize); c.fillStyle = sc; const sl = fitText(c, sub, accFont, box.w, subSize * 1.6, subSize, 22 * u, 1, 1.3); c.font = accFont(sl.size); c.fillText(sl.lines[0] || sub, ax, y); y += subSize * 1.5; }
      if (cta) { y += 22 * u; pill(cta, ax, y, ctaSize, ctaBg, ctaFg, ta === 'center' ? 'center' : 'left'); }
      c.textAlign = 'left'; return { y, t };
    }
    const L = {};
    L.overlay = () => {
      photo ? cover(c, photo, 0, 0, w, h, sp) : fallbackBg(c, w, h, R);
      let g; if (wide) { g = c.createLinearGradient(0, 0, w * .75, 0); g.addColorStop(0, rgba(R.deep, .9)); g.addColorStop(.6, rgba(R.deep, .55)); g.addColorStop(1, rgba(R.deep, 0)); }
      else { g = c.createLinearGradient(0, h * (vertical ? .38 : .3), 0, h); g.addColorStop(0, rgba(R.deep, 0)); g.addColorStop(.62, rgba(R.deep, .78)); g.addColorStop(1, rgba(R.deep, .94)); }
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const light = bestText(R.deep, [R.light, '#ffffff']);
      brandTag(biz, pad, safeT * (vertical ? .72 : 1) + (vertical ? 0 : 6 * u), 24 * u, light);
      const box = wide ? { x: pad, y: safeT + 40 * u, w: w * .56, h: h - safeT * 2 - 40 * u } : { x: pad, y: h * (vertical ? .42 : .45), w: w - pad * 2, h: h - safeB - h * (vertical ? .42 : .45) };
      textBlock(box, wide ? 'middle' : 'bottom', light, R.accent, R.accent, bestText(R.accent, [R.deep, '#ffffff', '#000000']));
    };
    L.panel = () => {
      c.fillStyle = R.main; c.fillRect(0, 0, w, h);
      const pf = bestText(R.main, [R.light, R.deep, '#ffffff']), accOn = contrast(R.main, R.accent) >= 3 ? R.accent : pf; let box;
      if (wide) { const pw = w * .5; if (photo) cover(c, photo, pw, 0, w - pw, h, sp); else { c.save(); c.beginPath(); c.rect(pw, 0, w - pw, h); c.clip(); fallbackBg(c, w, h, R); c.restore(); } c.fillStyle = R.accent; c.fillRect(pw - 6 * u, 0, 6 * u, h); box = { x: pad, y: safeT + 30 * u, w: pw - pad * 2, h: h - safeT * 2 - 30 * u }; }
      else { const ph = h * (vertical ? .5 : .52); photoOrFallback(0, 0, w, ph); c.fillStyle = R.accent; c.fillRect(0, ph - 6 * u, w, 6 * u); box = { x: pad, y: ph + 34 * u, w: w - pad * 2, h: h - ph - 34 * u - safeB * (vertical ? .9 : 1) }; }
      brandTag(biz, pad, wide ? pad * .6 : (vertical ? safeT * .72 : pad * .6), 24 * u, wide ? pf : bestText(R.deep, [R.light, '#fff']), 'left', wide ? null : rgba(R.deep, .6));
      textBlock(box, 'middle', pf, accOn, R.accent, bestText(R.accent, [R.deep, '#ffffff', '#000000']));
    };
    L.frame = () => {
      c.fillStyle = R.light; c.fillRect(0, 0, w, h);
      const tf = bestText(R.light, [R.deep, R.main]), hd = contrast(R.light, R.main) >= 4.5 ? R.main : R.deep, ac = contrast(R.light, R.accent) >= 3 ? R.accent : R.support;
      let box; const m = Math.round(w * (wide ? .04 : .06));
      if (wide) { const pw = w * .5; c.fillStyle = R.main; rr(c, m + 12 * u, m + 12 * u, pw - m, h - m * 2, 22 * u); c.fill(); c.save(); rr(c, m, m, pw - m, h - m * 2, 22 * u); c.clip(); photoOrFallback(m, m, pw - m, h - m * 2); c.restore(); box = { x: pw + m * 1.2, y: m + 40 * u, w: w - pw - m * 2.2, h: h - m * 2 - 40 * u }; }
      else { const ph = h * (vertical ? .5 : .56), top = vertical ? safeT * .85 : m; c.fillStyle = R.main; rr(c, m + 14 * u, top + 14 * u, w - m * 2, ph, 26 * u); c.fill(); c.save(); rr(c, m, top, w - m * 2, ph, 26 * u); c.clip(); photoOrFallback(m, top, w - m * 2, ph); c.restore(); box = { x: m, y: top + ph + 44 * u, w: w - m * 2, h: h - top - ph - 44 * u - safeB * (vertical ? .85 : .9) }; }
      brandTag(biz, wide ? box.x : m, wide ? m : (h - m - 24 * u * (vertical ? 4.2 : 1)), 22 * u, tf, 'left');
      textBlock(box, 'middle', hd, ac, R.main, bestText(R.main, [R.light, '#fff', R.deep]));
    };
    L.center = () => {
      photoOrFallback(0, 0, w, h); c.fillStyle = rgba(R.main, .62); c.fillRect(0, 0, w, h);
      const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .2, w / 2, h / 2, Math.max(w, h) * .75); g.addColorStop(0, rgba(R.deep, 0)); g.addColorStop(1, rgba(R.deep, .55)); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const fg = bestText(R.main, [R.light, '#ffffff']), top = safeT * (vertical ? .6 : 1);
      c.strokeStyle = rgba(fg, .75); c.lineWidth = 3 * u; rr(c, pad * .55, top + pad * .1, w - pad * 1.1, h - (top + pad * .1) - (vertical ? safeB * .55 : pad * .55), 18 * u); c.stroke();
      brandTag(biz, w / 2, top + pad * .55, 24 * u, fg, 'center');
      textBlock({ x: pad * 1.3, y: safeT + pad * .9, w: w - pad * 2.6, h: h - safeT - safeB - pad * .9 }, 'middle', fg, contrast(R.main, R.accent) >= 3 ? R.accent : fg, R.accent, bestText(R.accent, [R.deep, '#fff', '#000']), 'center');
    };
    // QUOTE CARD: big quote mark, statement text, attribution, optional round photo
    L.quote = () => {
      c.fillStyle = R.main; c.fillRect(0, 0, w, h);
      const fg = bestText(R.main, [R.light, '#ffffff']), ac = contrast(R.main, R.accent) >= 3 ? R.accent : fg;
      c.fillStyle = rgba(R.light, .06); c.beginPath(); c.arc(w * .92, h * .1, Math.min(w, h) * .38, 0, 7); c.fill();
      const top = safeT + (vertical ? 20 * u : 30 * u), qs = Math.min(w, h) * .42; c.font = headFont(qs); c.fillStyle = ac; c.globalAlpha = .95; c.fillText('“', pad * .8, top - qs * .12); c.globalAlpha = 1;
      const raw = head.replace(/^[“"']+|[”"']+$/g, ''); const bottom = h - safeB - (sub ? 0 : 0) - 70 * u;
      const bx = pad, bw = w - pad * 2, by = top + qs * .55, bh = bottom - by - (photo ? 190 * u : 100 * u);
      const t = fitText(c, raw, s => `${hwBase} ${s}px "${kit.fonts.headline.family}", Georgia, serif`, bw, bh, (vertical ? 110 : 84) * u, 34 * u, vertical ? 9 : 6, 1.18);
      c.font = `${hwBase} ${t.size}px "${kit.fonts.headline.family}", Georgia, serif`; c.fillStyle = fg; c.textAlign = 'left'; let y = by + (bh - t.lines.length * t.size * 1.18) / 2 * .55;
      for (const ln of t.lines) { c.fillText(ln, bx, y); y += t.size * 1.18; }
      const ay = Math.min(y + 28 * u, bottom - 110 * u); c.fillStyle = ac; c.fillRect(bx, ay, 90 * u, 5 * u);
      let tx = bx;
      if (photo) { const r = 62 * u; c.save(); c.beginPath(); c.arc(bx + r, ay + 40 * u + r, r, 0, 7); c.clip(); cover(c, photo, bx, ay + 40 * u, r * 2, r * 2, sp); c.restore(); c.strokeStyle = ac; c.lineWidth = 4 * u; c.beginPath(); c.arc(bx + r, ay + 40 * u + r, r, 0, 7); c.stroke(); tx = bx + r * 2 + 28 * u; }
      c.font = accFont(44 * u * vs * .85); c.fillStyle = fg; c.textBaseline = 'top'; c.fillText(sub || biz, tx, ay + 40 * u + (photo ? 22 * u : 8 * u));
      if (sub) { c.font = fontCss('body', 24 * u, 500); if ('letterSpacing' in c) c.letterSpacing = 5 * u + 'px'; c.fillStyle = rgba(fg, .75); c.fillText(biz.toUpperCase(), tx, ay + 40 * u + (photo ? 22 * u : 8 * u) + 56 * u * vs * .85); if ('letterSpacing' in c) c.letterSpacing = '0px'; }
      if (cta) { c.font = fontCss('body', 28 * u, 600); const pw = c.measureText(cta).width + 28 * u * 2.2; pill(cta, w - pad - pw, ay + 46 * u, 28 * u, R.accent, bestText(R.accent, [R.deep, '#fff', '#000']), 'left'); }
    };
    // BOLD: thumbnail-style, huge uppercase, stroke + highlighted last line
    L.bold = () => {
      photoOrFallback(0, 0, w, h); c.fillStyle = rgba(R.deep, .42); c.fillRect(0, 0, w, h);
      const g = c.createLinearGradient(0, 0, wide ? w * .8 : 0, wide ? 0 : h); g.addColorStop(0, rgba(R.deep, wide ? .75 : 0)); g.addColorStop(1, rgba(R.deep, wide ? 0 : .8)); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const fg = bestText(R.deep, ['#ffffff', R.light]), box = wide ? { x: pad, y: h * .1, w: w * .66, h: h * .8 } : { x: pad, y: h * (vertical ? .28 : .15), w: w - pad * 2, h: h * (vertical ? .44 : .7) };
      const H = head.toUpperCase(), t = fitText(c, H, s => `${hw} ${s}px "${kit.fonts.headline.family}", Impact, sans-serif`, box.w, box.h - (sub ? 100 * u : 0), (wide ? h * .27 : 190 * u), 50 * u, 4, 1.0);
      const lh = t.size * 1.0, totalH = t.lines.length * lh; let y = box.y + (box.h - (sub ? 100 * u : 0) - totalH) / 2; c.font = `${hw} ${t.size}px "${kit.fonts.headline.family}", Impact, sans-serif`;
      t.lines.forEach((ln, i) => {
        const last = i === t.lines.length - 1 && t.lines.length > 1, tw = c.measureText(ln).width;
        if (last) { c.fillStyle = R.accent; rr(c, box.x - 14 * u, y + t.size * .06, tw + 28 * u, t.size * .92, 12 * u); c.fill(); c.fillStyle = bestText(R.accent, [R.deep, '#ffffff', '#000000']); c.fillText(ln, box.x, y); }
        else { c.lineJoin = 'round'; c.lineWidth = Math.max(8, t.size * .12); c.strokeStyle = R.deep; c.strokeText(ln, box.x, y); c.fillStyle = fg; c.fillText(ln, box.x, y); }
        y += lh;
      });
      if (sub) pill(sub.toUpperCase(), box.x, y + 20 * u, 30 * u, R.light, bestText(R.light, [R.deep, '#000']), 'left');
      brandTag(biz, pad, wide ? h * .04 : safeT * .72, 22 * u, fg, 'left', rgba(R.deep, .55));
    };
    // TIKTOK COVER: centered sticker card that survives the 3:4 profile-grid crop
    L.cover = () => {
      photoOrFallback(0, 0, w, h); c.fillStyle = rgba(R.main, .38); c.fillRect(0, 0, w, h);
      const cardW = w - pad * 2, cardX = pad, midY = h * .5, fg = bestText(R.light, [R.deep, R.main]), hd = contrast(R.light, R.main) >= 4.5 ? R.main : R.deep;
      const subSize = 42 * u * 1.15; const t = fitText(c, head, headFont, cardW - pad * 1.4, h * .26, 120 * u, 44 * u, 5, 1.08);
      const cardH = t.lines.length * t.size * 1.08 + pad * 1.2 + (sub ? subSize * 1.7 : 0); const cardY = midY - cardH / 2 - h * .02;
      c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40 * u; c.shadowOffsetY = 12 * u; c.fillStyle = R.light; rr(c, cardX, cardY, cardW, cardH, 44 * u); c.fill(); c.restore();
      c.fillStyle = R.accent; rr(c, cardX + pad * .7, cardY - 14 * u, 150 * u, 28 * u, 14 * u); c.fill();
      c.font = headFont(t.size); c.fillStyle = hd; c.textAlign = 'center'; let y = cardY + pad * .6; for (const ln of t.lines) { c.fillText(ln, w / 2, y); y += t.size * 1.08; }
      if (sub) { c.font = accFont(subSize); c.fillStyle = contrast(R.light, R.accent) >= 2.6 ? R.accent : R.support; c.fillText(sub, w / 2, y + 6 * u); }
      c.textAlign = 'left'; pill(cta || 'Watch now ▶', w / 2, cardY + cardH - 10 * u, 32 * u, R.accent, bestText(R.accent, [R.deep, '#fff', '#000']), 'center');
      brandTag(biz, w / 2, safeT * .75 + 40 * u, 24 * u, '#ffffff', 'center', rgba(R.deep, .55));
    };
    // CAROUSEL: spec.slide = { index, total, kind: cover|point|cta, text, n }
    L.carousel = () => {
      const s = spec.slide || { index: 0, total: 3, kind: 'cover' }, dots = () => {
        const n = s.total, r = 9 * u, gap = 30 * u, x0 = w / 2 - (n - 1) * gap / 2, y = h - 64 * u; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x0 + i * gap, y, i === s.index ? r * 1.3 : r, 0, 7); c.fillStyle = i === s.index ? dotOn : dotOff; c.fill(); } };
      let dotOn = R.accent, dotOff = rgba('#ffffff', .4);
      if (s.kind === 'cover') {
        photo ? cover(c, photo, 0, 0, w, h, sp) : fallbackBg(c, w, h, R); const g = c.createLinearGradient(0, h * .35, 0, h); g.addColorStop(0, rgba(R.deep, 0)); g.addColorStop(.7, rgba(R.deep, .82)); g.addColorStop(1, rgba(R.deep, .95)); c.fillStyle = g; c.fillRect(0, 0, w, h);
        const light = bestText(R.deep, [R.light, '#ffffff']); brandTag(biz, pad, 70 * u, 24 * u, light);
        textBlock({ x: pad, y: h * .45, w: w - pad * 2, h: h * .46 }, 'bottom', light, R.accent, R.accent, bestText(R.accent, [R.deep, '#ffffff', '#000']), 'left', { start: 118 * u });
        c.font = fontCss('body', 30 * u, 600); c.fillStyle = rgba(light, .85); c.textAlign = 'right'; c.fillText('Swipe →', w - pad, h - 82 * u); c.textAlign = 'left';
      } else if (s.kind === 'point') {
        const dark = s.index % 2 === 1, bg = dark ? R.main : R.light, fg = dark ? bestText(R.main, [R.light, '#fff']) : bestText(R.light, [R.deep, R.main]), ac = contrast(bg, R.accent) >= 2.6 ? R.accent : (dark ? R.light : R.main);
        c.fillStyle = bg; c.fillRect(0, 0, w, h); dotOn = ac; dotOff = rgba(fg, .35);
        c.font = headFont(420 * u); c.fillStyle = rgba(ac, .22); c.fillText(String(s.n || s.index), pad * .7, h * .06);
        brandTag(biz, pad, 70 * u, 22 * u, rgba(fg, .8));
        c.fillStyle = ac; c.fillRect(pad, h * .42, 90 * u, 7 * u);
        const t = fitText(c, s.text, s2 => `${hwBase} ${s2}px "${kit.fonts.headline.family}", Georgia, serif`, w - pad * 2, h * .36, 96 * u, 40 * u, 7, 1.14);
        c.font = `${hwBase} ${t.size}px "${kit.fonts.headline.family}", Georgia, serif`; c.fillStyle = fg; let y = h * .42 + 40 * u; for (const ln of t.lines) { c.fillText(ln, pad, y); y += t.size * 1.14; }
        c.font = fontCss('body', 30 * u, 600); c.fillStyle = rgba(fg, .7); c.textAlign = 'right'; c.fillText('→', w - pad, h - 82 * u); c.textAlign = 'left';
      } else {
        c.fillStyle = R.deep; c.fillRect(0, 0, w, h); const light = bestText(R.deep, [R.light, '#fff']); dotOn = R.accent; dotOff = rgba(light, .35);
        c.fillStyle = rgba(R.main, .5); c.beginPath(); c.arc(w * .85, h * .15, w * .42, 0, 7); c.fill();
        brandTag(biz, pad, 70 * u, 22 * u, rgba(light, .85));
        textBlock({ x: pad, y: h * .22, w: w - pad * 2, h: h * .58 }, 'middle', light, R.accent, R.accent, bestText(R.accent, [R.deep, '#fff', '#000']), 'left', { start: 110 * u, noShadow: true });
      }
      dots();
    };
    (L[layout] || L.overlay)();

    // watermark: handle / business name / logo, kept inside story safe areas
    const wm = spec.wm;
    if (wm && wm.mode && wm.mode !== 'none') {
      const op = wm.opacity == null ? .85 : wm.opacity, sz = (wm.size || 1) * u, m = 34 * u, pos = wm.pos || 'br';
      const text = wm.mode === 'handle' ? (kit.handle ? '@' + String(kit.handle).replace(/^@/, '') : null) : wm.mode === 'name' ? biz : null;
      const isLogo = wm.mode === 'logo' && env.logo; let bw, bh;
      if (isLogo) { const lh = 90 * sz, lw = lh * env.logo.width / env.logo.height; bw = lw; bh = lh; } else if (text) { c.font = fontCss('body', 30 * sz, 600); bw = c.measureText(text).width; bh = 30 * sz; }
      if (bw) {
        const top = vertical ? h * .15 : m, bot = vertical ? h * .76 : h - m;
        let x = pos.includes('l') ? m : pos === 'bc' || pos === 'tc' ? (w - bw) / 2 : w - m - bw, y = pos.startsWith('t') ? top : bot - bh;
        c.save(); c.globalAlpha = op;
        // pick a legible tone by sampling the pixels behind the mark
        let tone = '#ffffff'; try { const d = c.getImageData(Math.max(0, x | 0), Math.max(0, y | 0), Math.max(1, Math.min(bw | 0, w - x)), Math.max(1, bh | 0)).data; let s2 = 0, n = 0; for (let i = 0; i < d.length; i += 16) { s2 += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; n++; } tone = (s2 / n) > 150 ? '#1a1410' : '#ffffff'; } catch (e) { /* ignore */ }
        if (isLogo) { c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 8 * u; c.drawImage(env.logo, x, y, bw, bh); }
        else { c.font = fontCss('body', 30 * sz, 600); c.fillStyle = tone; c.shadowColor = tone === '#ffffff' ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.4)'; c.shadowBlur = 8 * u; c.textBaseline = 'top'; c.fillText(text, x, y); }
        c.restore();
      }
    }
    if (spec.safe && vertical) {
      c.save(); c.fillStyle = 'rgba(223,70,51,.16)'; c.fillRect(0, 0, w, h * .13); c.fillRect(0, h * .76, w, h * .24); c.strokeStyle = 'rgba(223,70,51,.8)'; c.setLineDash([14, 10]); c.lineWidth = 3; c.strokeRect(0, h * .13, w, h * .63);
      c.fillStyle = '#fff'; c.font = '600 24px Jost, sans-serif'; c.textBaseline = 'top'; c.fillText('App buttons cover this area', 20, 20); c.fillText('Captions & buttons cover this area', 20, h * .76 + 14); c.restore();
    }
    return { w, h };
  }
  const api = { PLATFORMS, LAYOUTS, fmtOf, draw, roles, hex6, lum, contrast, setFontList, weightsFor, nearestWeight, ensureFonts };
  root.CVRender = api;
})(typeof self !== 'undefined' ? self : this);

/* Plan campaign posts onto a calendar using per-platform best days and times. CVSched.plan(...) is pure: no DOM, no I/O. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CVSched = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Days are 0=Sun … 6=Sat. These are starting defaults the user can edit.
  const DEFAULT_PREFS = {
    instagram: { days: [2, 3, 4], time: '11:00' }, // Tue–Thu, mid-morning
    tiktok:    { days: [2, 4, 6], time: '19:00' }, // Tue, Thu, Sat evening
    youtube:   { days: [3, 6],    time: '16:00' }, // Wed, Sat afternoon
    facebook:  { days: [3, 5],    time: '12:00' }  // Wed, Fri midday
  };
  const PLATS = ['instagram', 'tiktok', 'youtube', 'facebook'];
  const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  function parseIso(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); if (!m) return null; return { y: +m[1], mo: +m[2], d: +m[3] }; }
  function weekday(s) { const p = parseIso(s); if (!p) return 0; return new Date(p.y, p.mo - 1, p.d, 12, 0, 0).getDay(); }
  function addDays(s, n) { const p = parseIso(s); const dt = new Date(p.y, p.mo - 1, p.d + n, 12, 0, 0); return iso(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); }
  function cmpIso(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function normTime(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); if (!m) return '12:00'; const h = Math.max(0, Math.min(23, +m[1])), mi = Math.max(0, Math.min(59, +m[2])); return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0'); }
  function normDays(d) { const a = Array.isArray(d) ? d.map(Number).filter(n => n >= 0 && n <= 6) : []; return [...new Set(a)].sort(); }
  function normalizePrefs(p) {
    const out = {};
    for (const k of PLATS) {
      const src = (p && p[k]) || {}, def = DEFAULT_PREFS[k];
      out[k] = { days: normDays(src.days != null ? src.days : def.days), time: normTime(src.time || def.time) };
    }
    return out;
  }
  function slotKey(platform, date, time) { return platform + '|' + date + '|' + time; }
  function nextSlot(from, days, time, taken, platform) {
    let d = from;
    for (let i = 0; i < 60; i++) {
      const dow = weekday(d);
      if ((!days.length || days.indexOf(dow) >= 0) && !taken.has(slotKey(platform, d, time))) return { date: d, time };
      d = addDays(d, 1);
    }
    return { date: from, time };
  }
  /**
   * posts: [{day, platform, format, layout, topic, goal, date?, text, label?}]
   * opts: { startDate, prefs, existing: [{platform,date,time}], photoIds: string[] }
   */
  function plan(posts, opts) {
    const start = (opts && opts.startDate) || (posts[0] && posts[0].date) || '2026-01-01';
    const prefs = normalizePrefs(opts && opts.prefs);
    const photos = (opts && opts.photoIds) || [];
    const taken = new Set();
    (opts && opts.existing || []).forEach(x => { if (x.date) taken.add(slotKey(x.platform, x.date, normTime(x.time || (prefs[x.platform] || prefs.instagram).time))); });
    const out = [];
    let lastDate = null;
    posts.forEach((p, i) => {
      const pr = prefs[p.platform] || prefs.instagram;
      let earliest = addDays(start, Math.max(0, (p.day || (i + 1)) - 1));
      if (lastDate && cmpIso(earliest, lastDate) < 0) earliest = lastDate;
      const slot = nextSlot(earliest, pr.days, pr.time, taken, p.platform);
      taken.add(slotKey(p.platform, slot.date, slot.time));
      lastDate = slot.date;
      const photoId = p.photoId || (photos.length ? photos[i % photos.length] : null);
      const text = p.text || {};
      const wm = p.wm || (opts && opts.wm) || null;
      const snap = {
        platform: p.platform, format: p.format, layout: p.layout, topic: p.topic, goal: p.goal, text,
        photoId, zoom: p.zoom != null ? p.zoom : 1, panX: p.panX != null ? p.panX : 50, panY: p.panY != null ? p.panY : 50,
        wm: wm && typeof wm === 'object' ? { mode: wm.mode || 'none', pos: wm.pos || 'br', size: +wm.size || 1, opacity: wm.opacity != null ? +wm.opacity : .85 } : null
      };
      out.push({
        day: p.day || (i + 1), date: slot.date, time: slot.time, platform: p.platform, format: p.format,
        status: 'draft', headline: text.headline || p.headline || '', title: text.title || '',
        caption: p.platform === 'youtube' ? (text.description || '') : (text.caption || ''),
        label: p.label || '', campaignId: (opts && opts.campaignId) || p.campaignId || null, snap, photoId
      });
    });
    return out;
  }
  return { DEFAULT_PREFS, PLATS, normalizePrefs, weekday, addDays, parseIso, normTime, nextSlot, plan, slotKey };
});

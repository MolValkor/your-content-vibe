/* Build an .ics calendar (RFC 5545) so reminders land in Google, Apple or Outlook. Events use floating local time. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CVIcs = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function escape(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\r\n|\n|\r/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }
  function fold(line) {
    const bytes = []; const enc = new TextEncoder(), dec = new TextDecoder();
    const src = enc.encode(line);
    // Fold at 75 octets; continuations start with a space.
    let i = 0, out = '';
    while (i < src.length) {
      let n = 0, j = i;
      while (j < src.length) {
        let c = 1;
        if (src[j] >= 0xF0) c = 4; else if (src[j] >= 0xE0) c = 3; else if (src[j] >= 0xC0) c = 2;
        if (n + c > (i === 0 ? 75 : 74)) break;
        n += c; j += c;
      }
      out += (i ? '\r\n ' : '') + dec.decode(src.slice(i, j));
      i = j;
    }
    return out;
  }
  function stamp(d) {
    const x = d || new Date();
    const p = n => String(n).padStart(2, '0');
    return x.getUTCFullYear() + p(x.getUTCMonth() + 1) + p(x.getUTCDate()) + 'T' + p(x.getUTCHours()) + p(x.getUTCMinutes()) + p(x.getUTCSeconds()) + 'Z';
  }
  function local(date, time) {
    const t = time && /^\d{2}:\d{2}$/.test(time) ? time : null;
    const [y, m, d] = date.split('-');
    if (!t) return { start: y + m + d, end: null, allDay: true };
    const [hh, mm] = t.split(':');
    const start = y + m + d + 'T' + hh + mm + '00';
    let h = +hh, mi = +mm + 30; if (mi >= 60) { mi -= 60; h += 1; } if (h >= 24) h = 23, mi = 59;
    const end = y + m + d + 'T' + String(h).padStart(2, '0') + String(mi).padStart(2, '0') + '00';
    return { start, end, allDay: false };
  }
  const labels = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook' };
  function eventLines(item, now) {
    const id = String(item.id || ('x' + Math.random().toString(36).slice(2)));
    const when = local(item.date, item.time || '');
    const plat = labels[item.platform] || item.platform || 'Post';
    const summary = plat + (item.headline ? ' · ' + item.headline : ' · post');
    const cap = item.caption || '';
    const desc = (cap ? cap + '\n\n' : '') + 'Open Your Content Vibe to post this. Status: ' + (item.status || 'draft') + '.';
    const lines = [
      'BEGIN:VEVENT',
      'UID:cvibe-' + id.replace(/[^A-Za-z0-9_-]/g, '') + '@yourcontentvibe.local',
      'DTSTAMP:' + stamp(now),
      when.allDay ? 'DTSTART;VALUE=DATE:' + when.start : 'DTSTART:' + when.start,
    ];
    if (!when.allDay) lines.push('DTEND:' + when.end);
    lines.push('SUMMARY:' + escape(summary));
    lines.push('DESCRIPTION:' + escape(desc));
    if (item.platform) lines.push('CATEGORIES:' + escape(plat));
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escape('Time to post: ' + summary), 'TRIGGER:-PT15M', 'END:VALARM');
    lines.push('END:VEVENT');
    return lines;
  }
  function calendar(items, opts) {
    const now = (opts && opts.now) || new Date();
    const name = (opts && opts.name) || 'Your Content Vibe';
    const head = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Your Content Vibe//Content Creation Studio//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + escape(name)
    ];
    const ev = [];
    (items || []).forEach(it => { if (it && it.date) ev.push.apply(ev, eventLines(it, now)); });
    const all = head.concat(ev, ['END:VCALENDAR']);
    return all.map(fold).join('\r\n') + '\r\n';
  }
  return { escape, fold, stamp, local, eventLines, calendar };
});

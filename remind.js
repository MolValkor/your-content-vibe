/* Which calendar items are due, and which browser notifications to fire while the app is open. Pure: no DOM. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CVRemind = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const labels = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook' };
  const open = it => it && it.status !== 'posted';
  function dueToday(items, today) { return (items || []).filter(it => open(it) && it.date === today).sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99') || (a.headline || '').localeCompare(b.headline || '')); }
  function overdue(items, today) { return (items || []).filter(it => open(it) && it.date && it.date < today).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))); }
  function hm(now) { return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'); }
  function iso(now) { return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0'); }
  function titleOf(it) { return (labels[it.platform] || it.platform || 'Post') + (it.headline ? ' · ' + it.headline : ''); }
  /**
   * already: { daily: 'YYYY-MM-DD'|null, items: { [id]: 'daily'|'timed'|'missed' } }
   * Returns { notices: [{kind, id?, title, body}], already }  — does not fire notifications itself.
   */
  function tick(items, now, already) {
    const today = iso(now), time = hm(now);
    const prev = already && typeof already === 'object' ? already : {};
    const state = { daily: prev.daily || null, items: Object.assign({}, prev.items || {}) };
    const notices = [];
    const todayItems = dueToday(items, today);
    const late = overdue(items, today);
    if (todayItems.length && state.daily !== today) {
      state.daily = today;
      const n = todayItems.length;
      notices.push({ kind: 'daily', title: n === 1 ? 'You have a post to share today' : 'You have ' + n + ' posts to share today', body: todayItems.map(titleOf).slice(0, 4).join('\n') + (n > 4 ? '\n…' : '') });
      todayItems.forEach(it => { if (!state.items[it.id]) state.items[it.id] = 'daily'; });
    }
    todayItems.forEach(it => {
      if (!it.time) return;
      if (state.items[it.id] === 'timed') return;
      if (it.time <= time) {
        const missed = it.time < time && state.items[it.id] !== 'daily';
        state.items[it.id] = 'timed';
        notices.push({ kind: missed ? 'missed' : 'timed', id: it.id, title: (missed ? 'This was due at ' + it.time + ': ' : 'Time to post: ') + titleOf(it), body: (it.caption || '').slice(0, 180) });
      }
    });
    // Mention overdue once per item per day via the daily pass: if we already sent daily, skip. If no today items but there is overdue and we haven't pinged today:
    if (!todayItems.length && late.length && state.daily !== today) {
      state.daily = today;
      notices.push({ kind: 'overdue', title: late.length === 1 ? 'You have a post still waiting to go out' : 'You have ' + late.length + ' posts still waiting to go out', body: late.map(it => it.date + ' · ' + titleOf(it)).slice(0, 4).join('\n') });
    }
    return { notices, already: state, dueToday: todayItems, overdue: late };
  }
  return { dueToday, overdue, tick, titleOf };
});

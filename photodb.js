/* IndexedDB photo store so calendar items can redraw with the original photo after a reload. Photos never leave this device. */
(function (root) {
  'use strict';
  const DB_NAME = 'cvibe-photos', STORE = 'photos', VER = 1;
  function openDb() {
    return new Promise((ok, no) => {
      if (typeof indexedDB === 'undefined') return no(new Error('no indexedDB'));
      const q = indexedDB.open(DB_NAME, VER);
      q.onupgradeneeded = () => { const db = q.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
      q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
    });
  }
  function txDone(tx) { return new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('aborted')); }); }
  async function save(rec) {
    const db = await openDb(); const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put({ id: rec.id, name: rec.name || 'photo', type: rec.type || 'image/jpeg', blob: rec.blob, added: rec.added || Date.now() }); await txDone(tx); db.close();
  }
  async function remove(id) {
    const db = await openDb(); const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(id); await txDone(tx); db.close();
  }
  async function loadAll() {
    const db = await openDb(); const tx = db.transaction(STORE, 'readonly'); const req = tx.objectStore(STORE).getAll();
    const rows = await new Promise((ok, no) => { req.onsuccess = () => ok(req.result || []); req.onerror = () => no(req.error); });
    await txDone(tx); db.close(); return rows;
  }
  async function clear() {
    const db = await openDb(); const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).clear(); await txDone(tx); db.close();
  }
  root.CVPhotos = { DB_NAME, save, remove, loadAll, clear };
})(typeof self !== 'undefined' ? self : this);

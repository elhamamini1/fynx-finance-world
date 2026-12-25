/* Saves a Legacy plan to the owner's FYNX account through the fynxLegacy service.
   Switched off (FynxLegacy.FLAGS.accountStorage) until the service is approved and deployed. */
(function (root) {
  'use strict';
  const SECTIONS = { core: ['settings', 'owner', 'emergency', 'incapacity', 'check', 'guide', 'sharesReviewed', 'sources', 'rehearsals'], assets: ['assets', 'shares'], people: ['recipients', 'contacts'], docs: ['docs'], businesses: ['businesses'], messages: ['messages'], log: ['log'] };
  const pick = (name, plan) => Object.fromEntries(SECTIONS[name].map(k => [k, plan[k]]));
  function connect({ call, uid, uuid = () => crypto.randomUUID() }) {
    let revisions = {}, saved = {}, queue = Promise.resolve();
    const ask = (action, more) => call({ action, expectedUid: uid, ...more });
    const remember = plan => { for (const n of Object.keys(SECTIONS)) saved[n] = JSON.stringify(pick(n, plan)); };
    return {
      async load() { const r = await ask('read'); revisions = r.revisions; remember(r.plan); return r.plan; },
      /* Only changed sections are sent. A retry reuses the same change ID, so it can never be applied twice. */
      save(plan) {
        const copy = JSON.parse(JSON.stringify(plan));
        const task = async () => {
          const changed = Object.keys(SECTIONS).filter(n => JSON.stringify(pick(n, copy)) !== saved[n]); if (!changed.length) return false;
          const body = { id: uuid(), changes: changed.map(n => ({ section: n, revision: revisions[n] || 0, data: pick(n, copy) })) };
          let r; for (let i = 0; ; i++) { try { r = await ask('save', body); break; } catch (e) { if (i >= 2 || !/unavailable|deadline/.test(String(e.code))) throw e; } }
          revisions = r.revisions; for (const n of changed) saved[n] = JSON.stringify(pick(n, copy)); return true;
        };
        const p = queue.then(task, task); queue = p.catch(() => {}); return p;
      },
      history: () => ask('audit'), remove: () => ask('delete')
    };
  }
  if (typeof module === 'object' && module.exports) module.exports = { connect, SECTIONS }; else root.FynxLegacyAccount = { connect };
})(typeof self !== 'undefined' ? self : this);

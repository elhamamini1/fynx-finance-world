'use strict';
/* FYNX Legacy account service.
   Uses the existing FYNX sign-in and the existing Firestore database, in its own server-only area (fynxLegacyUsers).
   No browser can read or write that area directly: every request comes through handle(), which works out who is
   asking from the verified sign-in token and never from the request body. OFF unless FYNX_LEGACY_MODE is set. */
const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const L = require('../../legacy/model.js');

class LegacyError extends Error { constructor(code, message, details) { super(message); this.code = code; this.details = details; } }
const fail = (code, message, details) => { throw new LegacyError(code, message, details); };
const sha = v => createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');
const SECTIONS = Object.freeze({
  core: ['settings', 'owner', 'emergency', 'incapacity', 'check', 'guide', 'sharesReviewed', 'sources', 'rehearsals'],
  assets: ['assets', 'shares'], people: ['recipients', 'contacts'], docs: ['docs'], businesses: ['businesses'], messages: ['messages'], log: ['log']
});
const STEP_UP = 10 * 60, INVITE_DAYS = 7, MAX_BYTES = 400000, PER_MINUTE = 60;
const FAMILY_NEEDS = ['core', 'assets', 'people', 'docs', 'businesses'];

function createService({ db, now = Date.now, mode = () => process.env.FYNX_LEGACY_MODE || 'off', testers = () => String(process.env.FYNX_LEGACY_TESTERS || '').split(',').map(s => s.trim()).filter(Boolean), invites = () => process.env.FYNX_LEGACY_INVITES === 'on' }) {
  const root = uid => db.collection('fynxLegacyUsers').doc(uid);
  const section = (uid, name) => root(uid).collection('sections').doc(name);
  const link = id => db.collection('fynxLegacyLinks').doc(id);
  const day = () => L.iso(new Date(now()));

  function identity(ctx) {
    const token = ctx?.auth?.token, uid = ctx?.auth?.uid;
    if (typeof uid !== 'string' || !uid || uid.includes('/') || token?.firebase?.sign_in_provider === 'anonymous') fail('unauthenticated', 'Sign in to open FYNX Legacy.');
    if (token?.email_verified !== true) fail('permission-denied', 'Confirm your email address first.');
    if (mode() !== 'private-beta' || !testers().includes(uid)) fail('failed-precondition', 'FYNX Legacy accounts are not open yet.', { reason: 'not-open' });
    return { uid, email: String(token.email || '').toLowerCase(), at: Number(token.auth_time) || 0 };
  }
  const recent = who => { const age = now() / 1000 - who.at; if (!who.at || age > STEP_UP || age < -60) fail('failed-precondition', 'Sign in again to do this.', { reason: 'sign-in-again' }); };

  async function rate(uid) {
    await db.runTransaction(async tx => {
      const ref = db.collection('fynxLegacyRate').doc(sha(uid)), old = (await tx.get(ref)).data() || {}, minute = Math.floor(now() / 60000), count = old.minute === minute ? old.count + 1 : 1;
      if (count > PER_MINUTE) fail('resource-exhausted', 'Too many requests. Wait a minute, then try again.');
      tx.set(ref, { minute, count });
    });
  }
  /* Each entry includes the hash of the one before it, so a changed or removed entry shows up. It holds no plan details. */
  const auditRef = uid => root(uid).collection('state').doc('audit');
  function addAudit(tx, uid, old, action, actor) {
    const head = old || { n: 0, hash: '' }, entry = { n: head.n + 1, at: now(), action, actor: actor === uid ? 'owner' : sha(actor).slice(0, 12), prev: head.hash }, hash = sha(entry);
    tx.set(root(uid).collection('audit').doc(String(entry.n).padStart(8, '0')), { ...entry, hash }); tx.set(auditRef(uid), { n: entry.n, hash });
  }
  async function checkAudit(uid) {
    let prev = '', n = 0, after = null; const out = [];
    for (;;) {
      let q = root(uid).collection('audit').orderBy('__name__').limit(200); if (after) q = q.startAfter(after);
      const page = await q.get();
      for (const d of page.docs) { const { hash, ...e } = d.data(); if (e.prev !== prev || e.n !== n + 1 || sha({ n: e.n, at: e.at, action: e.action, actor: e.actor, prev: e.prev }) !== hash) return { intact: false, entries: out }; prev = hash; n = e.n; out.push({ at: e.at, action: e.action, actor: e.actor }); }
      if (page.docs.length < 200) break; after = page.docs.at(-1);
    }
    const head = (await auditRef(uid).get()).data(); return { intact: (head?.hash || '') === prev, entries: out.slice(-200).reverse() };
  }

  const only = (name, plan) => Object.fromEntries(SECTIONS[name].map(k => [k, plan[k]]));
  function assemble(parts) { return L.cleanPlan({ ...L.blank(), ...Object.assign({}, ...Object.values(parts)) }); }
  async function load(uid, names = Object.keys(SECTIONS), tx) {
    const got = await Promise.all(names.map(n => tx ? tx.get(section(uid, n)) : section(uid, n).get())), parts = {}, revisions = {};
    names.forEach((n, i) => { const d = got[i].data(); revisions[n] = d?.revision || 0; if (d) parts[n] = d.data; });
    return { parts, revisions };
  }

  async function read(who) { const { parts, revisions } = await load(who.uid); return { plan: assemble(parts), revisions }; }

  async function save(who, input) {
    const { changes, id } = input;
    if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) fail('invalid-argument', 'A change ID is required.');
    if (!Array.isArray(changes) || !changes.length || changes.length > Object.keys(SECTIONS).length || new Set(changes.map(c => c?.section)).size !== changes.length) fail('invalid-argument', 'Nothing to save.');
    for (const c of changes) if (!Object.hasOwn(SECTIONS, c?.section) || !Number.isSafeInteger(c.revision) || c.revision < 0 || !c.data || typeof c.data !== 'object') fail('invalid-argument', 'Reload your plan before saving.');
    if (Buffer.byteLength(JSON.stringify(input)) > MAX_BYTES) fail('invalid-argument', 'This plan is too large to save.');
    const secret = findSecret(changes.map(c => c.data)); if (secret) fail('invalid-argument', secret + ' FYNX Legacy never stores these.');
    const hash = sha(changes);
    return db.runTransaction(async tx => {
      const receipt = root(who.uid).collection('receipts').doc(id), done = await tx.get(receipt), audit = (await tx.get(auditRef(who.uid))).data(), { parts, revisions } = await load(who.uid, undefined, tx);
      if (done.exists) { if (done.data().hash !== hash) fail('already-exists', 'This change ID was already used.'); return { revisions: done.data().revisions, repeated: true }; }
      const stale = changes.filter(c => c.revision !== revisions[c.section]).map(c => c.section); if (stale.length) fail('aborted', 'Your plan changed on another device. Reload it before saving.', { stale });
      const before = parts.people?.contacts || [];
      for (const c of changes) parts[c.section] = c.data;
      const plan = assemble(parts), after = { ...revisions };
      const raw = changes.find(c => c.section === 'assets')?.data.shares, rows = v => Array.isArray(v) ? v.length : 0;
      if (raw && (rows(raw.all) !== plan.shares.all.length || Object.entries(raw.by || {}).some(([k, v]) => rows(v) !== rows(plan.shares.by[k])))) fail('invalid-argument', 'Some shares do not come to 100%. Nothing was saved.');
      if (plan.sample) fail('invalid-argument', 'Sample figures cannot be saved to an account.');
      /* Giving someone more access is a sensitive change, so it needs a recent sign-in. */
      const wide = plan.contacts.some(c => { const o = before.find(b => b.id === c.id)?.grants || L.NO_GRANTS(), g = c.grants; return ['steps', 'people', 'amounts', 'business'].some(k => g[k] && !o[k]) || ['assets', 'docs'].some(k => g[k].some(i => !(o[k] || []).includes(i))); });
      if (wide) recent(who);
      for (const c of changes) { after[c.section] = revisions[c.section] + 1; tx.set(section(who.uid, c.section), { revision: after[c.section], data: only(c.section, plan), at: now() }); }
      tx.set(receipt, { hash, revisions: after, at: now() }); addAudit(tx, who.uid, audit, wide ? 'sharing widened' : 'plan saved', who.uid);
      return { revisions: after };
    });
  }
  function findSecret(v, key = '') { if (typeof v === 'string') return L.secretIn(v, key === 'phone'); if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { const s = findSecret(x, Array.isArray(v) ? key : k); if (s) return s; } return ''; }

  /* The owner gets the code once and passes it on themselves. Only its hash is kept. */
  async function invite(who, { contact }) {
    if (!invites()) fail('failed-precondition', 'Family access is not open yet.', { reason: 'not-open' }); recent(who);
    const code = randomBytes(24).toString('base64url'), id = sha(code).slice(0, 32);
    await db.runTransaction(async tx => {
      const audit = (await tx.get(auditRef(who.uid))).data(), { parts } = await load(who.uid, ['people'], tx), c = parts.people?.contacts?.find(x => x.id === contact);
      if (!c || c.revoked) fail('not-found', 'Choose a current contact.'); if (!c.email) fail('failed-precondition', 'Add an email address for this contact first.');
      if (c.email.toLowerCase() === who.email) fail('invalid-argument', 'You cannot invite yourself.');
      tx.set(link(id), { owner: who.uid, contact, email: c.email.toLowerCase(), check: sha(code), expires: now() + INVITE_DAYS * 864e5, member: '', ended: false }); addAudit(tx, who.uid, audit, 'family invite created', who.uid);
    });
    return { code, expires: now() + INVITE_DAYS * 864e5 };
  }
  async function accept(who, { code }) {
    if (!invites()) fail('failed-precondition', 'Family access is not open yet.', { reason: 'not-open' });
    const bad = () => fail('not-found', 'This invitation does not work. Ask for a new one.');
    if (typeof code !== 'string' || !/^[\w-]{32}$/.test(code)) bad(); const id = sha(code).slice(0, 32);
    return db.runTransaction(async tx => {
      const l = (await tx.get(link(id))).data(); if (!l || !timingSafeEqual(Buffer.from(l.check), Buffer.from(sha(code))) || l.ended || l.expires < now() || l.email !== who.email || l.owner === who.uid || (l.member && l.member !== who.uid)) bad();
      const audit = (await tx.get(auditRef(l.owner))).data(); tx.set(link(id), { ...l, member: who.uid }); addAudit(tx, l.owner, audit, 'family invite accepted', who.uid); return { link: id };
    });
  }
  /* Reads the plan fresh each time, so ending someone's access works on their very next request. */
  async function family(who, { link: id, search }) {
    if (!invites()) fail('failed-precondition', 'Family access is not open yet.', { reason: 'not-open' });
    const no = () => fail('permission-denied', 'You do not have access to this plan.');
    if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) no();
    const l = (await link(id).get()).data(); if (!l || l.ended || !l.member || l.member !== who.uid) no();
    const { parts } = await load(l.owner, FAMILY_NEEDS), view = L.familyView(assemble(parts), l.contact); if (!view.allowed) no();
    await db.runTransaction(async tx => addAudit(tx, l.owner, (await tx.get(auditRef(l.owner))).data(), 'family view opened', who.uid));
    return search === undefined ? { view } : { results: L.searchView(view, String(search).slice(0, 80)) };
  }
  async function wipe(who) {
    recent(who);
    const links = await db.collection('fynxLegacyLinks').where('owner', '==', who.uid).get(); for (const d of links.docs) await d.ref.delete();
    await db.recursiveDelete(root(who.uid)); return { deleted: true };
  }

  async function handle(input, ctx) {
    const who = identity(ctx);
    if (!input || typeof input !== 'object' || input.expectedUid !== who.uid) fail('failed-precondition', 'Your account changed. Sign in again.', { reason: 'account-changed' });
    await rate(who.uid);
    switch (input.action) {
      case 'read': return read(who);
      case 'save': return save(who, input);
      case 'export': recent(who); return { plan: (await read(who)).plan };
      case 'audit': return checkAudit(who.uid);
      case 'invite': return invite(who, input);
      case 'accept': return accept(who, input);
      case 'family': return family(who, input);
      case 'delete': return wipe(who);
      /* These exist so that asking for them fails clearly. None may be built until legal and security approval. */
      case 'upload': case 'report': case 'release': case 'send': return fail('failed-precondition', 'This feature is switched off.', { reason: 'not-approved' });
      default: return fail('invalid-argument', 'Unknown request.');
    }
  }
  return { handle };
}
module.exports = { createService, LegacyError, SECTIONS };

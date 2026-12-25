'use strict';
const test = require('node:test'), a = require('node:assert/strict'), { randomUUID } = require('node:crypto');
const { FakeDB } = require('./fake-db.cjs'), { createService } = require('../service.cjs'), L = require('../../../legacy/model.js'), { connect } = require('../../../legacy/account.js');
const T0 = 1800000000000;
function setup(o = {}) { const s = { t: T0, db: new FakeDB(), mode: 'private-beta', invites: true }; s.svc = createService({ db: s.db, now: () => s.t, mode: () => s.mode, testers: () => ['alice', 'sam', 'eve'], invites: () => s.invites, ...o }); s.ctx = (uid, more = {}) => ({ auth: { uid, token: { email: uid + '@x.co', email_verified: true, auth_time: s.t / 1000 - 5, firebase: { sign_in_provider: 'password' }, ...more } } }); s.ask = (uid, body, more) => s.svc.handle({ expectedUid: uid, ...body }, s.ctx(uid, more)); return s; }
const sample = () => { const p = L.blank(); p.owner = 'Alice'; p.assets = [{ id: 'a1', steps: {}, ...L.clean('assets', { name: 'Broker', cat: 'brokerage', value: 777 }).value }, { id: 'a2', steps: {}, ...L.clean('assets', { name: 'Hidden', cat: 'bank', value: 888 }).value }]; p.contacts = [{ id: 'c1', grants: L.NO_GRANTS(), ...L.clean('contacts', { name: 'Sam', role: 'trusted', email: 'sam@x.co' }).value }]; p.messages = [{ id: 'm1', ...L.clean('messages', { title: 'For Sam', to: 'c1', body: 'Private words' }).value }]; return p; };
const client = (s, uid = 'alice', more) => connect({ uid, call: b => s.svc.handle(b, s.ctx(uid, more)) });
const code = c => e => e.code === c;
async function joined(s, plan = sample()) { const c = client(s); await c.load(); await c.save(plan); const inv = await s.ask('alice', { action: 'invite', contact: 'c1' }); const l = await s.ask('sam', { action: 'accept', code: inv.code }); return { c, link: l.link, inv, plan }; }

test('closed by default, to strangers, and to people outside the test group', async () => {
  const s = setup(); s.mode = 'off'; await a.rejects(s.ask('alice', { action: 'read' }), code('failed-precondition')); s.mode = 'private-beta';
  await a.rejects(s.svc.handle({ action: 'read' }, {}), code('unauthenticated')); await a.rejects(s.ask('alice', { action: 'read' }, { firebase: { sign_in_provider: 'anonymous' } }), code('unauthenticated')); await a.rejects(s.ask('alice', { action: 'read' }, { email_verified: false }), code('permission-denied')); await a.rejects(s.ask('mallory', { action: 'read' }), code('failed-precondition'));
  a.equal(typeof process.env.FYNX_LEGACY_MODE, 'undefined'); const real = createService({ db: new FakeDB() }); await a.rejects(real.handle({ expectedUid: 'alice', action: 'read' }, s.ctx('alice')), code('failed-precondition'));
});
test('a plan saves, reloads and stays with its owner', async () => {
  const s = setup(), c = client(s); await c.load(); await c.save(sample()); const back = await client(s).load(); a.equal(back.assets[0].value, 777); a.equal((await s.ask('eve', { action: 'read' })).plan.assets.length, 0);
  await a.rejects(s.svc.handle({ expectedUid: 'alice', action: 'read' }, s.ctx('eve')), code('failed-precondition')); a.equal(await c.save(sample()), false);
});
test('two devices cannot silently overwrite each other', async () => {
  const s = setup(), one = client(s), two = client(s), p = sample(); await one.load(); await two.load(); await one.save(p); const q = sample(); q.assets[0].value = 1; await a.rejects(two.save(q), e => e.code === 'aborted' && e.details.stale.includes('assets')); a.equal((await client(s).load()).assets[0].value, 777);
});
test('a repeated request applies once', async () => {
  const s = setup(), id = randomUUID(), body = { action: 'save', id, changes: [{ section: 'docs', revision: 0, data: { docs: [] } }] }; a.equal((await s.ask('alice', body)).revisions.docs, 1); a.equal((await s.ask('alice', body)).repeated, true); a.equal((await s.ask('alice', { action: 'read' })).revisions.docs, 1);
  await a.rejects(s.ask('alice', { ...body, changes: [{ section: 'docs', revision: 1, data: { docs: [] } }] }), code('already-exists'));
});
test('a lost reply is retried without saving twice', async () => { const s = setup(); let drop = true; const c = connect({ uid: 'alice', call: async b => { const r = await s.svc.handle(b, s.ctx('alice')); if (b.action === 'save' && drop) { drop = false; throw Object.assign(Error('lost'), { code: 'unavailable' }); } return r; } }); await c.load(); await c.save(sample()); a.equal((await s.ask('alice', { action: 'read' })).revisions.assets, 1); });
test('secrets, sample figures and invalid shares are refused by the server too', async () => {
  const s = setup(), put = (section, data) => s.ask('alice', { action: 'save', id: randomUUID(), changes: [{ section, revision: 0, data }] });
  await a.rejects(put('assets', { assets: [{ id: 'x', name: 'Wallet', cat: 'crypto', offline: 'legal winner thank year wave sausage worth useful legal winner thank yellow' }], shares: {} }), code('invalid-argument')); await a.rejects(put('people', { recipients: [], contacts: [{ id: 'c', name: 'A', role: 'trusted', note: 'PIN 4821' }] }), code('invalid-argument'));
  const dump = JSON.stringify([...s.db.data]); a.ok(!dump.includes('sausage') && !dump.includes('4821')); await a.rejects(put('assets', { assets: [], shares: { all: [{ to: 'x', pct: 300, rank: 'main' }], by: {} } }), code('invalid-argument'));
  await a.rejects(put('../users', {}), code('invalid-argument')); await a.rejects(put('__proto__', {}), code('invalid-argument'));
});
test('family access starts empty and shows only what is shared', async () => {
  const s = setup(), { c, link, plan } = await joined(s); let v = (await s.ask('sam', { action: 'family', link })).view; a.deepEqual([v.assets, v.docs, v.people, v.steps, v.messages], [[], [], [], [], []]);
  plan.contacts[0].grants.assets = ['a1']; await c.save(plan); v = (await s.ask('sam', { action: 'family', link })).view; const out = JSON.stringify(v); a.ok(out.includes('Broker')); for (const x of ['777', '888', 'Hidden', 'Private words', 'For Sam']) a.ok(!out.includes(x), x);
  a.deepEqual((await s.ask('sam', { action: 'family', link, search: 'hidden' })).results, []); a.equal((await s.ask('sam', { action: 'family', link, search: 'broker' })).results.length, 1);
  a.equal((await s.ask('sam', { action: 'read' })).plan.assets.length, 0);
});
test('ending access works on the next request', async () => { const s = setup(), { c, link, plan } = await joined(s); plan.contacts[0].grants.assets = ['a1']; await c.save(plan); await s.ask('sam', { action: 'family', link }); plan.contacts[0].revoked = '2026-12-24'; await c.save(plan); await a.rejects(s.ask('sam', { action: 'family', link }), code('permission-denied')); await a.rejects(s.ask('sam', { action: 'family', link, search: 'broker' }), code('permission-denied')); });
test('invitations cannot be guessed, borrowed, reused late or self-issued', async () => {
  const s = setup(), c = client(s); await c.load(); await c.save(sample()); const inv = await s.ask('alice', { action: 'invite', contact: 'c1' });
  await a.rejects(s.ask('eve', { action: 'accept', code: inv.code }), code('not-found')); await a.rejects(s.ask('sam', { action: 'accept', code: 'x'.repeat(32) }), code('not-found')); await a.rejects(s.ask('alice', { action: 'accept', code: inv.code }), code('not-found'));
  a.ok(!JSON.stringify([...s.db.data]).includes(inv.code)); s.t += 8 * 864e5; await a.rejects(s.ask('sam', { action: 'accept', code: inv.code }), code('not-found'));
  await a.rejects(s.ask('eve', { action: 'family', link: 'a'.repeat(32) }), code('permission-denied')); s.invites = false; await a.rejects(s.ask('alice', { action: 'invite', contact: 'c1' }), code('failed-precondition'));
});
test('another person cannot use a member’s link', async () => { const s = setup(), { link } = await joined(s); await a.rejects(s.ask('eve', { action: 'family', link }), code('permission-denied')); });
test('sensitive actions need a recent sign-in', async () => {
  const s = setup(), c = client(s); await c.load(); await c.save(sample()); const old = { auth_time: T0 / 1000 - 3600 }; for (const action of ['invite', 'export', 'delete']) await a.rejects(s.ask('alice', { action, contact: 'c1' }, old), e => e.details?.reason === 'sign-in-again', action);
  const later = client(s, 'alice', old), p = await later.load(); p.assets[0].value = 5; await later.save(p); p.contacts[0].grants.amounts = true; await a.rejects(later.save(p), e => e.details?.reason === 'sign-in-again');
});
test('uploads, death reports, release and message sending cannot be used', async () => { const s = setup(); for (const action of ['upload', 'report', 'release', 'send']) await a.rejects(s.ask('alice', { action }), e => e.details?.reason === 'not-approved', action); });
test('history shows tampering', async () => {
  const s = setup(); await joined(s); let h = await s.ask('alice', { action: 'audit' }); a.equal(h.intact, true); a.ok(h.entries.some(e => e.action === 'family invite accepted')); a.ok(!JSON.stringify(h).includes('sam'));
  const key = [...s.db.data.keys()].find(k => k.includes('/audit/')), e = s.db.read(key); s.db.seed(key, { ...e, action: 'changed' }); a.equal((await s.ask('alice', { action: 'audit' })).intact, false); s.db.data.delete([...s.db.data.keys()].filter(k => k.includes('/audit/')).at(-1)); s.db.seed(key, e); a.equal((await s.ask('alice', { action: 'audit' })).intact, false);
});
test('deleting removes the plan and every family link', async () => { const s = setup(), { link } = await joined(s); await s.ask('alice', { action: 'delete' }); a.equal([...s.db.data.keys()].filter(k => k.startsWith('fynxLegacyUsers/alice') || k.startsWith('fynxLegacyLinks')).length, 0); await a.rejects(s.ask('sam', { action: 'family', link }), code('permission-denied')); });
test('too many requests are slowed down', async () => { const s = setup(); for (let i = 0; i < 60; i++) await s.ask('eve', { action: 'read' }); await a.rejects(s.ask('eve', { action: 'read' }), code('resource-exhausted')); s.t += 60000; await s.ask('eve', { action: 'read' }); });

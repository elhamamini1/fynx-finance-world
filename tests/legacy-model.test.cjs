'use strict';
const test = require('node:test'), a = require('node:assert/strict'), L = require('../legacy/model.js');
const NOW = '2026-12-24';
const asset = (id, o = {}) => ({ id, steps: {}, ...L.clean('assets', { name: id, cat: 'bank', value: 100, ...o }).value });
const contact = (id, o = {}) => ({ id, grants: L.NO_GRANTS(), ...L.clean('contacts', { name: 'Name ' + id, role: 'trusted', phone: '+1 208 555 0100', ...o }).value });
const plan = (o = {}) => Object.assign(L.blank(), o);

test('an unknown value stays unknown and is never counted as zero', () => {
  const p = plan({ assets: [asset('x', { value: '' }), asset('y', { value: 50 })] }), t = L.totals(p);
  a.equal(p.assets[0].value, null); a.equal(p.assets[0].basis, 'unknown'); a.deepEqual(t.unknown, ['x']); a.equal(t.assets, 50); a.equal(t.known, 1); a.equal(t.count, 2);
});
test('a trading firm’s balance and insurance cover are never counted as wealth', () => {
  const p = plan({ assets: [asset('f', { cat: 'funded', value: 150000 }), asset('g', { own: 'firm', value: 9 }), asset('i', { cat: 'insurance', value: 500000 }), asset('d', { cat: 'debt', value: 30 }), asset('b')] }), t = L.totals(p);
  a.equal(t.assets, 100); a.equal(t.debts, 30); a.equal(t.net, 70); a.equal(t.insurance, 500000); a.deepEqual(t.firm, ['f', 'g']); a.deepEqual(L.estateAssets(p).map(x => x.id), ['b']);
});
test('shared ownership counts only my part, and other currencies are listed instead of guessed', () => {
  const t = L.totals(plan({ assets: [asset('h', { own: 'joint', pct: 50, value: 400 }), asset('e', { currency: 'EUR', value: 77 }), asset('z', { archived: true })] }));
  a.equal(t.assets, 200); a.deepEqual(t.other, ['e']); a.equal(t.count, 2);
});
test('invalid shares are refused', () => {
  const ids = new Set(['a', 'b']), r = (to, pct, rank = 'main') => ({ to, pct, rank });
  for (const bad of [[r('a', 60)], [r('a', 60), r('b', 50)], [r('a', -10), r('b', 110)], [r('a', 50), r('a', 50)], [r('zz', 100)], [r('a', NaN)], [r('a', 100, 'backup')], [r('a', 0), r('b', 100)], [r('a', 100, 'x')], [r('a', 100), r('b', 40, 'backup')]]) a.notEqual(L.checkShares(bad, ids), '', JSON.stringify(bad));
  a.equal(L.checkShares([r('a', 33.33), r('b', 66.67), r('b', 100, 'backup')], ids), ''); a.equal(L.checkShares([], ids), '');
});
test('planned amounts follow asset shares first, then the shares for everything else', () => {
  const p = plan({ assets: [asset('x', { value: 1000 }), asset('y', { value: 500 }), asset('u', { value: '' })], recipients: [{ id: 'a' }, { id: 'b' }] });
  p.shares.all = [{ to: 'a', pct: 100, rank: 'main' }]; p.shares.by.y = [{ to: 'a', pct: 20, rank: 'main' }, { to: 'b', pct: 80, rank: 'main' }];
  a.deepEqual(L.planned(p), { by: { a: 1100, b: 400 }, open: 0 }); p.shares.all = []; a.deepEqual(L.planned(p), { by: { a: 100, b: 400 }, open: 1000 });
});
test('a provider record that disagrees with the plan is flagged', () => {
  const p = plan({ assets: [asset('x', { onFile: 'b' })], recipients: [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }] }); p.shares.all = [{ to: 'a', pct: 100, rank: 'main' }];
  a.match(L.conflicts(p)[0].text, /Bo on file/); p.assets[0].onFile = 'a'; a.equal(L.conflicts(p).length, 0);
});
test('recovery phrases, keys, passwords and account numbers are refused in every text field', () => {
  const bad = ['legal winner thank year wave sausage worth useful legal winner thank yellow', '1. legal 2. winner 3. thank 4. year 5. wave 6. sausage 7. worth 8. useful 9. legal 10. winner 11. thank 12. yellow', 'e9873d79c6d87dc0fb6a5778633389f4453213303da61f20bd67fc233aa33262', '5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ', 'xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi', 'password: hunter2', 'PIN 4821', '4111 1111 1111 1111', 'account number 123456789'];
  for (const s of bad) { a.notEqual(L.secretIn(s), '', s); a.ok(L.clean('assets', { name: 'x', cat: 'crypto', offline: s }).errors, s); }
  for (const s of ['The PIN is kept by Omar', 'Safe deposit box 214 at the Main Street branch. Ask Omar for the key.', 'Call the firm and ask for its process after a death', 'Yellow folder, top drawer, office desk']) a.equal(L.secretIn(s), '', s);
  a.ok(L.clean('contacts', { name: 'A', role: 'trusted', phone: '+992 90 123 4567 8901' }).value);
});
test('loading a damaged or hostile backup keeps only clean records', () => {
  a.throws(() => L.cleanPlan({ v: 2 })); a.throws(() => L.cleanPlan(null));
  const raw = plan({ assets: [asset('ok'), asset('ok'), { ...asset('p'), first: 'password: abc123' }, { id: '<b>', name: 'x', cat: 'bank' }, { ...asset('n'), value: -5 }], contacts: [{ ...contact('c', { revoked: NOW }), grants: { steps: true, people: true, assets: ['ok'], amounts: true, docs: [], business: true } }] });
  raw.shares.all = [{ to: 'nobody', pct: 100, rank: 'main' }]; raw.extra = 1; const p = L.cleanPlan(JSON.parse(JSON.stringify(raw)));
  a.deepEqual(p.assets.map(x => x.id), ['ok']); a.deepEqual(p.shares.all, []); a.deepEqual(p.contacts[0].grants, L.NO_GRANTS()); a.equal(p.extra, undefined);
});

function shared() {
  const p = plan({ owner: 'Jo', assets: [asset('one', { cat: 'brokerage', value: 777, first: 'Call them' }), asset('two', { value: 888 }), asset('btc', { cat: 'crypto', holder: 'c2', offline: 'Deposit box' })], contacts: [contact('c1'), contact('c2', { role: 'attorney' }), contact('c3', { role: 'backup' })], docs: [{ id: 'd1', ...L.clean('docs', { name: 'Will', cat: 'will', state: 'signed', where: 'Lawyer office' }).value }, { id: 'd2', ...L.clean('docs', { name: 'Tax 2025', cat: 'tax' }).value }], messages: [{ id: 'm', ...L.clean('messages', { title: 'Hi', to: 'c1', body: 'Private words' }).value }] });
  p.emergency = { first: 'c2', steps: ['Call the attorney'] }; return p;
}
test('a new contact sees nothing until something is shared', () => { const v = L.familyView(shared(), 'c1'); a.equal(v.allowed, true); for (const k of ['steps', 'people', 'assets', 'docs', 'business', 'messages']) a.equal(v[k].length, 0, k); a.equal(v.first, ''); });
test('family members see only approved records, and amounts only with permission', () => {
  const p = shared(), g = p.contacts[0].grants; g.assets = ['one']; g.docs = ['d1']; let v = L.familyView(p, 'c1'), s = JSON.stringify(v);
  a.deepEqual(v.assets.map(x => x.name), ['one']); for (const hidden of ['777', '888', 'two', 'Tax 2025', 'Private words', 'Hi']) a.ok(!s.includes(hidden), hidden);
  g.amounts = true; v = L.familyView(p, 'c1'); s = JSON.stringify(v); a.ok(s.includes('777') && !s.includes('888'));
  a.equal(L.searchView(v, 'tax').length, 0); a.equal(L.searchView(v, 'will').length, 1);
});
test('ending access hides everything, everywhere', () => { const p = shared(); p.contacts[0].grants = { steps: true, people: true, assets: ['one'], amounts: true, docs: ['d1'], business: true }; p.contacts[0].revoked = NOW; const v = L.familyView(p, 'c1'); a.equal(v.allowed, false); a.equal(v.assets.length + v.docs.length + v.people.length + v.steps.length, 0); a.equal(L.searchView(v, 'one').length, 0); a.equal(L.familyView(p, 'nobody').allowed, false); });
test('messages are never part of what a family member can open', () => { const p = shared(); p.contacts[0].grants = { steps: true, people: true, assets: ['one', 'two'], amounts: true, docs: ['d1', 'd2'], business: true }; a.deepEqual(L.familyView(p, 'c1').messages, []); });

test('silence never releases anything, however long it lasts', () => {
  const c = { on: true, every: 30, contact: 'c', last: '2026-01-01' };
  for (let d = 0; d < 4000; d += 7) { const s = L.checkState(c, L.addDays('2026-01-01', d)); a.deepEqual(s.releases, []); a.ok(['ok', 'soon', 'due', 'reminded', 'reminded again', 'ask contact'].includes(s.state)); }
  a.equal(L.checkState(c, '2026-01-31').state, 'due'); a.equal(L.checkState(c, '2026-02-14').state, 'ask contact'); a.equal(L.checkState({ ...c, on: false }).state, 'off');
});
test('a report is blocked by any single problem, and even a clean one releases nothing', () => {
  const good = { ...L.newCase(), identity: true, evidence: true, authority: true, ownerNotified: true, waitDone: true, final: true, reviews: { r1: 'approve', r2: 'approve' } };
  a.deepEqual(L.reviewCase(good), { blocked: [], passes: true, released: false, live: false });
  for (const change of [{ identity: false }, { evidence: false }, { authority: false }, { ownerNotified: false }, { waitDone: false }, { final: false }, { dispute: true }, { revoked: true }, { reviews: { r1: 'approve' } }, { reviews: { r1: 'approve', r2: 'reject' } }, { reviews: { r1: 'approve', r2: 'approve', r3: 'reject' } }, { reviews: { claimant: 'approve', r1: 'approve' } }, { reviews: { claimant: 'approve', r1: 'approve', r2: 'approve' } }]) { const r = L.reviewCase({ ...good, ...change }); a.equal(r.passes, false, JSON.stringify(change)); a.equal(r.released, false); }
});
test('every sensitive switch is off', () => { a.ok(Object.isFrozen(L.FLAGS)); for (const [k, v] of Object.entries(L.FLAGS)) a.equal(v, false, k); });

test('score covers only what applies and explains every point', () => {
  const p = L.blank(); a.equal(L.score(p, NOW).score, 0); a.deepEqual(L.score(p, NOW).parts.map(x => x.max), [15, 15, 15, 10, 10, 10]);
  p.settings.crypto = 'yes'; p.settings.business = 'yes'; const s = L.score(p, NOW); a.equal(s.max, 100); for (const x of s.parts) a.equal(x.max, x.items.reduce((n, i) => n + i.pts, 0));
});
test('a finished plan scores 100', () => {
  const p = shared(); p.assets.forEach(x => { x.first = 'Call'; }); p.recipients = [{ id: 'r', name: 'R' }]; p.shares.all = [{ to: 'r', pct: 100, rank: 'main' }]; p.sharesReviewed = NOW; p.check = { on: true, every: 90, contact: 'c1', last: NOW }; p.guide = { made: NOW, changed: NOW, parts: {} }; p.rehearsals = [{ on: NOW, gaps: [] }];
  a.equal(L.score(p, NOW).score, 100);
});
test('suggestions name the crypto gap from the brief', () => { const p = plan({ assets: ['a', 'b', 'c'].map(i => asset(i, { cat: 'crypto' })) }); a.ok(L.suggestions(p, NOW).some(s => s.text === 'You recorded 3 crypto assets, but none has a recovery contact.')); p.contacts = [contact('k')]; p.assets[0].holder = 'k'; a.ok(L.suggestions(p, NOW).some(s => /but 2 have no recovery contact/.test(s.text))); });
test('a rehearsal finds missing answers and answers the person cannot see, and grants nothing', () => {
  const p = shared(), before = JSON.stringify(p), r = L.rehearsal(p, 'c1'), ans = Object.fromEntries(r.questions.map(q => [q.id, 'I cannot find this'])), m = L.markRehearsal(r.questions, ans, 'Sam');
  a.ok(m.gaps.includes('first')); a.match(m.results.find(x => x.id === 'first').note, /Sam cannot see it/); a.ok(!r.questions.find(q => q.id === 'first').options.includes('Name c2')); a.equal(JSON.stringify(p), before);
  Object.assign(p.contacts[0].grants, { steps: true, people: true, assets: ['btc'], docs: ['d1'] }); const r2 = L.rehearsal(p, 'c1'), all = Object.fromEntries(r2.questions.map(q => [q.id, q.truth[0]])); for (const q of r2.questions) a.ok(q.options.includes(q.truth[0]), q.id); a.deepEqual(L.markRehearsal(r2.questions, all, 'Sam').gaps, []);
});
test('the family guide holds no amounts, and skips parts the owner turned off', () => { const p = shared(); let g = L.guide(p, NOW), s = JSON.stringify(g); for (const n of ['777', '888', 'Private words']) a.ok(!s.includes(n)); a.equal(g.secret, ''); a.ok(s.includes('Deposit box') === false); p.guide.parts.docs = false; a.ok(!L.guide(p, NOW).sections.some(x => /papers/.test(x.title))); p.assets[0].first = 'password: abc123'; a.notEqual(L.guide(p, NOW).secret, ''); });

const money = () => ({ v: 1, accounts: [{ id: 'm1', name: 'Broker', type: 'broker', balance: 25000 }, { id: 'm2', name: 'Savings', type: 'bank', balance: 10000 }, { id: 'm3', name: 'Overdrawn', type: 'bank', balance: -40 }], funded: [{ id: 'f1', name: 'Eval', balance: 100000 }] });
test('sharing from Money needs a choice, never doubles, and skips firm balances in totals', () => {
  let n = 0; const id = () => 'n' + ++n, p = L.blank(), list = L.moneyRecords(money(), NOW); a.equal(p.assets.length, 0);
  a.equal(L.addShared(p, 'money', list, ['account:m1', 'funded:f1'], id, NOW), 2); a.equal(L.addShared(p, 'money', list, ['account:m1', 'funded:f1'], id, NOW), 0); a.equal(p.assets.length, 2); a.equal(L.totals(p).assets, 25000); a.equal(p.sources[0].granted, NOW);
  p.assets.push(asset('hand', { name: ' savings ', cat: 'bank' })); a.equal(L.compare(p, 'money', list).find(r => r.key === 'account:m2').alike, 'hand'); L.addShared(p, 'money', list, ['account:m3'], id, NOW); a.equal(L.totals(p).debts, 40);
});
test('changed, missing and ended sharing keep the family instructions', () => {
  const p = L.blank(), m = money(); let n = 0; L.addShared(p, 'money', L.moneyRecords(m, NOW), ['account:m1', 'account:m2'], () => 'n' + ++n, NOW); p.assets[0].first = 'Ask for the estate team';
  m.accounts[0].balance = 26000; m.accounts[0].name = 'New broker'; m.accounts.splice(1, 1); L.refresh(p, 'money', L.moneyRecords(m, NOW), NOW);
  a.equal(p.assets[0].value, 26000); a.equal(p.assets[0].name, 'Broker'); a.equal(p.assets[0].link.state, 'changed'); a.equal(p.assets[1].link.state, 'missing'); a.equal(p.assets[1].value, 10000);
  L.endSharing(p, 'money', NOW); m.accounts[0].balance = 1; a.equal(L.refresh(p, 'money', L.moneyRecords(m, NOW), NOW), 0); a.equal(p.assets[0].value, 26000); a.equal(p.assets[0].first, 'Ask for the estate team'); a.equal(p.assets[0].basis, 'manual');
  L.addShared(p, 'money', L.moneyRecords(m, NOW), ['account:m1'], () => 'x', NOW); a.equal(p.assets.length, 2); a.equal(p.assets[0].first, 'Ask for the estate team'); a.equal(p.assets[0].value, 1);
  const again = L.cleanPlan(JSON.parse(JSON.stringify(p))); a.equal(again.assets[0].link.state, 'live');
});
test('a My Money backup from the main FYNX site can be read', () => { const r = L.moneyBackup({ app: 'FYNX Money', version: 1, exported: '2026-12-20T10:00:00Z', records: { 'money.assets': [{ id: 'h', name: 'House', kind: 'property', value: 300000 }, { id: 'gone', x: 1 }], 'money.holdings': [{ id: 'b', name: 'Bitcoin', kind: 'crypto', value: 50000 }], 'money.debts': [{ id: 'd', name: 'Mortgage', kind: 'mortgage', balance: 9 }], 'money.policies': [{ id: 'p', name: 'Life', kind: 'life' }] } }); a.deepEqual(r.map(x => [x.cat, x.value]), [['property', 300000], ['crypto', 50000], ['debt', 9], ['insurance', null]]); a.equal(r[0].at, '2026-12-20'); a.throws(() => L.moneyBackup({ app: 'x' })); });

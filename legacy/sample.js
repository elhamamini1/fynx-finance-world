/* A made-up family, so the workspace can be explored before anything real is entered. Gaps are left in on purpose. */
(function (root) {
  'use strict';
  const L = root.FynxLegacy || require('./model.js');
  function sample(now = L.today()) {
    const ago = n => L.addDays(now, -n), rec = (kind, id, raw, more = {}) => ({ id, ...L.clean(kind, raw).value, ...more });
    const p = L.blank(); p.sample = true; p.owner = 'Jordan Reyes'; Object.assign(p.settings, { crypto: 'yes', business: 'yes' });
    const as = (id, raw, more) => p.assets.push(rec('assets', id, { valued: ago(12), reviewed: ago(40), ...raw }, { steps: {}, ...more }));
    as('s1', { name: 'Everyday checking', cat: 'bank', provider: 'Example Bank', value: 18430, last4: '4821', first: 'Call the bank and ask for the estate team.' });
    as('s2', { name: 'Stock broker', cat: 'brokerage', provider: 'Example Brokerage', value: 64200, last4: '0092', first: 'Contact the firm and ask for its process after a death.', onFile: 'r1', confirmed: ago(90) });
    as('s3', { name: 'Bitcoin savings', cat: 'crypto', value: 50000, basis: 'estimate', coin: 'btc', custody: 'self', wallet: 'ledger', holder: 'c3', offline: 'Sealed letter in the bank deposit box', first: 'Ask Omar before touching the device.' }, { steps: { device: true, phrase: true, separate: true, told: true } });
    as('s4', { name: 'Exchange account', cat: 'crypto', provider: 'Coinbase', value: 7600, coin: 'other', custody: 'held', wallet: 'coinbase', first: 'Use the official form for a deceased account holder.' });
    as('s5', { name: 'Family home', cat: 'property', value: 420000, basis: 'estimate', own: 'joint', pct: 50, first: 'The deed is with the attorney.' });
    as('s6', { name: 'Home loan', cat: 'debt', provider: 'Example Bank', value: 186000, own: 'joint', pct: 50 });
    as('s7', { name: 'Reyes Design Studio', cat: 'business', value: '', first: 'Speak to Lena, who can run it for now.' });
    as('s8', { name: 'Gold coins', cat: 'metals', value: 9400, basis: 'estimate' });
    as('s9', { name: 'Life insurance', cat: 'insurance', provider: 'Example Life', value: 250000, first: 'Ask the insurer for a claim form.', onFile: 'r1' });
    as('s10', { name: 'Funded $100K account', cat: 'funded', provider: 'Example Trading Firm', value: 103240, first: 'Ask the firm about any unpaid payout.' });
    p.recipients = [rec('recipients', 'r1', { name: 'Maya Reyes', kind: 'person', relation: 'Wife' }), rec('recipients', 'r2', { name: 'Leo Reyes', kind: 'person', relation: 'Son' }), rec('recipients', 'r3', { name: 'River Food Bank', kind: 'charity', relation: 'Charity' })];
    p.shares.all = [{ to: 'r1', pct: 70, rank: 'main' }, { to: 'r2', pct: 30, rank: 'main' }]; p.shares.by.s8 = [{ to: 'r3', pct: 100, rank: 'main' }]; p.sharesReviewed = ago(60);
    const who = (id, raw, g = {}) => p.contacts.push(rec('contacts', id, raw, { grants: { ...L.NO_GRANTS(), ...g } }));
    who('c1', { name: 'Maya Reyes', role: 'trusted', phone: '+1 208 555 0134', email: 'maya@example.com' }, { steps: true, people: true, assets: ['s1', 's2', 's3', 's9'], docs: ['d1'] });
    who('c2', { name: 'Dana Whitlock', role: 'attorney', org: 'Whitlock Estate Law', phone: '+1 208 555 0177', email: 'dana@example.com' });
    who('c3', { name: 'Omar Haddad', role: 'backup', phone: '+1 208 555 0112' }, { steps: true });
    who('c4', { name: 'Lena Park', role: 'interim', org: 'Reyes Design Studio', phone: '+1 208 555 0190' }, { business: true });
    const doc = (id, raw, v = []) => p.docs.push(rec('docs', id, raw, { versions: v }));
    doc('d1', { name: 'Will', cat: 'will', state: 'signed', where: 'Whitlock Estate Law, client file', reviewed: ago(200) }, [{ on: ago(200), note: 'Signed version' }]);
    doc('d2', { name: 'Financial power of attorney', cat: 'power', state: 'signed', where: 'Home office, yellow folder', expires: L.addDays(now, 45) }); doc('d3', { name: 'Life insurance policy', cat: 'insurance', state: 'signed' }); doc('d4', { name: 'Studio operating agreement', cat: 'business', state: 'draft', where: 'Shared drive, Legal folder' });
    p.businesses = [rec('businesses', 'b1', { name: 'Reyes Design Studio', asset: 's7', interim: 'c4', adviser: 'c2', agreement: 'd4', holders: 'Lena Park, 20%', ip: 'reyesdesign.example and the studio name', wish: 'Keep the team together. Offer Lena first choice to buy.' }, { cover: { payroll: 'c4', customers: 'c4', banking: '', suppliers: '', systems: '', legal: 'c2' }, done: { holders: true } })];
    p.messages = [rec('messages', 'm1', { title: 'For Leo, on hard days', to: 'c1', body: 'A short sample letter. Yours stays private, and separate from money instructions.', review: L.addDays(now, 120) })];
    p.check = { on: true, every: 90, contact: 'c1', last: ago(71) }; p.emergency = { first: 'c2', steps: ['Ask Dana what to do about the will.', 'Do not sign in to any account as Jordan.', 'Leave the crypto device alone until Omar can help.'] };
    p.incapacity = { doc: 'd2', rep: 'c1', scope: 'Paying household bills', expires: L.addDays(now, 45), ended: '', checked: ago(200) }; p.log = [{ t: Date.now(), text: 'Sample plan loaded' }];
    return p;
  }
  if (typeof module === 'object' && module.exports) module.exports = { sample }; else root.FynxLegacySample = sample;
})(typeof self !== 'undefined' ? self : this);

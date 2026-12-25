/* FYNX Legacy rules: record checks, totals, sharing, score, rehearsal and practice cases.
   The app and the server load this same file, so both apply the same rules.
   Nothing here can release a document, move money or decide that someone has died. */
(function (root) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const WORDS = new Set((node ? require('./phrase-words.js') : root.FynxPhraseWords || '').split(' '));

  const JOIN = new Set('the and for with are was were his her has had not from but they them who our your you this that then than will can into out all any its when what where which how been have ask call his him she use may must should would there their about after before keep kept only also'.split(' '));

  /* Sensitive parts stay off until security testing and legal review are finished. The server has its own switch as well. */
  const FLAGS = Object.freeze({ accountStorage: false, familyInvites: false, documentUploads: false, reminderDelivery: false, caseReview: false, messageDelivery: false, mediaMessages: false, aiProvider: false, billing: false });

  const CATS = { crypto: 'Cryptocurrency', bank: 'Bank accounts', brokerage: 'Brokerage accounts', retirement: 'Retirement accounts', property: 'Real estate', business: 'Businesses', metals: 'Gold and silver', collectibles: 'Collectibles', ip: 'Intellectual property', domains: 'Domains and online businesses', other: 'Other assets', insurance: 'Insurance policies', funded: 'Funded trading accounts', debt: 'Debts' };
  const NOT_ESTATE = new Set(['funded', 'insurance', 'debt']);
  const OWN = { sole: 'Only me', joint: 'Shared with someone', trust: 'Held in a trust', company: 'Held by a company', firm: 'Belongs to a trading firm' };
  const BASIS = { manual: 'Entered by hand', estimate: 'My estimate', linked: 'From FYNX Money', unknown: 'Not known' };
  const WALLETS = { ledger: 'Ledger', trezor: 'Trezor', phantom: 'Phantom', coinbase: 'Coinbase', other: 'Other wallet or exchange' };
  const COINS = { btc: 'Bitcoin', eth: 'Ethereum', sol: 'Solana', other: 'Other or several' };
  const ROLES = { trusted: 'Trusted contact', beneficiary: 'Intended beneficiary', estate: 'Estate representative', backup: 'Backup contact', attorney: 'Attorney', adviser: 'Financial adviser', incapacity: 'Incapacity representative', reviewer: 'Independent reviewer', interim: 'Interim business manager' };
  const DOCS = { will: 'Wills', trust: 'Trust records', power: 'Powers of attorney', insurance: 'Insurance documents', property: 'Property records', statement: 'Financial statements', business: 'Business agreements', tax: 'Tax records', instructions: 'Personal instructions', family: 'Family documents' };
  const CONTINUITY = { payroll: 'Paying staff', banking: 'Business bank approvals', customers: 'Talking to customers', suppliers: 'Paying suppliers', systems: 'Websites, domains and systems', legal: 'Contracts and filings' };
  const SUCCESSION = { agreement: 'Ownership agreement found and dated', holders: 'Other owners listed', valuation: 'Value estimated', transfer: 'Attorney asked how ownership passes', insurance: 'Business insurance checked' };
  const SELF_STEPS = { device: 'I wrote down where the device is kept', phrase: 'The recovery phrase is stored offline, away from the device', separate: 'The phrase and the device are in different places', extra: 'I noted whether an extra passphrase exists, not what it is', told: 'My recovery contact knows they have this job', warn: 'My family knows never to type the phrase into a website' };
  const HELD_STEPS = { process: 'I found the provider’s official process for a death', papers: 'My estate representative knows court papers may be needed', email: 'The email address on the account is recorded', told: 'My recovery contact knows they have this job', nologin: 'My family knows not to sign in as me' };
  const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'JPY', 'AED', 'SAR', 'TJS', 'INR', 'TRY'];
  const EVERY = { 30: 'Every 30 days', 60: 'Every 60 days', 90: 'Every 90 days', 180: 'Every 180 days' };

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const isDay = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) return false; const d = new Date(+m[1], m[2] - 1, +m[3]); return iso(d) === s; };
  const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const between = (a, b) => { const t = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / 864e5); };
  const today = () => iso(new Date());
  const fresh = (day, now, days = 365) => !!day && between(day, now) <= days;

  /* ---- Things that must never be saved ---- */
  function secretIn(value, phone) {
    const s = String(value ?? '');
    if (!s) return '';
    let run = 0, plain = 0;
    /* Some wallets use other lists, so 12 short words in a row with no everyday joining word also count. */
    for (const w of s.toLowerCase().replace(/\b\d+[.)]?/g, ' ').split(/\s+/).filter(Boolean)) { plain = /^[a-z]{3,8}$/.test(w) && !JOIN.has(w) ? plain + 1 : 0; if (plain >= 12) return 'This looks like a wallet recovery phrase.'; }
    for (const w of s.toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ')) { run = WORDS.has(w) ? run + 1 : 0; if (run >= 11) return 'This looks like a wallet recovery phrase.'; }
    if (/(^|[^0-9a-f])(0x)?[0-9a-f]{64}([^0-9a-f]|$)/i.test(s) || /\b[5KL][1-9A-HJ-NP-Za-km-z]{50,51}\b/.test(s) || /\b[xyz]prv[1-9A-HJ-NP-Za-km-z]{40,}/.test(s) || /\b[1-9A-HJ-NP-Za-km-z]{86,90}\b/.test(s) || /BEGIN [A-Z ]*PRIVATE KEY/.test(s)) return 'This looks like a private key.';
    if (/\b(pass ?word|pass ?code|pass ?phrase|pin|seed phrase|recovery phrase)\b\s*[:=]\s*\S/i.test(s) || /\bpin\b\D{0,8}\d{4,}/i.test(s) || /\bpassword is\s+\S*[\d!@#$%^&*]\S*/i.test(s)) return 'This looks like a password or PIN.';
    if (!phone && (/(?:\d[ -]?){12,}/.test(s) || /\b(account|acct|routing|iban|card)\b\D{0,14}\d{7,}/i.test(s))) return 'This looks like a full account number.';
    return '';
  }
  const REFUSE = ' FYNX Legacy never stores these. Write where it is kept, or who to ask, instead.';

  /* ---- Record formats ---- */
  const t = (label, max = 80, o = {}) => ({ t: 'text', label, max, ...o }), pick = (label, of, o = {}) => ({ t: 'pick', label, of, ...o }), day = (label, o = {}) => ({ t: 'day', label, ...o }), num = (label, o = {}) => ({ t: 'num', label, min: 0, max: 1e12, ...o }), ref = (label, o = {}) => ({ t: 'ref', label, ...o }), yes = label => ({ t: 'yes', label });
  const FORMS = {
    assets: { name: t('Name', 60, { need: 1 }), cat: pick('Type', CATS, { need: 1 }), provider: t('Provider', 60), value: num('Value today', { blank: 1 }), currency: pick('Currency', Object.fromEntries(CURRENCIES.map(c => [c, c])), { def: 'USD' }), own: pick('Who owns it', OWN, { def: 'sole' }), pct: num('My share, %', { def: 100, min: 0.01, max: 100 }), basis: pick('Where the value comes from', BASIS, { def: 'manual' }), valued: day('Value checked on'), reviewed: day('Record reviewed on'), last4: t('Last 4 digits of the account', 4, { re: /^[A-Za-z0-9]{0,4}$/, bad: 'Use up to 4 letters or digits.' }), first: t('First step for my family', 240), archived: yes('Archived'), onFile: ref('Named on file with the provider'), confirmed: day('Checked with the provider on'), coin: pick('Asset', COINS, { def: '' }), custody: pick('Who holds it', { self: 'I hold the keys', held: 'A company holds it' }, { def: '' }), wallet: pick('Wallet or exchange', WALLETS, { def: '' }), holder: ref('Recovery contact'), offline: t('Where the offline instructions are kept', 160) },
    recipients: { name: t('Name', 60, { need: 1 }), kind: pick('Type', { person: 'Person', charity: 'Charity', trust: 'Trust', other: 'Other' }, { def: 'person' }), relation: t('Relationship', 40), note: t('Notes', 240) },
    contacts: { name: t('Name', 60, { need: 1 }), role: pick('Role', ROLES, { need: 1 }), phone: t('Phone', 30, { phone: 1 }), email: t('Email', 120, { re: /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, bad: 'Enter a full email address.' }), org: t('Company or firm', 60), note: t('Notes', 240), revoked: day('Access ended on') },
    docs: { name: t('Document name', 80, { need: 1 }), cat: pick('Type', DOCS, { need: 1 }), state: pick('Status', { missing: 'Not started', draft: 'In progress', signed: 'Signed or final' }, { def: 'draft' }), where: t('Where it is kept', 160), tags: t('Tags, separated by commas', 80), expires: day('Expires on'), reviewed: day('Last reviewed on') },
    businesses: { name: t('Business name', 60, { need: 1 }), asset: ref('Matching asset'), interim: ref('Who runs it for now'), adviser: ref('Key adviser'), agreement: ref('Ownership agreement'), holders: t('Other owners', 240), ip: t('Trademarks, domains and other property', 240), wish: t('What I would like to happen', 400) },
    messages: { title: t('Title', 80, { need: 1 }), to: ref('For', { need: 1 }), body: t('Message', 5000, { need: 1, long: 1 }), review: day('Review on') }
  };
  function checkText(f, v) {
    if (v.length > f.max) return `Use ${f.max} characters or fewer.`;
    if (f.re && !f.re.test(v)) return f.bad;
    const secret = secretIn(v, f.phone); return secret ? secret + REFUSE : '';
  }
  /* Returns {value, errors}. Unknown fields are dropped. An empty value stays null and is never turned into zero. */
  function clean(kind, raw) {
    const form = FORMS[kind], value = {}, errors = {};
    if (!form) throw Error('Unknown record type.');
    for (const [k, f] of Object.entries(form)) {
      let v = raw?.[k]; if (typeof v === 'string') v = v.trim();
      const empty = v === undefined || v === null || v === '';
      if (empty && f.need) { errors[k] = `${f.t === 'pick' || f.t === 'ref' ? 'Choose' : 'Enter'} ${f.label.toLowerCase()}.`; continue; }
      if (f.t === 'text') { v = empty ? '' : String(v); const bad = checkText(f, v); if (bad) errors[k] = bad; else value[k] = v; }
      else if (f.t === 'num') { if (empty) { value[k] = f.blank ? null : f.def ?? 0; continue; } const n = typeof v === 'number' ? v : Number(String(v).replace(/[$,%\s]/g, '').replace('−', '-')); if (!Number.isFinite(n) || n < f.min || n > f.max) errors[k] = f.max <= 100 ? 'Enter a number above 0, up to 100.' : 'Enter a number of 0 or more.'; else value[k] = Math.round(n * 100) / 100; }
      else if (f.t === 'pick') { if (empty) v = f.def ?? ''; if (v !== '' && !Object.hasOwn(f.of, v)) errors[k] = 'Choose one.'; else value[k] = v; }
      else if (f.t === 'day') { if (empty) value[k] = ''; else if (!isDay(String(v))) errors[k] = 'Enter a real date.'; else value[k] = v; }
      else if (f.t === 'ref') { v = empty ? '' : String(v); if (!/^[A-Za-z0-9_-]{0,40}$/.test(v)) errors[k] = 'Choose one.'; else value[k] = v; }
      else value[k] = v === true;
    }
    if (kind === 'assets' && !Object.keys(errors).length) {
      if (value.value === null) value.basis = 'unknown';
      else if (value.basis === 'unknown') value.basis = 'manual';
      if (value.cat === 'funded') value.own = 'firm';
      if (value.cat !== 'crypto') Object.assign(value, { coin: '', custody: '', wallet: '', holder: '', offline: '' });
      if (value.own === 'sole' || value.own === 'firm') value.pct = 100;
    }
    return Object.keys(errors).length ? { errors } : { value };
  }

  /* ---- Shares ---- */
  /* rows: [{to, pct, rank: 'main' | 'backup'}]. Each group in use must come to exactly 100%. */
  function checkShares(rows, ids) {
    if (!Array.isArray(rows)) return 'Enter the shares again.';
    for (const rank of ['main', 'backup']) {
      const list = rows.filter(r => r.rank === rank); if (!list.length) continue;
      if (list.some(r => typeof r.pct !== 'number' || !Number.isFinite(r.pct) || r.pct <= 0)) return 'Every share must be more than 0%.';
      if (new Set(list.map(r => r.to)).size !== list.length) return 'Someone is listed twice. Combine their shares.';
      const sum = Math.round(list.reduce((n, r) => n + r.pct, 0) * 100) / 100;
      if (sum !== 100) return `${rank === 'main' ? 'First choice' : 'Backup'} shares come to ${sum}%. They must come to 100%.`;
    }
    if (rows.some(r => !['main', 'backup'].includes(r.rank))) return 'Enter the shares again.';
    if (rows.some(r => !ids.has(r.to))) return 'Someone in the list is no longer a recipient.';
    if (rows.some(r => r.rank === 'backup') && !rows.some(r => r.rank === 'main')) return 'Add first choice shares before backups.';
    return '';
  }

  /* ---- Plan ---- */
  const NO_GRANTS = () => ({ steps: false, people: false, assets: [], amounts: false, docs: [], business: false });
  const blank = (currency = 'USD') => ({ v: 1, sample: false, owner: '', settings: { currency, hide: false, crypto: '', business: '', onboard: 0 }, assets: [], recipients: [], shares: { all: [], by: {} }, sharesReviewed: '', contacts: [], docs: [], businesses: [], messages: [], check: { on: false, every: 90, contact: '', last: '' }, emergency: { first: '', steps: [] }, incapacity: { doc: '', rep: '', scope: '', expires: '', ended: '', checked: '' }, guide: { made: '', changed: '', parts: {} }, rehearsals: [], sources: [], log: [] });
  const LISTS = { assets: 300, recipients: 100, contacts: 100, docs: 300, businesses: 30, messages: 100 };
  const ID = /^[A-Za-z0-9_-]{1,40}$/;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const short = (v, max) => { const s = String(v ?? '').slice(0, max); return secretIn(s) ? '' : s; };
  const dayOr = v => isDay(v) ? v : '';

  /* Everything read from storage, a backup or the network goes through here before it is used. */
  function cleanPlan(raw) {
    const x = obj(raw); if (x.v !== 1 || !Object.keys(LISTS).every(k => Array.isArray(x[k]))) throw Error('This is not a FYNX Legacy backup.');
    const p = blank(), s = obj(x.settings), seen = new Set();
    p.sample = x.sample === true; p.owner = short(x.owner, 60);
    p.settings = { currency: CURRENCIES.includes(s.currency) ? s.currency : 'USD', hide: s.hide === true, crypto: ['yes', 'no'].includes(s.crypto) ? s.crypto : '', business: ['yes', 'no'].includes(s.business) ? s.business : '', onboard: Math.max(0, Math.min(8, parseInt(s.onboard, 10) || 0)) };
    for (const [k, max] of Object.entries(LISTS)) for (const r of x[k].slice(0, max)) {
      if (!r || !ID.test(r.id) || seen.has(r.id)) continue;
      const { value } = clean(k, r); if (!value) continue;
      seen.add(r.id); value.id = r.id;
      if (k === 'assets') { value.steps = Object.fromEntries(Object.keys({ ...SELF_STEPS, ...HELD_STEPS }).filter(q => obj(r.steps)[q] === true).map(q => [q, true])); const l = obj(r.link); if (ID.test(l.src) && typeof l.key === 'string' && l.key.length <= 80) value.link = { src: l.src, key: l.key, state: ['live', 'changed', 'missing', 'ended'].includes(l.state) ? l.state : 'missing', at: dayOr(l.at), name: short(l.name, 60) }; else if (value.basis === 'linked') value.basis = 'manual'; }
      if (k === 'contacts') { const g = obj(r.grants), ids = v => Array.isArray(v) ? v.filter(i => ID.test(i)).slice(0, 300) : []; value.grants = value.revoked ? NO_GRANTS() : { steps: g.steps === true, people: g.people === true, amounts: g.amounts === true, business: g.business === true, assets: ids(g.assets), docs: ids(g.docs) }; }
      if (k === 'docs') value.versions = (Array.isArray(r.versions) ? r.versions : []).slice(0, 30).map(v => ({ on: dayOr(v?.on), note: short(v?.note, 120) }));
      if (k === 'businesses') { value.cover = Object.fromEntries(Object.keys(CONTINUITY).map(q => [q, ID.test(obj(r.cover)[q]) ? r.cover[q] : ''])); value.done = Object.fromEntries(Object.keys(SUCCESSION).filter(q => obj(r.done)[q] === true).map(q => [q, true])); }
      p[k].push(value);
    }
    const ids = new Set(p.recipients.map(r => r.id)), rows = v => { const list = (Array.isArray(v) ? v : []).slice(0, 60).map(r => ({ to: String(r?.to ?? ''), pct: r?.pct, rank: r?.rank })); return checkShares(list, ids) ? [] : list; };
    p.shares.all = rows(obj(x.shares).all);
    for (const a of p.assets) { const list = rows(obj(obj(x.shares).by)[a.id]); if (list.length) p.shares.by[a.id] = list; }
    p.sharesReviewed = dayOr(x.sharesReviewed);
    const c = obj(x.check), e = obj(x.emergency), i = obj(x.incapacity), g = obj(x.guide), has = v => ID.test(v) && seen.has(v) ? v : '';
    p.check = { on: c.on === true, every: Math.max(7, Math.min(365, parseInt(c.every, 10) || 90)), contact: has(c.contact), last: dayOr(c.last) };
    p.emergency = { first: has(e.first), steps: (Array.isArray(e.steps) ? e.steps : []).slice(0, 20).map(q => short(q, 240)).filter(Boolean) };
    p.incapacity = { doc: has(i.doc), rep: has(i.rep), scope: short(i.scope, 240), expires: dayOr(i.expires), ended: dayOr(i.ended), checked: dayOr(i.checked) };
    p.guide = { made: dayOr(g.made), changed: dayOr(g.changed), parts: Object.fromEntries(Object.keys(GUIDE_PARTS).filter(q => typeof obj(g.parts)[q] === 'boolean').map(q => [q, g.parts[q]])) };
    p.rehearsals = (Array.isArray(x.rehearsals) ? x.rehearsals : []).slice(0, 50).map(r => ({ on: dayOr(r?.on), contact: has(r?.contact), right: Math.max(0, r?.right | 0), total: Math.max(0, r?.total | 0), gaps: (Array.isArray(r?.gaps) ? r.gaps : []).slice(0, 12).map(q => short(q, 30)) })).filter(r => r.on);
    p.sources = (Array.isArray(x.sources) ? x.sources : []).filter(r => ID.test(r?.id)).slice(0, 5).map(r => ({ id: r.id, granted: dayOr(r.granted), ended: dayOr(r.ended), seen: dayOr(r.seen) }));
    p.log = (Array.isArray(x.log) ? x.log : []).slice(0, 200).map(l => ({ t: Number.isFinite(l?.t) ? l.t : 0, text: short(l?.text, 160) })).filter(l => l.text);
    return p;
  }

  /* ---- Totals ---- */
  function totals(p) {
    const cur = p.settings.currency, out = { assets: 0, debts: 0, net: 0, insurance: 0, unknown: [], other: [], firm: [], cats: {}, count: 0, known: 0 };
    for (const a of p.assets) {
      if (a.archived) continue;
      if (a.cat === 'funded' || a.own === 'firm') { out.firm.push(a.id); continue; }
      if (a.cat !== 'debt' && a.cat !== 'insurance') out.count++;
      if (a.value === null) { out.unknown.push(a.id); continue; }
      if (a.currency !== cur) { out.other.push(a.id); continue; }
      const mine = a.value * a.pct / 100;
      if (a.cat === 'debt') out.debts += mine; else if (a.cat === 'insurance') out.insurance += a.value;
      else { out.assets += mine; out.known++; out.cats[a.cat] = (out.cats[a.cat] || 0) + mine; }
    }
    out.net = out.assets - out.debts; return out;
  }
  const estateAssets = p => p.assets.filter(a => !a.archived && !NOT_ESTATE.has(a.cat) && a.own !== 'firm');
  const sharesFor = (p, id) => p.shares.by[id]?.length ? p.shares.by[id] : p.shares.all;
  /* Planned amounts for each recipient, from assets with a known value. Debts are not taken off, because the law decides who bears them. */
  function planned(p) {
    const by = {}; let open = 0;
    for (const a of estateAssets(p)) {
      if (a.value === null || a.currency !== p.settings.currency) continue;
      const mine = a.value * a.pct / 100, main = sharesFor(p, a.id).filter(r => r.rank === 'main');
      if (!main.length) { open += mine; continue; }
      for (const r of main) by[r.to] = (by[r.to] || 0) + mine * r.pct / 100;
    }
    return { by, open };
  }
  function conflicts(p) {
    const name = id => p.recipients.find(r => r.id === id)?.name, out = [];
    for (const a of p.assets.filter(q => !q.archived && !['funded', 'debt'].includes(q.cat))) {
      const rows = a.cat === 'insurance' ? p.shares.by[a.id] || [] : sharesFor(p, a.id), main = rows.filter(r => r.rank === 'main');
      if (a.onFile && main.length && !main.some(r => r.to === a.onFile)) out.push({ asset: a.id, text: `${a.name}: the provider has ${name(a.onFile) || 'someone else'} on file, but your plan names someone else. The provider’s record usually decides.` });
      if (rows.some(r => r.rank === 'backup' && main.some(m => m.to === r.to))) out.push({ asset: a.id, text: `${a.name}: the same person is both first choice and backup.` });
    }
    return out;
  }

  /* ---- Sharing: the only way to see a plan as someone else ---- */
  function familyView(p, contactId) {
    const c = p.contacts.find(q => q.id === contactId), none = { allowed: false, steps: [], first: '', people: [], assets: [], docs: [], business: [], messages: [] };
    if (!c || c.revoked) return none;
    const g = c.grants || NO_GRANTS(), who = id => p.contacts.find(q => q.id === id && !q.revoked)?.name || '';
    const out = { ...none, allowed: true, name: c.name, role: c.role };
    if (g.steps) { out.first = who(p.emergency.first); out.steps = [...p.emergency.steps]; }
    if (g.people) out.people = p.contacts.filter(q => !q.revoked && q.id !== c.id).map(q => ({ name: q.name, role: q.role, phone: q.phone, email: q.email, org: q.org }));
    out.assets = p.assets.filter(a => g.assets.includes(a.id) && !a.archived).map(a => ({ name: a.name, cat: a.cat, provider: a.provider, first: a.first, ...(a.cat === 'crypto' ? { custody: a.custody, holder: who(a.holder), offline: a.offline } : {}), ...(g.amounts ? { value: a.value, currency: a.currency } : {}) }));
    out.docs = p.docs.filter(d => g.docs.includes(d.id)).map(d => ({ name: d.name, cat: d.cat, where: d.where, state: d.state }));
    if (g.business) out.business = p.businesses.map(b => ({ name: b.name, interim: who(b.interim), adviser: who(b.adviser), cover: Object.fromEntries(Object.entries(b.cover || {}).map(([k, v]) => [k, who(v)])) }));
    return out;
  }
  function searchView(view, q) {
    q = q.trim().toLowerCase(); if (!q || !view.allowed) return [];
    const hit = (type, name, ...more) => [name, ...more].join(' ').toLowerCase().includes(q) ? [{ type, name }] : [];
    return [...view.people.flatMap(x => hit('Contact', x.name, x.org, ROLES[x.role])), ...view.assets.flatMap(x => hit('Asset', x.name, x.provider, CATS[x.cat])), ...view.docs.flatMap(x => hit('Document', x.name, DOCS[x.cat])), ...view.steps.flatMap(x => hit('Step', x))];
  }

  /* ---- Check-in. A missed check-in only ever asks a person to call. ---- */
  function checkState(c, now = today()) {
    if (!c.on || !c.last) return { state: 'off', next: '', days: 0, releases: [] };
    const next = addDays(c.last, c.every), late = between(next, now);
    const state = late < -7 ? 'ok' : late < 0 ? 'soon' : late < 3 ? 'due' : late < 7 ? 'reminded' : late < 14 ? 'reminded again' : 'ask contact';
    return { state, next, days: -late, releases: [] };
  }

  /* ---- Practice cases. Shows why a report would be blocked. It never opens anything. ---- */
  const newCase = () => ({ claimant: 'claimant', identity: false, evidence: false, authority: false, ownerNotified: false, dispute: false, revoked: false, waitDone: false, reviews: {}, final: false });
  function reviewCase(c) {
    const votes = Object.entries(c.reviews || {}).filter(([who]) => who !== c.claimant), yesVotes = votes.filter(([, v]) => v === 'approve').length, no = votes.some(([, v]) => v === 'reject');
    const self = Object.keys(c.reviews || {}).includes(c.claimant);
    const blocked = [!c.identity && 'The person reporting has not proved who they are.', !c.evidence && 'The evidence has not been checked.', !c.authority && 'Legal authority has not been confirmed.', !c.ownerNotified && 'The owner has not been contacted through every approved channel.', c.dispute && 'Someone disputes this report.', c.revoked && 'The owner ended this person’s access.', !c.waitDone && 'The review period has not finished.', self && 'People cannot review their own report.', no && 'A reviewer rejected the report.', yesVotes < 2 && `Two independent reviewers must approve. ${yesVotes} so far.`, !c.final && 'Final approval has not been given.'].filter(Boolean);
    return { blocked, passes: !blocked.length, released: false, live: FLAGS.caseReview };
  }

  /* ---- Score ---- */
  function score(p, now = today()) {
    const est = estateAssets(p), crypto = p.assets.filter(a => !a.archived && a.cat === 'crypto'), live = p.contacts.filter(c => !c.revoked), roles = new Set(live.map(c => c.role));
    const all = list => list.length > 0 && list.every(Boolean), chk = checkState(p.check, now), last = p.rehearsals[0], biz = p.businesses;
    const part = (id, name, go, ...items) => ({ id, name, go, max: items.reduce((n, i) => n + i[0], 0), got: items.reduce((n, i) => n + (i[1] ? i[0] : 0), 0), items: items.map(([pts, ok, text]) => ({ pts, ok: !!ok, text })) });
    const parts = [
      part('inventory', 'Asset list', 'map', [5, est.length, 'Add at least one asset'], [5, all(est.map(a => a.value !== null)), 'Give every asset a value'], [5, all(est.map(a => a.first)), 'Write a first step for every asset']),
      part('contacts', 'Trusted contacts', 'family', [8, live.some(c => c.phone || c.email), 'Add someone your family can reach'], [4, roles.has('estate') || roles.has('attorney'), 'Add an estate representative or attorney'], [3, roles.has('backup'), 'Add a backup contact']),
      part('shares', 'Beneficiary review', 'people', [4, p.recipients.length, 'Add an intended recipient'], [6, all(est.map(a => sharesFor(p, a.id).some(r => r.rank === 'main'))), 'Plan who receives every asset'], [5, fresh(p.sharesReviewed, now) && !conflicts(p).length, 'Review the shares this year and clear any conflicts']),
      part('check', 'Check-in', 'check', [5, p.check.on && p.check.contact, 'Turn on check-ins and choose a contact'], [5, ['ok', 'soon'].includes(chk.state), 'Confirm your latest check-in']),
      part('guide', 'Family guide', 'emergency', [6, p.guide.made, 'Make a family guide'], [4, p.guide.made && fresh(p.guide.made, now) && p.guide.made >= p.guide.changed, 'Make a new guide after your last change'])
    ];
    if (p.settings.crypto === 'yes' || crypto.length) parts.push(part('crypto', 'Crypto recovery contact', 'crypto', [10, all(crypto.map(a => live.some(c => c.id === a.holder))), 'Choose a recovery contact for every crypto asset'], [5, all(crypto.map(a => a.custody === 'held' || a.offline)), 'Record where offline instructions are kept']));
    if (p.settings.business === 'yes' || biz.length || p.assets.some(a => !a.archived && a.cat === 'business')) parts.push(part('business', 'Business succession contact', 'business', [6, all(biz.map(b => live.some(c => c.id === b.interim))), 'Choose who runs the business for now'], [4, all(biz.map(b => Object.values(b.cover || {}).filter(Boolean).length >= 3)), 'Name who covers at least three daily jobs']));
    parts.push(part('rehearsal', 'Family rehearsal', 'rehearsal', [5, last, 'Run a family rehearsal'], [5, last && !last.gaps.length, 'Finish a rehearsal with no gaps']));
    const max = parts.reduce((n, q) => n + q.max, 0), got = parts.reduce((n, q) => n + q.got, 0);
    return { score: Math.round(got / max * 100), got, max, parts };
  }

  /* ---- Suggestions from fixed rules. No AI service is involved. ---- */
  function suggestions(p, now = today()) {
    const out = [], add = (go, text, act) => out.push({ go, text, act }), est = estateAssets(p), live = new Set(p.contacts.filter(c => !c.revoked).map(c => c.id)), n = (k, one, many) => k === 1 ? `1 ${one}` : `${k} ${many}`;
    const chk = checkState(p.check, now), crypto = p.assets.filter(a => !a.archived && a.cat === 'crypto'), alone = crypto.filter(a => !live.has(a.holder));
    if (['due', 'reminded', 'reminded again', 'ask contact'].includes(chk.state)) add('check', 'Your check-in is due.', 'Check in');
    conflicts(p).forEach(c => add('people', c.text, 'Review shares'));
    if (alone.length) add('crypto', `You recorded ${n(crypto.length, 'crypto asset', 'crypto assets')}, but ${alone.length === crypto.length ? (crypto.length === 1 ? 'it has' : 'none have') : alone.length === 1 ? '1 has' : alone.length + ' have'} no recovery contact.`.replace('none have no recovery', 'none has a recovery'), 'Choose a contact');
    const changed = p.assets.filter(a => ['changed', 'missing'].includes(a.link?.state)); if (changed.length) add('map', `${n(changed.length, 'record', 'records')} changed in FYNX Money since you shared ${changed.length === 1 ? 'it' : 'them'}.`, 'Review records');
    if (!est.length) add('map', 'Your wealth map is empty.', 'Add an asset');
    const unknown = p.assets.filter(a => !a.archived && a.value === null); if (unknown.length) add('map', `${n(unknown.length, 'record has', 'records have')} no value, so your total is incomplete.`, 'Add values');
    const nofirst = est.filter(a => !a.first); if (nofirst.length) add('map', `${n(nofirst.length, 'asset has', 'assets have')} no first step for your family.`, 'Write first steps');
    if (!p.recipients.length) add('people', 'You have not said who should receive anything.', 'Add a recipient'); else { const open = est.filter(a => !sharesFor(p, a.id).some(r => r.rank === 'main')); if (open.length) add('people', `${n(open.length, 'asset has', 'assets have')} no planned recipient.`, 'Plan shares'); }
    if (!p.emergency.first || !live.has(p.emergency.first)) add('emergency', 'Your family would not know who to call first.', 'Choose a first contact');
    if (!p.contacts.some(c => !c.revoked && ['estate', 'attorney'].includes(c.role))) add('family', 'No estate representative or attorney is listed.', 'Add a contact');
    if (!p.docs.some(d => d.cat === 'will' && d.state === 'signed')) add('vault', 'No signed will is recorded. An attorney can tell you what you need.', 'Add a document');
    p.docs.filter(d => d.expires && between(now, d.expires) <= 60).forEach(d => add('vault', `${d.name} ${d.expires < now ? 'has expired' : 'expires soon'}.`, 'Open documents'));
    const nowhere = p.docs.filter(d => d.state === 'signed' && !d.where); if (nowhere.length) add('vault', `${n(nowhere.length, 'document does', 'documents do')} not say where the paper is kept.`, 'Add a place');
    p.businesses.filter(b => !live.has(b.interim)).forEach(b => add('business', `${b.name} has no one named to run it for now.`, 'Choose someone'));
    if (p.assets.some(a => !a.archived && a.cat === 'business') && !p.businesses.length) add('business', 'You own a business but have no plan for running it.', 'Start a business plan');
    if (p.incapacity.doc && (p.incapacity.ended || (p.incapacity.expires && p.incapacity.expires < now))) add('emergency', 'The authority recorded for incapacity has ended.', 'Review incapacity plan');
    if (p.guide.made && p.guide.changed > p.guide.made) add('emergency', 'Your plan changed after you made the family guide.', 'Make a new guide');
    const last = p.rehearsals[0]; if (!last) add('rehearsal', 'No one has practiced using your plan.', 'Run a rehearsal'); else if (last.gaps.length) add('rehearsal', `The last rehearsal found ${n(last.gaps.length, 'gap', 'gaps')}.`, 'Practice again'); else if (!fresh(last.on, now, 180)) add('rehearsal', 'The last rehearsal was more than 6 months ago.', 'Practice again');
    const old = est.filter(a => a.reviewed && !fresh(a.reviewed, now)); if (old.length) add('map', `${n(old.length, 'asset was', 'assets were')} last reviewed more than a year ago.`, 'Review assets');
    return out;
  }

  /* ---- Family rehearsal. The family member answers using only what is shared with them. ---- */
  function rehearsal(p, contactId) {
    const v = familyView(p, contactId), live = p.contacts.filter(c => !c.revoked), names = [...new Set([...v.people.map(x => x.name), v.first].filter(Boolean))], who = id => live.find(c => c.id === id)?.name || '';
    const q = [], ask = (id, text, truth, seen, options, go, gap) => q.push({ id, text, truth, seen: !!truth && seen, options: [...new Set(options)], go, gap });
    const first = who(p.emergency.first), helpers = live.filter(c => ['estate', 'attorney'].includes(c.role)).map(c => c.name);
    if (!first || p.emergency.first !== contactId) ask('first', 'Who should I contact first?', first ? [first] : null, v.first === first, names, 'emergency', 'No first contact is chosen.');
    ask('helper', 'Which attorney or representative can help me?', helpers.length ? helpers : null, helpers.some(n => v.people.some(x => x.name === n)), names, 'family', 'No attorney or estate representative is listed.');
    const docs = p.docs.filter(d => d.where && d.state === 'signed'), shown = v.docs.filter(d => d.where && d.state === 'signed');
    ask('records', 'Where can I find the important papers?', docs.length ? docs.map(d => d.where) : null, shown.length > 0, shown.map(d => d.where), 'vault', 'No signed document says where it is kept.');
    if (p.assets.some(a => !a.archived && ['brokerage', 'retirement', 'bank'].includes(a.cat))) ask('process', 'How do I start with a bank or broker account?', ['Contact the firm and ask for its process after a death'], true, ['Sign in with their password and move the money', 'Contact the firm and ask for its process after a death', 'Wait for the firm to contact me'], 'map', '');
    const crypto = p.assets.filter(a => !a.archived && a.cat === 'crypto'); if (crypto.length) { const holders = [...new Set(crypto.map(a => who(a.holder)).filter(Boolean))], seen = v.assets.filter(a => a.cat === 'crypto' && a.holder).map(a => a.holder); ask('crypto', 'Who holds the offline crypto recovery instructions?', holders.length ? holders : null, seen.length > 0, [...names, ...seen], 'crypto', 'No recovery contact is chosen.'); }
    if (p.businesses.length) { const run = p.businesses.map(b => who(b.interim)).filter(Boolean), seen = v.business.some(b => b.interim); ask('business', 'Who keeps the family business running?', run.length ? run : null, seen, [...names, ...v.business.map(b => b.interim).filter(Boolean)], 'business', 'No one is named to run the business.'); }
    return { view: v, questions: q };
  }
  function markRehearsal(questions, answers, name) {
    const results = questions.map(q => { const a = answers[q.id], right = !!q.truth && q.truth.includes(a); return { id: q.id, text: q.text, right, go: !q.truth ? q.go : !q.seen ? 'family' : q.go, note: right ? 'Correct.' : !q.truth ? q.gap : !q.seen ? `The answer is in your plan, but ${name} cannot see it.` : `The plan says: ${q.truth.join(' or ')}.` }; });
    return { results, right: results.filter(r => r.right).length, total: results.length, gaps: results.filter(r => !r.right).map(r => r.id) };
  }

  /* ---- Family guide: only the chosen parts, and never an amount ---- */
  const GUIDE_PARTS = { people: 'Emergency contacts', steps: 'What to do first', assets: 'Where accounts and assets are', docs: 'Where papers are kept', crypto: 'Crypto recovery contacts', business: 'Who runs the business' };
  function guide(p, now = today()) {
    const on = k => p.guide.parts[k] !== false, who = id => p.contacts.find(c => c.id === id && !c.revoked), out = [], reach = c => [c.phone, c.email].filter(Boolean).join(', '), sec = (title, rows) => rows.length && out.push({ title, rows });
    if (on('steps')) { const f = who(p.emergency.first); sec('What to do first', [...(f ? [`Call ${f.name}${reach(f) ? ': ' + reach(f) : ''}`] : []), ...p.emergency.steps]); }
    if (on('people')) sec('People who can help', p.contacts.filter(c => !c.revoked).map(c => `${c.name}, ${ROLES[c.role].toLowerCase()}${c.org ? ', ' + c.org : ''}${reach(c) ? ': ' + reach(c) : ''}`));
    if (on('docs')) sec('Where papers are kept', p.docs.filter(d => d.where).map(d => `${d.name}: ${d.where}`));
    if (on('assets')) sec('Accounts and assets', p.assets.filter(a => !a.archived && a.cat !== 'crypto').map(a => `${a.name}${a.provider ? ', ' + a.provider : ''}${a.last4 ? ', ending ' + a.last4 : ''}${a.first ? '. ' + a.first : ''}`));
    if (on('crypto')) sec('Cryptocurrency', p.assets.filter(a => !a.archived && a.cat === 'crypto').map(a => `${a.name}${a.wallet ? ', ' + WALLETS[a.wallet] : ''}${who(a.holder) ? '. Ask ' + who(a.holder).name : ''}${a.first ? '. ' + a.first : ''}`));
    if (on('business')) sec('Business', p.businesses.map(b => `${b.name}${who(b.interim) ? ': ' + who(b.interim).name + ' runs it for now' : ''}`));
    const secret = out.flatMap(s => s.rows).map(r => secretIn(r.replace(/\+?[\d() .-]{7,20}(?=,|$)/g, ''), false)).find(Boolean) || '';
    return { title: `Family guide${p.owner ? ' for ' + p.owner : ''}`, made: now, sections: out, secret };
  }

  /* ---- Records shared from FYNX Money ---- */
  /* From the Money workspace in this browser. A firm's trading balance is carried over as information only. */
  function moneyRecords(m, now = today()) {
    if (!m || m.v !== 1) return [];
    return [...(m.accounts || []).map(a => a.balance < 0 ? { key: 'account:' + a.id, name: a.name, cat: 'debt', value: -a.balance } : { key: 'account:' + a.id, name: a.name, cat: { bank: 'bank', broker: 'brokerage' }[a.type] || 'other', value: a.balance }), ...(m.funded || []).map(f => ({ key: 'funded:' + f.id, name: f.name, cat: 'funded', value: f.balance }))].map(r => ({ ...r, currency: 'USD', at: now }));
  }
  /* From a backup file saved on the FYNX site under My Money. */
  function moneyBackup(x) {
    if (x?.app !== 'FYNX Money' || x.version !== 1 || !x.records) throw Error('This is not a FYNX Money backup.');
    const list = k => Object.entries(x.records).filter(([id]) => id.split('.')[1] === k).flatMap(([, v]) => Array.isArray(v) ? v : []).filter(r => r && typeof r.id === 'string' && !r.x), at = dayOr(String(x.exported || '').slice(0, 10)) || today(), cur = list('settings')[0]?.currency, currency = CURRENCIES.includes(cur) ? cur : 'USD';
    const kinds = { cash: 'bank', retirement: 'retirement', property: 'property', business: 'business' }, classes = { gold: 'metals', realestate: 'property', crypto: 'crypto', cash: 'bank' };
    return [...list('assets').map(r => ({ key: 'assets:' + r.id, name: r.name, cat: kinds[r.kind] || 'other', value: r.value })), ...list('holdings').map(r => ({ key: 'holdings:' + r.id, name: r.name, cat: classes[r.kind] || 'brokerage', value: r.value })), ...list('deposits').map(r => ({ key: 'deposits:' + r.id, name: r.name, cat: 'bank', value: r.amount })), ...list('debts').map(r => ({ key: 'debts:' + r.id, name: r.name, cat: 'debt', value: r.balance })), ...list('policies').map(r => ({ key: 'policies:' + r.id, name: r.name, cat: 'insurance', value: r.cover ?? null, provider: r.insurer }))].map(r => ({ ...r, key: r.key.slice(0, 80), currency, at }));
  }
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  /* Marks which records are already in the plan, and which only look the same. */
  const compare = (p, src, list) => list.map(r => ({ ...r, already: p.assets.some(a => a.link?.src === src && a.link.key === r.key && a.link.state !== 'ended'), alike: p.assets.find(a => !a.archived && a.cat === r.cat && same(a.name, r.name) && !(a.link?.src === src && a.link.key === r.key))?.id || '' }));
  function addShared(p, src, list, keys, makeId, now = today()) {
    let n = 0;
    for (const r of compare(p, src, list)) {
      if (!keys.includes(r.key) || r.already) continue;
      const ended = p.assets.find(a => a.link?.src === src && a.link.key === r.key);
      const { value } = clean('assets', { ...(ended || {}), name: ended?.name || r.name, cat: r.cat, provider: ended?.provider || r.provider || '', value: r.value, currency: r.currency, basis: 'linked', valued: r.at, reviewed: now }); if (!value) continue;
      const rec = { ...value, basis: value.value === null ? 'unknown' : 'linked', steps: ended?.steps || {}, link: { src, key: r.key, state: 'live', at: r.at, name: r.name } };
      if (ended) Object.assign(ended, rec); else p.assets.push({ id: makeId(), ...rec }); n++;
    }
    const s = p.sources.find(q => q.id === src); if (s) Object.assign(s, { ended: '', granted: s.ended || !s.granted ? now : s.granted, seen: now }); else p.sources.push({ id: src, granted: now, ended: '', seen: now });
    return n;
  }
  /* Brings shared values up to date. Instructions written in Legacy are never touched. */
  function refresh(p, src, list, now = today()) {
    const s = p.sources.find(q => q.id === src); if (!s || s.ended) return 0;
    let n = 0; if (list) s.seen = now;
    for (const a of p.assets) {
      if (a.link?.src !== src || a.link.state === 'ended') continue;
      const r = list?.find(q => q.key === a.link.key);
      if (!r) { if (a.link.state !== 'missing') { a.link.state = 'missing'; n++; } continue; }
      if (r.name !== a.link.name || r.cat !== a.cat) { if (a.link.state !== 'changed') n++; a.link.state = 'changed'; } else if (a.link.state === 'missing') a.link.state = 'live';
      if (a.value !== r.value) { a.value = r.value; a.basis = r.value === null ? 'unknown' : 'linked'; n++; } a.valued = r.at; a.link.at = r.at;
    }
    return n;
  }
  function endSharing(p, src, now = today()) {
    const s = p.sources.find(q => q.id === src); if (s) s.ended = now;
    for (const a of p.assets) if (a.link?.src === src) { a.link.state = 'ended'; if (a.basis === 'linked') a.basis = 'manual'; }
  }

  const api = { FLAGS, CATS, OWN, BASIS, WALLETS, COINS, ROLES, DOCS, CONTINUITY, SUCCESSION, SELF_STEPS, HELD_STEPS, CURRENCIES, EVERY, GUIDE_PARTS, FORMS, LISTS, NO_GRANTS, iso, isDay, addDays, between, today, secretIn, clean, checkShares, blank, cleanPlan, totals, estateAssets, sharesFor, planned, conflicts, familyView, searchView, checkState, newCase, reviewCase, score, suggestions, rehearsal, markRehearsal, guide, moneyRecords, moneyBackup, compare, addShared, refresh, endSharing };
  if (node) module.exports = api; else root.FynxLegacy = api;
})(typeof self !== 'undefined' ? self : this);

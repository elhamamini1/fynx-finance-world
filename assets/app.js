/* FYNX Money workspace. Records live in this browser only (localStorage); nothing here is uploaded.
   window.FynxMoney.start({onSignOut, ownerLink}) draws the app once access has been checked. */
(function () {
  'use strict';
  const KEY = 'fynx-money-v1', LIMIT = 1e10;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => (Math.round(n) < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const localDay = (shift = 0) => { const d = new Date(); d.setDate(d.getDate() + shift); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const showDay = s => { const [y, m, d] = String(s).split('-').map(Number); return y ? new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; };
  const TYPES = { bank: 'Bank', broker: 'Broker', other: 'Other' };

  function sample() {
    const year = localDay().slice(0, 4), now = Date.now();
    return {
      v: 1, sample: true, rate: 25,
      accounts: [
        { id: 'a1', name: 'Everyday checking', type: 'bank', balance: 18430, inTrades: 0 },
        { id: 'a2', name: 'Stock broker', type: 'broker', balance: 64200, inTrades: 41800 },
        { id: 'a3', name: 'Options broker', type: 'broker', balance: 54700, inTrades: 30600 }],
      funded: [
        { id: 'f1', name: 'Evaluation $100K', size: 100000, balance: 103240, maxLoss: 10, dailyLoss: 5, dayStart: 102900, target: 10, trailing: false, peak: 103240 },
        { id: 'f2', name: 'Funded $50K', size: 50000, balance: 48300, maxLoss: 4, dailyLoss: 2, dayStart: 48600, target: 0, trailing: false, peak: 50000 },
        { id: 'f3', name: 'Futures $150K', size: 150000, balance: 152100, maxLoss: 4, dailyLoss: 2, dayStart: 151700, target: 6, trailing: true, peak: 153000 }],
      gains: [
        { id: 'g1', date: year + '-01-01', label: 'Gains carried in', amount: 38200 },
        { id: 'g2', date: localDay(), label: 'Stock position closed', amount: 9400 },
        { id: 'g3', date: localDay(), label: 'Options position closed', amount: -1600 }],
      paid: 0,
      log: [{ t: now, text: 'Sample figures loaded' }]
    };
  }
  const blank = () => ({ v: 1, sample: false, rate: 25, accounts: [], funded: [], gains: [], paid: 0, log: [{ t: Date.now(), text: 'Started with an empty workspace' }] });

  /* Anything read back from storage or a backup is checked before it is used. */
  const num = (v, min = -LIMIT) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(LIMIT, n)) : 0; };
  const text = (v, max = 60) => String(v ?? '').slice(0, max);
  function clean(x) {
    if (!x || typeof x !== 'object' || x.v !== 1 || !['accounts', 'funded', 'gains'].every(k => Array.isArray(x[k]))) throw Error('This is not a FYNX Money backup.');
    const seen = new Set(), id = v => { let i = /^[a-z0-9]{1,24}$/.test(v) ? v : uid(); while (seen.has(i)) i = uid(); seen.add(i); return i; };
    return {
      v: 1, sample: x.sample === true, rate: Math.min(60, num(x.rate, 0)), paid: num(x.paid, 0),
      accounts: x.accounts.slice(0, 200).map(a => ({ id: id(a.id), name: text(a.name), type: TYPES[a.type] ? a.type : 'other', balance: num(a.balance), inTrades: num(a.inTrades, 0) })),
      funded: x.funded.slice(0, 200).map(f => ({ id: id(f.id), name: text(f.name), size: num(f.size, 1), balance: num(f.balance, 0), maxLoss: Math.min(100, num(f.maxLoss, 0)), dailyLoss: Math.min(100, num(f.dailyLoss, 0)), dayStart: num(f.dayStart, 0), target: num(f.target, 0), trailing: f.trailing === true, peak: num(f.peak, 0) })),
      gains: x.gains.slice(0, 5000).map(g => ({ id: id(g.id), date: /^\d{4}-\d\d-\d\d$/.test(g.date) ? g.date : localDay(), label: text(g.label), amount: num(g.amount) })),
      log: (Array.isArray(x.log) ? x.log : []).slice(0, 200).map(l => ({ t: num(l.t, 0), text: text(l.text, 160) }))
    };
  }

  let state, view = 'overview', opts = {}, stored = true;
  function load() { try { const raw = localStorage.getItem(KEY); if (raw) return clean(JSON.parse(raw)); } catch (e) { stored = false; } return sample(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); stored = true; } catch (e) { stored = false; } }

  /* The arithmetic behind every screen. */
  function totals(s) {
    const total = s.accounts.reduce((n, a) => n + a.balance, 0);
    const trades = s.accounts.reduce((n, a) => n + Math.min(a.inTrades, Math.max(0, a.balance)), 0);
    const year = localDay().slice(0, 4);
    const gains = s.gains.filter(g => g.date.startsWith(year)).reduce((n, g) => n + g.amount, 0);
    const owed = Math.max(0, gains) * s.rate / 100, tax = Math.max(0, owed - s.paid);
    return { total, trades, gains, owed, tax, free: total - trades - tax, year };
  }
  function limits(f) {
    const allowed = f.size * f.maxLoss / 100;
    const floor = (f.trailing ? Math.max(f.peak, f.balance, f.size) : f.size) - allowed;
    const room = f.balance - floor;
    const dayAllowed = f.size * f.dailyLoss / 100;
    const dayRoom = f.dailyLoss ? dayAllowed - (f.dayStart - f.balance) : Infinity;
    const today = Math.min(room, dayRoom);
    const share = allowed ? Math.max(0, Math.min(1, room / allowed)) : 1;
    const dayShare = f.dailyLoss ? Math.max(0, Math.min(1, dayRoom / dayAllowed)) : 1;
    const status = room <= 0 || dayRoom <= 0 ? 'over' : Math.min(share, dayShare) <= .25 ? 'close' : 'ok';
    return { floor, room, allowed, today, share, status, dayRoom, byDay: dayRoom < room, goal: f.target ? f.size * (1 + f.target / 100) : 0 };
  }
  window.FynxMoneyMath = { totals, limits, clean, sample };

  function change(what, fn) {
    const before = JSON.stringify(state);
    fn();
    state.log.unshift({ t: Date.now(), text: what }); state.log.length = Math.min(state.log.length, 200);
    save(); draw(); toast(stored ? what : what + '. This browser is not saving, so keep a backup.', before);
  }
  let toastTimer;
  function toast(msg, before) {
    const el = $('toast'); el.replaceChildren(Object.assign(document.createElement('span'), { textContent: msg }));
    if (before) {
      const b = Object.assign(document.createElement('button'), { className: 'link', textContent: 'Undo', type: 'button' });
      b.onclick = () => { state = JSON.parse(before); save(); draw(); toast('Undone'); };
      el.append(b);
    }
    el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 7000);
  }

  const TAG = { ok: '<span class="tagx">Room left</span>', close: '<span class="tagx close"><span>Close to limit</span></span>', over: '<span class="tagx over">Limit reached</span>' };
  const rowActs = (kind, id, name) => `<div class="acts-s"><button class="mini-b" data-do="edit-${kind}" data-id="${id}" aria-label="Edit ${esc(name)}">Edit</button><button class="mini-b" data-do="del-${kind}" data-id="${id}" aria-label="Delete ${esc(name)}">Delete</button></div>`;
  const fundRow = (f, acts) => {
    const l = limits(f);
    const facts = [['Balance', money(f.balance)], ['Closes at', money(l.floor)], ['Room today', money(Math.max(0, l.today))]];
    if (l.goal) facts.push(['Profit target', l.goal <= f.balance ? 'Reached' : money(l.goal - f.balance) + ' to go']);
    return `<div class="fund"><div class="h"><div><h3>${esc(f.name)}</h3><small class="fine">${f.maxLoss}% ${f.trailing ? 'trailing' : 'fixed'} maximum loss${f.dailyLoss ? `, ${f.dailyLoss}% daily` : ''}</small></div>${TAG[l.status]}</div>
<div class="meter" role="img" aria-label="${Math.round(l.share * 100)}% of the maximum loss is left"><i style="width:${l.share * 100}%"></i></div>
<p><b class="num">${money(Math.max(0, l.room))}</b>${l.room > l.allowed ? '' : ' of ' + money(l.allowed)} left before the account closes</p>
${acts ? `<dl class="facts">${facts.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><div style="margin:10px 0 -8px -10px">${rowActs('fund', f.id, f.name)}</div>` : ''}</div>`;
  };

  const views = {
    overview() {
      const t = totals(state), pct = n => t.total > 0 ? Math.max(0, Math.min(100, n / t.total * 100)) : 0;
      const alerts = state.funded.map(f => [f, limits(f)]).filter(([, l]) => l.status !== 'ok');
      const seg = (cls, n) => `<i class="${cls}${pct(n) < .5 ? ' zero' : ''}" style="flex-basis:${pct(n)}%"></i>`;
      return `<div class="top"><h1>Overview</h1><div class="acts-s"><button class="btn line" data-do="add-gain">Log a gain or loss</button><button class="btn" data-do="add-acct">Add account</button></div></div>
${alerts.length ? `<div class="warnbox" role="status"><ul>${alerts.map(([f, l]) => `<li><b>${esc(f.name)}</b> ${l.status === 'over' ? 'has reached a loss limit.' : `has ${money(l.today)} of room left${l.byDay ? ' today' : ''}.`}</li>`).join('')}</ul></div>` : ''}
<div class="hero-n"><h2>Free to use</h2><div class="big num">${money(t.free)}</div>
<div class="split" aria-hidden="true">${seg('k-free', Math.max(0, t.free))}${seg('k-trade', t.trades)}${seg('k-tax', t.tax)}</div>
<div class="keys"><span><i class="k-free"></i>Free <b>${money(t.free)}</b></span><span><i class="k-trade"></i>In open trades <b>${money(t.trades)}</b></span><span><i class="k-tax"></i>Tax reserve <b>${money(t.tax)}</b></span><span>Total <b>${money(t.total)}</b></span></div>
${t.free < 0 ? '<p style="margin-top:16px"><b>Your tax reserve is larger than the money outside your trades.</b></p>' : ''}</div>
<div class="two"><div class="block"><header><h2>Accounts</h2><button class="link" data-go="accounts">See all</button></header>
${state.accounts.length ? state.accounts.map(a => `<div class="line-row"><div><b>${esc(a.name)}</b><small>${TYPES[a.type]}</small></div><div class="amt"><b>${money(a.balance)}</b>${a.inTrades ? `<small>${money(a.inTrades)} in trades</small>` : ''}</div></div>`).join('') : '<p class="empty">No accounts yet. Add one to see what is free.</p>'}</div>
<div class="block"><header><h2>Funded accounts</h2><button class="link" data-go="funded">See all</button></header>${state.funded.length ? state.funded.map(f => fundRow(f)).join('') : '<p class="empty">No funded accounts yet.</p>'}</div></div>`;
    },
    accounts() {
      const t = totals(state);
      return `<div class="top"><h1>Accounts</h1><button class="btn" data-do="add-acct">Add account</button></div>
<div class="block"><header><h2>Total ${money(t.total)}</h2></header>${state.accounts.length ? state.accounts.map(a => `<div class="line-row act"><div><b>${esc(a.name)}</b><small>${TYPES[a.type]}</small></div><div class="amt"><b>${money(a.balance)}</b><small>${a.inTrades ? money(a.inTrades) + ' in trades' : 'Nothing in trades'}</small></div>${rowActs('acct', a.id, a.name)}</div>`).join('') : '<p class="empty">No accounts yet. Add your bank and broker accounts to start.</p>'}</div>
<p class="fine">Balances are entered by hand. Bank and broker connections are not switched on.</p>`;
    },
    funded() {
      return `<div class="top"><h1>Funded accounts</h1><button class="btn" data-do="add-fund">Add funded account</button></div>
<div class="block"><header><h2>${state.funded.length} ${state.funded.length === 1 ? 'account' : 'accounts'}</h2></header>${state.funded.length ? state.funded.map(f => fundRow(f, true)).join('') : '<p class="empty">Add an evaluation or funded account with its loss limits.</p>'}</div>
<p class="fine">These accounts belong to the firm, so they are never counted in your own total. Check every limit against the rules of the firm.</p>`;
    },
    tax() {
      const t = totals(state), list = [...state.gains].sort((a, b) => b.date.localeCompare(a.date));
      return `<div class="top"><h1>Tax reserve</h1><button class="btn" data-do="add-gain">Log a gain or loss</button></div>
<div class="hero-n"><h2>Set aside for ${t.year}</h2><div class="big num">${money(t.tax)}</div><div class="keys"><span>Net gains <b>${money(t.gains)}</b></span><span>Your rate <b>${state.rate}%</b></span><span>Estimated <b>${money(t.owed)}</b></span><span>Already paid <b>${money(state.paid)}</b></span></div>
<p style="margin-top:14px"><button class="link" data-do="edit-tax">Change rate or tax paid</button></p></div>
<div class="block"><header><h2>Gains and losses</h2></header>${list.length ? list.map(g => `<div class="line-row act"><div><b>${esc(g.label)}</b><small>${showDay(g.date)}${g.date.startsWith(t.year) ? '' : ', not in this year’s reserve'}</small></div><div class="amt"><b>${money(g.amount)}</b></div>${rowActs('gain', g.id, g.label)}</div>`).join('') : '<p class="empty">Nothing logged yet.</p>'}</div>
<p class="fine">A planning estimate from the percentage you choose. It is not a tax calculation, and no money is moved.</p>`;
    },
    activity() {
      return `<div class="top"><h1>Activity</h1></div><div class="block"><header><h2>Changes in this workspace</h2></header>${state.log.length ? state.log.map(l => `<div class="line-row"><div>${esc(l.text)}</div><small class="amt">${new Date(l.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div>`).join('') : '<p class="empty">No changes yet.</p>'}</div>`;
    },
    settings() {
      return `<div class="top"><h1>Settings</h1></div>
<div class="setrow"><div><h3>Tax reserve</h3><p>${state.rate}% of net gains, ${money(state.paid)} already paid.</p></div><div><button class="btn line" data-do="edit-tax">Change</button></div></div>
<div class="setrow"><div><h3>Backup</h3><p>Your records stay in this browser. Copy a backup to move them to another device or keep them safe.</p></div><div><button class="btn line" data-do="backup">Copy backup</button><button class="btn line" data-do="restore">Restore</button></div></div>
<div class="setrow"><div><h3>Sample figures</h3><p>Load the example accounts again. This replaces what is here.</p></div><div><button class="btn line" data-do="sample">Load sample</button></div></div>
<div class="setrow"><div><h3>Start empty</h3><p>Remove every account, limit and gain from this browser.</p></div><div><button class="btn line" data-do="clear">Clear everything</button></div></div>`;
    }
  };
  const NAV = [['overview', 'Overview'], ['accounts', 'Accounts'], ['funded', 'Funded accounts'], ['tax', 'Tax reserve'], ['activity', 'Activity'], ['settings', 'Settings']];

  function draw() {
    document.querySelectorAll('.side nav button').forEach(b => { if (b.dataset.go === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('work').innerHTML = (state.sample ? '<div class="banner"><span>You are looking at sample figures.</span><button class="link" data-do="clear">Start with my own</button></div>' : '')
      + (stored ? '' : '<div class="banner"><span>This browser is not saving your records. Copy a backup from Settings before you close the page.</span></div>') + views[view]();
  }
  function go(v) { view = views[v] ? v : 'overview'; draw(); $('work').focus({ preventScroll: true }); scrollTo(0, 0); }

  /* One dialog, filled from a list of fields. */
  function ask(title, fields, action, done) {
    const d = $('dlg');
    d.innerHTML = `<form method="dialog" novalidate><h2 id="dlgT">${esc(title)}</h2><div class="grid">${fields.map(f => {
      const id = 'x-' + f.k, hint = f.hint ? `<span class="hint" id="${id}-h">${esc(f.hint)}</span>` : '', by = f.hint ? ` aria-describedby="${id}-h"` : '';
      if (f.type === 'check') return `<label class="consent wide"><input id="${id}" type="checkbox"${f.v ? ' checked' : ''}${by}><span><b>${esc(f.label)}</b><br>${hint}</span></label>`;
      if (f.type === 'note') return `<p class="wide">${esc(f.label)}</p>`;
      if (f.type === 'area') return `<div class="field wide"><label for="${id}">${esc(f.label)}</label><textarea id="${id}"${f.ro ? ' readonly' : ''}${by}>${esc(f.v)}</textarea>${hint}</div>`;
      if (f.type === 'pick') return `<div class="field${f.wide ? ' wide' : ''}"><label for="${id}">${esc(f.label)}</label><select id="${id}">${Object.entries(f.of).map(([a, b]) => `<option value="${a}"${a === f.v ? ' selected' : ''}>${b}</option>`).join('')}</select></div>`;
      return `<div class="field${f.wide ? ' wide' : ''}"><label for="${id}">${esc(f.label)}</label><input id="${id}" ${f.type === 'date' ? 'type="date"' : f.type === 'text' ? 'type="text" maxlength="60"' : 'type="text" inputmode="decimal"'} value="${esc(f.v ?? '')}" autocomplete="off"${by}>${hint}</div>`;
    }).join('')}</div><p class="err" role="alert"></p><div class="foot-b"><button class="btn line" type="button" data-x>Cancel</button><button class="btn" type="submit">${esc(action)}</button></div></form>`;
    d.setAttribute('aria-labelledby', 'dlgT');
    d.querySelector('[data-x]').onclick = () => d.close();
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const out = {}; let bad = '', first;
      for (const f of fields) {
        const el = $('x-' + f.k); if (!el) continue;
        if (f.type === 'check') out[f.k] = el.checked;
        else if (['text', 'date', 'pick', 'area'].includes(f.type)) { out[f.k] = el.value.trim(); if (f.need && !out[f.k]) { bad = bad || `Enter ${f.label.toLowerCase()}.`; first = first || el; } }
        else {
          const raw = el.value.replace(/[$,%\s]/g, '').replace('−', '-'), n = raw === '' && !f.need ? 0 : raw === '' ? NaN : Number(raw);
          out[f.k] = n;
          if (!Number.isFinite(n) || Math.abs(n) > LIMIT || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) {
            bad = bad || `${f.label}: enter a number${f.max !== undefined ? ` from ${f.min} to ${f.max}` : f.min === 0 ? ' of 0 or more' : f.min > 0 ? ' above 0' : ''}.`; first = first || el;
          }
        }
      }
      if (!bad) { try { bad = await done(out) || ''; } catch (err) { bad = err.message; } }
      if (bad) { d.querySelector('.err').textContent = bad; if (first) first.focus(); return; }
      d.close();
    };
    d.showModal();
  }
  const find = (list, id) => state[list].find(x => x.id === id);
  const own = () => { if (state.sample) state.sample = false; };
  const drop = (list, id, name) => change(`Deleted ${name}`, () => { own(); state[list] = state[list].filter(x => x.id !== id); });

  const acts = {
    'add-acct': () => acct(), 'edit-acct': id => acct(find('accounts', id)), 'del-acct': id => drop('accounts', id, find('accounts', id).name),
    'add-fund': () => fund(), 'edit-fund': id => fund(find('funded', id)), 'del-fund': id => drop('funded', id, find('funded', id).name),
    'add-gain': () => gain(), 'edit-gain': id => gain(find('gains', id)), 'del-gain': id => drop('gains', id, find('gains', id).label),
    'edit-tax': () => ask('Tax reserve', [{ k: 'rate', label: 'Percentage to set aside', v: state.rate, min: 0, max: 60, need: true, hint: 'Your own estimate. Ask a tax professional what fits you.' }, { k: 'paid', label: 'Tax already paid this year', v: state.paid, min: 0 }], 'Save', o => { change('Tax reserve changed', () => { state.rate = o.rate; state.paid = o.paid; }); }),
    clear: () => ask('Clear everything?', [{ type: 'note', k: 'n', label: 'This removes every account, limit and gain from this browser. You can undo it for a few seconds.' }], 'Clear everything', () => { change('Cleared the workspace', () => { state = blank(); }); }),
    sample: () => ask('Load sample figures?', [{ type: 'note', k: 'n', label: 'This replaces what is here now. You can undo it for a few seconds.' }], 'Load sample', () => { change('Loaded sample figures', () => { state = sample(); }); }),
    backup: () => ask('Copy backup', [{ type: 'area', k: 'data', label: 'Your records', ro: true, v: JSON.stringify(state), hint: 'Keep this text somewhere private. It holds your balances.' }], 'Copy', async o => { try { await navigator.clipboard.writeText(o.data); toast('Backup copied'); } catch (e) { $('x-data').select(); return 'Copying was blocked. The text is selected, so copy it by hand.'; } }),
    restore: () => ask('Restore a backup', [{ type: 'area', k: 'data', label: 'Paste your backup', need: true, hint: 'This replaces what is here now.' }], 'Restore', o => { let x; try { x = JSON.parse(o.data); } catch (e) { return 'This is not a FYNX Money backup.'; } const next = clean(x); change('Restored a backup', () => { state = next; }); })
  };
  function acct(a) {
    ask(a ? 'Edit account' : 'Add account', [
      { k: 'name', type: 'text', label: 'Account name', v: a?.name, need: true, wide: true }, { k: 'type', type: 'pick', label: 'Type', of: TYPES, v: a?.type || 'bank', wide: true },
      { k: 'balance', label: 'Balance', v: a?.balance, need: true }, { k: 'inTrades', label: 'In open trades', v: a?.inTrades || '', min: 0 }], a ? 'Save account' : 'Add account',
    o => { if (o.inTrades > Math.max(0, o.balance)) return 'Open trades cannot be more than the balance.'; change(`${a ? 'Updated' : 'Added'} ${o.name}`, () => { own(); if (a) Object.assign(find('accounts', a.id), o); else state.accounts.push({ id: uid(), ...o }); }); });
  }
  function fund(f) {
    ask(f ? 'Edit funded account' : 'Add funded account', [
      { k: 'name', type: 'text', label: 'Account name', v: f?.name, need: true, wide: true },
      { k: 'size', label: 'Account size', v: f?.size, need: true, min: 1 }, { k: 'balance', label: 'Balance now', v: f?.balance, need: true, min: 0 },
      { k: 'maxLoss', label: 'Maximum loss %', v: f?.maxLoss ?? 10, need: true, min: 0.1, max: 100 }, { k: 'dailyLoss', label: 'Daily loss %', v: f?.dailyLoss ?? '', min: 0, max: 100, hint: 'Leave empty if there is none.' },
      { k: 'dayStart', label: 'Balance at start of day', v: f?.dayStart || '', min: 0, hint: 'Used for the daily limit.' }, { k: 'target', label: 'Profit target %', v: f?.target || '', min: 0, max: 1000 },
      { k: 'trailing', type: 'check', label: 'The limit moves up with profit', v: f?.trailing, hint: 'Also called a trailing drawdown.' }, { k: 'peak', label: 'Highest balance so far', v: f?.peak || '', min: 0, wide: true, hint: 'Only used when the limit moves up.' }], f ? 'Save account' : 'Add account',
    o => { if (!o.dayStart) o.dayStart = o.balance; o.peak = Math.max(o.peak, o.balance, o.size); change(`${f ? 'Updated' : 'Added'} ${o.name}`, () => { own(); if (f) Object.assign(find('funded', f.id), o); else state.funded.push({ id: uid(), ...o }); }); });
  }
  function gain(g) {
    ask(g ? 'Edit entry' : 'Log a gain or loss', [
      { k: 'label', type: 'text', label: 'What it was', v: g?.label, need: true, wide: true }, { k: 'amount', label: 'Amount', v: g?.amount, need: true, hint: 'Use a minus sign for a loss.' }, { k: 'date', type: 'date', label: 'Date', v: g?.date || localDay(), need: true }], g ? 'Save entry' : 'Log it',
    o => { change(`${g ? 'Updated' : 'Logged'} ${o.label}`, () => { own(); if (g) Object.assign(find('gains', g.id), o); else state.gains.push({ id: uid(), ...o }); }); });
  }

  function start(o = {}) {
    opts = o; state = load();
    /* Lets FYNX Legacy see that these are sample figures. Never overwrites something already saved. */
    try { if (!localStorage.getItem(KEY)) save(); } catch (e) { stored = false; }
    $('nav').innerHTML = NAV.map(([k, n]) => `<button type="button" data-go="${k}">${n}</button>`).join('');
    $('end').innerHTML = (opts.ownerLink ? `<a class="item" href="${esc(opts.ownerLink)}">Waitlist</a>` : '') + (opts.onSignOut ? '<button type="button" id="out">Sign out</button>' : '');
    if (opts.onSignOut) $('out').onclick = opts.onSignOut;
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-go],[data-do]'); if (!b) return;
      if (b.dataset.go) go(b.dataset.go); else acts[b.dataset.do](b.dataset.id);
    });
    $('gate').hidden = true; $('gate').style.display = 'none'; $('app').hidden = false; draw();
  }
  window.FynxMoney = { start };
})();

'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
globalThis.FynxLegacy = require('../legacy/model.js');
const { sample } = require('../legacy/sample.js');

test('the family view on the Legacy page matches the sample plan and its sharing rules', () => {
  const js = read('assets/home.js'), p = sample(), by = name => p.contacts.find(c => c.name.startsWith(name));
  const shared = p.assets.filter(a => by('Maya').grants.assets.includes(a.id));
  assert.equal(shared.length, 4);
  for (const a of shared) { assert.ok(js.includes(a.name), a.name); assert.ok(js.includes(a.first), a.first); }
  for (const a of p.assets.filter(a => !shared.includes(a) && a.cat !== 'business')) assert.ok(!js.includes("'" + a.name + "'"), a.name + ' is not shared with Maya');
  for (const s of p.emergency.steps) assert.ok(js.includes(s), s);
  assert.deepEqual([by('Omar').grants.steps, by('Omar').grants.assets.length, by('Omar').grants.business], [true, 0, false]);
  assert.deepEqual([by('Lena').grants.steps, by('Lena').grants.assets.length, by('Lena').grants.business], [false, 0, true]);
});

test('both first pages share one style and keep the waitlist form, owner sign-in and help links', () => {
  for (const f of ['index.html', 'legacy/index.html']) {
    const html = read(f);
    assert.match(html, /assets\/home\.css/); assert.doesNotMatch(html, /assets\/site\.(css|js)|fonts\.googleapis/);
    for (const id of ['waitlistForm', 'fullName', 'email', 'consent', 'submitBtn', 'message', 'formView', 'successView']) assert.ok(html.includes('id="' + id + '"'), f + ' ' + id);
    for (const link of ['public-waitlist.js', 'admin-login.html', 'mailto:support@fynxfinanceworld.com', 'privacy.html', 'https://fynxnews.com/apps#iphone']) assert.ok(html.includes(link), f + ' ' + link);
  }
});

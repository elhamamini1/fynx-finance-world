"""Browser tests for FYNX Legacy and the public pages. Needs: pip install playwright, Chrome, and axe-core (set AXE to axe.min.js).
Owner sign-in is replaced by a stand-in, so this does not test real accounts."""
import sys, os, json, threading, http.server, functools, pathlib
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[1]; AXE = os.environ.get('AXE', ''); SHOTS = os.environ.get('SHOTS', '')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
    def translate_path(s, p):
        f = super().translate_path(p); return f + '.html' if not os.path.exists(f) and os.path.exists(f + '.html') else f
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=str(R))); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{srv.server_port}/'
STUB = "export function requireOwner(r){r({})} export const leave=()=>{window.left=1}; export const isOwner=async()=>true; export const people=async()=>[]; export const signIn=async()=>{}; export const resetPassword=async()=>{}; export const removePerson=async()=>{};"
bad, ok = [], 0
def check(name, cond, info=''):
    global ok
    if cond: ok += 1
    else: bad.append((name, str(info)[:300])); print('FAIL', name, str(info)[:300])
PUBLIC = ['', 'how-it-works.html', 'faq.html', 'waitlist.html', 'legacy/'] + ['legacy/' + f.stem for f in sorted((R/'legacy').glob('*.html')) if f.stem not in ('index', 'app')]
VIEWS = ['overview', 'map', 'crypto', 'people', 'vault', 'family', 'check', 'emergency', 'rehearsal', 'messages', 'business', 'assistant', 'settings']
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--no-sandbox'])
    def page(w=1280, h=860, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True, **k); g = c.new_page()
        g.on('pageerror', lambda e: check('script error ' + g.url, False, e)); g.on('console', lambda m: check('console error ' + g.url, False, m.text) if m.type == 'error' else None)
        g.on('requestfailed', lambda r: check('request failed', False, r.url)); g.route('**/assets/owner.js', lambda r: r.fulfill(content_type='text/javascript', body=STUB)); return g
    def fits(g, n):
        over = g.evaluate("document.documentElement.scrollWidth-innerWidth"); check('fits ' + n, over <= 0, (over, g.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(e=>e.tagName+'.'+e.className+' '+(e.textContent||'').slice(0,20))") if over > 0 else ''))
    def axe(g, n):
        if not AXE: return
        g.evaluate(open(AXE).read()); r = g.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | ')))"); check('accessible ' + n, not r, r)
    links, titles = set(), {}
    for w, h, tag in [(1280, 860, 'd'), (768, 1000, 't'), (390, 844, 'm'), (340, 700, 'xs')]:
        g = page(w, h)
        for path in PUBLIC:
            g.goto(U + path); g.wait_for_timeout(120); fits(g, f'{path or "home"} {tag}')
            if tag == 'd':
                axe(g, path or 'home'); t = g.title(); check('unique title ' + path, t not in titles, t); titles[t] = 1; d = g.get_attribute('meta[name=description]', 'content'); check('description ' + path, 60 <= len(d) <= 175, len(d)); check('one h1 ' + path, g.locator('h1').count() == 1)
                for s in g.eval_on_selector_all('script[type="application/ld+json"]', 'e=>e.map(x=>x.textContent)'): json.loads(s)
                links |= set(g.eval_on_selector_all('a[href]', 'e=>e.map(x=>x.href)'))
            if SHOTS and tag in 'dm': g.screenshot(path=f'{SHOTS}/L-{(path or "home").replace("/", "_").strip("_")}-{tag}.png', full_page=True)
        g.goto(U + 'legacy/app.html')
        o = g.evaluate("(()=>{const r=[...document.querySelectorAll('#nav button')].map(b=>b.getBoundingClientRect());return r.filter((a,i)=>r.some((b,j)=>j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)).length})()"); check('menu labels do not overlap ' + tag, o == 0, o)
        for v in VIEWS:
            g.evaluate(f"document.querySelector('#nav [data-go={v}]').click()"); g.wait_for_timeout(40); fits(g, f'app {v} {tag}')
            if tag == 'd': axe(g, 'app ' + v)
            if SHOTS and tag in 'dm': g.screenshot(path=f'{SHOTS}/A-{v}-{tag}.png', full_page=True)
    g = page()
    for l in sorted(x.split('#')[0] for x in links if x.startswith(U)): check('link ' + l, g.request.get(l).status == 200)

    # public tools
    T = lambda s: g.inner_text(s)
    g.goto(U + 'legacy/'); see = lambda w, k: (g.select_option('#who', w), g.click(f'[data-go={k}]'), T('#view'))[2]
    check('family view: first call', 'Dana Whitlock' in T('#view')); check('family view hides amounts', 'Bitcoin savings' in see('maya', 'accounts') and '$' not in T('#view'), T('#view')); check('helper cannot see accounts', 'not shared this with Omar' in see('omar', 'accounts')); check('partner sees the business only', 'Payroll' in see('lena', 'business') and 'not shared' in see('lena', 'papers')); check('no plan finds nothing', 'Nothing here yet' in see('none', 'accounts'))
    for name, n in [('home', 0), ('scattered', 1), ('plan', 2)]: g.click(f'.ss button >> nth={n}'); check('picture ' + name, g.get_attribute(f'.ss button >> nth={n}', 'aria-pressed') == 'true')
    g = page(390, 844); g.goto(U); check('phone menu starts closed', not g.is_visible('#nav')); g.click('.mn'); check('phone menu opens', g.is_visible('#nav a >> nth=1')); g.keyboard.press('Escape'); check('phone menu closes', not g.is_visible('#nav'))
    g = page(reduced_motion='reduce'); g.goto(U + 'legacy/'); check('no motion when asked', g.get_attribute('.ss button >> nth=2', 'aria-pressed') == 'true' and not g.is_visible('.ps')); g = page(); T = lambda s: g.inner_text(s)
    g.goto(U + 'legacy/bitcoin-inheritance'); check('btc device only', 'Probably lost' in T('#btcOut')); g.check('#fPhrase'); g.check('#fHelp'); check('btc phrase', 'Very likely' in T('#btcOut')); g.check('#fExtra'); check('btc passphrase', 'Not recoverable' in T('#btcOut')); g.select_option('#btcWhere', 'held'); check('btc exchange', 'legal authority' in T('#btcOut'))
    g.goto(U + 'legacy/beneficiary-planner'); check('planner', '$150,000' in T('#planOut')); g.select_option('#gone', '0'); check('planner backup', '$175,000' in T('#planOut') and '$75,000' in T('#planOut'), T('#planOut')); g.fill('#planner .a >> nth=0', '70'); check('planner refuses 110%', 'come to 110%' in T('#planOut'), T('#planOut'))
    g.goto(U + 'legacy/estate-organizer'); check('organizer', all(x in T('#orgOut') for x in ['$228,000', '$93,000', '$135,000', '1 without a value', 'Funded accounts are not counted']), T('#orgOut')); g.click('#org [data-x="4"]'); check('organizer remove', '$228,000' in T('#orgOut .big'))
    g.goto(U + 'legacy/business-succession'); check('business gaps', '3 of 6' in T('#coverOut') and 'If Sam is also away' in T('#coverOut'))
    g.goto(U + 'legacy/family-emergency-planner'); g.fill('#mAcc', 'password: hunter22'); check('guide refuses a password', g.is_disabled('#save') and 'hunter22' not in T('#mOut')); g.fill('#mAcc', 'Example Bank'); g.fill('#mName', '<img src=x onerror=window.pwn=1>')
    with g.expect_download() as d: g.click('#save')
    s = open(d.value.path()).read(); check('guide file', 'Example Bank' in s and '<img' not in s and not g.evaluate('window.pwn'))
    g.goto(U + 'legacy/security'); g.check('#gAssets'); check('no amounts by default', '$' not in T('#seesOut')); g.check('#gAmounts'); check('amounts with permission', '$64,200' in T('#seesOut')); g.check('#gEnd'); check('ended access hides all', 'sees nothing' in T('#seesOut') and '$' not in T('#seesOut'))

    # workspace, from an empty plan
    go = lambda v: g.click(f'#nav [data-go={v}]'); send = lambda: g.click('#dlg [type=submit]'); do = lambda a, i=0: g.locator(f'#work [data-do={a}]').nth(i).click(); err = lambda: T('#dlg')
    g = page(); g.goto(U + 'product-preview.html'); g.click('.switch a:text-is("Legacy")'); g.wait_for_selector('#app:not([hidden])'); check('switcher opens Legacy', '/legacy/app.html' in g.url); check('sample banner', 'made-up family' in T('#work')); go('map'); do('share-money'); g.check('#dlg [data-r="1"]'); g.check('#x-okay'); send(); check('sample shares with sample', 'Shared from FYNX Money' in T('#found') and 'made-up family' in T('#work'))
    do('clear'); send(); g.wait_for_selector('#x-owner'); g.fill('#x-owner', 'Ada <b>'); g.check('#x-crypto'); g.check('#x-business'); send(); check('empty plan', '0' == T('.score .big').split(' ')[0].split('\n')[0], T('.score .big')); check('name is text', g.locator('#work b:text-is("")').count() == 0)
    go('map'); do('add-asset'); send(); check('needs a name', 'Enter name' in err()); g.fill('#x-name', 'Checking'); g.select_option('#x-cat', 'bank'); g.fill('#x-value', '-5'); send(); check('refuses a negative value', '0 or more' in err()); g.fill('#x-value', '10,000'); g.fill('#x-first', 'PIN 4821'); send(); check('refuses a PIN', 'never stores' in err()); g.fill('#x-first', 'Call the bank'); send(); check('asset added', '$10,000' in T('#found'))
    do('add-asset'); g.fill('#x-name', 'Old painting'); g.select_option('#x-cat', 'collectibles'); send(); check('unknown is not zero', 'Not known' in T('#found') and '$0' not in T('#found'), T('#found'))
    do('add-asset'); g.fill('#x-name', 'Eval account'); g.select_option('#x-cat', 'funded'); g.fill('#x-value', '100000'); send(); check('firm money not counted', T('.stats dd >> nth=0') == '$10,000', T('.stats'))
    g.fill('#fq', 'paint'); check('search', 'Old painting' in T('#found') and 'Checking' not in T('#found') and g.evaluate("document.activeElement.id") == 'fq'); g.fill('#fq', ''); do('old-asset', 1); check('archive', 'Old painting' not in T('#found')); g.click('#toast button'); check('undo', 'Old painting' in T('#found'))
    go('crypto'); do('add-crypto'); g.fill('#x-name', 'Cold wallet'); g.select_option('#x-custody', 'self'); g.fill('#x-offline', 'legal winner thank year wave sausage worth useful legal winner thank yellow'); send(); check('refuses a recovery phrase', 'recovery phrase' in err()); check('phrase not stored', 'sausage' not in g.evaluate("JSON.stringify(localStorage)")); g.fill('#x-offline', 'Bank deposit box'); g.fill('#x-value', '50000'); send(); g.check('#work [data-tick] >> nth=0'); check('checklist', '1 of 6' in T('#work'))
    go('family'); do('add-contact'); g.fill('#x-name', 'Sam'); g.select_option('#x-role', 'trusted'); g.fill('#x-email', 'nope'); send(); check('email check', 'full email' in err()); g.fill('#x-email', 'sam@example.com'); send(); check('new contact sees nothing', 'Can see nothing' in T('#work') and 'Nothing has been shared' in T('#phone'))
    do('add-contact'); g.fill('#x-name', 'Lee'); g.select_option('#x-role', 'attorney'); g.fill('#x-phone', '555 0100'); send()
    do('grants'); g.locator('#dlg [data-g^="a:"]').first.check(); g.check('#dlg [data-g=steps]'); g.check('#dlg [data-g=people]'); send(); check('preview shows approved only', 'Checking' in T('#phone') and 'Cold wallet' not in T('#phone') and '$' not in T('#phone'), T('#phone')); g.fill('#pq', 'cold'); check('search as family hides the rest', 'Nothing found' in T('#phone'))
    go('people'); do('shares'); check('needs a recipient', 'Add a recipient first' in err()); send(); g.wait_for_selector('#x-relation'); g.fill('#x-name', 'Mia'); send(); do('add-recipient'); g.fill('#x-name', 'Bo'); send(); do('shares'); g.fill('#dlg [data-to] >> nth=0', '60'); g.fill('#dlg [data-to] >> nth=2', '50'); check('live total', T('#sm') == '110%'); send(); check('refuses 110%', 'come to 110%' in err()); g.fill('#dlg [data-to] >> nth=2', '40'); send(); check('planned amounts', '$36,000' in T('#work') and '$24,000' in T('#work'), T('#work')[:600])
    do('on-file'); g.select_option('#x-onFile', label='Bo'); send(); check('no false conflict', 'on file, but' not in T('#work')); do('del-recipient'); check('cannot remove someone with a share', 'still has a planned share' in err()); send()
    go('emergency'); do('edit-steps'); g.select_option('#x-first', label='Lee'); g.fill('#x-steps', 'Call Lee\nPassword: abc123'); send(); check('steps refuse passwords', 'never stores' in err()); g.fill('#x-steps', 'Call Lee\nFind the yellow folder'); send(); check('guide preview', 'yellow folder' in T('#sheet') and '$' not in T('#sheet'))
    with g.expect_download() as d: do('guide-file')
    s = open(d.value.path()).read(); check('guide has no amounts or secrets', 'yellow folder' in s and '10,000' not in s and '50,000' not in s and 'noindex' in s and '<b>' not in s)
    g.uncheck('#work [data-part=people]'); check('guide part off', 'People who can help' not in T('#sheet')); do('practice'); check('case starts blocked', 'Blocked' in T('#work'))
    for k in ['identity', 'evidence', 'authority', 'ownerNotified', 'waitDone', 'r1', 'r2', 'final']: g.check(f'#work [data-case={k}]')
    check('clean case opens nothing', 'Nothing was opened' in T('#work')); g.check('#work [data-case=dispute]'); check('dispute blocks', 'disputes this report' in T('#work')); g.uncheck('#work [data-case=dispute]'); g.check('#work [data-case=self]'); check('self approval blocks', 'cannot review their own' in T('#work'))
    go('check'); do('set-check'); g.fill('#x-every', '3'); send(); check('interval check', '7 to 365' in err()); g.fill('#x-every', '30'); g.select_option('#x-contact', label='Sam'); send(); check('check-in on', 'On time' in T('#work')); g.evaluate("sim.value=60;sim.dispatchEvent(new Event('input',{bubbles:true}))"); check('silence only asks someone to call', 'Sam would be asked to call' in T('#simOut') and 'Documents opened: none' in T('#simOut'))
    with g.expect_download() as d: do('ics')
    check('calendar file', 'INTERVAL=30' in open(d.value.path()).read())
    go('business'); do('add-business'); g.fill('#x-name', 'Ada Ltd'); g.select_option('#x-interim', label='Lee'); send(); g.locator('#work [data-cover]').first.select_option(label='Lee'); check('business cover', '1 of 6 covered' in T('#work'))
    go('vault'); do('add-doc'); g.fill('#x-name', 'Will'); g.select_option('#x-cat', 'will'); g.select_option('#x-state', 'signed'); g.fill('#x-where', 'Lee’s office'); send(); check('document', 'Lee’s office' in T('#work')); do('new-version'); g.fill('#x-note', 'Second copy'); send(); check('version', '1 version' in T('#work'))
    go('messages'); do('add-message'); g.fill('#x-title', 'Hello'); g.select_option('#x-to', label='Sam'); g.fill('#x-body', 'Private words'); send(); go('family'); g.select_option('#pv', label='Sam'); check('message stays private', 'Private words' not in T('#phone') and 'Hello,' in T('#phone'))
    before = g.evaluate("JSON.stringify(JSON.parse(localStorage['fynx-legacy-v1']).contacts)"); go('rehearsal'); g.select_option('#ra', label='Sam'); do('rehearse'); n = int(T('h1').split(' of ')[1])
    for _ in range(n): g.click('.choice:last-of-type')
    check('rehearsal finds gaps', f'0\n of {n}' in T('.hero-n .big') or T('.hero-n .big').replace('\n', '').startswith('0 of'), T('.hero-n .big')); check('explains hidden answers', 'Sam cannot see it' in T('#work')); check('rehearsal grants nothing', before == g.evaluate("JSON.stringify(JSON.parse(localStorage['fynx-legacy-v1']).contacts)"))
    go('assistant'); check('assistant links to work', g.locator('#work .line-row [data-go]').count() > 0); go('overview'); do('hide'); check('hide amounts', '$' not in T('#work'), T('#work')); 
    for v in VIEWS: go(v); check('amounts hidden in ' + v, '$' not in T('#work'))
    go('settings'); g.locator('#work [data-do=hide]').click(); do('backup'); g.wait_for_timeout(150); raw = g.evaluate("localStorage['fynx-legacy-v1']"); g.evaluate("dlg.open&&dlg.close()")
    do('restore'); g.fill('#x-data', '{"v":9}'); send(); check('bad backup refused', 'not a FYNX Legacy backup' in err()); g.fill('#x-data', raw); send(); g.reload(); g.wait_for_selector('#app:not([hidden])'); go('map'); check('saved after reload', 'Checking' in T('#found') and 'Cold wallet' in T('#found'))
    # sharing from Money
    do('share-money'); check('sample money is never brought into a real plan', 'nothing' in err().lower()); g.click('#dlg [data-x]')
    m = {'v': 1, 'sample': False, 'rate': 20, 'accounts': [{'id': 'm1', 'name': 'Broker', 'type': 'broker', 'balance': 25000, 'inTrades': 0}, {'id': 'm2', 'name': 'Checking', 'type': 'bank', 'balance': 10000, 'inTrades': 0}], 'funded': [], 'gains': [], 'paid': 0, 'log': []}
    g.evaluate("m=>localStorage.setItem('fynx-money-v1',JSON.stringify(m))", m); do('share-money'); check('warns about a double', 'already have a record with this name' in err()); g.check('#dlg [data-r="0"]'); send(); check('needs consent', 'agree first' in err()); g.check('#x-okay'); send(); check('shared', 'Shared from FYNX Money' in T('#found') and T('.stats dd >> nth=0') == '$85,000', T('.stats'))
    do('share-money'); check('cannot add twice', 'Already in your plan' in err() and g.is_disabled('#dlg [data-r="0"]')); g.click('#dlg [data-x]')
    m['accounts'][0].update(balance=26000, name='Main broker'); g.evaluate("m=>localStorage.setItem('fynx-money-v1',JSON.stringify(m))", m); g.reload(); g.wait_for_selector('#app:not([hidden])'); go('map'); check('change noticed', 'Changed in FYNX Money' in T('#found') and '$26,000' in T('#found')); do('accept-link'); send(); check('name accepted', 'Main broker' in T('#found'))
    g.locator('#work [data-do=end-share]').click(); send(); m['accounts'][0]['balance'] = 1; g.evaluate("m=>localStorage.setItem('fynx-money-v1',JSON.stringify(m))", m); g.reload(); g.wait_for_selector('#app:not([hidden])'); go('map'); check('sharing stops', '$26,000' in T('#found') and 'Sharing ended' in T('#work'))
    check('Money untouched by Legacy', g.evaluate("JSON.parse(localStorage['fynx-money-v1']).accounts.length") == 2); g.click('.switch a:text-is("Money")'); g.wait_for_selector('.hero-n'); check('switch back', 'Main broker' in T('#work'))
    # keyboard and dialogs
    g.goto(U + 'legacy/app.html'); go('map'); do('add-asset'); g.keyboard.press('Escape'); check('escape closes a dialog', not g.evaluate('dlg.open'))
    # a browser that refuses storage still works
    c = b.new_context(); g2 = c.new_page(); g2.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('off')}})"); g2.route('**/assets/owner.js', lambda r: r.fulfill(content_type='text/javascript', body=STUB)); g2.goto(U + 'legacy/app.html'); g2.wait_for_selector('#app:not([hidden])'); g2.click('#work [data-do=hide]'); check('works without storage', 'not saving' in g2.inner_text('#work'))
    b.close()
print(f'{ok} passed, {len(bad)} failed'); sys.exit(1 if bad else 0)

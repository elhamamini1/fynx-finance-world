import sys,threading,http.server,functools,json
from playwright.sync_api import sync_playwright
import pathlib;R=str(pathlib.Path(__file__).resolve().parents[1])
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=R));threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/'
STUB="export function requireOwner(r){r({})} export const leave=()=>{window.left=1}; export const signIn=async(e,p)=>{if(p!=='good')throw {code:'auth/invalid-credential'}}; export const isOwner=async()=>true; export const resetPassword=async()=>{}; let L=[{id:'1',fullName:'<img src=x onerror=window.bad=1>',email:'=cmd@x.co',source:'money-management',createdAt:{toDate:()=>new Date(),toMillis:()=>2}},{id:'2',fullName:'Sam Lee',email:'sam@x.co',source:'android',createdAt:{toDate:()=>new Date(2026,10,2),toMillis:()=>1}}]; export const people=async()=>L; export const removePerson=async id=>{L=L.filter(x=>x.id!==id)}"
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for w,h,tag in [(1280,860,'d'),(390,844,'m'),(340,700,'xs')]:
        c=b.new_context(viewport={'width':w,'height':h});pg=c.new_page()
        pg.on('pageerror',lambda e:errs.append((tag,str(e))));pg.on('console',lambda m:errs.append((tag,m.text)) if m.type=='error' else None)
        pg.route('**/assets/owner.js',lambda r:r.fulfill(content_type='text/javascript',body=STUB))
        for f in ['index','waitlist','how-it-works','faq','privacy','terms','refund','risk-disclosure','404','admin-login','dashboard','product-preview']:
            pg.goto(U+f+'.html');pg.wait_for_timeout(250)
            over=pg.evaluate("document.documentElement.scrollWidth-innerWidth")
            if over>0:errs.append((tag,f,'overflow',over,pg.evaluate("[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(e=>e.tagName+'.'+e.className)")))
            if tag!='xs':pass
        c.close()
    # behaviour
    c=b.new_context(viewport={'width':1280,'height':860});pg=c.new_page();pg.on('pageerror',lambda e:errs.append(('beh',str(e))))
    pg.route('**/assets/owner.js',lambda r:r.fulfill(content_type='text/javascript',body=STUB))
    pg.goto(U+'index.html');T=lambda i:pg.inner_text('#'+i);V=lambda k:pg.locator(f'[data-v={k}]').first.inner_text()
    def need(name,got,want):
        if got!=want:errs.append((name,got,want))
    def slide(k,v):pg.evaluate("([k,v])=>{const e=document.querySelector(`[data-in=${k}]`);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}",[k,v])
    need('free',T('oFree'),'$53,430');need('share',V('share'),'39%');need('room',pg.text_content('#oRoom'),'$300')
    slide('rate',40);need('tax at 40%',(V('tax'),T('oFree')),('$18,400','$46,530'));slide('trades',250000);need('trades capped at the total',(V('trades'),T('oFree')),('$137,330','$0'))
    slide('cash',0);slide('broker',0);need('nothing entered',(T('oFree'),V('share')),('$0','0%'));pg.click('#reset');need('reset',T('oFree'),'$53,430')
    pg.click('[data-tab=funded]');need('funded tab',(pg.is_visible('#oRoom'),pg.is_visible('#oFree')),(True,False));slide('size',100000);need('100K account',(T('oRoom'),pg.text_content('[data-v=floor]')),('$600','$96,000'))
    slide('limit',10);need('10% limit',(pg.text_content('[data-v=floor]'),T('oRoom')),('$90,000','$6,600'));slide('bal',90000);need('closed',V('roomText'),'The account is closed.')
    pg.click('.ss button >> nth=2');need('picture',(pg.get_attribute('.ss button >> nth=2','aria-pressed'),'bright line' in pg.inner_text('.cap')),('true',True))
    calls=[]
    def wl(r):
        calls.append(r.request.post_data);r.fulfill(status=200 if len(calls)>1 else 429,content_type='application/json',headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},body='{"accepted":true}' if len(calls)>1 else '{"error":"Please wait before trying again."}')
    pg.route('**/webWaitlist',lambda r:wl(r) if r.request.method=='POST' else r.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}))
    pg.fill('#fullName','Ada Test');pg.fill('#email','ada@example.com');pg.check('#consent');pg.click('#submitBtn');pg.wait_for_timeout(300);need('waitlist error',T('message'),'Please wait before trying again.');pg.click('#submitBtn');pg.wait_for_timeout(300);need('waitlist joined',('You are on the waitlist' in T('successView'),json.loads(calls[-1])['email']),(True,'ada@example.com'))
    pg.goto(U+'product-preview.html');pg.wait_for_timeout(200)
    big=lambda:pg.inner_text('.hero-n .big');print('app',big(),pg.inner_text('.keys'),pg.inner_text('.warnbox'))
    pg.click('[data-do=clear]');pg.click('#dlg [type=submit]');print('cleared',big())
    pg.click('[data-do=add-acct]');pg.fill('#x-name','<b>Bank</b>');pg.fill('#x-balance','$10,000');pg.fill('#x-inTrades','20000');pg.click('#dlg [type=submit]');print('val:',pg.inner_text('#dlg .err'));pg.fill('#x-inTrades','4,000');pg.click('#dlg [type=submit]');print('added',big())
    pg.click('[data-do=add-gain]');pg.fill('#x-label','Win');pg.fill('#x-amount','8000');pg.click('#dlg [type=submit]');print('gain',big())
    pg.reload();pg.wait_for_timeout(200);print('persist',big(),pg.query_selector('.line-row b').inner_html())
    pg.click('.side [data-go=funded]');pg.click('[data-do=add-fund]');pg.fill('#x-name','Eval');pg.fill('#x-size','50000');pg.fill('#x-balance','49100');pg.fill('#x-maxLoss','8');pg.fill('#x-dailyLoss','2');pg.fill('#x-dayStart','50000');pg.click('#dlg [type=submit]');print(pg.inner_text('.fund').replace('\n',' | '))
    pg.click('[data-do=del-fund]');pg.click('#toast button');print('undo',pg.locator('.fund').count())
    pg.click('.side [data-go=settings]');pg.click('[data-do=backup]');bk=pg.input_value('#x-data');pg.click('[data-x]');pg.click('[data-do=clear]');pg.click('#dlg [type=submit]')
    pg.click('[data-do=restore]');pg.fill('#x-data','{"v":2}');pg.click('#dlg [type=submit]');print('bad:',pg.inner_text('#dlg .err'));pg.fill('#x-data',bk);pg.click('#dlg [type=submit]');pg.click('.side [data-go=overview]');print('restored',big())
    print(pg.evaluate("""()=>{const {limits}=FynxMoneyMath;return JSON.stringify([limits({size:150000,balance:152100,maxLoss:4,dailyLoss:2,dayStart:151700,target:6,trailing:true,peak:153000}),limits({size:100000,balance:89000,maxLoss:10,dailyLoss:0,dayStart:0,target:0,trailing:false,peak:0}).status])}"""))
    pg.goto(U+'dashboard.html');pg.wait_for_timeout(200);print('wl',pg.inner_text('.stats').replace('\n',' '),pg.evaluate('window.bad'));
    with pg.expect_download() as d:pg.click('#export')
    print(open(d.value.path()).read());pg.click('.mini-b >> nth=0');pg.click('#yes');pg.wait_for_timeout(200);print('after delete',pg.locator('#rows tr').count())
    pg.goto(U+'admin-login.html');pg.fill('#em','a@b.co');pg.fill('#pw','bad');pg.click('#go');pg.wait_for_timeout(200);print(pg.inner_text('#msg'))
    b.close()
print('ERRORS',errs);sys.exit(1 if errs else 0)

'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..');
const pages=['','legacy'].flatMap(dir=>fs.readdirSync(path.join(root,dir))
  .filter(file=>file.endsWith('.html')).map(file=>path.join(dir,file)));
const status='https://fynxnews.com/apps#iphone';
test('all Money and Legacy product menus, including recovery pages, use the owned iPhone status page',()=>{
  let count=0;
  for(const file of pages) {
    const html=fs.readFileSync(path.join(root,file),'utf8');
    assert.doesNotMatch(html,/apps\.apple\.com|apple-itunes-app|6752357210|On the App Store/i,file);
    const menu=html.match(/<details class="products">([\s\S]*?)<\/details>/);
    if(!menu) continue;
    count++;
    assert.equal(menu[1].split('href="'+status+'"').length,2,file);
    assert.ok(menu[1].includes('FYNX for iPhone<small>Availability and web access</small>'),file);
    assert.equal((menu[1].match(/<a href=/g)||[]).length,4,file);
    assert.match(menu[1],/Purchases paused/,file);
  }
  // The two first pages link to it in their footer instead (home-pages.test.cjs).
  assert.ok(count>=17,String(count));
});

import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import test from 'node:test';
import vm from 'node:vm';

const JS = readFileSync(new URL('../redirect.js', import.meta.url), 'utf8');
const DEFAULT = JSON.parse(readFileSync(new URL('../routes.json', import.meta.url), 'utf8'));
const HTML = readFileSync(new URL('../web/w/index.html', import.meta.url), 'utf8');
const TARGET = 'https://www.taipeiyongkang.com.tw/index.html';

function cfg(destination=TARGET, enabled=true, hosts=['www.taipeiyongkang.com.tw']) {
  return {schema_version:1, allowed_hosts:hosts, routes:{'web/w':{enabled,destination}}};
}
async function simulate({config=DEFAULT, fail=false, locationHref='https://tennliu.github.io/DMYK/web/w/', lang='zh-TW'}={}) {
  const status = {textContent:'正在開啟商圈官方網站…'};
  const link = {href:TARGET};
  const timers = [];
  const events = [];
  const requests = [];
  let redirectedTo = null;
  const location = new URL(locationHref);
  const win = {
    location: {href:location.href, origin:location.origin, pathname:location.pathname, replace(url){redirectedTo=url;}},
    setTimeout(fn,delay){const t={fn,delay,cancelled:false};timers.push(t);return t;},
    clearTimeout(timer){timer.cancelled=true;},
    gtag(...args){events.push(args);}
  };
  const context = {
    window:win, URL, AbortController, Date,
    navigator:{language:lang, languages:[lang]},
    document: {
      documentElement: {getAttribute(name){return {
        'data-redirect-id':'web/w',
        'data-fallback':TARGET,
        'data-experience-id':'dmyk_website_redirect'}[name] ?? null;}},
      currentScript:{src:'https://tennliu.github.io/DMYK/redirect.js'},
      getElementById(name){return {'destination-link':link,status}[name] || null;}
    },
    fetch:async (url, options)=>{
      requests.push({url,options});
      if (fail) throw new Error('Network down');
      return {ok:true,json:async()=>config};
    }
  };
  vm.runInNewContext(JS,context);
  for(let i=0;i<10;i++) await Promise.resolve();
  for (const t of timers) if (!t.cancelled && t.delay < 1000) t.fn();
  return {status:status.textContent,link:link.href,redirectedTo,events,requests,timers};
}

test('HTML and route naming match the printed contract',()=>{
  assert.match(HTML,/data-redirect-id="web\/w"/);
  assert.match(HTML,/src="\.\.\/\.\.\/redirect\.js"/);
  assert.equal(DEFAULT.routes['web/w'].destination,TARGET);
});
test('initial QR resolves to official website and retains existing GA4 event keys',async()=>{
  const r=await simulate();
  assert.equal(r.redirectedTo,TARGET);
  assert.equal(r.link,TARGET);
  assert.match(r.requests[0].url,/\/DMYK\/routes\.json\?v=/);
  assert.equal(r.events[0][0],'event');
  assert.equal(r.events[0][1],'experience_visit');
  assert.equal(r.events[0][2].district_id,'DMYK');
  assert.equal(r.events[0][2].experience_id,'dmyk_website_redirect');
  assert.equal(r.events[0][2].entry_point,'qr');
});
test('change destination by editing JSON, retaining printed entry',async()=>{
  const next='https://www.taipeiyongkang.com.tw/brand-new';
  const r=await simulate({config:cfg(next)});
  assert.equal(r.redirectedTo,next);
});
test('new approved domain can be added in configuration',async()=>{
  const next='https://www.example.org/updated';
  const r=await simulate({config:cfg(next,true,['www.example.org'])});
  assert.equal(r.redirectedTo,next);
});
test('query parameter cannot overwrite destination',async()=>{
  const r=await simulate({locationHref:'https://tennliu.github.io/DMYK/web/w/?to=https://evil.example'});
  assert.equal(r.redirectedTo,TARGET);
});
test('unapproved hostname rejected to pinned trusted fallback',async()=>{
  const r=await simulate({config:cfg('https://evil.example/')});
  assert.equal(r.redirectedTo,TARGET);
});
test('unsafe protocol rejected to fallback',async()=>{
  const r=await simulate({config:cfg('javascript:alert(1)')});
  assert.equal(r.redirectedTo,TARGET);
});
test('embedded credentials rejected to fallback',async()=>{
  const r=await simulate({config:cfg('https://user:password@www.taipeiyongkang.com.tw/')});
  assert.equal(r.redirectedTo,TARGET);
});
test('fetch errors fall back to official website',async()=>{
  const r=await simulate({fail:true});
  assert.equal(r.redirectedTo,TARGET);
});
test('disabled route stops auto redirect but keeps fallback link',async()=>{
  const r=await simulate({config:cfg(TARGET,false)});
  assert.equal(r.redirectedTo,null);
  assert.equal(r.link,TARGET);
  assert.match(r.status,/停止自動轉址/);
});
test('same-URL redirect is intercepted to avoid obvious loops',async()=>{
  const self='https://tennliu.github.io/DMYK/web/w/';
  const r=await simulate({config:cfg(self,true,['tennliu.github.io'])});
  assert.equal(r.redirectedTo,TARGET);
});

test('uppercase WEB/W alias shares the same trusted route and GA4 experience',async()=>{
  const uppercaseHTML = readFileSync(new URL('../WEB/W/index.html', import.meta.url), 'utf8');
  assert.equal(uppercaseHTML, HTML);
  assert.match(uppercaseHTML, /data-redirect-id="web\/w"/);
  assert.match(uppercaseHTML, /data-experience-id="dmyk_website_redirect"/);
  const r=await simulate({locationHref:'https://tennliu.github.io/DMYK/WEB/W/'});
  assert.equal(r.redirectedTo,TARGET);
  assert.equal(r.events[0][2].experience_id,'dmyk_website_redirect');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
function context() {
  const elements = new Map();
  const document = {querySelector: key => {
    if (!elements.has(key)) elements.set(key, {innerHTML:'',textContent:'',addEventListener(){}});
    return elements.get(key);
  }};
  const c = vm.createContext({document,location:{origin:'http://localhost'},URL,AbortController,setTimeout,clearTimeout,console,
    localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
    t:key=>key,tr:value=>value.ru,LANG:'ru'});
  for (const file of ['api.js','data.js','search.js','app.js']) {
    let s=fs.readFileSync(path.join(root,'frontend/assets/js',file),'utf8');
    if (file==='app.js') s=s.replace(/\nboot\(\);\s*$/, '\n');
    vm.runInContext(s,c);
  }
  return {c,e:elements,run:s=>vm.runInContext(s,c)};
}
test('Profile and search activity strings are escaped in HTML',async()=>{
  const {run,e,c}=context();
  run(`currentUser={name:'<img src=x onerror=alert(1)>',email:'test@example.com'}; renderAuthUI();`);
  const html=e.get('#auth-actions').innerHTML;
  assert(!html.includes('<img'));
  assert(html.includes('&lt;img'));
  c.activity={viewed:[],searches:[{query:'"><img src=x onerror=alert(1)>',at:'2026-09-25'}]};
  run('api=async()=>activity'); await run('loadActivity()');
  assert(!e.get('#cabinet-searches').innerHTML.includes('<img'));
});
test('Guest availability filters do not depend on hidden prices',()=>{
  const {run}=context();
  run(`PRODUCTS=[{id:'a',offers:[],availability:[{platform:'uzum',inStock:true}]},{id:'b',offers:[],availability:[{platform:'olcha',inStock:false}]}]; state.inStockOnly=true; state.sort='priceAsc'; state.platformFilter='uzum';`);
  assert.equal(run('sortAndFilterItems(PRODUCTS).map(p=>p.id).join()'),'a');
});
test('Missing history and stock do not invent a deal',()=>{
  const {run}=context();
  assert.equal(run('priceHistory({}).length'),0);
  assert.equal(run('priceTrend({}).isAllTimeLow'),false);
  assert.equal(run('bestOffer({offers:[{price:100,inStock:false}]})'),null);
  assert.equal(run('priceRange({offers:[{price:100,inStock:false}]}).min'),null);
  assert.equal(run('savings({offers:[{price:100,inStock:false}]}).amount'),0);
});
test('Out-of-stock product is not a reached target and sorts last by price',()=>{
  const {run}=context();
  const status=run('trackStatus({offers:[{price:0,inStock:false}]},500)');
  assert.equal(status.current,null);
  assert.equal(status.reached,false);
  assert.equal(run('trackStatus({offers:[{price:400,inStock:true}]},500).reached'),true);
  run(`PRODUCTS=[{id:'oos',offers:[{price:0,inStock:false}]},{id:'a',offers:[{price:500,inStock:true}]},{id:'b',offers:[{price:300,inStock:true}]}]; state.sort='priceAsc';`);
  assert.equal(run('sortAndFilterItems(PRODUCTS).map(p=>p.id).join()'),'b,a,oos');
  assert.equal(run(`totalBundleSavings(['oos','a']).bestTotal`),500);
});
test('Emoji or punctuation-only query finds nothing',()=>{
  const {run}=context();
  run(`PRODUCTS=[{id:'a',brand:'Samsung',cat:'x',title:{ru:'Телефон',uz:'Telefon',en:'Phone'}},{id:'b',brand:'Artel',cat:'y',title:{ru:'Холодильник',uz:'Muzlatkich',en:'Fridge'}}]`);
  for (const q of ['🔥🔥🔥','!!!','手机','  ?? ']) assert.equal(run(`search(${JSON.stringify(q)}).length`),0,q);
  assert.equal(run(`PRODUCTS.filter(p=>match(p,'🔥🔥🔥')).length`),0);
  assert.equal(run(`search('samsung').map(p=>p.id).join()`),'a');
  assert.equal(run(`PRODUCTS.filter(p=>match(p,'')).length`),2);
});
test('Failed API does not restore a made-up catalogue',async()=>{
  const {run}=context();
  run(`api=async()=>{throw new Error('offline')}`);
  await assert.rejects(run('loadCatalog()'),/offline/);
  assert.equal(run('PRODUCTS.length'),0);
  assert.equal(run('CATALOG_UNLOCKED'),false);
});
test('Empty successful catalogue clears previous data',async()=>{
  const {run}=context();
  run(`PRODUCTS=[{id:'old'}]; api=async(path)=>path==='/api/catalog'?{platforms:[],categories:[],regions:[]}:{products:[],unlocked:false}`);
  await run('loadCatalog()');
  assert.equal(run('PRODUCTS.length'),0);
});
test('URLs cannot execute script',()=>{
  const {run}=context();
  assert.equal(run(`safeURL('javascript:alert(1)')`),'#');
  assert.equal(run(`safeURL('data:text/html,test')`),'#');
  assert.equal(run(`safeURL('https://example.com/item')`),'https://example.com/item');
});
test('API errors become translated keys, raw detail is kept',async()=>{
  const {run}=context();
  run(`console={log(){},warn(){},error(){}}`);
  const key=(status,detail,path)=>run(`apiErrorKey(${status},${JSON.stringify(detail)},${JSON.stringify(path||'')})`);
  assert.equal(key(401,'Неверный email или пароль','/api/auth/login'),'error.credentials');
  assert.equal(key(401,'Требуется вход','/api/tracked'),'error.session');
  assert.equal(key(422,[{loc:['body','email'],msg:'value is not a valid email address: An email address must have an @-sign.'}],'/api/auth/register'),'error.email');
  assert.equal(key(422,[{loc:['body','password'],msg:'String should have at least 6 characters'}],'/api/auth/register'),'error.password');
  assert.equal(key(422,[{loc:['body','target_price'],msg:'Input should be greater than 0'}]),'error.validation');
  assert.equal(key(409,'Этот email уже зарегистрирован','/api/auth/register'),'error.emailTaken');
  assert.equal(key(400,'Текущий пароль неверен','/api/profile/password'),'error.currentPassword');
  assert.equal(key(403,'Доступ только для администратора'),'error.forbidden');
  assert.equal(key(404,'Товар не найден'),'error.notFound');
  assert.equal(key(429,'Слишком много попыток входа. Повторите позже.'),'error.rateLimit');
  assert.equal(key(503,'AI not configured'),'error.server');
  assert.equal(key(418,'teapot'),'error.generic');
  run(`fetch=async()=>({ok:false,status:422,json:async()=>({detail:[{loc:['body','email'],msg:'value is not a valid email address'}]})})`);
  const err=await run(`api('/api/auth/login',{method:'POST',body:{}}).catch(e=>e)`);
  assert.equal(err.message,'error.email');
  assert.equal(err.status,422);
  assert.match(err.detail,/not a valid email/);
  run(`fetch=async()=>{throw new TypeError('Failed to fetch')}`);
  const offline=await run(`api('/api/catalog').catch(e=>e)`);
  assert.equal(offline.message,'error.network');
  assert.equal(offline.status,0);
});

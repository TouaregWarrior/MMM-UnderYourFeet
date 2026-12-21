const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createMiningStore,DAY,retryDelay,interval}=require('../mining_cache');
const snapshot=require('../data/uk-mines.json');
const p={latitude:53.5228,longitude:-1.1285,radius:10,max:20,sort:'nearest'};
const base=Date.parse(snapshot.retrieved);
function setup(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'uyf-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;}
test('bundled 1791 sites load offline and Doncaster matches known records',async t=>{
 const cacheDir=setup(t);
 assert.equal(snapshot.records.length,1791);
 assert.equal(new Set(snapshot.records.map(r=>r.ref)).size,1791);
 const store=createMiningStore({cacheDir,clock:()=>base,fetchLive:async()=>{throw Error('Must not request fresh dataset');}});
 const result=store.get(p).data;
 assert.ok(result.records.some(r=>r.name==='Markham Main Colliery'));
 assert.ok(result.records.some(r=>r.name==='Bentley Colliery'));
 assert.equal(await store.refresh(p),null);
 assert.equal(result.updated,base);
 assert.ok(store.get({...p,radius:0.1}).data.total<=result.total);
});
test('successful live overlay persists after restart; max and sort not part of cache key',async t=>{
 const cacheDir=setup(t),now=base+31*DAY;let calls=0;
 const fetchLive=async()=>{calls++;return {records:[{ref:'Q9999999',name:'Test mine',type:'Mine',lat:p.latitude,lon:p.longitude}],limited:false};};
 const store=createMiningStore({cacheDir,clock:()=>now,fetchLive});
 const result=await store.refresh(p);
 assert.equal(calls,1);assert.equal(result.data.records[0].name,'Test mine');
 const restarted=createMiningStore({cacheDir,clock:()=>now+1000,fetchLive});
 assert.equal(restarted.get({...p,max:1}).data.records[0].name,'Test mine');
 assert.equal(await restarted.refresh(p),null);assert.equal(calls,1);
});
test('403 fallback and cooldown survive restart; honors Retry-After and offline preference',async t=>{
 const cacheDir=setup(t),now=base+31*DAY;let calls=0;
 const fetchLive=async()=>{calls++;const err=Error('HTTP 403');err.status=403;throw err;};
 const store=createMiningStore({cacheDir,clock:()=>now,fetchLive});
 const fail=await store.refresh(p);
 assert.ok(fail.data.total>0);assert.match(fail.error,/403/);
 const restarted=createMiningStore({cacheDir,clock:()=>now+DAY,fetchLive});
 assert.equal(await restarted.refresh(p),null);
 assert.equal(await restarted.refresh({...p,latitude:54}),null);
 assert.equal(calls,1);
 assert.equal(retryDelay({status:429,retryAfter:'172800'},now),2*DAY);
 assert.equal(interval(100),7*DAY);
 const later=createMiningStore({cacheDir,clock:()=>now+8*DAY,fetchLive});
 assert.equal(await later.refresh({...p,miningAutoUpdate:false}),null);assert.equal(calls,1);
});
test('all seven curated histories resolve by ID and survive live refreshes',async t=>{
 const cacheDir=setup(t),now=base+31*DAY;
 const fetchLive=async()=>({records:[{ref:'Q56277072',name:'Bentley Colliery',type:'Mine',lat:53.5655,lon:-1.1401,established:null,ended:null}]});
 const store=createMiningStore({cacheDir,clock:()=>now,fetchLive});
 const before=store.get(p).data;
 assert.equal(before.total,7);
 assert.equal(before.records.filter(r=>r.type==='Coal mine'&&r.fact).length,7);
 const bentley=(await store.refresh(p)).data.records.find(r=>r.ref==='Q56277072');
 assert.equal(bentley.type,'Coal mine');assert.equal(bentley.closed,'1993');assert.equal(bentley.sinking,'1905');assert.ok(bentley.fact);
 const restarted=createMiningStore({cacheDir,clock:()=>now+1000});
 assert.equal(restarted.get(p).data.records.find(r=>r.ref==='Q56277072').closed,'1993');
});
test('generic mine labels refined without guessing other minerals or shaft types',()=>{
 const {enrich}=require('../mining_details');
 assert.equal(enrich({name:'Example Colliery',type:'Mine'}).type,'Coal mine');
 assert.equal(enrich({name:'Example',type:'Historic mine',resource:'coal'}).type,'Coal mine');
 assert.equal(enrich({name:'Example Colliery shaft',type:'Mine shaft'}).type,'Mine shaft');
 assert.equal(enrich({name:'Example Mine',type:'Mine'}).type,'Mine');
 assert.equal(enrich({name:'Example Quarry',type:'Quarry'}).type,'Quarry');
});

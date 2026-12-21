const {test}=require('node:test');
const assert=require('node:assert/strict');
const {options,query,parse,lookupOverpass,lookupMining,parseWikidata,wikidataQuery}=require('../mining');
const o=options(53,-1,5,5,'nearest');
const node=(id,lat,lon,tags)=>({id,type:'node',lat,lon,tags});
const data=[node(1,53.01,-1,{historic:'mine',name:'Z pit',resource:'coal'}),node(2,53,-1.003,{historic:'mine_shaft'}),node(3,53.5,-1,{historic:'mine'}),node(4,53,-1,{man_made:'mineshaft'}),{id:5,type:'way',center:{lat:53.003,lon:-1},tags:{'disused:man_made':'adit',name:'A adit'}}];
test('historic mining filters, deduplication, distances and sorting',()=>{
 const r=parse([...data,data[0]],o);
 assert.equal(r.total,3);assert.equal(r.records[0].type,'Mine shaft');assert.equal(r.records[0].direction,'W');
 assert.equal(r.records[1].type,'Adit');
 assert.equal(r.records[2].resource,'coal');
 assert.equal(parse(data,{...o,sort:'farthest'}).records[0].name,'Z pit');
 assert.equal(parse(data,{...o,sort:'name'}).records[0].name,'A adit');
 assert.equal(parse(data,{...o,sort:'type'}).records[0].type,'Adit');
 assert.equal(parse(data,{...o,max:1}).records.length,1);
 assert.equal(parse([],o).total,0);
 assert.throws(()=>parse(null,o));
});
test('mining query and bounded coordinates',()=>{
 assert.match(query(o),/around:5000,53,-1/);assert.match(query(o),/mine_shaft/);assert.match(query(o),/out center/);
 assert.equal(options(53,-1,100,100,'unknown').radius,20);assert.throws(()=>options(NaN,-1,5,5,'nearest'));
});
test('mining HTTP response, invalid and incomplete payloads',async()=>{
 const original=global.fetch;
 try{
 global.fetch=async u=>{assert.equal(u.hostname,'overpass-api.de');return {ok:true,json:async()=>({elements:data})};};
 assert.equal((await lookupOverpass(53,-1,5,5,'nearest')).total,3);
 global.fetch=async()=>({ok:false,status:503});
 await assert.rejects(lookupOverpass(53,-1,5,5,'nearest'),/503/);
 global.fetch=async()=>({ok:true,json:async()=>({remark:'timed out',elements:[]})});
 await assert.rejects(lookupOverpass(53,-1,5,5,'nearest'),/incomplete/);
 }finally{global.fetch=original;}
});
const wdRow=(id,label,lon,lat,type='mine')=>({item:{value:'http://www.wikidata.org/entity/'+id},itemLabel:{value:label},location:{value:'Point('+lon+' '+lat+')'},typeLabel:{value:type}});
test('Wikidata records use radius and sorting, deduplicate and show recorded dates only',()=>{
 const rows=[wdRow('Q1','Z pit',-1,53.01),{...wdRow('Q2','A colliery',-1.003,53),established:{value:'1916-01-01T00:00:00Z'}},wdRow('Q3','Outside',-2,53),wdRow('Q1','Z pit',-1,53.01),{item:{value:'invalid'}}];
 const result=parseWikidata({results:{bindings:rows}},o);
 assert.equal(result.total,2);assert.equal(result.source,'wikidata');
 assert.equal(result.records[0].name,'A colliery');assert.equal(result.records[0].established,'1916');
 assert.equal(result.records[1].ended,null);assert.equal(parseWikidata({results:{bindings:rows}},{...o,sort:'farthest'}).records[0].ref,'Q1');
 assert.throws(()=>parseWikidata({},o));
});
test('Wikidata is default and correct query is sent',async()=>{
 const original=global.fetch;try{
  global.fetch=async u=>{assert.equal(u.hostname,'query.wikidata.org');assert.match(u.searchParams.get('query'),/Point\(-1 53\)/);return {ok:true,json:async()=>({results:{bindings:[wdRow('Q1','Pit',-1,53)]}})};};
  assert.equal((await lookupMining(53,-1,5,5,'nearest')).records[0].name,'Pit');
  global.fetch=async()=>({ok:false,status:502});await assert.rejects(lookupMining(53,-1,5,5,'nearest'),/502/);
  assert.match(wikidataQuery(o),/Q820477/);
 }finally{global.fetch=original;}
});

// Mining heritage via Wikidata (default) or optional OpenStreetMap. No official hazard data.
const {distance,direction}=require('./boreholes');
const {enrich}=require('./mining_details');
const endpoint='https://overpass-api.de/api/interpreter';
const MIN_REFRESH=3600000;
function options(lat,lon,radius,max,sort){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Invalid mining coordinates');
  return {lat,lon,radius:Math.min(20,Math.max(.1,Number(radius)||5)),max:Math.min(20,Math.max(1,Math.floor(Number(max)||5))),sort:['nearest','farthest','name','type'].includes(sort)?sort:'nearest'};
}
function query(o){
  const around='(around:'+Math.round(o.radius*1000)+','+o.lat+','+o.lon+')';
  return '[out:json][timeout:25];('+[
    'nwr["historic"~"^(mine|mine_shaft|mine_adit)$"]',
    'nwr["disused:man_made"~"^(mineshaft|adit)$"]',
    'nwr["abandoned:man_made"~"^(mineshaft|adit)$"]',
    'nwr["man_made"~"^(mineshaft|adit)$"]["disused"="yes"]',
    'nwr["man_made"~"^(mineshaft|adit)$"]["abandoned"="yes"]',
    'nwr["disused:industrial"="mine"]',
    'nwr["abandoned:industrial"="mine"]',
    'nwr["industrial"="mine"]["disused"="yes"]',
    'nwr["industrial"="mine"]["abandoned"="yes"]'
  ].map(s=>s+around+';').join('')+');out center;';
}
function text(v){return typeof v==='string'&&v.trim()?v.trim():null;}
function parse(elements,o){
  if(!Array.isArray(elements))throw Error('Invalid historic mining response');
  const records=new Map();
  for(const e of elements){
    const t=e.tags||{},lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon;
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
    const historic=t.historic,work=t['disused:man_made']||t['abandoned:man_made']||((t.disused==='yes'||t.abandoned==='yes')?t.man_made:null);
    const oldMine=t['disused:industrial']==='mine'||t['abandoned:industrial']==='mine'||(t.industrial==='mine'&&(t.disused==='yes'||t.abandoned==='yes'));
    const type=historic==='mine_shaft'||work==='mineshaft'?'Mine shaft':historic==='mine_adit'||work==='adit'?'Adit':historic==='mine'||oldMine?'Historic mine':null;
    if(!type)continue;
    const km=distance(o.lat,o.lon,lat,lon);
    if(km>o.radius)continue;
    const ref=e.type+'/'+e.id;
    records.set(ref,{ref,name:text(t.name)||type,type,resource:text(t.resource)?.replace(/;/g,', ')||null,km,direction:direction(o.lat,o.lon,lat,lon),closed:text(t.end_date),opened:text(t.start_date)});
  }
  const all=[...records.values()].map(enrich);
  all.sort((a,b)=>{if(o.sort==='farthest')return b.km-a.km;if(o.sort==='name')return a.name.localeCompare(b.name)||a.km-b.km;if(o.sort==='type')return a.type.localeCompare(b.type)||a.km-b.km;return a.km-b.km;});
  return {records:all.slice(0,o.max),total:all.length,radius:o.radius,updated:Date.now(),source:"overpass"};
}
async function lookupOverpass(lat,lon,radius,max,sort,service=endpoint){
  const o=options(lat,lon,radius,max,sort),u=new URL(service);
  if(u.protocol!=='https:')throw Error('Mining endpoint must use HTTPS');
  u.searchParams.set('data',query(o));
  const response=await fetch(u,{signal:AbortSignal.timeout(35000),headers:{Accept:'application/json','User-Agent':'MMM-UnderYourFeet/0.5.1 (https://github.com/TouaregWarrior/MMM-UnderYourFeet)'}});
  if(!response.ok)throw Error('Historic mining service HTTP '+response.status);
  let data;try{data=await response.json();}catch{throw Error('Historic mining service returned invalid data');}
  if(data.remark)throw Error('Historic mining service returned incomplete data');
  return parse(data.elements,o);
}

const WD_ENDPOINT='https://query.wikidata.org/sparql';
function wikidataQuery(o){
  // Geographic search first, then restrict to directly classified mines.
  return `SELECT DISTINCT ?item ?itemLabel ?location ?established ?ended WHERE {
 SERVICE wikibase:around { ?item wdt:P625 ?location . bd:serviceParam wikibase:center "Point(${o.lon} ${o.lat})"^^geo:wktLiteral; wikibase:radius "${o.radius}". }
 ?item wdt:P31 wd:Q820477.
 OPTIONAL { ?item wdt:P571 ?established. } OPTIONAL { ?item wdt:P576 ?ended. }
 SERVICE wikibase:label {bd:serviceParam wikibase:language "en".}
} LIMIT 501`;
}
function year(v){return typeof v==='string'&&/^\d{4}-/.test(v)?v.slice(0,4):null;}
function parseWikidata(data,o,allRecords=false){
  const bindings=data?.results?.bindings;
  if(!Array.isArray(bindings))throw Error('Invalid Wikidata mining response');
  const records=new Map();
  for(const row of bindings){
    const id=row.item?.value?.match(/\/(Q\d+)$/)?.[1];
    const point=row.location?.value?.match(/^Point\((-?[\d.]+)\s+(-?[\d.]+)\)$/);
    if(!id||!point)continue;
    const lon=Number(point[1]),lat=Number(point[2]);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
    const km=distance(o.lat,o.lon,lat,lon);if(km>o.radius)continue;
    const label=text(row.itemLabel?.value),type=text(row.typeLabel?.value)||'Mine';
    const candidate={ref:id,name:label&&label!==id?label:'Unnamed mine',type:type.charAt(0).toUpperCase()+type.slice(1),lat,lon,km,direction:direction(o.lat,o.lon,lat,lon),established:year(row.established?.value),ended:year(row.ended?.value)};
    const prior=records.get(id);
    if(!prior||km<prior.km)records.set(id,candidate);
    else if(prior){prior.established??=candidate.established;prior.ended??=candidate.ended;}
  }
  const all=[...records.values()].map(enrich);
  all.sort((a,b)=>{if(o.sort==='farthest')return b.km-a.km;if(o.sort==='name')return a.name.localeCompare(b.name)||a.km-b.km;if(o.sort==='type')return a.type.localeCompare(b.type)||a.km-b.km;return a.km-b.km;});
  return {records:allRecords?all:all.slice(0,o.max),total:all.length,radius:o.radius,updated:Date.now(),source:'wikidata',limited:bindings.length>=501};
}
async function lookupWikidata(lat,lon,radius,max,sort,allRecords=false){
  const o=options(lat,lon,radius,max,sort),u=new URL(WD_ENDPOINT);
  u.searchParams.set('query',wikidataQuery(o));u.searchParams.set('format','json');
  const response=await fetch(u,{signal:AbortSignal.timeout(45000),headers:{Accept:'application/sparql-results+json','User-Agent':'MMM-UnderYourFeet/0.5.1 (https://github.com/TouaregWarrior/MMM-UnderYourFeet)'}});
  if(!response.ok){const error=Error('Wikidata mining service HTTP '+response.status);error.status=response.status;error.retryAfter=response.headers?.get('retry-after');throw error;}
  return parseWikidata(await response.json(),o,allRecords);
}
async function lookupMining(lat,lon,radius,max,sort,service=endpoint,provider='wikidata'){
  if(provider==='overpass')return lookupOverpass(lat,lon,radius,max,sort,service);
  if(provider==='wikidata')return lookupWikidata(lat,lon,radius,max,sort);
  throw Error('Unknown mining provider; use wikidata or overpass');
}
module.exports={lookupMining,lookupOverpass,lookupWikidata,options,query,parse,wikidataQuery,parseWikidata,MIN_REFRESH};

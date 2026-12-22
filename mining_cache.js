const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const crypto=require('node:crypto');
const {distance,direction}=require('./boreholes');
const {options,lookupWikidata}=require('./mining');
const snapshot=require('./data/uk-mines.json');
const {enrich}=require('./mining_details');
const DAY=86400000, DEFAULT_INTERVAL=30*DAY;
function interval(value){const n=Number(value);return Number.isFinite(n)&&n>0?Math.max(7*DAY,n):DEFAULT_INTERVAL;}
function retryDelay(error,now){
  const raw=error?.retryAfter;
  const retry=raw==null?0:/^\d+$/.test(String(raw))?Number(raw)*1000:Math.max(0,Date.parse(raw)-now)||0;
  return Math.max(retry,error?.status===403?7*DAY:DAY);
}
function search(records,o,updated,limited=false){
  const unique=new Map();
  for(const r of records){
    if(!r||typeof r.ref!=='string'||typeof r.name!=='string'||!Number.isFinite(r.lat)||!Number.isFinite(r.lon))continue;
    const km=distance(o.lat,o.lon,r.lat,r.lon);if(km>o.radius)continue;
    // Preserve useful snapshot metadata when a live result omits it.
    const prior=unique.get(r.ref)||{};
    const merged={...prior,...Object.fromEntries(Object.entries(r).filter(([,v])=>v!=null&&v!==''))};
    if(prior.type&&!/^(?:historic )?mine$/i.test(prior.type)&&/^mine$/i.test(r.type||''))merged.type=prior.type;
    unique.set(r.ref,enrich({...merged,km,direction:direction(o.lat,o.lon,r.lat,r.lon)}));
  }
  const all=[...unique.values()];
  all.sort((a,b)=>{if(o.sort==='farthest')return b.km-a.km;if(o.sort==='name')return a.name.localeCompare(b.name)||a.km-b.km;if(o.sort==='type')return a.type.localeCompare(b.type)||a.km-b.km;return a.km-b.km;});
  return {source:'wikidata',records:all.slice(0,o.max),total:all.length,radius:o.radius,updated,limited};
}
function createMiningStore({cacheDir=path.join(process.env.XDG_CACHE_HOME||path.join(os.homedir(),'.cache'),'MMM-UnderYourFeet'),clock=Date.now,fetchLive=lookupWikidata,bundled=snapshot}={}){
  const file=path.join(cacheDir,'mining-v1.json'),baseTime=Date.parse(bundled.retrieved);
  let state={schema:1,blockedUntil:0,entries:{}},busy=false;
  try{const saved=JSON.parse(fs.readFileSync(file,'utf8'));if(saved.schema===1&&saved.entries&&typeof saved.entries==='object')state=saved;}catch{ /* Missing or invalid cache: retain the initial state and use bundled records. */ }
  function save(){try{fs.mkdirSync(cacheDir,{recursive:true,mode:0o700});const tmp=file+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(state),{mode:0o600});fs.renameSync(tmp,file);}catch(e){console.warn('[MMM-UnderYourFeet] Mining cache could not be saved:',e.code||e.message);}}
  function context(p){
    const o=options(p.latitude,p.longitude,p.radius,p.max,p.sort);
    const key=crypto.createHash('sha256').update(JSON.stringify([o.lat,o.lon,o.radius])).digest('hex');
    return {o,key,entry:state.entries[key]};
  }
  function get(p){
    const {o,entry}=context(p),live=entry?.records;
    // Keep broader offline classes even though live refresh targets directly classified mines only.
    const useLive=Array.isArray(live)&&Number(entry.updated)>=baseTime;
    const records=useLive?[...bundled.records,...live]:bundled.records;
    return {data:search(records,o,useLive?entry.updated:baseTime,useLive&&!!entry.limited),error:entry?.error||undefined};
  }
  async function refresh(p){
    const {o,key,entry}=context(p),now=clock(),ttl=interval(p.miningUpdateInterval);
    if(p.miningAutoUpdate===false||busy||state.blockedUntil>now||entry?.nextAttempt>now||now-Math.max(baseTime,Number(entry?.updated)||0)<ttl)return null;
    busy=true;
    // Reserve a daily request slot before going online, even if the Pi is restarted mid-request.
    state.blockedUntil=now+DAY;save();
    try{
      const result=await fetchLive(o.lat,o.lon,o.radius,20,'nearest',true);
      if(!Array.isArray(result.records))throw Error('Invalid Wikidata mining response');
      state.entries[key]={records:result.records,updated:clock(),limited:!!result.limited};
    }catch(e){
      const nextAttempt=clock()+retryDelay(e,clock());
      state.blockedUntil=Math.max(state.blockedUntil,nextAttempt);
      state.entries[key]={...entry,error:e.message,nextAttempt};
    }finally{busy=false;save();}
    return get(p);
  }
  return {get,refresh};
}
module.exports={createMiningStore,search,retryDelay,interval,DEFAULT_INTERVAL,DAY};

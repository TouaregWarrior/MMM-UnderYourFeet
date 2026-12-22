// Display-friendly labels and independently sourced local history.
// Generic mine types are refined only for an explicit colliery name or coal resource.
const history=require('./data/mining-history.json');
function enrich(record){
  const r={...record};
  if (/^(?:historic )?mine$/i.test(r.type||'') &&
      (/\bcollier(?:y|ies)\b/i.test(r.name||'') || /^coal$/i.test(r.resource||''))){
    r.type='Coal mine';
  }
  if(Object.hasOwn(history,r.ref)){
    const facts={...history[r.ref]};
    delete facts.sources;
    Object.assign(r,facts);
  }
  return r;
}
module.exports={enrich};

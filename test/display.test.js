const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {periods}=require('../geology');
const source=fs.readFileSync(path.join(__dirname,'../MMM-UnderYourFeet.js'),'utf8');
function instance(overrides={},age='TRIASSIC'){
  let module;
  const timers=[];
  const document={createElement(tag){return {tag,children:[],style:{},textContent:'',appendChild(e){this.children.push(e);}};}};
  vm.runInNewContext(source,{Module:{register(name,def){module=def;}},document,setInterval(fn){timers.push(fn);},Date});
  module.config={...module.defaults,...overrides};
  module.identifier='test';
  module.sendSocketNotification=()=>{};
  module.updateDom=()=>{};
  module.file=x=>x;
  module.start();
  module.results['test:0']={data:{age,rock:'SANDSTONE',formation:'TRIASSIC ROCKS',surface:'SAND',updated:Date.now()},periods};
  module.boreholes['test:0']={data:{updated:Date.now(),records:[{name:'TEST BH1',reference:'A',depth:20,km:.1,direction:'NE',year:1988}]}};
  return {module,timers};
}
function nodes(e){return [e,...e.children.flatMap(nodes)];}
function counter(m){return nodes(m.getDom()).find(e=>e.className==='uyf-counter')?.textContent;}
function texts(m){return nodes(m.getDom()).map(e=>e.textContent);}
test('four slides rotate and right-hand counter wraps',()=>{
  const {module:m,timers}=instance({showTimeline:true});
  assert.equal(Object.hasOwn(m.defaults,'showTimeline'),false);
  assert.equal(m.pages().map(p=>p.type).join(','),'Geology,Deep history,Borehole,Historic mining');
  for(const value of ['1/4','2/4','3/4','4/4','1/4']){assert.equal(counter(m),value);timers[1]();}
  const header=m.getDom().children[0];assert.equal(header.children[1].className,'uyf-counter');
  const css=fs.readFileSync(path.join(__dirname,'../MMM-UnderYourFeet.css'),'utf8');
  assert.match(css,/\.uyf-counter\{margin-left:auto/);
});
test('period age on both geology screens and safe unknown age',()=>{
  const {module:m}=instance();
  assert.ok(texts(m).includes('Triassic (201–252 Ma)'));
  m.page=1;assert.ok(texts(m).includes('Triassic (201–252 Ma)'));
  m.page=2;assert.ok(texts(m).includes('Borehole 1 of 1'));
  assert.ok(texts(instance({},'JURASSIC').module).includes('Jurassic (145–201 Ma)'));
  assert.ok(texts(instance({},null).module).includes('Not reported'));
  assert.ok(texts(instance({},'TRIASSIC TO JURASSIC').module).includes('Triassic to jurassic'));
});
test('disabled slides and multiple locations recalculate total',()=>{
  assert.equal(counter(instance({showDeepHistory:false}).module),'1/3');
  assert.equal(counter(instance({showPageCounter:false}).module),undefined);
  assert.equal(counter(instance({showGeology:false,showDeepHistory:false,showBoreholes:false,showMining:false}).module),undefined);
  assert.equal(counter(instance({locations:[{latitude:53,longitude:-1},{latitude:54,longitude:-2}]}).module),'1/8');
});
test('deep history has one age heading and no repeated scale',()=>{
  const {module:m}=instance();m.page=1;
  const t=texts(m);
  assert.equal(t.filter(x=>x.includes('201–252')).length,1);
  assert.ok(!t.includes('Mapped age'));
  assert.ok(!t.some(x=>x.includes('Regional geology')));
  assert.ok(!t.some(x=>x.includes('not a local reconstruction')));
  assert.ok(t.some(x=>x.includes('British Geological Survey')));
  m.page=0;assert.ok(!texts(m).some(x=>x.includes('Regional geology')));m.config.showSourceDetails=true;assert.ok(texts(m).some(x=>x.includes('Regional geology')));
});
test('all supported period illustrations are bundled and resolve locally',()=>{
  for(const [name] of periods){
    const {module:m}=instance({},name.toUpperCase());m.page=1;
    const img=nodes(m.getDom()).find(e=>e.tag==='img');
    assert.equal(img.src,'art/'+name.toLowerCase()+'.webp');
    const file=path.join(__dirname,'..',img.src);
    const bytes=fs.readFileSync(file);
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  const {module:m}=instance({showIllustrations:false});m.page=1;
  assert.ok(!nodes(m.getDom()).some(e=>e.tag==='img'));
});
test('mining records rotate within the fourth slide only',()=>{
  const {module:m,timers}=instance(); m.page=3;
  m.mining['test:0']={data:{updated:Date.now(),total:2,radius:5,source:'wikidata',records:[{name:'Test pit',km:.7,direction:'NW',type:'Historic mine',ref:'node/1',resource:'coal'},{name:'Test shaft',km:1.2,type:'Mine shaft',ref:'node/2'}]}};
  assert.equal(counter(m),'4/4');
  assert.ok(texts(m).includes('Test pit'));
  assert.ok(texts(m).includes('700 m NW'));
  assert.ok(!texts(m).some(x=>x.includes('OpenStreetMap')||x.includes('Wikidata')||x.includes('risk report')));m.mining['test:0'].data.source='overpass';assert.ok(texts(m).some(x=>x.includes('OpenStreetMap')));m.mining['test:0'].data.source='wikidata';
  timers[3]();
  assert.ok(texts(m).includes('Test shaft'));
  assert.equal(counter(m),'4/4');
  m.page=0;timers[3]();m.page=3;assert.ok(texts(m).includes('Test shaft'));
  assert.equal(counter(instance({showMining:false}).module),'1/3');
});
test('mining error does not prevent geology views',()=>{
  const {module:m}=instance();m.page=3;
  m.mining['test:0']={error:'Service unavailable'};
  assert.ok(texts(m).includes('Service unavailable'));
  m.page=0;assert.ok(texts(m).includes('Triassic (201–252 Ma)'));
});
test('compact mining view hides references and only shows known historical details',()=>{
  const {module:m}=instance();m.page=3;
  const history=require('../data/mining-history.json');
  m.mining['test:0']={data:{updated:Date.now(),total:7,radius:10,source:'wikidata',records:[
    {ref:'Q56277072',name:'Bentley Colliery',type:'Coal mine',km:4.81,direction:'N',...history.Q56277072},
    {ref:'Q4996701',name:'Bullcroft Colliery',type:'Coal mine',km:7.6,...history.Q4996701},
    {ref:'Q42',name:'Unknown mine',type:'Mine',km:9}
  ]}};
  let t=texts(m);
  for(const value of ['Coal mine','7','Sinking began','1905','Closed','1993','1 of 3 displayed · 10 km radius',history.Q56277072.fact])assert.ok(t.includes(value),value);
  assert.ok(!t.includes('Reference')&&!t.includes('Q56277072'));
  assert.ok(nodes(m.getDom()).some(e=>e.className==='uyf-mining-counter'));
  assert.ok(!nodes(m.getDom()).some(e=>e.className==='uyf-bore-counter'));
  m.miningIndex[0]=1;t=texts(m);assert.ok(t.includes('Merged')&&t.includes('1970')&&!t.includes('Closed'));
  m.miningIndex[0]=2;t=texts(m);assert.ok(!t.some(x=>['Sinking began','Opened','Established','Closed','Merged','Dissolved'].includes(x)));
  assert.ok(!nodes(m.getDom()).some(e=>e.className==='uyf-mining-fact'));
  assert.equal(counter(m),'4/4');
});

test('each of the four geological views can be disabled independently',()=>{
  const types=['Geology','Deep history','Borehole','Historic mining'];
  for(const [i,flag] of ['showGeology','showDeepHistory','showBoreholes','showMining'].entries()){
    const {module:m}=instance({[flag]:false});
    assert.equal(m.pages().map(p=>p.type).join(','),types.filter((_,j)=>j!==i).join(','));
    assert.equal(counter(m),'1/3');
  }
});
test('legacy fossil flags are ignored and do not trigger any fossil requests',()=>{
  const {module:m,timers}=instance({showFossils:true,showArchaeology:true});
  const calls=[];m.sendSocketNotification=(name)=>calls.push(name);m.refresh();
  assert.equal(calls.join(','),'UYF_FETCH,UYF_BOREHOLES,UYF_MINING');
  assert.equal(timers.length,5);
  assert.equal(m.pages().length,4);
  assert.equal(Object.hasOwn(m.defaults,'showFossils'),false);
  assert.equal(Object.hasOwn(m.defaults,'showArchaeology'),false);
});

const ts = require('typescript'), fs = require('node:fs'), assert = require('node:assert/strict');
const saved = new Map([['@fitlog/sessions','[{"id":"original"}]']]);
const storage = {getItem: async k=>saved.get(k), setItem:async (k,v)=>saved.set(k,v)};
const load = (name) => {
  const mod={exports:{}};
  const code=ts.transpileModule(fs.readFileSync('src/lib/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  new Function('exports','require',code)(mod.exports,id=>{
    if(id.includes('async-storage'))return storage;
    if(id==='@/lib/plans')return load('plans');
    if(id.startsWith('../../assets/')){assert.ok(fs.existsSync('src/lib/'+id));return id;}
    throw Error(id);
  });
  return mod.exports;
};
(async()=>{
 const db=load('storage'), {demos}=load('moves'), {BUILT_IN_EXERCISES:ex}=load('exercises');
 assert.equal(demos.length,24);
 for(const d of demos)assert.ok(ex.some(e=>e.id===d.id));
 assert.deepEqual(await db.getSessions(),[]);
 await db.saveSession({id:'v2',startedAt:1,entries:[{exerciseId:'bird-dog',sets:[{reps:8}]}]});
 assert.equal((await db.getSessions())[0].entries[0].sets[0].reps,8);
 await db.deleteSession('v2');
 assert.deepEqual(await db.getSessions(),[]);
 assert.equal(saved.get('@fitlog/sessions'),'[{"id":"original"}]');
 console.log(ex.length,'exercises,', demos.length,'demos. Isolated save, load and delete passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

// Render each web demo with the router input and Metro asset handles stubbed.
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const {demos,demoFor,DEMO_SPEED}=load('moves');
assert.equal(demoFor('burpee-pacer'), demoFor('burpee-1-pump'));
assert.equal(demoFor('burpee-1-pump-1-squat')?.name, '1 pump burpee w/ 1 squat');
assert.equal(demoFor('burpee-2-pump')?.name, 'Burpee (2 Pump)');
assert.equal(demoFor('burpee-3-pump')?.name, '3 Pump Burpee');
assert.equal(demoFor('burpee-navy-seal')?.name, 'Navy Seal Burpee');
for (const id of ['sit-up','leg-raise','pull-up','chin-up']) assert.ok(demoFor(id));
let selected;
function renderModule(file) {
 const options={module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true};
 const code=ts.transpileModule(fs.readFileSync('src/'+file+'.tsx','utf8'),{compilerOptions:options}).outputText;
 const out={};
 new Function('exports','require',code)(out,id=>{
  switch(id){
   case 'react-native':return require('react-native-web');
   case 'expo-router':return {useLocalSearchParams:()=>({id:selected})};
   case 'expo-asset':return {Asset:{fromModule:uri=>({uri})}};
   case '@/lib/moves':return {demos,demoFor,DEMO_SPEED};
   case '@/theme':return {colors:{}};
   case '@/redesign':return {useRedesignFonts:()=>({})};
   case '@/components/DemoPlayer':return renderModule('components/DemoPlayer.web');
   default:return require(id);
  }
 });
 return out;
}
const page=renderModule('app/movements').default;
for(const demo of demos){
 selected=demo.id;
 const html=renderToStaticMarkup(React.createElement(page));
 assert.ok(html.includes(demo.video) && html.includes(demo.name));
}
const hip = demoFor('hip-switch');
assert.deepEqual([hip.frames,hip.columns,hip.rows,hip.aspect],[180,9,20,7/3]);
selected=hip.id;
assert.ok(renderToStaticMarkup(React.createElement(page)).includes(`${Number((180/(30*DEMO_SPEED)).toFixed(2))} s / both sides`));
console.log('All', demos.length, 'web demo routes rendered.');

// Simulate rotation with and without a sensor housing and home indicator.
{
 const hooks = {};
 let width, height, inset;
 const code = ts.transpileModule(fs.readFileSync('src/hooks/useTimerLayout.ts', 'utf8'),
   {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('exports','require',code)(hooks, () => ({
   useWindowDimensions: () => ({width,height}),
   useSafeAreaInsets: () => ({left:inset,right:inset,top:0,bottom:inset ? 21 : 0}),
 }));
 for ([width,height,inset] of [[320,568,0],[568,320,0],[667,375,0],[812,375,44],[932,430,59],[1024,768,0],[390,844,0]]) {
   for (const footer of [true,false]) {
     const layout = hooks.useTimerLayout(footer);
     assert.equal(layout.wide, width > height);
     if (!layout.wide) continue;
     assert.ok(layout.media.width + 16 <= layout.split.paddingLeft);
     assert.ok(width - 2*inset - 32 - layout.split.paddingLeft >= 260);
     assert.ok(layout.panel + (footer ? 104 : 32) <= height - (inset ? 21 : 0));
   }
 }
 console.log('Timer rotation layout checks passed.');
}

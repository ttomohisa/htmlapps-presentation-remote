// Runs real translation, language-update and click-handler code with a minimal
// DOM adapter. This is not browser layout, focus, permissions or WebRTC testing.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const app=JSON.parse(fs.readFileSync(new URL('../app.config.json',import.meta.url),'utf8'));
const source=fs.readFileSync(process.env.HEADER_HTML||new URL('../src/index.template.html',import.meta.url),'utf8');
const presentation=true;
function extract(name){
 const indent=presentation?'':'      ';
 const lines=source.split('\n');
 const start=lines.findIndex(line=>line.startsWith(`${indent}function ${name}(`));
 assert.ok(start>=0,`Production function ${name} exists`);
 const end=lines[start].trimEnd().endsWith('}')?start:lines.findIndex((line,i)=>i>start&&line===`${indent}}`);
 assert.ok(end>=start,`Production function ${name} is complete`);
 return lines.slice(start,end+1).join('\n');
}
function harness(lang){
 const nodes=[],byId=new Map(),saved=new Map();
 // Only real markup preceding application JavaScript is used to create elements.
 const markup=source.slice(0,source.indexOf('<script>'));
 function element(attributes={},text=''){
  const el={attributes,dataset:{},textContent:text,hidden:true,title:attributes.title||'',events:{},
   setAttribute(name,value){this.attributes[name]=value},getAttribute(name){return this.attributes[name]??null},
   addEventListener(name,handler){this.events[name]=handler}};
  for(const [key,value] of Object.entries(attributes))if(key.startsWith('data-'))el.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;
  return el;
 }
 for(const m of markup.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>([^<]*)/gi)){
  const attrs=Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(x=>[x[1],x[2]]));
  if(!attrs.id&&!Object.keys(attrs).some(k=>k.startsWith('data-i18n')))continue;
  const el=element(attrs,m[3]);nodes.push(el);if(attrs.id)byId.set('#'+attrs.id,el);
 }
 const $=selector=>{if(!byId.has(selector))byId.set(selector,element());return byId.get(selector)};
 const $$=selector=>nodes.filter(el=>selector.slice(1,-1) in el.attributes);
 const ctx={APP_CONFIG:app,document:{documentElement:{lang:''}},navigator:{language:lang},$: $, $$,
  state:{lang,pairing:null},language:lang,role:'',recording:false,storageKeys:{language:`${app.slug}:language`},
  localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value)},
  renderSensorRoster(){},renderSensorLayoutPanel(){},renderRecordMarkers(){},updateSelectedPeerUi(){},renderExperimentPresetUi(){},updateMeasurementModeUi(){},updateDisplayModeUi(){},renderImpactPanel(){},renderPostAnalysis(){},updateSensorResourceUi(){},
  updateUiText(){},refreshLoadedDocumentText(){},renderRemotePresenterView(){},renderConnectionRecoveryUi(){},renderWakeLockUi(){},renderSlideJumpDialog(){},renderCommandStatus(){},renderTimerUi(){},renderMotionUi(){}};
 vm.createContext(ctx);
 const translationStart=source.indexOf(presentation?'const T={':'      const translations={');
 const translationEnd=source.indexOf(presentation?'const $=':'      const $=',translationStart);
 vm.runInContext(source.slice(translationStart,translationEnd),ctx);
 const names=presentation?['tr','applyI18n','setLanguage']:['t','applyLanguage','readStorage','writeStorage'];
 vm.runInContext(names.map(extract).join('\n'),ctx);
 const binding=source.match(/\$\('#languageButton'\)\.addEventListener\('click',[^\n]*?\);(?=\n|$)/)?.[0];
 assert.ok(binding,'Actual language click handler exists');
 vm.runInContext(binding,ctx);
 vm.runInContext(presentation?'applyI18n()':'applyLanguage()',ctx);
 return {ctx,$,saved,copy:key=>nodes.find(el=>el.dataset.i18n===key)?.textContent};
}
for(const lang of ['en','ja']){
 test(`${lang}: language target uses EN/JA and a localized accessible name and tooltip`,()=>{
  const h=harness(lang),button=h.$('#languageButton');
  assert.equal(button.textContent,lang==='ja'?'EN':'JA');
  const label=lang==='ja'?'英語に切り替え':'Switch to Japanese';
  assert.equal(button.getAttribute('aria-label'),label);
  assert.equal(button.title,label);
  assert.equal(h.ctx.document.documentElement.lang,lang);
 });
 test(`${lang}: Help and Close controls stay localized`,()=>{
  const h=harness(lang),help=h.$('#helpButton'),close=h.$('#closeHelpButton');
  const helpLabel=lang==='ja'?'使い方と注意事項':'How to use & notes';
  assert.equal(help.getAttribute('aria-label'),helpLabel);assert.equal(help.title,helpLabel);
  const closeLabel=lang==='ja'?'閉じる':'Close';
  assert.equal(close.getAttribute('aria-label'),closeLabel);assert.equal(close.title,closeLabel);
 });
 test(`${lang}: repeated actual language clicks update and save the target label`,()=>{
  const h=harness(lang),button=h.$('#languageButton');let current=lang;
  for(let i=0;i<4;i++){
   button.events.click();current=current==='ja'?'en':'ja';
   assert.equal(h.ctx.document.documentElement.lang,current);
   assert.equal(h.saved.get(`${app.slug}:language`),current);
   assert.equal(button.textContent,current==='ja'?'EN':'JA');
   assert.equal(button.getAttribute('aria-label'),current==='ja'?'英語に切り替え':'Switch to Japanese');
   assert.equal(button.title,button.getAttribute('aria-label'));
  }
 });
 test(`${lang}: WebRTC privacy copy preserves the real peer-transfer boundary`,()=>{
  const h=harness(lang),help=h.copy('helpPrivacyBody');
  assert.equal(h.copy('privacyBadge'),undefined,'redundant privacy badge is not part of the landing screen');
  assert.match(help,/SVG/,'the main disclosure covers the text and image fallback');
  assert.match(help,lang==='ja'?/文字や画像/:/text and images/);
  assert.match(help,/WebRTC/);assert.match(help,/STUN/);assert.match(help,/TURN/);
  if(presentation){assert.match(help,lang==='ja'?/ファイル名/:/file name/i);assert.match(help,lang==='ja'?/低解像度プレビュー/:/low-resolution current\/next slide previews/);assert.match(help,lang==='ja'?/発表者ノート/:/speaker notes/);assert.match(help,lang==='ja'?/操作情報/:/control data/)}
  else assert.match(help,lang==='ja'?/接続相手へ直接/:/directly to the peer/);
 });
}
test('the localized app title is a heading and the version moves to the footer',()=>{
 const header=source.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0]||'';
 const footer=source.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]||'';
 assert.match(header,/<h1\b[^>]*>[\s\S]*?id="brandName"/);
 assert.doesNotMatch(header,/versionBadge|version-badge|v\d+\.\d+\.\d+/);
 assert.ok(footer.includes(`id="versionBadge">v${app.version}</span>`));
 for(const lang of ['ja','en']){
  const h=harness(lang);
  assert.equal(h.$('#brandName').textContent,lang==='ja'?app.nameJa:app.name);
  const lead=h.copy('lead');
  assert.match(lead,/PowerPoint/);assert.match(lead,/PDF/);
  assert.match(h.copy('chooseFile'),/PPTX.*PDF/);
  assert.match(lead,lang==='ja'?/スマホ/:/phone/i);
 }
});

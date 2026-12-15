import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../src/index.template.html',import.meta.url),'utf8');
function source(name){const a=html.search(new RegExp(`^(?:async )?function ${name}\\(`,'m'));assert.ok(a>=0,`${name} exists`);const rest=html.slice(a),end=rest.slice(1).search(/\n(?:async )?function |\nclass /);return end<0?rest:rest.slice(0,end+1)}
function harness(){let now=1000;const nodes=new Map(),sent=[];const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',hidden:false,disabled:false,dataset:{},handlers:{},addEventListener(k,fn){this.handlers[k]=fn},classList:{toggle(){}},setAttribute(){},setCustomValidity(x){this.validation=x},reportValidity(){this.reported=true}});return nodes.get(id)};const c=vm.createContext({$,performance:{now:()=>now},document:{activeElement:null},tr:k=>k,fmtTime:ms=>String(Math.floor(ms/1000)),syncState(){},sendCommand:(...x)=>{sent.push(x);return true}});vm.runInContext(html.split('\n').find(x=>x.startsWith('const state='))+'\nglobalThis.state=state;',c);c.state.phase='ready';vm.runInContext(['elapsedMs','timerAction','resetTimer','timerSnapshot','remoteElapsedMs','timerDisplay','renderTimerUi','timerDurationValue','applyTimerDuration','setupTimerControls'].map(source).join('\n'),c);return{c,state:c.state,$,sent,advance:ms=>now+=ms};}
test('opening state is idle and elapsed does not increase before explicit start',()=>{const h=harness();h.advance(5000);assert.equal(h.c.elapsedMs(),0);assert.equal(h.c.timerSnapshot().status,'idle')});
test('start, pause and resume accumulate only running intervals',()=>{const h=harness();assert.equal(h.c.timerAction('start'),true);h.advance(2100);assert.equal(h.c.elapsedMs(),2100);h.c.timerAction('pause');h.advance(10000);assert.equal(h.c.elapsedMs(),2100);h.c.timerAction('resume');h.advance(900);assert.equal(h.c.elapsedMs(),3000);assert.equal(h.c.timerSnapshot().status,'running')});
test('repeated start or resume never resets the running clock',()=>{const h=harness();h.c.timerAction('start');h.advance(1000);assert.equal(h.c.timerAction('start'),false);assert.equal(h.c.timerAction('resume'),false);assert.equal(h.c.elapsedMs(),1000)});
test('reset returns to idle while preserving the chosen duration',()=>{const h=harness();h.c.timerAction('duration',900000);h.c.timerAction('start');h.advance(10000);h.c.resetTimer();assert.equal(h.c.elapsedMs(),0);assert.equal(h.c.timerSnapshot().status,'idle');assert.equal(h.c.timerSnapshot().durationMs,900000)});
test('duration validates whole minutes from 1 to 180 or zero for unlimited',()=>{const h=harness();for(const n of [-1,1,59999,60001,10800001,Infinity,NaN,'60000'])assert.equal(h.c.timerAction('duration',n),false,String(n));for(const n of [0,60000,10800000])assert.equal(h.c.timerAction('duration',n),true,String(n));assert.equal(h.c.timerAction('unknown'),false)});
test('remaining crosses zero into overtime without stopping the presentation',()=>{const h=harness();h.c.timerAction('duration',60000);h.c.timerAction('start');h.advance(59000);assert.deepEqual(JSON.parse(JSON.stringify(h.c.timerDisplay(h.c.elapsedMs(),60000))),{key:'remaining',value:1000,overtime:false});h.advance(2000);assert.deepEqual(JSON.parse(JSON.stringify(h.c.timerDisplay(h.c.elapsedMs(),60000))),{key:'overtime',value:1000,overtime:true});assert.equal(h.state.timer.status,'running');assert.equal(h.state.current,0)});
test('phone extrapolates only running timers and obeys a resynchronized snapshot',()=>{const h=harness();Object.assign(h.state.remote,{elapsedMs:4000,receivedAt:1000,timerStatus:'paused'});h.advance(6000);assert.equal(h.c.remoteElapsedMs(),4000);h.state.remote.timerStatus='running';assert.equal(h.c.remoteElapsedMs(),10000);Object.assign(h.state.remote,{elapsedMs:12000,receivedAt:7000,timerStatus:'paused'});assert.equal(h.c.remoteElapsedMs(),12000)});
test('periodic timer rendering preserves edited duration and does not make ticking text live',()=>{const h=harness();h.$('#remoteTimerDuration').dataset.dirty='1';h.$('#remoteTimerDuration').value='custom';h.$('#remoteTimerMinutes').value='27';h.state.remote.features={timer:1};h.state.remote.durationMs=600000;h.c.renderTimerUi();assert.equal(h.$('#remoteTimerDuration').value,'custom');assert.equal(h.$('#remoteTimerMinutes').value,'27');assert.equal(h.$('#timerStartButton').textContent,'timerStart')});
test('duration form accepts presets and validates custom minutes without forced clamping',()=>{const h=harness();h.$('#timerDuration').value='15';assert.equal(h.c.timerDurationValue('timer'),900000);h.$('#timerDuration').value='custom';h.$('#timerMinutes').value='1.5';assert.equal(h.c.timerDurationValue('timer'),null);assert.ok(h.$('#timerMinutes').validation);assert.equal(h.$('#timerMinutes').value,'1.5');h.$('#timerMinutes').value='27';assert.equal(h.c.timerDurationValue('timer'),1620000)});
test('phone duration apply sends a host command and preserves the draft until confirmation',()=>{const h=harness();Object.assign(h.state.remote,{connected:true,features:{timer:1}});h.$('#remoteTimerDuration').value='custom';h.$('#remoteTimerDuration').dataset.dirty='1';h.$('#remoteTimerMinutes').value='27';h.c.applyTimerDuration(true);assert.deepEqual(h.sent.map(x=>[x[0],x[1].durationMs]),[['timer-duration',1620000]]);assert.equal(h.$('#remoteTimerDuration').dataset.dirty,'1')});

test('real edit handlers advance draft revision even when input returns to an earlier value',()=>{const h=harness();h.c.setupTimerControls();const s=h.$('#remoteTimerDuration'),i=h.$('#remoteTimerMinutes');s.value='custom';s.handlers.change();const first=s.dataset.editRevision;i.value='15';i.handlers.input();i.value='20';i.handlers.input();i.value='15';i.handlers.input();assert.equal(Number(s.dataset.editRevision),Number(first)+3);assert.equal(s.dataset.dirty,'1')});

test('only the next host clock action is shown; the remote keeps separate controls',()=>{
 const h=harness(),start=h.$('#timerStartButton'),pause=h.$('#timerPauseButton'),reset=h.$('#resetTimerButton');
 const check=(running,label)=>{
  assert.equal(start.hidden,running);
  assert.equal(start.disabled,running);
  assert.equal(start.textContent,label);
  assert.equal(pause.hidden,!running);
  assert.equal(pause.disabled,!running);
  assert.equal(reset.hidden,false);
  assert.equal(h.$('#remoteTimerStart').hidden,false);
  assert.equal(h.$('#remoteTimerPause').hidden,false);
 };
 h.c.renderTimerUi();check(false,'timerStart');
 h.c.timerAction('start');check(true,'timerStart');
 h.c.timerAction('pause');check(false,'timerResume');
 h.c.timerAction('resume');check(true,'timerStart');
 h.c.resetTimer();check(false,'timerStart');
});

test('changing clock action keeps keyboard focus in place, never stealing it from another field',()=>{
 const h=harness(),start=h.$('#timerStartButton'),pause=h.$('#timerPauseButton'),input=h.$('#timerMinutes');
 h.c.renderTimerUi();
 for(const button of [start,pause])button.focus=()=>{assert.ok(!button.disabled&&!button.hidden);h.c.document.activeElement=button};
 start.focus();h.c.timerAction('start');assert.equal(h.c.document.activeElement,pause);
 h.c.timerAction('pause');assert.equal(h.c.document.activeElement,start);
 h.c.document.activeElement=input;h.c.timerAction('resume');h.c.renderTimerUi();assert.equal(h.c.document.activeElement,input);
});

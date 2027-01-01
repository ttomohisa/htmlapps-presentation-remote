import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html=readFileSync(new URL('../src/index.template.html',import.meta.url),'utf8');
const source=name=>html.match(new RegExp('^function '+name+'\\([\\s\\S]*?(?=\\n(?:async )?function )','m'))[0];

test('only ready decks export filenames, counts, blackout, pointer and timer values',()=>{
 const state={phase:'ready',file:{name:'previous.pdf'},kind:'pdf',current:2,total:3,totalKnown:true,deckRevision:17,blank:true,pointerVisible:true,transport:{stateRevision:0}};
 const ctx=vm.createContext({state,PROTOCOL_VERSION:4,transportSession:()=>'host',elapsedMs:()=>42000,timerSnapshot:()=>({status:'running',elapsedMs:42000,durationMs:60000})});
 vm.runInContext(source('statePayload'),ctx);
 const ready=ctx.statePayload();
 assert.equal(ready.title,'previous.pdf');assert.equal(ready.index,2);assert.equal(ready.total,3);
 for(const [phase,opening,expected] of [['loading',true,'loading'],['ready',true,'loading'],['error',false,'error'],['empty',false,'empty']]){
  Object.assign(state,{phase,deckOpening:opening});
  const msg=ctx.statePayload();assert.equal(msg.phase,expected);assert.equal(msg.hostSession,ready.hostSession);assert.equal(msg.deckRevision,17);
  assert.equal(msg.title,'');assert.equal(msg.kind,'');assert.equal(msg.index,0);assert.equal(msg.total,null);assert.equal(msg.blank,false);assert.equal(msg.pointer,false);assert.equal(msg.timer.status,'idle');assert.equal(msg.timer.durationMs,0);assert.equal(msg.elapsedMs,0);
 }
});

test('only a matching outstanding ping on the current open channel recovers the connection',()=>{
 let now=500,updates=0,recoveries=0;const sent=[];const first={readyState:'open'},second={readyState:'open'};
 const state={role:'join',channels:{control:first},remote:{},transport:{reconnecting:true,pingSeq:0,pendingPings:new Map()}};
 const ctx=vm.createContext({state,performance:{now:()=>now},transportSession:()=>'session',sendChannel:(name,msg)=>sent.push(msg),updateLinkUi(){updates++},markTransportRecovered(role){assert.equal(role,'join');recoveries++;state.transport.reconnecting=false}});
 vm.runInContext([source('sendPing'),source('handlePong')].join('\n'),ctx);
 ctx.sendPing();const old=sent.at(-1);ctx.handlePong({id:'not-pending'},first);assert.equal(recoveries,0);
 state.channels.control=second;ctx.handlePong(old,first);ctx.handlePong(old,second);assert.equal(recoveries,0);
 ctx.sendPing();const live=sent.at(-1);ctx.handlePong(live,first);assert.equal(recoveries,0);
 second.readyState='closed';ctx.handlePong(live,second);assert.equal(recoveries,0);second.readyState='open';
 now+=37;ctx.handlePong(live,second);assert.equal(recoveries,1);assert.equal(state.remote.latencyMs,37);
 ctx.handlePong(live,second);assert.equal(recoveries,1);assert.equal(updates,0);
 ctx.sendPing();ctx.handlePong(sent.at(-1),second);assert.equal(updates,1);
});

test('pointer moves are scoped to the sending deck, host and active channels; legacy moves still work',()=>{
 const wire=[],pointer={readyState:'open',bufferedAmount:0,send:data=>wire.push(JSON.parse(data))},control={readyState:'open'};
 const state={role:'join',phase:'ready',deckRevision:4,remote:{connected:true,deckRevision:4,hostSession:'host'},channels:{pointer,control},pointerX:.5,pointerY:.5,pointerSensitivity:1,pointerVisible:false};
 const ctx=vm.createContext({state,POINTER_BUFFER_LIMIT:65536,transportSession:()=>'host',updatePointer(){},updateUiText(){}});
 vm.runInContext([source('sendChannel'),source('handlePointerMessage')].join('\n'),ctx);
 ctx.sendChannel('pointer',{type:'pointer-delta',dx:.1,dy:0});const msg=wire[0];assert.equal(msg.hostSession,'host');assert.equal(msg.deckRevision,4);
 const deliver=(m,ch=pointer)=>ctx.handlePointerMessage('host',JSON.stringify(m),ch);
 state.deckRevision=5;deliver(msg);assert.equal(state.pointerVisible,false);assert.equal(state.pointerX,.5);
 const current={...msg,deckRevision:5};deliver({...current,hostSession:'retired-host'});deliver(current,{readyState:'open'});assert.equal(state.pointerVisible,false);
 control.readyState='closed';deliver(current);assert.equal(state.pointerVisible,false);control.readyState='open';
 deliver(current);assert.equal(state.pointerX,.6);assert.equal(state.pointerVisible,true);
 deliver({type:'pointer-absolute',x:.1,y:.2});assert.equal(state.pointerX,.1);assert.equal(state.pointerY,.2);
});

test('a held touch gesture and a queued animation frame cannot relabel an old movement as the new deck',()=>{
 const state={remote:{connected:true,deckRevision:4,hostSession:'host'}},handlers={},wire=[];let frame;
 const pad={addEventListener:(key,fn)=>handlers[key]=fn,setPointerCapture(){},releasePointerCapture(){},classList:{add(){},remove(){}},getBoundingClientRect:()=>({width:100,height:100})};
 const ctx=vm.createContext({state,$:()=>pad,pendingDx:0,pendingDy:0,remotePointerRaf:0,requestAnimationFrame:fn=>{frame=fn;return 1},sendCommand(){},sendChannel:(...args)=>wire.push(args)});
 vm.runInContext(source('setupTouchpad'),ctx);ctx.setupTouchpad();
 const event=x=>({clientX:x,clientY:1,pointerId:1});
 handlers.pointerdown(event(0));handlers.pointermove(event(10));state.remote.deckRevision++;frame();handlers.pointermove(event(20));assert.equal(wire.length,0);
 handlers.pointerup(event(20));handlers.pointerdown(event(0));handlers.pointermove(event(5));frame();assert.equal(wire.length,1);assert.equal(wire[0][1].dx,.05);
});

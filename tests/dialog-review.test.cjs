const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/index.template.html','utf8');
function helper(name,next,context){const a=source.indexOf('function '+name+'('),b=source.indexOf('function '+next+'(',a);assert.ok(a>=0&&b>a);return vm.runInNewContext('('+source.slice(a,b).trim()+')',context)}
const listeners={};let count=0;
const dialog={open:true,getBoundingClientRect:()=>({left:10,top:10,right:110,bottom:110}),addEventListener:(k,f)=>listeners[k]=f};
helper('dismissOnBackdrop','leavePage',{})(dialog,()=>count++);
function send(type,x=2,overrides={}){
 listeners[type]({isTrusted:true,detail:1,isPrimary:true,pointerType:'mouse',pointerId:1,button:0,buttons:1,target:dialog,clientX:x,clientY:50,...overrides});
}
function tap(a,b){send('pointerdown',a);send('pointerup',b);send('click',b)}
tap(50,2);tap(2,50);tap(50,50);assert.equal(count,0,'crossing the sheet edge or tapping padding does not close');
send('pointerdown');send('pointermove',30);send('pointerup');send('click');assert.equal(count,0,'drag out then back in is not a tap');
for(const end of ['pointercancel','close']){send('pointerdown');send(end);send('pointerup');send('click')}
send('pointerdown');send('pointerup');send('click',2,{detail:0});send('click');assert.equal(count,0,'cancel, close and keyboard do not leave a delayed dismissal');
tap(2,2);assert.equal(count,1,'true backdrop click');
send('pointermove');send('mousedown');send('pointerup');send('click');assert.equal(count,2,'WebKit changed-button sequence with native mousedown');
send('pointermove');send('pointerup');send('click');assert.equal(count,2);
send('pointerdown',2,{pointerId:9,pointerType:'touch'});send('pointerup',2,{pointerId:9,pointerType:'touch'});send('click',2,{pointerId:0});assert.equal(count,3,'compatibility click need not repeat the touch pointer ID');
let calls=[];
const state={remote:{connected:true},role:'host',pairing:{close:()=>calls.push('pair close'),destroy:()=>calls.push('pair destroy')}};
const leave=helper('leavePage','attachEvents',{state,$:()=>({open:false}),releaseWakeLock:()=>calls.push('wake'),previewCacheClear:()=>calls.push('preview'),closeDevPc:()=>calls.push('peer'),cleanupDeck:()=>calls.push('deck'),onAppDisconnected:role=>calls.push('disconnected '+role)});
leave({persisted:true});assert.deepEqual(calls,['wake','preview','peer','pair close','disconnected host']);
calls=[];leave({persisted:false});assert.deepEqual(calls,['wake','preview','peer','deck','pair destroy']);
console.log('Dialog gestures, WebKit pointer compatibility and history cleanup passed.');

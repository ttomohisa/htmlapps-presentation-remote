// Optional Playwright regression against the built single HTML. Only localhost traffic is allowed.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const http=require('node:http');
const {chromium}=require('playwright');

function pdf(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>'];
 for(let p=0;p<2;p++)objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 160 90] /Resources << >> >>');
 let bytes='%PDF-1.4\n';const offsets=[0];
 for(const [i,object] of objects.entries()){offsets.push(bytes.length);bytes+=(i+1)+' 0 obj\n'+object+'\nendobj\n'}
 const xref=bytes.length;bytes+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(bytes)
}
const files={valid:pdf(),invalid:Buffer.from('This is not a PDF')};
const bytes=readFileSync(process.env.APP_HTML||'dist/index.html');
const server=http.createServer((req,res)=>{if(req.url!=='/'){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(bytes)});
const text=(p,id,expected,timeout=20000)=>p.waitForFunction(([id,value])=>document.querySelector(id)?.textContent===value,[id,expected],{timeout});
const load=(p,name,buffer=files.valid)=>p.locator('#fileInput').setInputFiles({name,mimeType:'application/pdf',buffer});
(async()=>{
 let browser;try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--allow-loopback-in-peer-connection','--enable-webrtc-hide-local-ips-with-mdns=0','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const errors=[],external=[];
  async function open(viewport){const c=await browser.newContext({locale:'en',viewport,permissions:['camera','microphone']});const page=await c.newPage();
   page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==origin)external.push(req.url())});
   await page.goto(origin);await page.locator('#helpButton').waitFor();await page.evaluate(async()=>{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop())});return page
  }
  const host=await open({width:1360,height:900}),phone=await open({width:320,height:568});
  await host.evaluate(()=>{
   // Observe receipt on the real unordered channel without intercepting the app's handler.
   const add=RTCDataChannel.prototype.addEventListener,observed=new WeakSet();
   RTCDataChannel.prototype.addEventListener=function(...args){
    if(!observed.has(this)){observed.add(this);add.call(this,'message',e=>{if(e.data===window.oldTestPointer)window.receivedOldTestPointer=true})}
    return add.apply(this,args)
   }
  });
  await load(host,'initial.pdf');await host.locator('#slideSurface canvas').waitFor();
  await host.locator('#connectPhoneButton').click();await host.waitForFunction(()=>document.querySelector('[data-host-offer-code]').value.length>100);
  const offer=await host.locator('[data-host-offer-code]').inputValue();await phone.locator('#joinButton').click();await phone.locator('[data-copy="manualOfferReceive"]').click();
  await phone.locator('[data-join-offer-input]').fill(offer);await phone.locator('[data-action="join-use-offer"]').click();await phone.locator('[data-action="join-create-answer"]').click();
  await phone.waitForFunction(()=>document.querySelector('[data-join-answer-code]').value.length>100);
  const answer=await phone.locator('[data-join-answer-code]').inputValue();await host.locator('[data-copy="manualAnswer"]').first().click();await host.locator('[data-host-answer-input]').fill(answer);await host.locator('[data-action="host-apply-answer"]').click();
  await host.locator('#pairDialog').waitFor({state:'hidden'});await phone.locator('#pairDialog').waitFor({state:'hidden'});
  await text(phone,'#remoteDeckTitle','initial.pdf');await phone.locator('#remoteCurrentPreview').waitFor();await phone.locator('#remoteNext').click();await text(phone,'#remoteCurrent','2');
  // Hold one real touchpad packet from the old deck and deliver it after the next deck is ready.
  await phone.locator('#remotePointer').click();await host.locator('#laser').waitFor();const pad=phone.locator('#touchpad');await pad.scrollIntoViewIfNeeded();
  await phone.evaluate(()=>{const send=RTCDataChannel.prototype.send;RTCDataChannel.prototype.send=function(data){
   if(typeof data==='string'&&JSON.parse(data).type==='pointer-delta'){RTCDataChannel.prototype.send=send;window.oldTestPointer=data;window.releaseOldTestPointer=()=>send.call(this,data);return}
   return send.call(this,data)
  }});
  const box=await pad.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;await phone.mouse.move(x,y);await phone.mouse.down();await phone.mouse.move(x+12,y+4);await phone.mouse.up();
  await phone.waitForFunction(()=>!!window.oldTestPointer);
  const oldPointer=await phone.evaluate(()=>window.oldTestPointer);assert.ok(JSON.parse(oldPointer).hostSession);assert.ok(Number.isInteger(JSON.parse(oldPointer).deckRevision));
  await host.evaluate(raw=>{window.oldTestPointer=raw},oldPointer);
  // File chooser cancel / rejected extension do not start a replacement.
  await host.locator('#fileInput').setInputFiles([]);await load(host,'wrong.txt',files.invalid);await text(phone,'#remoteDeckTitle','initial.pdf');await text(phone,'#remoteCurrent','2');
  // Hold the actual selected file's read so the user-facing loading state is observable on both peers.
  await host.evaluate(()=>{const read=File.prototype.arrayBuffer;File.prototype.arrayBuffer=async function(){if(this.name==='broken.pdf')await new Promise(r=>{window.finishTestFileRead=r});return read.call(this)}});
  await phone.locator('#remoteSlideJumpOpen').click();await phone.locator('#remoteSlideDialog').waitFor();await load(host,'broken.pdf',files.invalid);
  await text(phone,'#remoteDeckNotice','The PC is opening the presentation.');await host.waitForFunction(()=>!!window.finishTestFileRead);
  for(const id of ['remoteNext','remotePrev','remoteBlank','remotePointer','remoteSlideJumpOpen','remoteTimerStart','remoteTimerApply'])assert.equal(await phone.locator('#'+id).isDisabled(),true,id);
  await phone.locator('#remoteSlideDialog').waitFor({state:'hidden'});await text(phone,'#remoteCurrent','—');await text(phone,'#remoteTotal','—');await text(phone,'#remoteDeckTitle','');
  assert.equal(await phone.locator('#remoteCurrentPreview').getAttribute('src'),null);assert.equal(await phone.locator('#remoteNotesBody').textContent(),'');await text(phone,'#remoteConnectionText','Connected to computer');
  await host.evaluate(()=>window.finishTestFileRead());await text(phone,'#remoteDeckNotice','The file could not be opened. Choose another file on the PC.');
  await host.locator('#startView').waitFor();await phone.locator('#languageButton').click();await text(phone,'#remoteDeckNotice','資料を開けませんでした。PCで資料を選び直してください。');
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await phone.locator('#languageButton').click();
  // A slow failing A followed by a valid B must not resurrect A's error.
  await host.evaluate(()=>{delete window.finishTestFileRead});await load(host,'broken.pdf',files.invalid);await host.waitForFunction(()=>!!window.finishTestFileRead);
  await load(host,'recovered.pdf');await text(phone,'#remoteDeckTitle','recovered.pdf');await host.evaluate(()=>window.finishTestFileRead());await phone.locator('#remoteCurrentPreview').waitFor();
  await phone.locator('#remoteNext').click();await text(phone,'#remoteCurrent','2');assert.equal(await host.locator('#slideNumber').inputValue(),'2');
  assert.equal(await phone.locator('#remoteDeckNotice').isVisible(),false);
  await phone.evaluate(()=>window.releaseOldTestPointer());await host.waitForFunction(()=>window.receivedOldTestPointer);assert.equal(await host.locator('#laser').isVisible(),false,'received stale pointer cannot reveal the laser on the replacement');
  // Drop only pongs on the real open DataChannel; normal control and state messages still flow.
  await phone.evaluate(()=>{const send=RTCDataChannel.prototype.send;window.pauseTestPongs=true;RTCDataChannel.prototype.send=function(data){if(window.pauseTestPongs&&typeof data==='string'&&JSON.parse(data).type==='pong')return;return send.call(this,data)}});
  await host.waitForFunction(()=>document.querySelector('#connectionPill').classList.contains('reconnecting'),null,{timeout:20000});
  await phone.evaluate(()=>{window.pauseTestPongs=false});await host.waitForFunction(()=>document.querySelector('#connectionPill').classList.contains('connected'),null,{timeout:8000});
  await phone.waitForTimeout(8500);assert.equal(await host.locator('#connectionPill').getAttribute('class').then(c=>c.split(' ').includes('connected')),true);
  await phone.locator('#remoteBlank').click();await host.locator('#blankOverlay').waitFor();await text(phone,'#remoteConnectionText','Connected to computer');assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS real paired Chromium: cancel/reject, ready → loading → error, guarded controls and cleared content, JA/EN at 320px, rapid recovery, matched pong cancels disconnect grace; no external requests or page errors.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

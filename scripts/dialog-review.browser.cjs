// Optional Playwright check; run against local build products only.
// BROWSER=webkit runs the trusted backdrop gestures plus history checks.
// Chromium also generates a real local offer/answer pair (no cloud signaling).
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const engine=process.env.BROWSER||'chromium',playwright=require('playwright');
const pdfObjects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
  ...[1,2].map(()=> '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Resources << >> >>')];
let pdf='%PDF-1.4\n';const offsets=pdfObjects.map((o,i)=>{const at=pdf.length;pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n';return at});
const xref=pdf.length;pdf+='xref\n0 5\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
const fixture={name:'Two slides.pdf',mimeType:'application/pdf',buffer:Buffer.from(pdf)};
async function gestures(p,id,open){
 const dialog=p.locator(id);
 async function verifyOpen(){assert.equal(await dialog.evaluate(d=>d.open),true,id+' remains open')}
 async function drag(a,b){await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:4});await p.mouse.up()}
 await open();const {x,y,width,height}=await dialog.boundingBox();
 const inside=[x+Math.min(20,width/3),y+Math.min(12,height/3)],outside=x>4?[2,y+10]:[x+10,2];
 for(const [a,b] of [[inside,outside],[outside,inside]]){await drag(a,b);await verifyOpen()}
 await p.mouse.click(...inside);await verifyOpen();
 await p.mouse.click(...outside);await dialog.waitFor({state:'hidden'});
 await open();await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
 await open();await p.touchscreen.tap(...outside);await dialog.waitFor({state:'hidden'});
}
(async()=>{
 const html=path.resolve(process.env.APP_HTML||'dist/index.html');
 const srv=http.createServer((req,res)=>{if(req.url==='/away'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<title>Away</title>');return}if(req.url!=='/app'){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'private, max-age=60'});fs.createReadStream(html).pipe(res)});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+srv.address().port;
 let browser;
 try{
  browser=await playwright[engine].launch({headless:true,executablePath:process.env.BROWSER_PATH||(engine==='chromium'?process.env.CHROMIUM_PATH:undefined),...(engine==='chromium'?{ignoreDefaultArgs:['--disable-back-forward-cache'],args:['--allow-loopback-in-peer-connection','--enable-webrtc-hide-local-ips-with-mdns=0','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}: {})});
  const errors=[];
  async function fresh(width,locale){
   const c=await browser.newContext({viewport:{width,height:width===320?568:820},locale,hasTouch:true});
   if(engine==='chromium')await c.grantPermissions(['camera','microphone'],{origin});
   const p=await c.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/app');await p.locator('#helpButton').waitFor();return p;
  }
  const host=await fresh(1300,'en'),phone=await fresh(320,'ja');
  for(const p of [host,phone]){
   const open=async()=>{await p.locator('#helpButton').focus();await p.locator('#helpButton').press('Enter')};
   await gestures(p,'#helpDialog',open);
   await open();await p.locator('#closeHelpButton').click();await p.locator('#helpDialog').waitFor({state:'hidden'});
   assert.ok(await p.locator('#helpButton').evaluate(el=>el===document.activeElement),'restore help focus');
  }
  console.log('PASS trusted mouse cross-drags, inside/outside, Escape, close/focus and touch backdrop, desktop EN / 320px JA');
  await host.locator('#fileInput').setInputFiles(fixture);await host.locator('#slideSurface canvas').waitFor();await host.locator('#nextButton').click();await host.waitForFunction(()=>document.querySelector('#slideNumber').value==='2');
  if(engine==='chromium'){
   for(const p of [host,phone])await p.evaluate(async()=>{const stream=await navigator.mediaDevices.getUserMedia({audio:true});stream.getTracks().forEach(t=>t.stop())});
   const pair=host.locator('#pairDialog');
   await host.locator('#connectPhoneButton').click();await host.waitForFunction(()=>document.querySelector('[data-host-offer-code]').value.length>100);
   const offer=await host.locator('[data-host-offer-code]').inputValue(),enlarge=host.locator('[data-action=host-fullscreen]'),qr=host.locator('[data-fullscreen]');
   await enlarge.click();await qr.waitFor();await host.keyboard.press('Escape');await qr.waitFor({state:'hidden'});
   assert.ok(await pair.isVisible());assert.ok(await enlarge.evaluate(el=>document.activeElement===el));assert.equal(await host.locator('[data-host-offer-code]').inputValue(),offer);
   await enlarge.click();await qr.locator('[data-action=close-fullscreen]').click();assert.ok(await pair.isVisible());
   await host.keyboard.press('Escape');await pair.waitFor({state:'hidden'});await host.waitForFunction(()=>!document.querySelector('[data-host-offer-code]').value);
   // Immediately after reopening, a previous QR must not be enlarged while the
   // new ICE offer is still preparing.
   assert.equal(await host.evaluate(()=>{document.querySelector('#connectPhoneButton').click();document.querySelector('[data-action=host-fullscreen]').click();return document.querySelector('[data-fullscreen]').open}),false);
   await host.waitForFunction(()=>document.querySelector('[data-host-offer-code]').value.length>100);
   await phone.locator('#joinButton').click();await phone.locator('[data-copy=manualOfferReceive]').click();await phone.locator('[data-join-offer-input]').fill(await host.locator('[data-host-offer-code]').inputValue());await phone.locator('[data-action=join-use-offer]').click();await phone.locator('[data-action=join-create-answer]').click();await phone.waitForFunction(()=>document.querySelector('[data-join-answer-code]').value.length>100);
   const answer=await phone.locator('[data-join-answer-code]').inputValue();await phone.locator('[data-action=join-fullscreen]').click();await phone.keyboard.press('Escape');await phone.locator('[data-fullscreen]').waitFor({state:'hidden'});assert.equal(await phone.locator('[data-join-answer-code]').inputValue(),answer);
   await host.locator('[data-copy=manualAnswer]').first().click();await host.locator('[data-host-answer-input]').fill(answer);await host.locator('[data-action=host-apply-answer]').click();await phone.locator('#remoteView').waitFor();await phone.waitForFunction(()=>document.querySelector('#remoteCurrent').textContent==='2');await gestures(phone,'#remoteSlideDialog',()=>phone.locator('#remoteSlideJumpOpen').click());
   console.log('PASS valid offer/answer enlargement, layered Escape/close and focus return; paired slide chooser at 320px');
  }else{
   // Isolate the same modal for engines without a camera/ICE fixture.
   await gestures(phone,'#remoteSlideDialog',()=>phone.locator('#remoteSlideDialog').evaluate(d=>d.showModal()));
   console.log('PASS slide chooser gestures (modal opened directly)');
  }
  // BFCache eligibility varies with browser policies and active workers/peers.
  // Test its actual persisted-event branch independently of those policies.
  await host.evaluate(()=>{window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))});
  assert.equal(await host.locator('#slideNumber').inputValue(),'2');assert.ok(await host.locator('#slideSurface canvas').isVisible());
  await host.locator('#prevButton').click();await host.waitForFunction(()=>document.querySelector('#slideNumber').value==='1');await host.locator('#connectPhoneButton').click();await host.locator('[data-webrtc-view=host]').waitFor();await host.keyboard.press('Escape');
  console.log('PASS persisted lifecycle event retains working slides and pairing controls');
  if(process.env.CHECK_HISTORY==='1'){
   // A fresh, unpaired deck maximizes eligibility. Navigation may legitimately
   // produce a full reload instead; report that separately from a true restore.
   const p=await fresh(1300,'en');await p.locator('#fileInput').setInputFiles(fixture);
   await p.locator('#slideSurface canvas').waitFor();await p.locator('#nextButton').click();
   await p.waitForFunction(()=>document.querySelector('#slideNumber').value==='2');
   await p.evaluate(()=>window.addEventListener('pageshow',e=>{window.__testCached=e.persisted}));
   await p.goto(origin+'/away');await p.goBack({waitUntil:'commit'});await p.locator('#helpButton').waitFor();
   if(await p.evaluate(()=>window.__testCached===true)){
    assert.ok(await p.locator('#slideSurface canvas').isVisible());assert.equal(await p.locator('#slideNumber').inputValue(),'2');
    await p.locator('#prevButton').click();await p.waitForFunction(()=>document.querySelector('#slideNumber').value==='1');
    await p.locator('#connectPhoneButton').click();await p.locator('[data-webrtc-view=host]').waitFor();
    console.log('PASS native browser history-cache return');
   }else{
    assert.ok(await p.locator('#chooseFileButton').isVisible());console.log('SKIP native cache return (browser performed a fresh page load)');
   }
  }
  assert.deepEqual(errors,[]);console.log('PASS zero page errors');
 }finally{if(browser)await browser.close();await new Promise(r=>srv.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});

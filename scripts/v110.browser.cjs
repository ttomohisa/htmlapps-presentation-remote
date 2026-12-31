// Optional real-browser regression. Requires Playwright; uses only a generated synthetic PDF.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const out=path.resolve('test-results/v110');fs.mkdirSync(out,{recursive:true});
const url=process.env.APP_URL||pathToFileURL(path.resolve('dist/index.html')).href;
const pdf=path.resolve(process.env.QA_PDF||'test-results/v110/synthetic-three-pages.pdf');
if(!process.env.QA_PDF){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R 7 0 R] /Count 3 >>'];
 for(let i=0;i<3;i++){const stream=`BT /F1 32 Tf 70 300 Td (Synthetic QA slide ${i+1}) Tj ET`;objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Resources << /Font << /F1 9 0 R >> >> /Contents ${4+i*2} 0 R >>`,`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`)}
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');let content='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(content));content+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`}const xref=Buffer.byteLength(content);content+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;fs.writeFileSync(pdf,content);
}
let browser;const checks=[],errors=[],requests=[],warnings=[];
async function pass(name){checks.push(name);console.log('PASS '+name)}
async function waitText(page,selector,text,timeout=20000){await page.waitForFunction(({selector,text})=>document.querySelector(selector)?.textContent.includes(text),{selector,text},{timeout})}
async function pageIn(viewport,entry=url){const c=await browser.newContext({viewport,locale:'en'}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(['warning','warn','error'].includes(m.type()))warnings.push(m.text())});p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))requests.push(r.url())});await p.goto(entry);await p.locator('#helpButton').waitFor();return p}
(async()=>{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 const host=await pageIn({width:1360,height:900}),phone=await pageIn({width:393,height:852});
 const compressed=await pageIn({width:1000,height:800},pathToFileURL(path.resolve('dist/index.self-extract.html')).href);
 assert.ok((await compressed.locator('body').innerText()).includes('v'+JSON.parse(fs.readFileSync('app.config.json','utf8')).version));
 await pass('self-extract artifact boots with the configured footer version');
 // The loader's CSP remains in force after document.write restores the app.
 for(const page of [host,compressed]){
  await page.evaluate(async()=>{
   const bytes=await window.StandaloneAssets.bytesAsync('pptx-svg','wasm');
   await WebAssembly.compile(bytes);
  });
 }
 await pass('both variants can compile the embedded PPTX fallback renderer');
 await compressed.close();
 assert.equal(await host.locator('#introSection').isVisible(),true,'intro visible before opening PDF');
 assert.equal(await host.locator('.privacy-badge').count(),0,'no redundant privacy badge');
 await host.locator('#fileInput').setInputFiles(pdf);await host.locator('#presenterView').waitFor({state:'visible'});await host.locator('#slideSurface canvas').waitFor();
 for(const [group,field,page] of [['Pages','Page number','Page'],['ページ','ページ番号','ページ']]){
  const list=host.getByRole('group',{name:group,exact:true});
  assert.equal(await list.count(),1,'PDF list is named from the localized heading');
  assert.equal(await host.getByRole('spinbutton',{name:field,exact:true}).count(),1);
  const first=list.getByRole('button',{name:page+' 1',exact:true});
  const second=list.getByRole('button',{name:page+' 2',exact:true});
  assert.equal(await first.getAttribute('aria-current'),'true');
  await second.press('Enter');
  await host.waitForFunction(()=>document.querySelector('#thumbList [data-index="1"]').getAttribute('aria-current')==='true');
  assert.equal(await list.locator('[aria-current="true"]').count(),1);
  await first.press('Space');
  await host.waitForFunction(()=>document.querySelector('#thumbList [data-index="0"]').getAttribute('aria-current')==='true');
  await host.locator('#languageButton').click();
 }
 await pass('PDF group, number input and current thumbnail follow language and keyboard navigation');
 assert.equal(await host.locator('#introSection').isVisible(),false,'intro hidden after opening PDF');
 assert.equal(await host.locator('#compatDetails').getAttribute('open'),null,'compatibility check collapsed by default');
 assert.equal(await host.locator('#compatWarning').isVisible(),false,'normal PDF has no warning');
 const desktopLayout=await host.evaluate(()=>{
  const compat=document.querySelector('.compat-inline'),nav=document.querySelector('.nav-bar'),right=document.querySelector('.side-column');
  const rect=compat.getBoundingClientRect(),navRect=nav.getBoundingClientRect(),css=getComputedStyle(compat);
  return {insideCenter:!!compat.closest('.center-column'),inSidebar:!!compat.closest('.side-column'),afterNav:rect.top>=navRect.bottom-1,borderWidth:css.borderTopWidth,cardCount:right.querySelectorAll(':scope > .card').length,compatCards:right.querySelectorAll('.compat-card').length};
 });
 assert.ok(desktopLayout.insideCenter&&!desktopLayout.inSidebar&&desktopLayout.afterNav&&desktopLayout.borderWidth==='0px'&&desktopLayout.cardCount===2&&desktopLayout.compatCards===0,'compatibility check lives unboxed beneath slide controls on desktop: '+JSON.stringify(desktopLayout));
 await host.locator('#compatDetails > summary').click();assert.equal(await host.locator('#compatSummary').isVisible(),true,'compatibility details accessible when expanded');
 await host.evaluate(()=>{const link=document.createElement('button');link.type='button';link.className='compat-slide-jump';link.textContent='3';link.dataset.compatSlideIndex='2';document.querySelector('#compatSummary').append(link)});
 await host.locator('#compatSummary [data-compat-slide-index="2"]').click();
 await host.waitForFunction(()=>document.querySelector('#slideNumber').value==='3');
 await host.locator('#slideNumber').fill('1');await host.locator('#slideNumber').dispatchEvent('change');
 await host.waitForFunction(()=>document.querySelector('#slideNumber').value==='1');
 await host.locator('#compatDetails > summary').click();
 await pass('unboxed compatibility placement and slide-link navigation in desktop presenter');
 // Between mobile and wide-desktop breakpoints, both control cards must fill the entire row.
 for(const width of [721,800,900,1040]){
  await host.setViewportSize({width,height:900});
  const layout=await host.evaluate(()=>{
   const side=document.querySelector('.side-column'),cards=[...side.querySelectorAll(':scope > .side-card')];
   const box=side.getBoundingClientRect(),first=cards[0].getBoundingClientRect(),last=cards[1].getBoundingClientRect();
   return {sideLeft:box.left,sideRight:box.right,firstLeft:first.left,firstRight:first.right,secondLeft:last.left,secondRight:last.right,firstTop:first.top,secondTop:last.top,columnCount:getComputedStyle(side).gridTemplateColumns.split(' ').length,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};
  });
  assert.equal(layout.columnCount,2,'exactly two mid-width control columns: '+JSON.stringify(layout));
  assert.ok(Math.abs(layout.firstLeft-layout.sideLeft)<2&&Math.abs(layout.secondRight-layout.sideRight)<2,'controls occupy both ends of the row: '+JSON.stringify(layout));
  assert.ok(layout.secondLeft>layout.firstRight&&Math.abs(layout.firstTop-layout.secondTop)<2,'cards are side-by-side: '+JSON.stringify(layout));
  assert.ok(layout.scrollWidth<=layout.viewport,'no horizontal overflow: '+JSON.stringify(layout));
  if(width===800)await host.screenshot({path:path.join(out,'presenter-800-controls-filled.png')});
 }
 await host.setViewportSize({width:1360,height:900});
 await pass('721–1040px presenter uses two full-width control columns with no empty third slot');
 await pass('loaded deck hides intro and starts with compatibility details collapsed');
 const narrowDeck=await pageIn({width:320,height:640});
 await narrowDeck.locator('#fileInput').setInputFiles(pdf);
 await narrowDeck.locator('#presenterView').waitFor({state:'visible'});
 await narrowDeck.locator('#slideSurface canvas').waitFor();
 const narrowLayout=await narrowDeck.evaluate(()=>{
  const compat=document.querySelector('.compat-inline'),nav=document.querySelector('.nav-bar'),css=getComputedStyle(compat);
  return {inCenter:!!compat.closest('.center-column'),borderWidth:css.borderTopWidth,afterNav:compat.getBoundingClientRect().top>=nav.getBoundingClientRect().bottom-1,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};
 });
 assert.ok(narrowLayout.inCenter&&narrowLayout.borderWidth==='0px'&&narrowLayout.afterNav&&narrowLayout.scrollWidth<=narrowLayout.viewport,'mobile 320px compatibility layout: '+JSON.stringify(narrowLayout));
 await narrowDeck.locator('#compatDetails > summary').click();
 assert.equal(await narrowDeck.locator('#compatSummary').isVisible(),true);
 assert.equal(await narrowDeck.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'expanded compatibility does not overflow phone width');
 await narrowDeck.screenshot({path:path.join(out,'mobile-compat-unboxed.png')});
 await narrowDeck.locator('#compatDetails > summary').click();
 for(const [width,height] of [[320,568],[393,852],[393,252],[844,390],[1360,900]]){
  await narrowDeck.setViewportSize({width,height});
  for(const lang of ['en','ja']){
   if(await narrowDeck.locator('html').getAttribute('lang')!==lang)await narrowDeck.locator('#languageButton').click();
   if(width===844){
    const uncovered=await narrowDeck.evaluate(()=>{
     window.scrollTo(0,document.documentElement.scrollHeight);
     return ['connectPhoneButton','blankButton'].every(id=>{
      const button=document.getElementById(id),r=button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.left+10,r.top+r.height/2));
     });
    });
    assert.ok(uncovered,'the thumbnail rail must not cover the controls after scrolling');
   }
   const metrics=await narrowDeck.evaluate(()=>{
    const rect=id=>document.getElementById(id).getBoundingClientRect();
    const visible=[...document.querySelectorAll('.side-column :is(button,input,select),.nav-bar :is(button,input)')].filter(el=>el.getClientRects().length);
    return {undersized:visible.filter(el=>rect(el.id).height<44||rect(el.id).width<44).map(el=>el.id),
     toolsAligned:rect('blankButton').top===rect('pointerButton').top,
     actionsAligned:rect('timerStartButton').top===rect('resetTimerButton').top,
     overflow:document.documentElement.scrollWidth>innerWidth};
   });
   assert.deepEqual(metrics,{undersized:[],toolsAligned:true,actionsAligned:true,overflow:false},'host controls '+lang+' '+width+'×'+height+': '+JSON.stringify(metrics));
  }
 }
 await narrowDeck.setViewportSize({width:320,height:568});
 for(const [button,overlay] of [['#blankButton','#blankOverlay'],['#pointerButton','#laser']]){
  const control=narrowDeck.locator(button);
  assert.equal(await control.getAttribute('aria-pressed'),'false');
  const label=await control.innerText();
  for(const active of [true,false]){
   await control.press('Space');
   assert.equal(await control.getAttribute('aria-pressed'),String(active));
   assert.equal(await control.innerText(),label);
   assert.equal(await narrowDeck.locator(overlay).isVisible(),active);
  }
 }
 for(const [from,to] of [['#timerStartButton','#timerPauseButton'],['#timerPauseButton','#timerStartButton']]){
  await narrowDeck.locator(from).press('Enter');
  assert.equal(await narrowDeck.locator(from).isVisible(),false);
  assert.equal(await narrowDeck.locator(to).evaluate(el=>document.activeElement===el),true);
 }
 await narrowDeck.locator('#resetTimerButton').press('Enter');
 await pass('host controls fit in both languages, expose pressed state and keep timer keyboard focus');
 await narrowDeck.close();
 await pass('mobile compatibility is unboxed without horizontal scrolling');
 await waitText(host,'#timerStatus','Not started');assert.equal(await host.locator('#timerText').textContent(),'00:00');
 await host.locator('#connectPhoneButton').click();await host.waitForFunction(()=>document.querySelector('[data-host-offer-code]').value.length>100);
 assert.equal(await host.getByRole('dialog',{name:'Connect phone',exact:true}).count(),1);
 const offer=await host.locator('[data-host-offer-code]').inputValue();await phone.locator('#joinButton').click();await phone.locator('[data-copy="manualOfferReceive"]').click();await phone.locator('[data-join-offer-input]').fill(offer);await phone.locator('[data-action="join-use-offer"]').click();await phone.locator('[data-action="join-create-answer"]').click();await phone.waitForFunction(()=>document.querySelector('[data-join-answer-code]').value.length>100);
 const answer=await phone.locator('[data-join-answer-code]').inputValue();await host.locator('[data-copy="manualAnswer"]').first().click();await host.locator('[data-host-answer-input]').fill(answer);await host.locator('[data-action="host-apply-answer"]').click();await phone.locator('#remoteNext').waitFor();await waitText(phone,'#remoteConnectionText','Connected');await host.locator('#pairDialog').waitFor({state:'hidden'});await phone.locator('#pairDialog').waitFor({state:'hidden'});await pass('real WebRTC manual offer/answer pairing; file load remains idle');
 assert.equal(await phone.getByRole('group',{name:'Presentation tools',exact:true}).count(),1);
 assert.equal(await phone.getByRole('group',{name:'Slide controls',exact:true}).count(),1);
 await phone.locator('#languageButton').click();
 assert.equal(await phone.getByRole('group',{name:'発表ツール',exact:true}).count(),1);
 assert.equal(await phone.getByRole('group',{name:'スライド操作',exact:true}).count(),1);
 await phone.locator('#languageButton').click();
 for(const [button,slide] of [['#remoteNext','2'],['#remotePrev','1'],['#remoteNext','2']]){
   await phone.locator(button).click();
   await waitText(phone,'#remoteCurrent',slide);
   await waitText(phone,'#remoteCommandStatus','Applied');
   assert.equal(await host.locator('#slideNumber').inputValue(),slide);
   await phone.waitForTimeout(160); // Stay outside the repeated-command debounce.
 }
 await phone.locator('#remoteBlank').click();await waitText(phone,'#remoteCommandStatus','Applied');assert.equal(await host.locator('#blankOverlay').isVisible(),true);await phone.waitForTimeout(160);await phone.locator('#remoteBlank').click();await host.locator('#blankOverlay').waitFor({state:'hidden'});await pass('PC-rendered next, previous and blackout confirmed on phone');
 await phone.locator('#remoteMore').click();await phone.locator('#remoteTimerDuration').selectOption('custom');await phone.locator('#remoteTimerMinutes').fill('1');await phone.locator('#remoteTimerApply').click();await waitText(host,'#timerRemaining','01:00');await phone.locator('#remoteTimerStart').click();await waitText(host,'#timerStatus','Running');await waitText(phone,'#remoteTimerStatus','Running');await waitText(host,'#timerText','00:02');await phone.locator('#remoteTimerPause').click();await waitText(host,'#timerStatus','Paused');await waitText(phone,'#remoteTimerStatus','Paused');const paused=await phone.locator('#remoteTimer').textContent();await phone.locator('#remoteTimerDuration').selectOption('custom');await phone.locator('#remoteTimerMinutes').fill('17');await host.locator('#languageButton').click();await host.locator('#languageButton').click();await host.screenshot({path:path.join(out,'desktop-timer.png')});assert.equal(await phone.locator('#remoteTimerMinutes').inputValue(),'17');assert.equal(await phone.locator('#remoteTimer').textContent(),paused);await phone.locator('#remoteTimerStart').click();await waitText(host,'#timerStatus','Running');await pass('start/pause/resume synchronized; duration draft survives host state');
 for(const [width,height]of [[320,568],[393,852],[852,393]]){await phone.setViewportSize({width,height});for(const lang of ['en','ja']){if(await phone.locator('html').getAttribute('lang')!==lang)await phone.locator('#languageButton').click();await phone.locator('#remoteTimerApply').scrollIntoViewIfNeeded();assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await phone.screenshot({path:path.join(out,`phone-${width}-${lang}.png`)});assert.equal(await phone.locator('#remoteTimerMinutes').inputValue(),'17')}}await pass('JA/EN timer and command UI at 320 portrait, 393 portrait and 852 landscape');
 const scan=await pageIn({width:393,height:852});await scan.locator('#joinButton').click();await scan.locator('[data-scanner-panel="join"] video').waitFor({state:'visible'});await scan.waitForFunction(()=>document.querySelector('[data-scan-video="join"]').videoWidth>0);
 const geometry=[];for(const [width,height]of [[393,852],[852,393],[320,568]]){await scan.setViewportSize({width,height});await scan.locator('[data-scanner-panel="join"] video').scrollIntoViewIfNeeded();
 const pairingLayout=await scan.evaluate(()=>{
   const button=document.querySelector('[data-action="join-scan-offer"]'),camera=document.querySelector('[data-scanner-panel="join"] .app-webrtc-scan'),role=document.querySelector('[data-webrtc-view="join"] [data-action="chooser"]'),coach=document.querySelector('[data-coach-body="join"]');
   const btn=button.getBoundingClientRect(),cam=camera.getBoundingClientRect(),roleRect=role.getBoundingClientRect(),lineHeight=parseFloat(getComputedStyle(coach).lineHeight);
   return {cameraGap:cam.top-btn.bottom,roleWrap:getComputedStyle(role).whiteSpace,roleFits:role.scrollWidth<=role.clientWidth+1,roleInDialog:roleRect.right<=document.querySelector('#pairDialog').getBoundingClientRect().right+1,coachHeight:coach.getBoundingClientRect().height,lineHeight,coachText:coach.textContent};
 });
 assert.ok(pairingLayout.cameraGap>=10,'camera has space after scan button: '+JSON.stringify(pairingLayout));
 assert.ok(pairingLayout.roleWrap==='nowrap'&&pairingLayout.roleFits&&pairingLayout.roleInDialog,'role switch fits on one line: '+JSON.stringify(pairingLayout));
 if(width===320){
   assert.ok(pairingLayout.coachHeight<=pairingLayout.lineHeight+1,'English scan guidance fits one line: '+JSON.stringify(pairingLayout));
   await scan.evaluate(()=>document.querySelector('#languageButton').click());
   const ja=await scan.locator('[data-coach-body="join"]').evaluate(el=>({height:el.getBoundingClientRect().height,lineHeight:parseFloat(getComputedStyle(el).lineHeight),text:el.textContent}));
   assert.ok(ja.text.includes('自動で読み取ります')&&ja.height<=ja.lineHeight+1,'Japanese scan guidance fits one line: '+JSON.stringify(ja));
   await scan.screenshot({path:path.join(out,'qr-320-ja.png')});
   await scan.evaluate(()=>document.querySelector('#languageButton').click());
 }await scan.waitForFunction(()=>{const g=document.querySelector('[data-scanner-panel="join"] .app-webrtc-scan-guide').getBoundingClientRect(),f=document.querySelector('[data-scanner-panel="join"] .app-webrtc-scan').getBoundingClientRect();return Math.abs(g.width-g.height)<.1&&g.width>0&&Math.abs(g.width-Math.floor(Math.min(f.width,f.height)*.76))<2});const m=await scan.locator('[data-scanner-panel="join"] .app-webrtc-scan-guide').evaluate(el=>{const r=el.getBoundingClientRect(),f=el.parentElement.getBoundingClientRect();return{width:r.width,height:r.height,centerX:(r.left+r.right)/2-(f.left+f.right)/2,centerY:(r.top+r.bottom)/2-(f.top+f.bottom)/2}});assert.ok(Math.abs(m.centerX)<2&&Math.abs(m.centerY)<2);geometry.push({viewport:[width,height],...m});await scan.screenshot({path:path.join(out,`qr-${width}.png`)})}await scan.locator('[data-action="join-stop-camera"]').click();await scan.locator('[data-scanner-panel="join"]').waitFor({state:'hidden'});await pass('actual fake-camera QR guide square, centered, contained and follows rotation');
 const pastedCode=scan.locator('[data-join-offer-input]');
 await scan.locator('[data-copy="manualOfferReceive"]').click();
 await pastedCode.fill('invalid synthetic pairing code');
 await scan.locator('[data-action="join-use-offer"]').click();
 await waitText(scan,'[data-status-text="join"]','Could not read');
 assert.equal(await pastedCode.inputValue(),'invalid synthetic pairing code');
 await scan.locator('#closePairButton').click();
 await scan.locator('#pairDialog').waitFor({state:'hidden'});
 await scan.waitForFunction(()=>document.querySelector('[data-join-offer-input]').value==='');
 assert.equal(await pastedCode.inputValue(),'');
 await pass('manual pairing keeps invalid input for correction but clears it on close');
 await host.waitForFunction(()=>document.querySelector('#timerRemainingLabel').textContent==='Overtime',null,{timeout:75000});assert.equal(await host.locator('#timerStatus').textContent(),'Running');await phone.locator('#remoteMore').click();await phone.locator('#remoteNext').click();await waitText(phone,'#remoteCommandStatus',await phone.locator('html').getAttribute('lang')==='ja'?'反映済み':'Applied');assert.equal(await host.locator('#slideNumber').inputValue(),'3');await pass('real 1-minute expiry shows overtime without stopping slide navigation');
 await phone.locator('#remoteMore').click();await phone.locator('#remoteResetTimer').click();await waitText(host,'#timerStatus','Not started');await waitText(host,'#timerText','00:00');await host.locator('#fileInput').setInputFiles(pdf);await waitText(host,'#timerRemaining','01:00');await pass('phone reset and replacement deck reset elapsed while retaining applied duration');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({passed:true,checks,geometry,errors,requests,warnings},null,2));await browser.close();
})().catch(async e=>{console.error(e);for(const [i,p]of (browser?.contexts().flatMap(c=>c.pages())||[]).entries())await p.screenshot({path:path.join(out,`failure-${i}.png`)}).catch(()=>{});fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({passed:false,checks,errors,requests,warnings,error:String(e)},null,2));await browser?.close();process.exitCode=1});

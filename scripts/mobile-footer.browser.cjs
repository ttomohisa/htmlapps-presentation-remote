// Focused informational-footer regression, not a release certification.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const evidence=path.resolve('test-results/mobile-footer');
const app=JSON.parse(fs.readFileSync('app.config.json','utf8'));
const manifest=JSON.parse(fs.readFileSync('dist/dependency-manifest.json','utf8'));
const builtAt=new Date(manifest.generatedAtUtc).toISOString().slice(0,16).replace('T',' ')+' UTC';
const license=fs.readFileSync('LICENSE','utf8').trim();
const notices=manifest.thirdPartyNotices.trim();

async function checkHeader(page, language, label) {
  const header=page.locator('.app-header');
  assert.equal(await header.locator('h1').count(),1,label+': one header title');
  const name=language==='ja'?app.nameJa:app.name;
  assert.equal((await header.locator('h1').innerText()).trim(),name,label+': app title only');
  assert.equal(await page.title(),name,label+': localized document title');
  assert.equal(await header.locator('#versionBadge, .version-badge').count(),0,label+': no header version');
  const fits=await header.evaluate(el=>{
    const title=el.querySelector('h1'),actions=el.querySelector('.header-actions').getBoundingClientRect();
    const range=document.createRange();range.selectNodeContents(title);
    const r=range.getBoundingClientRect();
    return title.scrollWidth<=title.clientWidth+1&&r.left>=0&&r.right<=actions.left+1&&r.top>=0&&r.bottom<=innerHeight&&actions.right<=innerWidth;
  });
  assert.ok(fits,label+': full title and actions fit without clipping or overlap');
}

async function checkAppInfo(help,label){
 assert.equal(await help.locator('.about-icon').count(),1,label+': app info icon');
 const info=help.locator('.dialog-body > details.build-details:last-child');
 assert.equal(await info.count(),1,label+': app information ends Help');
 assert.equal(await info.getAttribute('open'),null,label+': initially collapsed');
 const summary=info.locator(':scope > summary');
 await summary.focus();await summary.press('Enter');
 assert.ok(await info.locator('#buildVersion').isVisible(),label+': keyboard reveals app information');
 assert.equal(await info.locator('#buildVersion').textContent(),app.version);
 assert.equal(await info.locator('#builtAt').textContent(),builtAt);
 assert.match(await info.locator('dl').innerText(),/MIT License/);
 const disclosures=info.locator('details.license-details');
 assert.equal(await disclosures.count(),2);
 for(const [i,id,expected] of [[0,'appLicenseText',license],[1,'thirdPartyLicenses',notices]]){
   const disclosure=disclosures.nth(i);
   await disclosure.locator('summary').click();
   const content=disclosure.locator('#'+id);
   assert.ok(await content.isVisible(),label+': '+id+' visible');
   const text=(await content.textContent()).trim();
   assert.ok(text.includes(expected),label+': '+id+' includes the full notice text');
   if(i===1)for(const dep of manifest.dependencies){
     for(const part of [dep.package,dep.version,dep.license])assert.ok(text.includes(part),label+': missing dependency info '+part);
   }
 }
 const bounds=await help.locator('.dialog-body').evaluate(body=>{
   body.scrollTop=body.scrollHeight;
   const last=body.querySelector('#thirdPartyLicenses'),text=last.firstChild,range=document.createRange();
   last.scrollIntoView({block:'end'});
   const n=text.textContent.trimEnd().length;
   range.setStart(text,n-1);range.setEnd(text,n);
   const r=range.getBoundingClientRect(),clip=body.getBoundingClientRect();
   return {top:r.top,bottom:r.bottom,clipTop:clip.top,clipBottom:clip.bottom,overflow:body.scrollWidth-body.clientWidth};
 });
 assert.ok(bounds.top>=bounds.clipTop-1&&bounds.bottom<=bounds.clipBottom+1&&bounds.overflow<=1,label+': third-party license end reachable '+JSON.stringify(bounds));
}

async function checkCameraFailure(page,language,label){
 // Keep the app's scanner/decoder and native modal. Stub only the OS permission.
 await page.evaluate(()=>{
   const deny=()=>new DOMException('Camera denied for this test','NotAllowedError');
   let first=true;
   Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
     getUserMedia:async()=>{
       if(first){first=false;throw deny()}
       return new Promise((_,reject)=>{window.rejectRetry=()=>reject(deny())});
     }
   }});
 });
 await page.locator('#joinButton').click();
 const dialog=page.locator('#pairDialog'),warning=dialog.locator('[data-camera-warning="join"]');
 assert.equal(await page.getByRole('dialog',{name:language==='ja'?'PCに接続':'Connect to computer',exact:true}).count(),1);
 assert.equal(await dialog.locator('[data-status-text="join"]').innerText(),language==='ja'?'未開始':'Not started');
 await warning.waitFor({state:'visible'});
 assert.ok(await warning.isVisible(),label+': camera denial must be inside the modal, not a toast behind it');
 assert.equal(await warning.getAttribute('role'),'status');
 assert.match(await warning.innerText(),language==='ja'?/カメラ/:/camera/i);
 assert.match(await warning.innerText(),language==='ja'?/接続コード/:/code/i);
 const visible=await warning.evaluate(el=>{
   const r=el.getBoundingClientRect(),d=el.closest('dialog').getBoundingClientRect();
   return r.top>=d.top-1&&r.bottom<=d.bottom+1&&r.left>=d.left-1&&r.right<=d.right+1&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 });
 assert.ok(visible,label+': camera warning is readable without leaving the visible part of the dialog');
 await dialog.locator('[data-join-scan] [data-action="join-scan-offer"]').click();
 await page.waitForFunction(()=>typeof window.rejectRetry==='function');
 assert.equal(await warning.isVisible(),false,label+': retry clears old warning while permission is pending');
 await page.evaluate(()=>window.rejectRetry());
 await warning.waitFor({state:'visible'});
 await dialog.locator('[data-copy="manualOfferReceive"]').click();
 const manual=dialog.locator('[data-join-offer-input]');
 await manual.fill('synthetic');
 assert.equal(await manual.inputValue(),'synthetic',label+': manual fallback still available');
 await page.keyboard.press('Escape');
 assert.equal(await dialog.isVisible(),false,label+': pairing closes');
}


async function main(){
 fs.mkdirSync(evidence,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{for(const language of ['ja','en'])for(const [width,height,touch]of [[1360,900,false],[821,900,false],[820,900,true],[721,568,false],[720,568,false],[320,568,true],[360,640,true],[390,844,true],[393,252,true],[900,500,true]]){
 const context=await browser.newContext({viewport:{width,height},locale:language,reducedMotion:'reduce',hasTouch:touch});
 const page=await context.newPage(),errors=[],requests=[],label=`${language}-${width}x${height}${touch?'-coarse':''}`;
 let chooserCount=0;
 page.on('filechooser',()=>chooserCount++);
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
 try{
 await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
 await page.locator('#helpButton').waitFor();
 if(await page.locator('html').getAttribute('lang')!==language)await page.locator('#languageButton').click();
 await checkHeader(page,language,label);
 assert.equal(await page.locator('.privacy-badge').count(),0,label+': redundant privacy badge removed');
 assert.ok(await page.locator('#introSection').isVisible(),label+': introduction visible before loading a deck');
 assert.equal(await page.locator('#introSection h1').count(),0,label+': no duplicate hero');
 const lead=await page.locator('#introSection p').innerText();
 assert.ok(lead.length<140&&/PowerPoint/.test(lead)&&/PDF/.test(lead),label+': concise file introduction');
 assert.match(await page.locator('#chooseFileButton').innerText(),/PPTX.*PDF/,label+': explicit file types');
 const phone=width<=720||(width>height&&height<=560&&width<=1000);
 assert.equal(await page.locator('header .brand-meta').isVisible(),!phone,label+': desktop subtitle');
 const start=page.locator('#startView');
 for(const id of ['chooseFileButton','joinButton'])assert.ok(await start.locator('#'+id).isVisible(),label+': '+id+' available');
 assert.equal(/ドロップ|ドラッグ|\bdrop\b|\bdrag\b/i.test(await start.innerText()),!phone,label+': drop hint is desktop only');
 assert.equal(await page.locator('#dropZone[role="button"], #dropZone[tabindex="0"]').count(),0,label+': one native file button, no nested button');
 if(width===320||width===1360){
   for(const key of ['Enter','Space']){
     await page.locator('#chooseFileButton').focus();
     const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.keyboard.press(key)]);
     await chooser.setFiles([]);
   }
   assert.equal(chooserCount,2,label+': one file chooser per activation');
 }
 assert.ok(await page.locator('#fileInput').evaluate(el=>el.hidden||el.tabIndex<0||getComputedStyle(el).display==='none'),label+': no hidden keyboard stop');
 const footer=page.locator('body > footer');
 assert.equal(await footer.isVisible(),page.viewportSize().width > 820,label+': footer');
 if(width>820){
   assert.equal((await footer.locator('#versionBadge').innerText()).trim(),'v'+app.version);
   assert.match(await footer.innerText(),/MIT License/);
   const link=footer.locator('a.footer-link');
   assert.ok(await link.isVisible());
   assert.equal(await link.getAttribute('href'),'https://github.com/'+app.repository.owner+'/'+app.repository.name);
   assert.match(await link.getAttribute('rel'),/\bnoopener\b/);
   const edges=await page.evaluate(()=>({
     headerLeft:document.querySelector('.brand').getBoundingClientRect().left,
     footerLeft:document.querySelector('footer .footer-meta').getBoundingClientRect().left
   }));
   assert.ok(Math.abs(edges.headerLeft-edges.footerLeft)<=1,label+': footer text aligns with header content edge '+JSON.stringify(edges));
 }
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+': page width');
 if([1360,320].includes(width))await page.screenshot({path:path.join(evidence,label+'.png')});
 await page.locator('#helpButton').click();
 const help=page.locator('#helpDialog');
 assert.equal(await help.locator('.help-steps li').count(),5,label+': complete five-step setup');
 assert.equal(await help.locator('.help-more:not([open])').count(),2,label+': technical details folded by default');
 assert.equal(await help.locator('[data-i18n="helpDialogScroll"]').count(),0,label+': no closing instructions');
 assert.ok(await help.locator('.help-steps li').nth(3).textContent().then(t=>t.includes(language==='ja'?'返答QR':'reply QR')),label+': second QR step is explicit');
 assert.ok(await help.evaluate(el=>{const body=el.querySelector('.dialog-body');return body.scrollWidth<=body.clientWidth+1}),label+': no Help horizontal overflow');
 if([1360,320].includes(width))await page.screenshot({path:path.join(evidence,label+'-help.png')});
 await checkAppInfo(help,label);
 const header=await help.locator('.dialog-head').boundingBox();
 assert.ok(header&&header.y>=0&&header.y+header.height<=height,label+': Help header visible');
 await page.keyboard.press('Escape');assert.equal(await help.isVisible(),false,label+': Escape closes Help');
 assert.ok(await page.locator('#helpButton').evaluate(el=>el===document.activeElement),label+': Help restores focus');
 await page.locator('#helpButton').click();await page.locator('#closeHelpButton').click();assert.equal(await help.isVisible(),false,label+': close');
 await page.locator('#helpButton').click();await page.mouse.click(1,1);assert.equal(await help.isVisible(),false,label+': backdrop');
 if(width===320)await checkCameraFailure(page,language,label);
 assert.deepEqual(errors,[],label+': runtime errors');assert.deepEqual(requests,[],label+': external requests');console.log('PASS '+label);
 }catch(error){await page.screenshot({path:path.join(evidence,'failure-'+label+'.png')}).catch(()=>{});throw error;}finally{await context.close();}
 }}finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});

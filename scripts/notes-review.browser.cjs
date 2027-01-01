// Optional Playwright regression: real local WebRTC; synthetic PPTX contains no user data.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const http=require('node:http');
const {chromium}=require('playwright');

// Store a few hand-authored XML parts in a reproducible ZIP without dependencies.
function zip(parts){
 const locals=[],central=[];let offset=0,dirSize=0;
 for(const [name,xml] of Object.entries(parts)){
  const filename=Buffer.from(name),data=Buffer.from(xml);
  let crc=0xffffffff;for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}crc=(crc^0xffffffff)>>>0;
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(33,12);
  local.writeUInt32LE(crc,14);local.writeUInt32LE(data.length,18);local.writeUInt32LE(data.length,22);local.writeUInt16LE(filename.length,26);
  const entry=Buffer.alloc(46);entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(20,4);local.copy(entry,6,4,30);entry.writeUInt32LE(offset,42);
  locals.push(local,filename,data);central.push(entry,filename);dirSize+=entry.length+filename.length;offset+=local.length+filename.length+data.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(parts).length,8);end.writeUInt16LE(Object.keys(parts).length,10);end.writeUInt32LE(dirSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,...central,end]);
}
const p='http://schemas.openxmlformats.org/presentationml/2006/main',a='http://schemas.openxmlformats.org/drawingml/2006/main',r='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const names=`xmlns:p="${p}" xmlns:a="${a}" xmlns:r="${r}"`;
const relationships=list=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id,type,target])=>`<Relationship Id="${id}" Type="${r}/${type}" Target="${target}"/>`).join('')}</Relationships>`;
const tree=inside=>`<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${inside}</p:spTree></p:cSld>`;
const runs=text=>`<a:r><a:t>${text}</a:t></a:r>`;
const shape=(id,placeholder,inner)=>`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Fixture ${id}"/><p:cNvSpPr/><p:nvPr>${placeholder?`<p:ph type="${placeholder}"/>`:''}</p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="8000000" cy="2000000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${inner}</p:txBody></p:sp>`;
function syntheticPptx(){
 const parts={
  '_rels/.rels':relationships([['rId1','officeDocument','ppt/presentation.xml']]),
  'ppt/presentation.xml':`<p:presentation ${names}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rIdMaster"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId1"/><p:sldId id="257" r:id="rId2"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
  'ppt/_rels/presentation.xml.rels':relationships([['rIdMaster','slideMaster','slideMasters/slideMaster1.xml'],['rId1','slide','slides/slide1.xml'],['rId2','slide','slides/slide2.xml']]),
  'ppt/slideMasters/slideMaster1.xml':`<p:sldMaster ${names}>${tree('')}<p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`,
  'ppt/slideMasters/_rels/slideMaster1.xml.rels':relationships([['rId1','slideLayout','../slideLayouts/slideLayout1.xml']]),
  'ppt/slideLayouts/slideLayout1.xml':`<p:sldLayout ${names} type="blank">${tree('')}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`,
  'ppt/slideLayouts/_rels/slideLayout1.xml.rels':relationships([['rId1','slideMaster','../slideMasters/slideMaster1.xml']])
 };
 for(let i=1;i<=2;i++){
  parts[`ppt/slides/slide${i}.xml`]=`<p:sld ${names}>${tree(shape(2,'',`<a:p>${runs('Slide '+i)}</a:p>`))}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  parts[`ppt/slides/_rels/slide${i}.xml.rels`]=relationships([['rId1','slideLayout','../slideLayouts/slideLayout1.xml'],['rId2','notesSlide',`../notesSlides/notesSlide${i}.xml`]]);
  parts[`ppt/notesSlides/notesSlide${i}.xml`]=`<p:notes ${names}>${tree(shape(2,'body',`<a:p>${runs('Check ')+runs(i)}<a:br/>${runs('Begin talk')}<a:br/><a:br/>${runs('Next cue')}</a:p><a:p>${runs('Second paragraph')}</a:p>`)+shape(3,'sldNum',`<a:p>${runs('Not speaker notes')}</a:p>`))}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
 }
 const type=n=>n==='ppt/presentation.xml'?'presentation.main':n.includes('slideMasters/')?'slideMaster':n.includes('slideLayouts/')?'slideLayout':n.includes('notesSlides/')?'notesSlide':'slide';
 parts['[Content_Types].xml']=`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${Object.keys(parts).filter(n=>n.endsWith('.xml')).map(n=>`<Override PartName="/${n}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.${type(n)}+xml"/>`).join('')}</Types>`;
 return zip(parts);
}
const bytes=readFileSync(process.env.APP_HTML||'dist/index.html');
const server=http.createServer((req,res)=>{if(req.url!=='/'){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(bytes)});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--allow-loopback-in-peer-connection','--enable-webrtc-hide-local-ips-with-mdns=0','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const errors=[],external=[];
  async function open(viewport){const c=await browser.newContext({locale:'en',viewport,permissions:['camera','microphone']});const page=await c.newPage();
   page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==origin)external.push(req.url())});
   await page.goto(origin);await page.locator('#helpButton').waitFor();await page.evaluate(async()=>{const s=await navigator.mediaDevices.getUserMedia({audio:true});s.getTracks().forEach(t=>t.stop())});return page
  }
  const host=await open({width:1360,height:900}),phone=await open({width:320,height:568});
  await host.locator('#fileInput').setInputFiles({name:'notes.pptx',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',buffer:syntheticPptx()});await host.locator('#slideSurface > *').waitFor();
  await host.locator('#connectPhoneButton').click();await host.waitForFunction(()=>document.querySelector('[data-host-offer-code]').value.length>100);
  const offer=await host.locator('[data-host-offer-code]').inputValue();await phone.locator('#joinButton').click();await phone.locator('[data-copy="manualOfferReceive"]').click();
  await phone.locator('[data-join-offer-input]').fill(offer);await phone.locator('[data-action="join-use-offer"]').click();await phone.locator('[data-action="join-create-answer"]').click();
  await phone.waitForFunction(()=>document.querySelector('[data-join-answer-code]').value.length>100);
  const answer=await phone.locator('[data-join-answer-code]').inputValue();await host.locator('[data-copy="manualAnswer"]').first().click();await host.locator('[data-host-answer-input]').fill(answer);await host.locator('[data-action="host-apply-answer"]').click();
  await host.locator('#pairDialog').waitFor({state:'hidden'});await phone.locator('#pairDialog').waitFor({state:'hidden'});
  await phone.locator('#remoteNotes summary').click();
  for(let i=1;i<=2;i++){
   if(i===2)await phone.locator('#remoteNext').click();
   const expected='Check '+i+'\nBegin talk\n\nNext cue\nSecond paragraph';
   const notes=phone.locator('#remoteNotesBody');
   await phone.waitForFunction(v=>document.getElementById('remoteNotesBody')?.textContent===v,expected,{timeout:15000});
   assert.ok(await notes.isVisible());assert.equal(await notes.evaluate(el=>getComputedStyle(el).whiteSpace),'pre-wrap');
   assert.equal(await host.locator('#slideNumber').inputValue(),String(i));
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('PASS actual PPTX soft breaks, multiple runs, blank lines, paragraph breaks and body-only notes over local WebRTC on two slides; no external requests or page errors.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

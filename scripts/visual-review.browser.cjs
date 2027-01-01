// Optional Playwright regression. Opens a generated four-page PDF through the real file picker.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {pathToFileURL} = require('node:url'), {chromium} = require('playwright');

function syntheticPdf() {
  const pages = [[960,540,0],[540,960,0],[540,960,90],[960,540,180]];
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 4 /Kids [3 0 R 5 0 R 7 0 R 9 0 R] >>'];
  for (const [w,h,rotation] of pages) {
    const stream = '0.1 0.35 0.28 rg 20 20 100 80 re f';
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Rotate ${rotation} /Resources << >> /Contents ${objects.length+2} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  let pdf = '%PDF-1.4\n', offsets = ['0000000000 65535 f \n'];
  objects.forEach((v,i)=>{offsets.push(String(pdf.length).padStart(10,'0')+' 00000 n \n');pdf+=(i+1)+' 0 obj\n'+v+'\nendobj\n';});
  const start = pdf.length;
  return Buffer.from(pdf+`xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
}
async function assertFit(page,ratio,label) {
  const handle = await page.waitForFunction(({ratio})=>{
    const canvas=document.querySelector('#slideSurface canvas'), stage=document.querySelector('#stageShell');
    if (!canvas) return false;
    const c=canvas.getBoundingClientRect(), s=stage.getBoundingClientRect(), width=stage.clientWidth, height=stage.clientHeight;
    const cssW=Math.min(width,height*ratio), cssH=cssW/ratio;
    if (Math.abs(c.width-cssW)>1||Math.abs(c.height-cssH)>1||
        Math.abs(c.left+c.width/2-s.left-s.width/2)>1||Math.abs(c.top+c.height/2-s.top-s.height/2)>1) return false;
    return {css:[c.width,c.height],stage:[width,height],raster:[canvas.width,canvas.height],overflow:document.documentElement.scrollWidth>innerWidth};
  },{ratio},{timeout:10000});
  const fit=await handle.jsonValue();
  assert.ok(!fit.overflow && fit.raster[0]*fit.raster[1]<=4194304 && Math.max(...fit.raster)<=3840, JSON.stringify(fit));
  console.log('PASS '+label+' '+JSON.stringify(fit));
}
(async()=>{
  const url=process.env.APP_URL||pathToFileURL(path.resolve(process.env.APP_HTML||'dist/index.html')).href;
  const out=path.resolve('test-results/visual-review');fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try {
    const p=await browser.newPage({viewport:{width:1920,height:1080},locale:'en',deviceScaleFactor:2}), errors=[], external=[];
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()) && r.url()!==url)external.push(r.url());});
    await p.goto(url);await p.locator('#fileInput').setInputFiles({name:'orientation.pdf',mimeType:'application/pdf',buffer:syntheticPdf()});
    await assertFit(p,16/9,'desktop');
    await p.locator('#fullscreenButton').click(); await p.waitForFunction(()=>!!document.fullscreenElement);
    await assertFit(p,16/9,'1920×1080 fullscreen');
    await p.screenshot({path:path.join(out,'pdf-fullscreen.png'),scale:'css'});
    for (const [i,ratio] of [[1,9/16],[2,16/9],[3,16/9]]) {
      await p.keyboard.press('ArrowRight');
      await p.waitForFunction(i=>document.querySelector('#thumbList [aria-current="true"]')?.dataset.index===String(i),i);
      await assertFit(p,ratio,'page '+(i+1));
    }
    await p.evaluate(()=>document.exitFullscreen());await p.setViewportSize({width:320,height:568});
    await p.locator('#languageButton').click();await assertFit(p,16/9,'320px Japanese');
    await p.screenshot({path:path.join(out,'pdf-320-ja.png'),scale:'css'});
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

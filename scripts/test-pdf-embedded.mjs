import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../src/index.template.html',import.meta.url),'utf8');
function section(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,'missing PDF loader: '+start);
  return html.slice(a,b);
}
const loader=section('function pdfEmbeddedKey(','function previewTimeout(')+
             section('async function loadPdf(','function pdfRenderMetrics(');

async function open(protocol,vendor){
  const events=[],resources=[];
  const pdf={
    GlobalWorkerOptions:{},
    getDocument(options){events.push('document');return {promise:Promise.resolve(options)}}
  };
  const c=vm.createContext({
    location:{protocol},navigator:{vendor},state:{generation:1},
    StandaloneAssets:{
      async importModule(id,key){
        assert.equal(id,'pdfjs-dist');
        await Promise.resolve();
        events.push('module:'+key);
        return key==='pdf'?pdf:{};
      },
      async blobUrlAsync(id,key){assert.equal(id,'pdfjs-dist');return 'blob:'+key},
      has(id,key){return id==='pdfjs-dist'&&['font-foxitsymbol.pfb','cmap-unijis-ucs2-h.bcmap'].includes(key)},
      async bytesAsync(id,key){resources.push(key);return new Uint8Array([1])}
    }
  });
  vm.runInContext(loader,c);
  const options=await c.loadPdf({arrayBuffer:async()=>new ArrayBuffer(1)},1);
  return {events,options,resources,workerSrc:pdf.GlobalWorkerOptions.workerSrc};
}

test('local WebKit preloads the embedded PDF worker before opening a document',async()=>{
  const {events}=await open('file:','Apple Computer, Inc.');
  assert.deepEqual(events,['module:pdf','module:worker','document']);
});
test('hosted WebKit and local Chromium/Firefox keep the regular PDF worker path',async()=>{
  for(const [protocol,vendor] of [['https:','Apple Computer, Inc.'],['http:','Apple Computer, Inc.'],['file:','Google Inc.'],['file:','']]){
    const {events,workerSrc}=await open(protocol,vendor);
    assert.deepEqual(events,['module:pdf','document']);
    assert.equal(workerSrc,'blob:worker');
  }
});
test('PDF fonts and CMaps resolve from embedded bytes without a CSS font URL',async()=>{
  const {options,resources}=await open('file:','Google Inc.');
  assert.equal(options.useWorkerFetch,false);
  assert.equal(options.useWasm,false);
  assert.equal(options.useSystemFonts,true);
  assert.ok(!options.standardFontDataUrl,'a fake font URL produces blocked @font-face requests');
  const factory=new options.BinaryDataFactory(options);
  await factory.fetch({kind:'standardFontDataUrl',filename:'FoxitSymbol.pfb'});
  await factory.fetch({kind:'cMapUrl',filename:'UniJIS-UCS2-H.bcmap'});
  assert.deepEqual(resources,['font-foxitsymbol.pfb','cmap-unijis-ucs2-h.bcmap']);
  await assert.rejects(factory.fetch({kind:'standardFontDataUrl',filename:'missing.ttf'}),/Embedded PDF.js asset missing/);
});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Duplex} from 'node:stream';
import test from 'node:test';
import vm from 'node:vm';
import {createInflateRaw, deflateRawSync} from 'node:zlib';

const source=readFileSync('src/index.template.html','utf8');
const code=source.slice(source.indexOf('class ZipPackage'),source.indexOf('function colorFromNode'));
const loaders=source.slice(source.indexOf('async function loadPptx(file,'),source.indexOf('function pdfEmbeddedKey'));
// Older Node versions expose deflate but lack the browser's deflate-raw format.
let inflate=DecompressionStream;
try { new DecompressionStream('deflate-raw'); } catch {
  inflate=class { constructor(){return Duplex.toWeb(createInflateRaw())} };
}
const context=vm.createContext({ReadableStream,TextDecoder,DecompressionStream:inflate});
const ZipPackage=vm.runInContext(code+'\nZipPackage',context);
const limits={maxEntries:1,maxEntryUncompressedBytes:5,maxTotalUncompressedBytes:10};

// Tiny single-part ZIP containing "hello". Length fields can be varied without
// allocating large inputs or running a presentation renderer.
function archive({method=8,size=5,compressedSize}={}){
  const name=Buffer.from('part.xml'),raw=Buffer.from('hello');
  const data=method===8?deflateRawSync(raw):raw;
  const local=Buffer.alloc(30),directory=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(20,4);
  local.writeUInt16LE(method,8);
  local.writeUInt32LE(0x3610a686,14);
  local.writeUInt32LE(compressedSize??data.length,18);
  local.writeUInt32LE(size,22);
  local.writeUInt16LE(name.length,26);
  directory.writeUInt32LE(0x02014b50);
  local.copy(directory,6,4,30);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1,8);
  end.writeUInt16LE(1,10);
  end.writeUInt32LE(directory.length+name.length,12);
  end.writeUInt32LE(local.length+name.length+data.length,16);
  return Uint8Array.from(Buffer.concat([local,name,data,directory,name,end])).buffer;
}

for(const method of [0,8]){
  test('stored and deflated reads count repeated parts against the shared budget, method '+method,async()=>{
    const zip=new ZipPackage(archive({method}),limits);
    assert.equal(await zip.text('part.xml'),'hello');
    assert.equal(await zip.text('part.xml'),'hello');
    await assert.rejects(zip.text('part.xml'),/limit/i);
  });
  test('reject over- and under-reported part lengths, method '+method,async()=>{
    for(const size of [4,6]){
      const zip=new ZipPackage(archive({method,size}));
      await assert.rejects(zip.text('part.xml'),/size/i);
    }
  });
}
test('reject the directory count and oversized parts before expansion',async()=>{
  assert.throws(()=>new ZipPackage(archive(),{...limits,maxEntries:0}),/limit/i);
  const zip=new ZipPackage(archive(),{...limits,maxEntryUncompressedBytes:4});
  await assert.rejects(zip.text('part.xml'),/limit/i);
});
test('reject a part that would extend into the central directory',async()=>{
  const zip=new ZipPackage(archive({method:0,compressedSize:6,size:6}));
  await assert.rejects(zip.text('part.xml'),/entry|bounds|range/i);
});
test('an unreadable optional directory leaves the deck usable with a file-wide warning',async()=>{
  const deck={slides:[0],engine:'hifi',compat:[]};
  const c=vm.createContext({state:{generation:1},loadPptxHiFi:async()=>deck});
  vm.runInContext(code+'\n'+loaders,c);
  const result=await c.loadPptx({arrayBuffer:async()=>new ArrayBuffer(0)},1);
  assert.equal(result,deck);
  assert.deepEqual(Array.from(result.notes),['']);
  assert.equal(result.compat.length,1);
  assert.equal(result.compat[0].slide,undefined);
});
test('stop reading immediately on an oversized output chunk',async()=>{
  let cancelled=false;
  const c=vm.createContext({ReadableStream,TextDecoder,DecompressionStream:class {
    constructor(){
      return {
        writable:new WritableStream(),
        readable:new ReadableStream({
          start(controller){controller.enqueue(new Uint8Array(6))},
          pull(controller){controller.close()},
          cancel(){cancelled=true}
        },{highWaterMark:0})
      };
    }
  }});
  const Zip=vm.runInContext(code+'\nZipPackage',c);
  await assert.rejects(new Zip(archive()).text('part.xml'),/size/i);
  assert.ok(cancelled);
});

test('initializing a preview fallback does not repeat the optional metadata pass',async()=>{
  const state={kind:'pptx',generation:1,file:{arrayBuffer:async()=>new ArrayBuffer(0)}};
  const c=vm.createContext({
    state,StandaloneAssets:{bytesAsync:async()=>new Uint8Array()},
    ensurePptxSvgLib:async()=>({PptxRenderer:class {
      async init(){}
      async loadPptx(){return {slideCount:1}}
    }}),
    previewTimeout:p=>p
  });
  const fallback=source.slice(source.indexOf('class PptxSvgDeck'),source.indexOf('async function loadPptx(file,'));
  const preview=source.slice(source.indexOf('async function ensurePptxPreviewDeck'),source.indexOf('function svgIntrinsicSize'));
  vm.runInContext(fallback+'\n'+preview,c);
  const deck=await c.ensurePptxPreviewDeck();
  assert.equal(deck.slides.length,1);
  assert.equal(deck.compat.length,0);
  assert.equal(deck.notes,undefined);
});

test('a damaged note leaves later slide warnings and speaker notes available',async()=>{
  const deck={slides:[0,1],compat:[]};
  const paths=new Map([['a',{target:'first'}],['b',{target:'second'}]]);
  const c=vm.createContext({
    state:{generation:1},ZipPackage:class {async text(path){return path}},
    xml:path=>({documentElement:{getAttribute:()=>path==='second'?'0':null}}),
    localOne:(_,name)=>name==='sldIdLst'?['a','b']:null,
    readRelationships:async()=>paths,relId:id=>id,directChildrenByLocal:ids=>ids,
    async extractPptxSpeakerNotes(_,path){
      if(path==='first')throw new Error('Unreadable notes');
      return 'Second slide notes';
    }
  });
  vm.runInContext(code.slice(code.indexOf('function analyzePptxCompatibility')),c);
  await c.readPptxMetadata(null,deck,1);
  assert.deepEqual(Array.from(deck.notes),['','Second slide notes']);
  assert.ok(deck.compat.some(w=>w.type==='compatHidden'&&w.slide===1));
  assert.equal(deck.compat.filter(w=>w.type==='compatIncomplete').length,1);
});

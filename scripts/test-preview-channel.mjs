import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source=readFileSync('src/index.template.html','utf8');
const transport=source.slice(source.indexOf('function previewTransportChannel'),source.indexOf('function cacheRemotePreview'))
  +source.slice(source.indexOf('function handlePreviewMessage'),source.indexOf('function handlePointerMessage'));
const request=JSON.stringify({type:'preview-request',v:4,revision:2,requestId:'one',indexes:[0],notesIndex:0});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function channel(label){
  return {label,readyState:'open',bufferedAmount:0,sent:[],send(raw){this.sent.push(JSON.parse(raw))}};
}
function setup(){
  const control=channel('presentation-control'),preview=channel('presentation-preview');
  const state={
    phase:'ready',kind:'pptx',total:1,deckRevision:2,notes:['Speaker note'],
    channels:{control,preview},transport:{},preview:{hostToken:1},
    remote:{deckRevision:2},remoteUi:{presenterView:true,previewStatus:new Map()}
  };
  const c=vm.createContext({
    state,PROTOCOL_VERSION:4,PREVIEW_CHUNK_BYTES:8192,PREVIEW_CACHE_LIMIT:4,
    generatePresenterPreview:async()=>({blob:new Blob(['image']),mime:'image/png',width:1,height:1}),
    bytesToBase64:bytes=>Buffer.from(bytes).toString('base64'),renderRemotePresenterView(){}
  });
  vm.runInContext(transport,c);
  return {c,control,preview,state};
}

test('only requests from the active preview channel start a transfer',async()=>{
  const {c,control,preview,state}=setup();
  c.handleControlMessage('host',request,control);
  await flush();
  assert.deepEqual(control.sent,[]);
  assert.deepEqual(preview.sent,[]);
  state.channels.preview=null;
  c.handleControlMessage('host',request,control);
  c.handlePreviewMessage('host',request,preview);
  await flush();
  assert.deepEqual(control.sent,[]);
  assert.deepEqual(preview.sent,[]);
});
test('current preview channel carries progress, speaker notes and complete image data',async()=>{
  const {c,control,preview}=setup();
  c.handlePreviewMessage('host',request,preview);
  await flush();
  assert.deepEqual(control.sent,[]);
  assert.deepEqual(preview.sent.map(m=>m.type),['preview-status','preview-notes','preview-meta','preview-chunk']);
  assert.equal(preview.sent[1].text,'Speaker note');
  assert.equal(Buffer.from(preview.sent[3].data,'base64').toString(),'image');
});
test('a parsed deck remains unavailable for preview requests until the first render completes',async()=>{
  const {c,control,preview,state}=setup();
  state.deckOpening=true;
  c.handlePreviewMessage('host',request,preview);
  await flush();
  assert.deepEqual(control.sent,[]);
  assert.deepEqual(preview.sent.map(m=>[m.type,m.stage]),[['preview-status','requesting']]);
  state.deckOpening=false;preview.sent.length=0;
  c.handlePreviewMessage('host',request,preview);
  await flush();
  assert.deepEqual(preview.sent.map(m=>m.type),['preview-status','preview-notes','preview-meta','preview-chunk']);
});
test('a channel replacement during rendering never reroutes an earlier reply',async()=>{
  const {c,control,preview,state}=setup();
  const replacement=channel('presentation-preview');
  c.handlePreviewMessage('host',request,preview);
  assert.equal(preview.sent.length,2);
  preview.readyState='closed';
  state.channels.preview=replacement;
  await flush();
  assert.deepEqual(replacement.sent,[]);
  assert.deepEqual(control.sent,[]);
});
test('join side still understands legacy incoming preview status on control',()=>{
  const {c,control,state}=setup();
  c.handleControlMessage('join',JSON.stringify({type:'preview-status',v:4,revision:2,index:0,stage:'generating'}),control);
  assert.equal(state.remoteUi.previewStatus.get(0),'generating');
  assert.deepEqual(control.sent,[]);
});

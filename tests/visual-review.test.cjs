'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const html = fs.readFileSync('src/index.template.html', 'utf8');
function source(name, next) {
  const start = html.indexOf('function ' + name + '('), end = html.indexOf(next, start);
  assert.ok(start >= 0 && end > start);
  return html.slice(start, end);
}
const metrics = source('pdfRenderMetrics', 'async function renderPdfCanvas');
function measure(doc, stage, devicePixelRatio, thumb = false) {
  const [w, h] = doc;
  const context = {
    page: {getViewport: ({scale}) => ({width: w * scale, height: h * scale})},
    $: () => ({clientWidth: stage[0], clientHeight: stage[1]}),
    window: {devicePixelRatio}, thumb
  };
  return vm.runInNewContext(metrics + '\npdfRenderMetrics(page,thumb)', context);
}
test('PDF projection contains and centers the whole oriented page, without a minimum width', () => {
  for (const [doc, area] of [
    [[960,540], [1920,1080]], [[960,540], [294,250]], [[540,960], [1920,1080]],
    [[100000,1], [320,250]], [[1,100000], [320,250]]
  ]) {
    const {cssW,cssH} = measure(doc, area, 1);
    assert.ok(Math.abs(cssW/doc[0] - cssH/doc[1]) < 1e-10);
    assert.ok(cssW <= area[0]+1e-5 && cssH <= area[1]+1e-5);
    assert.ok(Math.abs(cssW - area[0]) < 1e-5 || Math.abs(cssH - area[1]) < 1e-5);
  }
});
test('4K/high-DPR stage stays full size without an unbounded PDF raster; thumbnails stay small', () => {
  for (const [doc, area] of [[[960,540],[7680,4320]], [[960,540],[3840,2160]], [[1,500],[4320,7680]]]) {
    const {cssW,cssH,viewport} = measure(doc, area, 4);
    assert.ok(Math.abs(cssW-area[0]) < 1e-5 || Math.abs(cssH-area[1]) < 1e-5);
    assert.ok(viewport.width * viewport.height <= 4194304+1e-5);
    assert.ok(Math.max(viewport.width,viewport.height) <= 3840+1e-5);
  }
  const {cssW,cssH,viewport} = measure([960,540],[3840,2160],4,true);
  assert.ok(cssW<=132 && cssH<=74 && viewport.width===cssW && viewport.height===cssH);
});
test('PowerPoint notes keep soft breaks, repeated breaks, paragraph breaks and styled runs in order', () => {
  const src = source('textFromNotesBody', 'async function extractPptxSpeakerNotes');
  const nodes = s => s.map(v => typeof v==='string' ? {localName:'t',textContent:v} : {localName:'br'});
  const paragraphs = [['Talk',' now',null,'Pause',null,null,'Resume'],[],['Slide ', '2']].map(tokens => ({
    getElementsByTagNameNS: () => nodes(tokens)
  }));
  assert.equal(vm.runInNewContext(src+'\ntextFromNotesBody({})', {localAll:()=>paragraphs}),
    'Talk now\nPause\n\nResume\n\nSlide 2');
});

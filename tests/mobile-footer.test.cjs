const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/index.template.html'),'utf8');
test('the informational footer has its own 820px breakpoint',()=>{
  const css=source.slice(0,source.indexOf('</head>')).replace(/\s+/g,'');
  assert.match(source,/<footer\b[^>]*\bdata-bk-footer\b/);
  assert.match(css,/@media\(max-width:820px\)\{\[data-bk-footer\]\{display:none\b/);
});

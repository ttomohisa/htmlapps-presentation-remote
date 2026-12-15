const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/index.template.html'),'utf8');
test('main informational footer hides in existing smartphone layouts',()=>{
  const css=source.slice(0,source.indexOf('</style>')).replace(/\s+/g,'');
  const phone='@media(max-width:720px),(max-height:560px)and(orientation:landscape)and(max-width:1000px){';
  assert.ok(css.includes(phone+'body>footer{display:none;}'),'hide the main footer in portrait and short landscape layouts');
});

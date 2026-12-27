import fs from 'node:fs';
import path from 'node:path';

const root=process.cwd();
const must=(cond,label)=>{if(!cond)throw new Error(`Repository cleanup regression failed: ${label}`)};
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const source=read('src/index.template.html');
const built=read('presentation-remote.html');
const app=JSON.parse(read('app.config.json'));

must(app.name==='Presentation Remote','neutral English product name');
must(app.nameJa==='プレゼンテーションリモート','neutral Japanese product name');
must(source.includes("function refreshLoadedDocumentText()"),'loaded-document text refresh helper exists');
must(source.includes("refreshLoadedDocumentText();renderRemotePresenterView()"),'language switch refreshes loaded-document labels');
must(source.includes("function installMapCompatibility()"),'PDF.js Map compatibility shim exists');
must(source.includes("Map.prototype.getOrInsertComputed"),'Map.getOrInsertComputed shim is installed');
must(source.includes("installMapCompatibility();\n if(state.pdfLib)return state.pdfLib;"),'PDF.js installs compatibility before module use');
must(built.includes("function installMapCompatibility()"),'generated readable HTML carries PDF compatibility shim');
must(built.includes("function refreshLoadedDocumentText()"),'generated readable HTML carries language refresh fix');

// The checked-in standalone file is an entry point too. A successful dist build
// must not mask stale source, version, or license text in that copy.
const embedded={};
const template=built.replace(/^  const (APP_CONFIG|BUILD_MANIFEST|assetBundle) = (.+);$/gm,(_,key,json)=>{
  if(key!=='assetBundle')embedded[key]=JSON.parse(json);
  return `  const ${key} = __${key==='assetBundle'?'EMBEDDED_ASSET_BUNDLE':key}_JSON__;`;
});
// Expand the About markers too. The checked-in file may have been built
// before its commit, so use the revision and build time recorded in that file.
const info=JSON.parse(read('src/app-info.json'));
const encode=value=>value.replace(/["&'<>]|[\u00a0-\u00ff]|[\u{10000}-\u{10ffff}]/gu,c=>
  ({'"':'&quot;',"'":'&#39;','&':'&amp;','<':'&lt;','>':'&gt;'})[c]||'&#'+c.codePointAt(0)+';');
const normalized=text=>text.trim().replace(/\r\n/g,'\n');
const revision=template.match(/data-revision="([0-9a-f]{40}|)"/)?.[1];
must(revision!==undefined,'standalone has a valid source revision field');
const repo='https://github.com/'+app.repository.owner+'/'+app.repository.name;
const url=revision?repo+'/tree/'+revision:repo;
const link='<a data-bk-source href="'+url+'" rel="noopener noreferrer" target="_blank">'+url+'</a>';
const notices=[];
if(info.includeNotices)notices.push('<pre>'+encode(normalized(read('THIRD_PARTY_NOTICES.md').replace(/<!--\s*TEMPLATE:BEGIN\s*-->[\s\S]*?<!--\s*TEMPLATE:END\s*-->/g,'')))+'</pre>');
for(const entry of info.bundled){
  must(/^licenses\/[A-Za-z0-9_./-]+$/.test(entry.file)&&!entry.file.includes('..'),'bundled notice path');
  notices.push('<details><summary>'+encode(entry.name)+'</summary><pre>'+encode(normalized(read(entry.file)))+'</pre></details>');
}
const fields={
  ORIGINAL:encode(normalized(read('LICENSE'))), NAME:encode(app.name), VERSION:app.version,
  TIME:new Date(embedded.BUILD_MANIFEST.generatedAtUtc).toISOString().slice(0,16).replace('T',' ')+' UTC',
  REV:revision, VARIANT:'', CREDIT:encode(info.copyright), SOURCELINK:link, NOTICES:notices.join('\n')
};
const expanded=source.replace(/<!--BK:([A-Z]+)-->/g,(_,key)=>{
  must(Object.hasOwn(fields,key),'unknown About field '+key);
  return fields[key];
});
must(template.replace(/\r\n/g,'\n')===expanded.replace(/\r\n/g,'\n'),'regenerate presentation-remote.html from the current template');
must(embedded.APP_CONFIG.version===app.version&&embedded.BUILD_MANIFEST.app.version===app.version,'standalone version matches app.config.json');
must(embedded.BUILD_MANIFEST.app.licenseText.trim()===read('LICENSE').trim(),'standalone includes the app license');
for(const notice of ['Kazuhiko Arase','Apache License','t-ujiie-g','Adobe Systems','PDFium Authors','LIBERATION FONT SOFTWARE']){
  must(embedded.BUILD_MANIFEST.thirdPartyNotices.includes(notice),'standalone includes license notice: '+notice);
}

for(const img of ['assets/screenshot.png','assets/screenshot-en.png','assets/screenshot-mobile.png','assets/screenshot-mobile-en.png'])must(fs.statSync(path.join(root,img)).size>20_000,`${img} refreshed`);

console.log('Repository branding / PDF compatibility / language refresh checks passed.');

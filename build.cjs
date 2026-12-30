'use strict';
const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const read=p=>readFileSync(join(__dirname,p),'utf8').replace(/\r\n?/g,'\n');
function insert(source,token,data) {
  if (source.split(token).length!==2) throw Error('Check placeholder '+token);
  return source.replace(token,()=>data);
}
const demos={en:read('examples/labs.md'),zh:read('examples/labs-zh.md')};
const js=insert(insert(read('src/route.js'),'__WINDOW_CONTROLS__',read('src/windows.js')),
  '__DEMO_TEXT__',JSON.stringify(demos).replace(/</g,'\\u003c'));
const route=insert(read('src/route.html'),'<!-- WINDOWS -->',read('src/windows.html'));
const core=read('src/core.cjs')+read('src/routes.cjs')+read('src/segments.cjs');
if (/<\/script/i.test(core+js)) throw Error('Invalid script boundary');
let page=read('src/page.html');
for (const [key,data] of Object.entries({CORE:core,STYLE:read('src/route.css')+read('src/windows.css'),ROUTE:route,ROUTE_UI:js})) {
  page=insert(page,'<!-- '+key+' -->',data);
}
const hashes=[...page.matchAll(/<script>([\s\S]+?)<\/script>/g)].map(match=>
  "'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'");
if (hashes.length!==2) throw Error('Expected two scripts');
page=insert(page,'__POLICY__',hashes.join(' '));
const style=page.split('<style>')[1].split('</style>')[0];
page=insert(page,'__STYLE_POLICY__',"'sha256-"+createHash('sha256').update(style).digest('base64')+"'");
if (process.argv.includes('--check')) {
  if (page!==read('index.html')) throw Error('Run node build.cjs to refresh index.html.');
} else writeFileSync(join(__dirname,'index.html'),page);

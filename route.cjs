#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {basename}=require('node:path');
const {parseNotebook,importedNote,canonical}=require('./src/core.cjs');
const {plan,checklist}=require('./src/routes.cjs');

const help=[
  'node route.cjs FILE.md [OTHER.md ...] --goal TITLE [--goal TITLE ...]',
  '  [--known TITLE] [--avoid TITLE] [--budget MINUTES] [--markdown]',
  'Default JSON uses zero-based topic IDs in document order.',
  'Markdown includes titles. Use literal heading titles for options.',
  'Exit 0 fits, 1 blocked or over budget, 2 input or search limit.'
].join('\n');

function run(args) {
  if (args.length===1 && args[0]==='--help') {console.log(help); return 0;}
  const files=[], byName={goals:[],known:[],avoid:[]};
  const multi=new Map([['--goal','goals'],['--known','known'],['--avoid','avoid']]);
  let budget=null,markdown=false;
  for (let i=0;i<args.length;i++) {
    const flag=args[i];
    if (!flag.startsWith('-')) files.push(flag);
    else if (multi.has(flag)&&args[i+1]) byName[multi.get(flag)].push(args[++i]);
    else if (flag==='--budget'&&budget===null&&/^(?:0|[1-9]\d{0,7})$/.test(args[i+1])) budget=Number(args[++i]);
    else if (flag==='--markdown'&&!markdown) markdown=true;
    else throw Error();
  }
  if (!files.length || files.length>256 || !byName.goals.length) throw Error();
  let bytes=0;
  const source=files.map(file=>{
    const stat=fs.statSync(file);
    if (!stat.isFile() || (bytes+=stat.size)>2000000) throw Error();
    const data=new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file));
    if(data.includes('\0')) throw Error();
    return importedNote(basename(file),data);
  }).join('\n\n');
  if (source.length>1000000) throw Error();
  const model=parseNotebook(source);
  const options={budget};
  for (const [key,names] of Object.entries(byName)) {
    options[key]=names.map(name=>{
      const match=model.byTitle.get(canonical(name));
      if (match?.length!==1) throw Error();
      return match[0];
    });
  }
  const result=plan(model,options);
  if (result.status!=='ok') {
    // A blocked certificate can contain unresolved note names.
    const safe=JSON.stringify(result,(key,value)=>key==='target'?undefined:value,null,2);
    if (markdown) console.error(safe);
    else console.log(safe);
    return result.status==='blocked'?1:2;
  }
  if (markdown) process.stdout.write(checklist(model,result));
  else console.log(JSON.stringify(result,null,2));
  return result.slack!==null && result.slack<0 ? 1 : 0;
}
try {process.exitCode=run(process.argv.slice(2));}
catch {
  console.error('Check UTF-8 files, unique titles and options. See node route.cjs --help.');
  process.exitCode=2;
}

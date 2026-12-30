#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {basename}=require('node:path');
const {parseNotebook,importedNote,canonical}=require('./src/core.cjs');
const {plan,checklist}=require('./src/routes.cjs');

const segments=require('./src/segments.cjs');
const help=[
  'node route.cjs FILE.md [OTHER.md ...] --goal TITLE [--goal TITLE ...]',
  '  [--known TITLE] [--avoid TITLE] [--budget MINUTES] [--markdown]',
  '  [--windows 14,13,16,10 [--move MAX_MINUTES] [--by GOAL WINDOW] [--lock WINDOW]]',
  'Windows are in order. Topics stay whole. --by uses 1-based window numbers.',
  'Repeat --lock to protect a window from any changes to its length.',
  'Set --move to allow shifting unused minutes between windows, without adding time.',
  'Default JSON uses zero-based topic IDs in document order.',
  'Markdown includes titles. Use literal heading titles for options.',
  'Exit 0 fits, 1 blocked or needs extra minutes, 2 invalid input or search limit.'
].join('\n');

function run(args) {
  if (args.length===1 && args[0]==='--help') {console.log(help); return 0;}
  const files=[], byName={goals:[],known:[],avoid:[]};
  const multi=new Map([['--goal','goals'],['--known','known'],['--avoid','avoid']]);
  let budget=null,markdown=false,windows=null,move=null;
  const due=[],locked=[];
  for (let i=0;i<args.length;i++) {
    const flag=args[i];
    if (!flag.startsWith('-')) files.push(flag);
    else if (multi.has(flag)&&args[i+1]) byName[multi.get(flag)].push(args[++i]);
    else if (flag==='--budget'&&budget===null&&/^(?:0|[1-9]\d{0,7})$/.test(args[i+1])) budget=Number(args[++i]);
    else if (flag==='--windows'&&windows===null&&/^(?:0|[1-9]\d{0,3})(?:,(?:0|[1-9]\d{0,3})){0,15}$/.test(args[i+1]))
      windows=args[++i].split(',').map(Number);
    else if (flag==='--move'&&move===null&&/^(?:0|[1-9]\d{0,4})$/.test(args[i+1]))move=Number(args[++i]);
    else if (flag==='--lock'&&/^[1-9]\d?$/.test(args[i+1]))locked.push(Number(args[++i]));
    else if (flag==='--by'&&args[i+1]&&/^[1-9]\d?$/.test(args[i+2]))due.push([args[++i],Number(args[++i])]);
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
  if (!windows && (move!==null||due.length||locked.length)) throw Error();
  if (windows) {
    options.windows=windows;
    options.locked=locked;
    options.move=move??0;
    options.due=due.map(([name,end])=>{
      const match=model.byTitle.get(canonical(name));
      if(match?.length!==1)throw Error();
      return [match[0],end];
    });
  }
  const result=windows?segments.plan(model,options):plan(model,options);
  if (result.status!=='ok') {
    // A blocked certificate can contain unresolved note names.
    const safe=JSON.stringify(result,(key,value)=>key==='target'?undefined:value,null,2);
    if (markdown) console.error(safe);
    else console.log(safe);
    return result.status==='blocked'?1:2;
  }
  if (windows) {
    if (markdown) process.stdout.write(segments.checklist(model,result));
    else console.log(JSON.stringify(result,null,2));
    return result.fits?0:1;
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

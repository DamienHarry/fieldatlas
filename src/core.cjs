"use strict";
function canonical(s) { return s.trim().normalize('NFKC').toLowerCase().replace(/\s+/g, ' '); }
// Boundaries are visible in the editor so rebuilding or copying a notebook keeps its file scopes.
const filePrefix = '<!-- fieldatlas:file ';
function fileMarker(name) {
  return filePrefix+JSON.stringify(name).replace(/[<>&-]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+' -->';
}
function splitDocuments(text) {
  const documents = [{file:null,lines:[]}];
  for (const line of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)) {
    if (line.startsWith(filePrefix) && line.endsWith(' -->')) {
      try {
        const name = JSON.parse(line.slice(filePrefix.length,-4));
        if (typeof name==='string' && name && line===fileMarker(name)) {
          documents.push({file:name,lines:[]});continue;
        }
      } catch { /* Other comments remain ordinary note text. */ }
    }
    const current=documents.at(-1);
    const original = current.file===null ? line : line.replace(/^@(?=@*<!-- fieldatlas:file )/,'');
    current.lines.push(original);
  }
  return documents;
}
function documentMetaEnd(lines) {
  const first=lines.findIndex(line=>line.trim());
  if (first<0 || !/^---[ \t]*$/.test(lines[first])) return 0;
  for (let i=first+1;i<lines.length;i++) {
    if (/^ {0,3}#[ \t]+\S/.test(lines[i])) return 0;
    if (/^(?:---|\.\.\.)[ \t]*$/.test(lines[i])) return i+1;
  }
  return 0;
}
// Pair matching runs of backticks in one pass over each line. Unmatched runs
// remain visible, and text on opposite sides of code never becomes a link.
function withoutInlineCode(line) {
  const spans=[],last=new Map();
  for (const m of line.matchAll(/\x60+/g)) {
    const size=m[0].length;
    if(last.has(size))spans[last.get(size)].close=spans.length;
    last.set(size,spans.length);
    spans.push({start:m.index,end:m.index+size,close:-1});
  }
  if(!spans.length)return line;
  const pieces=[];
  let next=0;
  for(let i=0;i<spans.length;i++){
    const span=spans[i];
    if(span.close<0)continue;
    pieces.push(line.slice(next,span.start),'[]');
    next=spans[span.close].end;
    i=span.close;
  }
  pieces.push(line.slice(next));
  return pieces.join('');
}
function parseNotebook(text) {
  const notes = [], warnings = [], ruleErrors = [], byAlias = new Map();
  for (const document of splitDocuments(text)) {
    const {file,lines}=document;
    const alias=file?.replace(/\.(?:md|markdown|txt)$/i,'').replace(/[\r\n]/g,' ').trim();
    let fence=null,note=null;
    const preface=[],loose=[];
    const firstNote=notes.length, start=file===null ? 0 : documentMetaEnd(lines);
    function addNote(title, content=[]) {
      const n={id:notes.length,title,lines:content,links:[],groups:[],minutes:10,estimated:false};
      notes.push(n);
      return n;
    }
    for (let i=start;i<lines.length;i++) {
      const line=lines[i];
      const marker=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (marker) {
        if (!fence) fence=marker[1];
        else if (marker[1][0]===fence[0] && marker[1].length>=fence.length && !marker[2].trim()) fence=null;
        (note ? note.lines : preface).push(line);
        continue;
      }
      const head=!fence && line.match(/^ {0,3}#[ \t]+(.+)$/);
      if (head) {
        const title=head[1].replace(/\s+#+\s*$/,'').trim();
        if (title) {note=addNote(title);continue;}
      }
      (note ? note.lines : preface).push(line);
      if (!fence && !/^(?: {4}|\t)/.test(line)) loose.push({note,line,lineNumber:i+1});
    }
    if (fence) warnings.push('Unclosed code fence in '+(file ?? 'the pasted draft')+'. Only this section’s tail is treated as code.');
    const noHeading=notes.length===firstNote;
    if (noHeading && (file!==null || preface.some(line=>line.trim()))) addNote(alias || (file===null ? 'Untitled' : 'Imported note'),preface);
    if (file!==null && alias && notes.length===firstNote+1) {
      const key=canonical(alias);
      if (!byAlias.has(key)) byAlias.set(key,[]);
      byAlias.get(key).push(firstNote);
    }
    for (const entry of loose) {
      const source=entry.note || (noHeading ? notes[firstNote] : null);
      const {line,lineNumber}=entry;
      const rule = line.match(/^ {0,3}@(minutes|oneof|needs)\b/i);
      const problem = kind => ruleErrors.push({id:source?.id ?? null,line:lineNumber,kind});
      if (!source) {
        if (rule) problem('before');
        continue;
      }
      if (rule && !/^ {0,3}@(minutes|oneof|needs)(?:[ \t]|$)/.test(line)) {
        problem('directive');
        continue;
      }
      if (rule?.[1] === 'minutes') {
        const value = line.match(/^ {0,3}@minutes[ \t]+([1-9][0-9]{0,3})[ \t]*$/);
        if (!value || +value[1]>1440 || source.estimated) problem('minutes');
        else {source.minutes=+value[1];source.estimated=true;}
        continue;
      }
      if (rule?.[1] === 'oneof') {
        const raw = line.slice(rule[0].length);
        const options = [];
        let end = 0;
        for (const link of raw.matchAll(/\[\[([^\[\]\n]+)\]\]/g)) {
          const name=link[1].split('|')[0].split('#')[0].trim();
          if (!name || !/^[ \t]+$/.test(raw.slice(end,link.index))) break;
          end=link.index+link[0].length;
          options.push(name);
        }
        if (options.length<2 || raw.slice(end).trim() || withoutInlineCode(line)!==line) {
          problem('oneof');
        } else {
          source.groups.push({line:lineNumber,options});
          for (const target of options) source.links.push({target,prerequisite:false});
        }
        continue;
      }
      const needs=line.match(/^ {0,3}@needs[ \t]+(\S.*)$/);
      if (rule?.[1]==='needs' && !needs) problem('needs');
      if(needs&&!needs[1].startsWith('[[')){
        source.links.push({target:needs[1].trim(),prerequisite:true});
        continue;
      }
      const prerequisite=Boolean(needs)||/^\s*(?:[-*+]\s+)?(?:prerequisites|先修(?:知识|知識)?)\s*[:：]/i.test(line);
      const content=withoutInlineCode(line);
      const before = source.links.length;
      for (const match of content.matchAll(/(?<![\\!])\[\[([^\[\]\n]+)\]\]/g)) {
        const target=match[1].split('|')[0].split('#')[0].trim();
        if (target) source.links.push({target,prerequisite});
        else if (prerequisite) problem('needs');
      }
      if (prerequisite && (before===source.links.length ||
          /(?:\[\[|\]\])/.test(content.replace(/\[\[[^\[\]\n]+\]\]/g,'')))) problem('needs');
    }
  }
  const byTitle = new Map();
  for (const n of notes) {
    n.body = n.lines.join('\n').trim();
    delete n.lines;
    const key = canonical(n.title);
    if (!byTitle.has(key)) byTitle.set(key,[]);
    byTitle.get(key).push(n.id);
  }
  const issues = [];
  function resolve(target) {
    const name = canonical(target), stem = name.replace(/\.md$/,'');
    const ids = byTitle.get(name) || byTitle.get(stem) || byAlias.get(name) || byAlias.get(stem) || [];
    const issue = ids.length === 1 ? null : ids.length ? 'Ambiguous' : 'Missing';
    return {target,to: issue ? null : ids[0],issue};
  }
  for (const n of notes) {
    n.groups=n.groups.map(({line,options})=>{
      const choices=options.map(resolve);
      if(new Set(choices.map(c=>c.to??canonical(c.target))).size<2) {
        ruleErrors.push({id:n.id,line,kind:'oneof'});
      }
      return choices;
    });
    const dedupe = new Map();
    for (const link of n.links) {
      const {to,issue}=resolve(link.target);
      const key = to===null ? canonical(link.target) : to;
      const prior = dedupe.get(key);
      if (prior) prior.prerequisite ||= link.prerequisite;
      else dedupe.set(key,{...link,to,issue});
    }
    n.links = [...dedupe.values()];
    for (const result of n.links) if (result.issue) issues.push({from:n.id,...result});
  }
  return {notes,issues,byTitle,warnings,ruleErrors};
}
function neighborhood(model, id) {
  const note = model.notes[id];
  return {
    before:note.links.filter(link => link.prerequisite),
    related:note.links.filter(link => !link.prerequisite),
    incoming:model.notes.filter(n => n.id !== id && n.links.some(link=>link.to===id))
  };
}
function studyOrder(model, id, witness=null) {
  // Iterative depth-first postorder avoids overflowing the stack on large notebooks.
  const order = [], gaps = [], state = new Map([[id,1]]), stack = [{id,index:0}];
  let cycle = false;
  while (stack.length) {
    const top = stack[stack.length-1];
    const links = model.notes[top.id].links;
    if (top.index >= links.length) {
      state.set(top.id,2); stack.pop();
      if (top.id !== id) order.push(top.id);
      continue;
    }
    const link = links[top.index++];
    if (!link.prerequisite) continue;
    if (link.to === null) {
      gaps.push({from:top.id,target:link.target,issue:link.issue});
      continue;
    }
    if (state.get(link.to) === 1) {
      if(!cycle && witness){
        const start=stack.findIndex(item=>item.id===link.to);
        for(let i=start;i<stack.length;i++)witness.push(stack[i].id);
        witness.push(link.to);
      }
      cycle=true;
    }
    else if (!state.has(link.to)) {
      state.set(link.to,1);stack.push({id:link.to,index:0});
    }
  }
  return {order,cycle,gaps};
}
// Reverse only confirmed prerequisite edges, with a shortest route through
// each diamond and no self-inclusion when the graph contains a cycle.
function dependents(model, id){
  const reverse=model.notes.map(()=>[]);
  for(const note of model.notes)for(const link of note.links)
    if(link.prerequisite && link.to!==null)reverse[link.to].push(note.id);
  const queue=[{id,depth:0}],seen=new Set([id]);
  for(let next=0;next<queue.length;next++){
    const current=queue[next];
    for(const target of reverse[current.id]){
      if(seen.has(target))continue;
      seen.add(target);
      queue.push({id:target,depth:current.depth+1,via:current.id});
    }
  }
  return queue.slice(1);
}
function importedNote(name,text) {
  const header=fileMarker(name || 'Imported note');
  const escaped=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^(@*<!-- fieldatlas:file )/gm,'@$1');
  return header+'\n'+escaped;
}
if (typeof module!=='undefined' && module.exports) module.exports={canonical,parseNotebook,importedNote,studyOrder,neighborhood,dependents};

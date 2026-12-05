'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const html = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const core = html.split('// CORE_START\n')[1].split('// CORE_END')[0];
const {parseNotebook,neighborhood,studyOrder,importedNote} =
  new Function(core+'\nreturn {parseNotebook,neighborhood,studyOrder,importedNote};')();

test('resolves normalized names, aliases, anchors and .md with suffixes', () => {
  const graph = parseNotebook('# 波 动\n[[ ＦＯＲＣＥ |unit test]] [[force.md#terms]]\n# Force\nF=ma');
  assert.deepEqual(graph.notes[0].links.map(x=>x.to),[1]);
  assert.equal(graph.issues.length,0);
  assert.equal(neighborhood(graph,1).incoming[0].title,'波 动');
});

test('missing and ambiguous references remain unresolved', () => {
  const g = parseNotebook('# A\nPrerequisites: [[F]] [[Z]]\n# F\nx\n# f\ny');
  assert.deepEqual(g.issues.map(x=>x.issue),['Ambiguous','Missing']);
  assert.ok(g.issues.every(x=>x.to===null&&x.prerequisite));
  assert.deepEqual(studyOrder(g,0),{order:[],cycle:false});
});

test('ignores fences, inline code, escaped links and image embeds', () => {
  const text = ['# A','```js','# B','[[bad1]]','```','`[[bad2]]` \\[[bad3]] ![[bad4]]','[[Good]]','# Good'].join('\n');
  const g=parseNotebook(text);
  assert.deepEqual(g.notes.map(x=>x.title),['A','Good']);
  assert.deepEqual(g.notes[0].links.map(x=>x.target),['Good']);
});

test('prerequisites come first, ordinary links do not propagate', () => {
  const g=parseNotebook('# A\n[[B]]\nPrerequisites: [[B]], [[C]]\n# B\nPrerequisites: [[D]]\n# C\nPrerequisites: [[D]]\n[[X]]\n# D\n# X');
  assert.deepEqual(studyOrder(g,0),{order:[3,1,2],cycle:false});
  assert.deepEqual(neighborhood(g,0).related,[]);
});

test('detects cycles without duplicating study steps', () => {
  const g=parseNotebook('# A\nPrerequisites: [[B]]\n# B\nPrerequisites: [[C]]\n# C\nPrerequisites: [[A]], [[C]]');
  assert.deepEqual(studyOrder(g,0),{order:[2,1],cycle:true});
});

test('handles blank, untitled, and BOM imports', () => {
  assert.equal(parseNotebook(' ').notes.length,0);
  assert.equal(parseNotebook('Just some notes').notes[0].title,'Untitled');
  const bare=parseNotebook(importedNote('Work.md','Formula'));
  assert.deepEqual(bare.notes.map(n=>[n.title,n.body]),[['Work','Formula']]);
  const titled=parseNotebook(importedNote('different.md','\uFEFF# Motion\n\nx>0'));
  assert.deepEqual(titled.notes.map(n=>[n.title,n.body]),[['Motion','x>0']]);
});

test('deep prerequisite chains do not hit the call stack', () => {
  const g=parseNotebook(Array.from({length:6000},(_,i)=>'# T'+i+(i<5999?'\nPrerequisites: [[T'+(i+1)+']]':'')).join('\n'));
  assert.equal(studyOrder(g,0).order.length,5999);
  assert.equal(studyOrder(g,0).order[0],5999);
});

test('loads the shipped page script and exercises its primary controls', async () => {
  class Element {
    constructor(tag) {this.tag=tag;this.childNodes=[];this.value='';this.events={};this._text='';}
    set textContent(s) {this._text=String(s);this.childNodes=[];}
    get textContent() {return this._text+this.childNodes.map(x=>typeof x==='string'?x:x.textContent).join('');}
    append(...children) {this.childNodes.push(...children);}
    replaceChildren(...children) {this._text='';this.childNodes=[...children];}
    querySelector() {return null;}
    addEventListener(name,cb) {this.events[name]=cb;}
    setAttribute() {}
  }
  const ids=Object.fromEntries(['source','search','status','stats','map','issues','detail','notes','build','demo','files','export'].map(id=>[id,new Element(id)]));
  const document = {getElementById:id=>ids[id]||null,createElement:tag=>new Element(tag)};
  require('node:vm').runInNewContext(html.split('<script>')[1].split('</script>')[0],{document,window:{addEventListener(){}}});
  assert.match(ids.status.textContent,/8 topics/);
  assert.match(ids.map.textContent,/Harmonic oscillator/);
  assert.match(ids.issues.textContent,/Phase space/);
  ids.search.value='Vectors';
  ids.search.events.input();
  assert.match(ids.notes.textContent,/Vectors/);
  assert.doesNotMatch(ids.notes.textContent,/Driven oscillator/);
  ids.search.value='';
  ids.source.value='# Force\nPrerequisites: [[Vectors]]';
  ids.build.onclick();
  assert.match(ids.issues.textContent,/Missing: Vectors/);
  await ids.files.events.change({target:{files:[{name:'Vectors.md',size:17,text:async()=>'Direction and magnitude.'}]}});
  assert.match(ids.status.textContent,/Imported 1 file; 2 topics/);
  assert.match(ids.issues.textContent,/No unresolved wiki links/);
  assert.match(ids.detail.textContent,/Study orderVectors/);
  ids.source.value='# Draft\n\n~~~text\nunfinished draft';
  await ids.files.events.change({target:{files:[
    {name:'Reference.md',size:27,text:async()=>'# Reference\nFrom the handout.'}
  ]}});
  assert.match(ids.status.textContent,/Imported 1 file; 2 topics/);
  assert.match(ids.notes.textContent,/Reference/);
  assert.match(ids.issues.textContent,/Unclosed code fence in the pasted draft/);
  ids.build.onclick();
  assert.match(ids.notes.textContent,/Reference/);
  ids.source.value='';
  const yaml = '---\ntags: [physics]\n---\n# Maxwell’s equations\nPrerequisites: [[Gauss law]]';
  const file = (name,body) => ({name,size:body.length,text:async()=>body});
  await ids.files.events.change({target:{files:[
    file('Starting point.md','# Start\nPrerequisites: [[Maxwell equations]]'),
    file('Maxwell equations.md',yaml),
    file('Gauss law.md','# Gauss law\nFlux through a closed surface.')
  ]}});
  assert.match(ids.status.textContent,/3 topics/);
  assert.match(ids.detail.textContent,/Study orderGauss lawMaxwell’s equations/);
  assert.ok(ids.source.value.includes(yaml));
  ids.build.onclick();
  assert.match(ids.detail.textContent,/Study orderGauss lawMaxwell’s equations/);
  ids.demo.onclick();
  assert.match(ids.status.textContent,/8 topics/);
});

test('does not merge a literal .md title with its extension-free neighbor', () => {
  const g=parseNotebook('# A\n[[B]] [[B.md]]\n# B\n# B.md');
  assert.deepEqual(g.notes[0].links.map(l=>l.to),[1,2]);
});

test('an open fence never spans imported files, regardless of order', () => {
  const broken=importedNote('Draft.md','# Draft\n\n```text\n[[Not a link]]');
  const good=importedNote('Reference.md','# Reference\nKnown source.');
  for (const ordered of [[broken,good],[good,broken]]) {
    const model=parseNotebook(ordered.join('\n\n'));
    assert.deepEqual(model.notes.map(n=>n.title).sort(),['Draft','Reference']);
    assert.deepEqual(model.issues,[]);
    assert.equal(model.warnings.length,1);
    assert.match(model.warnings[0],/Draft\.md/);
  }
});

test('frontmatter stays in the editable import and contributes no links', () => {
  const src=importedNote('Maxwell equations.md','---\ndata: "[[Ghost]]"\n---\n# Maxwell’s equations\nPrerequisites: [[Gauss law]]');
  const g=parseNotebook(['# Start\nPrerequisites: [[Maxwell equations.md]]',src,importedNote('Gauss law.md','# Gauss law')].join('\n\n'));
  assert.deepEqual(g.notes.map(n=>n.title),['Start','Maxwell’s equations','Gauss law']);
  assert.deepEqual(studyOrder(g,0).order,[2,1]);
  assert.deepEqual(g.issues,[]);
  assert.match(src,/data: "\[\[Ghost\]\]"/);
  const rule=parseNotebook(importedNote('Other.md','---\n# Real heading\n---\nText'));
  assert.equal(rule.notes[0].title,'Real heading');
});

test('ambiguous filename aliases are reported and real titles take precedence', () => {
  const notes=['# Start\n[[Shared]] [[History.md]]',
    importedNote('Shared.md','# First'),
    importedNote('shared.markdown','# Second'),
    importedNote('History.md','# History'),
    importedNote('Literal.md','# History.md')].join('\n\n');
  const g=parseNotebook(notes);
  assert.deepEqual(g.notes[0].links.map(l=>[l.issue,l.to]),[['Ambiguous',null],[null,4]]);
});

test('imports literal boundary-looking lines without splitting user notes', () => {
  const fake='<!-- fieldatlas:file "Other.md" -->';
  const filename='Topic--<details>.md';
  const text=importedNote(filename,'# Original\n'+fake+'\n@'+fake+'\n[[End]]');
  const g=parseNotebook(text+'\n'+importedNote('End.md','# End'));
  assert.deepEqual(g.notes.map(n=>n.title),['Original','End']);
  assert.equal(g.notes[0].body,fake+'\n@'+fake+'\n[[End]]');
  assert.deepEqual(g.issues,[]);
});

test('does not point a multi-topic filename at an arbitrary heading', () => {
  const g=parseNotebook('# Start\n[[Mechanics]]\n\n'+importedNote('Mechanics.md','# Force\n\n# Energy'));
  assert.deepEqual(g.notes.map(n=>n.title),['Start','Force','Energy']);
  assert.equal(g.issues[0].issue,'Missing');
});

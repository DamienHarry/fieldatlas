'use strict';
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {parseNotebook,importedNote,studyOrder}=require('./src/core.cjs');
const {plan,steps,checklist,roster,LIMIT}=require('./src/routes.cjs');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const labs=parseNotebook(read('examples/labs.md'));
const both={goals:[0,1],budget:40};

test('independent routes have no overlap, joint planning still saves ten minutes',()=>{
  for (const book of [labs,parseNotebook(read('examples/labs-zh.md'))]) {
    const r=plan(book,both);
    assert.deepEqual(r.separate.map(a=>a.total),[22,26]);
    assert.deepEqual([r.sumAlone,r.merged,r.total,r.duplicate,r.rerouted,r.slack],[48,48,38,0,10,2]);
    assert.deepEqual(r.routes,[[5,4,0,1]]);
    const md=checklist(book,r);
    assert.ok(md.includes('Step 01 · '+book.notes[5].title+' (note 6)'));
    assert.ok(md.includes('Step 04 · '+book.notes[1].title+' (note 2)'));
    assert.deepEqual(steps(book,r).map(s=>[s.from,s.until,s.needs]),
      [[0,6,[]],[6,20,[5]],[20,28,[4]],[28,38,[4]]]);
    assert.equal(plan(book,{...both,avoid:[4]}).slack,-8);
    assert.equal(plan(book,{...both,known:[2]}).total,34);
    assert.equal(plan(book,{...both,known:[4]}).total,18);
    assert.equal(plan(book,{...both,known:[0,1]}).total,0);
  }
});

test('ties count distinct sets, positive prices prevent redundant steps',()=>{
  const r=plan(labs,{...both,minutes:[8,10,14,16,14,16]});
  assert.deepEqual([r.count,r.total],[2,48]);
  assert.deepEqual(r.common,[0,1]);
  assert.deepEqual(r.union,[0,1,2,3,4,5]);
  assert.deepEqual(r.routes.map(a=>a.slice().sort()).sort(),[[0,1,2,3],[0,1,4,5]]);
  const chain=parseNotebook('# Z\n@needs T\n@needs Y\n# T\n@needs X\n# Y\n@needs X\n# X');
  const r2=plan(chain,{goals:[1,2]});
  assert.deepEqual([r2.total,r2.count,r2.duplicate,r2.rerouted],[30,1,10,0]);
});

test('a cycle between goals can be broken by choosing a third, unselected topic',()=>{
  const g=parseNotebook('# A\n@oneof [[B]] [[X]]\n# B\n@oneof [[A]] [[Y]]\n# X\n@minutes 30\n# Y\n@minutes 2');
  const r=plan(g,both);
  assert.deepEqual([r.total,r.routes],[22,[[3,1,0]]]);
  assert.deepEqual(steps(g,r).map(s=>s.needs),[[],[3],[1]]);
  const b=plan(g,{...both,avoid:[2,3]});
  assert.equal(b.status,'blocked');
  assert.deepEqual(b.stuck,[0,1]);
  assert.deepEqual(b.reasons.filter(x=>x.avoid).map(x=>x.id),[2,3]);
  assert.deepEqual(plan(g,{goals:[0],known:[1],avoid:[2,3]}).routes,[[0]]);
});

test('two separate lines require two witnesses or a single common one',()=>{
  const g=parseNotebook('# A\n@oneof [[X]] [[Y]]\n@oneof [[Y]] [[Z]]\n# X\n# Y\n# Z');
  assert.deepEqual(plan(g,{goals:[0]}).routes,[[2,0]]);
  assert.deepEqual(plan(g,{goals:[0],avoid:[2]}).routes,[[1,3,0]]);
  assert.deepEqual(steps(g,plan(g,{goals:[0]}))[1].needs,[2]);
});

test('map, planner, filenames and code spans use one resolution path',()=>{
  const src=[importedNote('t.md','# A\n@needs Core\n@oneof [[ＦＯＲＣＥ.md#def|F]] [[Lost]]\n[[Nice]]'),
    importedNote('Force.md','---\n@minutes 1\n---\n# Newton\n@minutes 4\n~~~\n@minutes 3\n~~~\n    @needs Ignored\n`@oneof [[X]] [[Y]]`'),
    importedNote('core.md','@minutes 2\n`@minutes 3`'),
    importedNote('Other.md','# Nice\n@minutes 500')].join('\n');
  const g=parseNotebook(src);
  assert.deepEqual(g.issues.map(e=>e.target),['Lost']);
  assert.deepEqual(studyOrder(g,0).order,[2]);
  assert.deepEqual(g.notes.map(n=>n.minutes),[10,4,2,500]);
  assert.equal(plan(g,{goals:[0]}).total,16);
  const ambiguous=parseNotebook('# A\n@oneof [[B]] [[Z]]\n# B\n# b');
  const b=plan(ambiguous,{goals:[0]});
  assert.deepEqual(b.reasons[0].options.map(l=>l.issue),['Ambiguous','Missing']);
});

test('bad declarations and unfinished fences cannot produce confident estimates',()=>{
  for (const line of ['@oneof [[B]]','@oneof [[B]] or [[C]]','@oneof [[B]] [[B.md]]',
    '@oneof [[B]] [[#section]]','@oneof [[B]] [[C]] garbage','@oneof [[B]] `[[C]]`',
    '@minutes 12\n@minutes 12','@minutes 0','@minutes 1441','@minutes 5.2','@Minutes 5',
    '@minutes 2h','@needs','@needs [[B]','先修： [[B]] [[C]']) {
    const g=parseNotebook('# A\n'+line+'\n# B\n# C');
    assert.equal(plan(g,{goals:[0]}).code,'rules',line);
  }
  assert.equal(plan(parseNotebook('@minutes 2\n# A'),{goals:[0]}).code,'rules');
  assert.equal(plan(parseNotebook('# A\n~~~\n@needs X'),{goals:[0]}).code,'fence');
  for(const o of [{goals:[]},{goals:[0,0]},{goals:[99]},{budget:-1},{budget:0.5},
    {minutes:[1]},{minutes:new Array(6)},{known:[0],avoid:[0]},{avoid:[1]}]) {
    assert.equal(plan(labs,{...both,...o}).status,'invalid');
  }
});

test('deep mandatory chain, branch cap and notebook size are explicit',()=>{
  const chain=parseNotebook(Array.from({length:6000},(_,i)=>'# N'+i+(i?'\n@needs N'+(i-1):'')).join('\n'));
  const r=plan(chain,{goals:[5999]});
  assert.equal(r.total,60000);
  assert.equal(steps(chain,r).at(-1).id,5999);
  const lines=Array.from({length:18},(_,i)=>'@oneof [[X'+i+']] [[Y'+i+']]');
  const options=lines.map((_,i)=>'# X'+i+'\n# Y'+i);
  const hard=parseNotebook(['# Goal',...lines,...options].join('\n'));
  assert.deepEqual(plan(hard,{goals:[0]}),{status:'limit',code:'complexity'});
  assert.equal(plan({notes:{length:LIMIT.notes+1}},both).code,'size');
});

test('calendar receives only checked positions and an explicit real date',()=>{
  assert.deepEqual(roster(6,[4,0],'2028-02-29'),{format:'study-dates/1',topics:[
    {topic:'Step 01',studied:'2028-02-29'},{topic:'Step 05',studied:'2028-02-29'}]});
  for (const v of ['2029-02-29','0000-01-01','9999-12-24','','2028-1-2','2028-03-01T01:00:00Z'])
    assert.throws(()=>roster(1,[0],v),{code:'date'});
  for (const positions of [[],[30],[1,1],[-1],Array.from({length:25},(_,i)=>i)])
    assert.throws(()=>roster(30,positions,'2028-02-29'),{code:'completed'});
  const g=parseNotebook('# ![a](https://example.invalid) <tag>\n@needs B\nPrivate prose.\n# B');
  const text=checklist(g,plan(g,{goals:[0],known:[1]}));
  assert.doesNotMatch(text,/!\[a\]|<tag>|Private prose/);
  assert.match(text,/Assumed known .*B/);
});

// Independent oracle. Forward exploration of every legally reachable subset,
// without calling the planner's closure, ordering, pruning or certificate code.
function oracle(g,{goals,known,avoid,minutes}) {
  const bit=i=>1<<i, mask=arr=>arr.reduce((s,i)=>s|bit(i),0);
  const start=mask(known), exclude=mask(avoid), finish=mask(goals);
  const costs=new Map([[start,0]]);
  let best=Infinity, sets=[];
  for (const [state,cost] of costs) {
    if ((state&finish)===finish) {
      if (cost<best) {best=cost;sets=[];}
      if (cost===best) sets.push(state&~start);
    }
    for (const note of g.notes) {
      if ((state|exclude)&bit(note.id)) continue;
      const has=l=>l.to!==null && Boolean(state&bit(l.to));
      if (note.links.some(l=>l.prerequisite&&!has(l)) || note.groups.some(group=>!group.some(has))) continue;
      costs.set(state|bit(note.id),cost+minutes[note.id]);
    }
  }
  return {best,sets,mask,states:costs.size};
}

test('arbitrary graphs agree with all reachable sets, including ties and loops',t=>{
  let seed=0x1430, blocked=0,ties=0,states=0;
  const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  const runs=Number(process.env.ATLAS_RUNS||1500);
  for (let iter=0;iter<runs;iter++) {
    const n=3+random(7),ids=Array.from({length:n},(_,i)=>i),goals=[0,1],known=[],avoid=[];
    const source=ids.map(id=>{
      const lines=['# T'+id];
      if (random(4)===0) lines.push('@needs T'+random(n+1));
      for (let j=random(3);j>0;j--) {
        const a=random(n), b=(a+1+random(n-1))%n;
        lines.push('@oneof [[T'+a+']] [[T'+b+']]');
      }
      if (id>=2 && random(5)===0) (random(2)?known:avoid).push(id);
      return lines.join('\n');
    }).join('\n');
    const g=parseNotebook(source);
    const options={goals,known,avoid,minutes:ids.map(()=>1+random(3))};
    const expected=oracle(g,options);
    states+=expected.states;
    const actual=plan(g,options);
    if (expected.best===Infinity) {
      assert.equal(actual.status,'blocked',source);
      const proof=new Set(actual.reasons.map(r=>r.id));
      for(const goal of actual.stuck) assert.ok(proof.has(goal));
      for(const r of actual.reasons) {
        if (r.avoid) assert.ok(avoid.includes(r.id));
        else assert.ok(!known.includes(r.id)&&r.options.every(l=>l.to===null||proof.has(l.to)));
      }
      blocked++;
      continue;
    }
    const {sets,mask,best}=expected;
    assert.equal(actual.status,'ok',source);
    assert.equal(actual.total,best,source);
    assert.equal(actual.count,sets.length,source);
    if (sets.length>1) ties++;
    assert.equal(mask(actual.common),sets.reduce((a,b)=>a&b));
    assert.equal(mask(actual.union),sets.reduce((a,b)=>a|b));
    assert.ok(actual.duplicate>=0&&actual.rerouted>=0);
    for(const row of actual.separate) {
      const alone=oracle(g,{...options,goals:[row.goal]});
      assert.equal(row.total,alone.best);
      assert.equal(row.count,alone.sets.length);
    }
    for (const [k,order] of actual.routes.entries()) {
      assert.ok(sets.includes(mask(order)));
      assert.equal(steps(g,actual,k).at(-1).until,best);
    }
  }
  t.diagnostic(JSON.stringify({runs,blocked,ties,states}));
});

function cli(...args) {
  return spawnSync(process.execPath,['route.cjs',...args],{cwd:__dirname,encoding:'utf8'});
}
test('CLI has portable exit codes and omits titles unless requested',()=>{
  const args=['examples/labs.md','--goal','Pendulum lab','--goal','Spring lab'];
  const result=cli(...args,'--budget','40');
  assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).total,38);
  assert.doesNotMatch(result.stdout,/Spring|Acceleration|pendulum/i);
  assert.equal(cli(...args,'--avoid','Oscillator model','--budget','40').status,1);
  assert.equal(cli(...args,'--avoid','Oscillator model','--avoid','Spring formula').status,1);
  assert.equal(cli(...args,'--budget','40','--budget','50').status,2);
  assert.equal(cli(...args,'--known','unlisted').status,2);
  assert.match(cli(...args,'--markdown').stdout,/Acceleration/);
});
test('the distributed single file is a reproducible build',()=>{
  const result=spawnSync(process.execPath,['build.cjs','--check'],{cwd:__dirname,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readTrajectory,measures,compare}=require('./compare.cjs');
function fixture(n,offset=0) {
  const rows=['t,x,v,energy'];
  for(let i=0;i<=n*3;i++){
    const t=2*Math.PI*i/n;
    const x=Math.cos(t)+(i===0?0:offset);
    const v=-Math.sin(t);
    rows.push([t,x,v,(x*x+v*v)/2].join(','));
  }
  return rows.join('\n')+'\n';
}
test('analytic reference errors stay below roundoff tolerance',()=>{
  const m=measures(readTrajectory(fixture(32),32,3),32);
  assert.ok(m.peak<1e-12 && m.energyDrift<1e-12);
  assert.equal(compare(fixture(32),fixture(64)).quarter,null);
});
test('ratios compare equivalent points on the two time grids',()=>{
  const r=compare(fixture(32,0.04),fixture(64,0.02));
  for(const key of ['quarter','end','peak']) assert.ok(Math.abs(r[key]-2)<1e-12);
});
test('rejects wrong length, time grid, numeric values and energy',()=>{
  const lines=fixture(32).trimEnd().split('\n');
  assert.throws(()=>readTrajectory(lines.slice(0,-1).join('\n'),32,3),/sample count/);
  for(const [idx,val,re] of [[0,'0',/time grid/],[1,' ',/invalid CSV row/],[3,'1',/energy/]]) {
    const altered=[...lines], row=altered[2].split(',');
    row[idx]=val; altered[2]=row.join(',');
    assert.throws(()=>readTrajectory(altered.join('\n'),32,3),re);
  }
});


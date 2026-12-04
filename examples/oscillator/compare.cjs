'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');

const header = 't,x,v,energy';
const tau = 2*Math.PI;
function readTrajectory(text, steps, periods) {
  const [fields,...lines] = text.trim().split(/\r?\n/);
  assert.equal(fields.replace(/^\uFEFF/, ''), header);
  assert.equal(lines.length, steps*periods+1, 'wrong sample count');
  return lines.map((line,i)=>{
    const cols=line.split(',');
    assert.ok(cols.length===4 && cols.every(x=>x.trim() && Number.isFinite(Number(x))), 'invalid CSV row');
    const [t,x,v,energy]=cols.map(Number);
    assert.ok(Math.abs(t-i*tau/steps)<1e-10, 'unexpected time grid');
    assert.ok(Math.abs(energy-(x*x+v*v)/2)<1e-9, 'unexpected energy');
    if(i===0) assert.ok(x===1 && v===0, 'unexpected initial state');
    return {t,x,v,energy};
  });
}
function measures(rows,steps) {
  const errors=rows.map(({t,x,v})=>Math.hypot(x-Math.cos(t),v+Math.sin(t)));
  return {quarter:errors[steps/4], end:errors.at(-1), peak:Math.max(...errors),
    energyDrift:Math.max(...rows.map(p=>Math.abs(p.energy-0.5)))};
}
function compare(coarse, fine) {
  const a=measures(readTrajectory(coarse,32,3),32);
  const b=measures(readTrajectory(fine,64,3),64);
  const ratio=(coarse,fine)=>fine>0 ? coarse/fine : null;
  return {quarter:ratio(a.quarter,b.quarter), end:ratio(a.end,b.end), peak:ratio(a.peak,b.peak),
    coarseEnergyDrift:a.energyDrift,fineEnergyDrift:b.energyDrift};
}
module.exports={readTrajectory,measures,compare};
if(require.main===module) {
  if(process.argv.length!==4) {
    console.error('Usage: node compare.cjs coarse-32.csv fine-64.csv');
    process.exitCode=1;
  } else {
    try {
      console.table(compare(...process.argv.slice(2).map(p=>fs.readFileSync(p,'utf8'))));
    } catch (error) {
      console.error(`Cannot compare trajectories: ${error.message}`);
      process.exitCode=1;
    }
  }
}

"use strict";

// Every line of alternatives is its own requirement. A known topic satisfies
// its consumers even if its own notes are missing, incomplete or circular.
const StudyRoutes = (() => {
  const LIMIT = Object.freeze({
    notes: 10000, edges: 50000, goals: 8, states: 24000, work: 6000000,
    minutes: 1440, budget: 14400000, samples: 6
  });
  const stop = (code,data={}) => { throw Object.assign(new Error(code),{code,...data}); };
  const integer = (v,a,b) => Number.isInteger(v) && v>=a && v<=b;
  const byId = (a,b) => a-b;
  const sorted = ids => [...ids].sort(byId);
  const sum = (ids,cost) => ids.reduce((s,i)=>s+cost[i],0);

  function prepare(model,options) {
    const notes=model.notes, n=notes.length;
    if (n>LIMIT.notes) stop('size');
    if (model.ruleErrors.length) stop('rules',{errors:model.ruleErrors});
    if (model.warnings.length) stop('fence');
    const {goals,known=[],avoid=[],minutes=notes.map(t=>t.minutes),budget=null}=options;
    const check = ids => Array.isArray(ids) && ids.every(id=>integer(id,0,n-1)) &&
      ids.length===new Set(ids).size;
    if (!check(goals) || !goals.length || goals.length>LIMIT.goals) stop('goals');
    if (!check(known) || !check(avoid)) stop('selection');
    const learned=new Set(known), blocked=new Set(avoid);
    if (known.some(i=>blocked.has(i)) || goals.some(i=>blocked.has(i))) stop('selection');
    if (!Array.isArray(minutes) || minutes.length!==n ||
        !Array.from(minutes).every(v=>integer(v,1,LIMIT.minutes))) stop('minutes');
    if (budget!==null && !integer(budget,0,LIMIT.budget)) stop('budget');
    let edges=0;
    const rules=notes.map(note=>{
      const mandatory=note.links.filter(l=>l.prerequisite);
      const lines=[...mandatory.map(l=>[l]),...note.groups];
      edges+=lines.reduce((s,g)=>s+g.length,0);
      if (edges>LIMIT.edges) stop('size');
      return lines;
    });
    // Global forward pass over requirements. A group fires at most once.
    // Its first learned member witnesses the dependency.
    const queue=sorted(learned), reverse=notes.map(()=>[]);
    const remaining=rules.map((lines,id)=>{
      if (blocked.has(id) || learned.has(id)) return -1;
      if (!lines.length) queue.push(id);
      for (const group of lines) {
        const gate={id,fired:false};
        for (const {to} of group) if (to!==null) reverse[to].push(gate);
      }
      return lines.length;
    });
    for (let p=0;p<queue.length;p++) {
      for (const gate of reverse[queue[p]]) {
        if (gate.fired) continue;
        gate.fired=true;
        if (!--remaining[gate.id]) queue.push(gate.id);
      }
    }
    const feasible=new Set(queue);
    const stuck=goals.filter(id=>!feasible.has(id));
    if (stuck.length) {
      // For each stuck goal give a finite certificate. Each listed topic is
      // excluded or needs a group with no resolved, permitted, reachable member.
      const reached=new Set(stuck), reasons=[];
      for (const id of reached) {
        if (blocked.has(id)) {reasons.push({id,avoid:true}); continue;}
        const group=rules[id].find(g=>g.every(l=>!feasible.has(l.to)));
        reasons.push({id,options:group.map(l=>({...l}))});
        for (const {to} of group) if (to!==null) reached.add(to);
      }
      return {status:'blocked',stuck,reasons};
    }
    const gates=rules.map((lines,id)=>{
      const must=[], any=[];
      if (feasible.has(id) && !learned.has(id)) for (const g of lines) {
        if (g.some(l=>learned.has(l.to))) continue;
        const ids=[...new Set(g.map(l=>l.to).filter(i=>feasible.has(i)))];
        if (ids.length===1) must.push(ids[0]);
        else any.push(ids);
      }
      return {must,any};
    });
    return {gates,goals:sorted(goals),learned,minutes,budget,rules};
  }

  // Return a valid study order, or a cut that every feasible extension must
  // cross. Only run this after every group has a member in the candidate set.
  function schedule(ids,gates,chosen,charge) {
    const ready=[], wait=new Map(), counts=new Map();
    for (const id of ids) {
      const {must,any}=gates[id];
      const count=must.length+any.length;
      if (!count) ready.push(id);
      else counts.set(id,count);
      function listens(to,gate) {
        charge();
        if (!chosen.has(to)) return;
        if (!wait.has(to)) wait.set(to,[]);
        wait.get(to).push(gate);
      }
      for (const to of must) listens(to,{id,fired:false});
      for (const group of any) {
        const gate={id,fired:false};
        for (const to of group) listens(to,gate);
      }
    }
    for (let j=0;j<ready.length;j++) {
      for (const gate of wait.get(ready[j])||[]) {
        if (gate.fired) continue;
        gate.fired=true;
        const v=counts.get(gate.id)-1;
        counts.set(gate.id,v);
        if (!v) ready.push(gate.id);
      }
    }
    if (ready.length===ids.length) return {order:ready};
    // Let v be the first still-stuck topic learned in a feasible superset.
    // It cannot need any other stuck topic. Every unsatisfied group of v must
    // have an outside option, so branching on just one such group per v is safe.
    const done=new Set(ready), cut=new Set();
    for (const id of ids) {
      if (done.has(id)) continue;
      const {must,any}=gates[id];
      if (!must.every(i=>done.has(i))) continue;
      let best;
      for (const group of any) {
        charge(group.length);
        if (group.some(i=>done.has(i))) continue;
        const outside=group.filter(i=>!chosen.has(i));
        if (!outside.length) {best=null;break;}
        if (!best || outside.length<best.length) best=outside;
      }
      if (best) for (const i of best) cut.add(i);
    }
    return {cut:[...cut]};
  }

  function search(graph,goals,meter) {
    const {gates,learned,minutes}=graph;
    function charge(amount=1) {
      meter.work+=amount;
      if (meter.work>LIMIT.work) stop('complexity');
    }
    let best=Infinity, count=0, common, union, routes=[];
    const stack=[{base:[],add:goals}], seen=new Set();
    while (stack.length) {
      const {base,add}=stack.pop();
      charge(base.length+1);
      const chosen=new Set(base), newIds=[];
      function include(i) {
        if (!(learned.has(i)||chosen.has(i))) {chosen.add(i);newIds.push(i);}
      }
      for (const i of add) include(i);
      for (const i of newIds) {
        charge(gates[i].must.length+1);
        for (const next of gates[i].must) include(next);
      }
      const ids=sorted(chosen), cost=sum(ids,minutes);
      if (cost>best) continue;
      const key=ids.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      if (++meter.states>LIMIT.states) stop('complexity');
      // Branch first on a small uncovered group. Ordering the cheapest
      // candidates first helps establish an upper bound early.
      let cut;
      for (const i of ids) for (const group of gates[i].any) {
        charge(group.length);
        if (!group.some(t=>chosen.has(t)) && (!cut || group.length<cut.length)) cut=group;
      }
      let order;
      if (!cut) ({order,cut}=schedule(ids,gates,chosen,charge));
      if (cut) {
        if (cost>=best) continue;
        const next=[...cut].sort((i,j)=>minutes[j]-minutes[i] || j-i);
        for (const i of next) {
          charge();
          if (cost+minutes[i]<=best) stack.push({base:ids,add:[i]});
        }
        continue;
      }
      if (cost<best) {
        best=cost; count=0; routes=[]; common=new Set(ids); union=new Set();
      }
      count++;
      for (const i of common) if (!chosen.has(i)) common.delete(i);
      for (const i of ids) union.add(i);
      if (routes.length<LIMIT.samples) routes.push(order);
    }
    if (!count) throw Error('Planner invariant failed');
    return {total:best,count,common:sorted(common),union:sorted(union),routes};
  }

  function plan(model,options) {
    const meter={states:0,work:0};
    try {
      const graph=prepare(model,options);
      if (graph.status==='blocked') return graph;
      const {goals,budget,minutes,learned}=graph;
      const best=search(graph,goals,meter);
      const separate=goals.map(goal=>{
        const s=goals.length===1 ? best : search(graph,[goal],meter);
        return {goal,total:s.total,count:s.count,order:s.routes[0]};
      });
      const sumAlone=separate.reduce((s,r)=>s+r.total,0);
      const merged=sum(sorted(new Set(separate.flatMap(r=>r.order))),minutes);
      return {status:'ok',goals,known:sorted(learned),minutes:minutes.slice(),budget,...best,
        separate,sumAlone,merged,duplicate:sumAlone-merged,rerouted:merged-best.total,
        slack:budget===null ? null : budget-best.total,states:meter.states};
    } catch (err) {
      if (!err.code) throw err;
      return {status:err.code==='complexity'?'limit':'invalid',code:err.code,
        ...(err.errors ? {errors:err.errors} : {})};
    }
  }

  function steps(model,plan,variant=0) {
    const order=plan.routes[variant], where=new Map(plan.known.map(i=>[i,0]));
    const common=new Set(plan.common);
    let elapsed=0;
    return order.map((id,index)=>{
      const note=model.notes[id];
      const needs=note.links.filter(l=>l.prerequisite).map(l=>l.to);
      for (const group of note.groups) {
        const hit=group.map(l=>l.to).filter(i=>where.has(i)).sort((i,j)=>where.get(i)-where.get(j))[0];
        needs.push(hit);
      }
      if (!needs.every(i=>where.has(i))) throw Error('Invalid prerequisite order');
      const from=elapsed;
      elapsed+=plan.minutes[id];
      where.set(id,index+1);
      return {id,from,until:elapsed,minutes:plan.minutes[id],common:common.has(id),
        goal:plan.goals.includes(id),needs:[...new Set(needs)]};
    });
  }

  function roster(size,positions,studied) {
    return rosterForSteps(size,positions,()=>studied);
  }

  function rosterForSteps(size,positions,dateFor) {
    if (!integer(size,1,LIMIT.notes) || !Array.isArray(positions) ||
        !integer(positions.length,1,24) || positions.length!==new Set(positions).size ||
        positions.some(i=>!integer(i,0,size-1))) stop('completed');
    const topics=sorted(positions).map(i=>{
      const studied=dateFor(i);
      checkDate(studied);
      return {topic:'Step '+String(i+1).padStart(2,'0'),studied};
    });
    // The default calendar spans first+1 through last+8 (at most 366 days).
    const dates=topics.map(t=>Date.parse(t.studied+'T00:00:00Z'));
    if (Math.max(...dates)-Math.min(...dates)>358*86400000) stop('span');
    return {format:'study-dates/1',topics};
  }

  function checkDate(studied) {
    if (typeof studied!=='string') stop('date');
    const ms=Date.parse(studied+'T00:00:00Z');
    if (!/^(?!0000)\d{4}-\d\d-\d\d$/.test(studied) ||
        !Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10)!==studied ||
        ms>Date.parse('9999-12-23T00:00:00Z')) stop('date');
  }

  function checklist(model,plan,variant=0,zh=false) {
    const tr=(a,b)=>zh?b:a;
    const lines=[tr('# FieldAtlas study plan','# FieldAtlas 学习计划'),'',
      plan.total+tr(' min · ',' 分钟 · ')+plan.count+tr(plan.count===1?' fastest set':' fastest sets',' 种最短组合'),''];
    const safe=title=>title.replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g,' ')
      .replace(/[!-/:-@[-\x60{-~]/g,'\\$&');
    const label=id=>safe(model.notes[id].title)+tr(' (note ','（笔记 ')+(id+1)+tr(')','）');
    const rowList=steps(model,plan,variant);
    const done=new Set(rowList.flatMap(row=>row.needs).concat(plan.goals).filter(i=>plan.known.includes(i)));
    if (done.size) lines.push(tr('Assumed known — ','已掌握 · ')+sorted(done).map(label).join(', '),'');
    for (const [pos,row] of rowList.entries()) lines.push(
      '- [ ] Step '+String(pos+1).padStart(2,'0')+' · '+label(row.id)+' · '+row.minutes+
      tr(' min',' 分钟')+(row.goal?tr(' · goal',' · 目标'):''));
    return lines.join('\n')+'\n';
  }
  return {plan,prepare,steps,roster,rosterForSteps,checklist,LIMIT};
})();
if (typeof module!=='undefined' && module.exports) module.exports=StudyRoutes;

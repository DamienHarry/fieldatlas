(() => {
  "use strict";
  const demos=__DEMO_TEXT__;
  const root=el('atlas-route'), map=el('atlas-map');
  const bilingual=new Map([...root.querySelectorAll('[data-zh]')].map(e=>[e,e.textContent]));
  const lang=(en,cn)=>zh?cn:en;
  const m=v=>v+lang(' min',' 分钟');
  const list=ids=>ids.slice(0,80).map(nameAt).join(' → ')+(ids.length>80?lang(' … (first 80)',' …（前 80 步）'):'');
  const title=i=>{
    const name=book.notes[i].title;
    return book.byTitle.get(canonical(name)).length===1?name:name+' (#'+(i+1)+')';
  };
  const nameAt=i=>{const s=title(i);return s.length>120?[...s.slice(0,115)].slice(0,110).join('')+'… (#'+(i+1)+')':s;};
  const byRole=role=>uses.flatMap((x,i)=>x===role?[i]:[]);
  const sampleName=()=>zh?'zh':'en';
  const val=s=>/^(?:0|[1-9]\d{0,7})$/.test(s.trim())?Number(s):NaN;
  const pageSize=12, stepPageSize=48;
  let zh=false, source='', book, example=false, originalGoals=[], chosen, uses, costs;
  let stepPage=0, page=0, route=0, completed=new Set(), ticket=0, reading=false, dirty=false;
  let lastError=null, lastLang='', loaded=false;
  __WINDOW_CONTROLS__
  function focus(id) {
    const element=el(id);
    element.focus({preventScroll:true});
    element.scrollIntoView({block:'start'});
  }
  function changeText() {
    document.documentElement.lang=lang('en','zh-Hans');
    document.title=lang('FieldAtlas · Plan shared prerequisites','FieldAtlas · 多目标学习规划');
    for (const [e,en] of bilingual) e.textContent=lang(en,e.dataset.zh);
    el('r-lang').href='#'+workspace+lang('-zh','');
    el('r-lang').textContent=lang('中文','English');
    el('r-lang').lang=lang('zh-Hans','en');
    el('r-map').textContent=lang('Notebook map','笔记地图 EN');
    el('r-map').lang=document.documentElement.lang;
    windowText();
    if (!example&&!windowed) {
      el('r-title').textContent=lang('Plan your study session.','安排一次学习。');
      el('r-sub').textContent=lang('Combine goals, share preparation and check your time budget.',
        '合并多个学习目标，找出可以共用的先修课，再看时间够不够。');
    }
  }
  function display() {
    const target=location.hash.slice(1).replace(/-zh$/,'');
    const active=['route','windows','early','minute','locked'].includes(target);
    map.hidden=active;
    root.hidden=!active;
    if (!active) {
      document.documentElement.lang='en';
      document.title='FieldAtlas · Study planner for Markdown';
      if (loaded) {drawLines(); if (location.hash==='#notebook') window.scrollTo(0,0);}
      return;
    }
    zh=location.hash.endsWith('-zh');
    const changing=workspace!==target;
    if(changing)enterWorkspace(target);
    if (!loaded) loadBook(demos[sampleName()],[0,1],true);
    else if (lastLang!==sampleName()||changing) {
      // Translate built-in names without losing a selection, estimate or mark.
      if (example && !dirty && !reading) {
        el('r-source').value=source=demos[sampleName()];
        book=parseNotebook(source);
      }
      changeText(); showFileMessage(); renderItems(); syncWindows(); run(changing);
    }
    lastLang=sampleName();
    window.scrollTo(0,0);
  }
  function loadBook(raw,goals,isExample=false) {
    ticket++; reading=false; dirty=false; lastError=null; loaded=true;
    source=raw; book=parseNotebook(raw);
    example=isExample;
    originalGoals=goals.filter(i=>i>=0&&i<book.notes.length);
    el('r-source').value=raw;
    el('r-input').open=false;
    normalBudget=isExample?'40':'';
    windowBudget='';
    el('r-budget').value=windowed?windowBudget:normalBudget;
    el('r-calendar').open=false;
    el('r-baseline').open=false;
    if (!root.hidden) changeText();
    showFileMessage(); reset();
  }
  function reset() {
    uses=book.notes.map(n=>originalGoals.includes(n.id)?'goal':'open');
    costs=book.notes.map(n=>String(n.minutes));
    resetWindows();
    el('r-find').value=''; page=0;
    renderItems(); run();
  }
  function renderItems() {
    const q=canonical(el('r-find').value);
    const visible=book.notes.filter(n=>!q||canonical(n.title).includes(q));
    const pages=Math.max(1,Math.ceil(visible.length/pageSize));
    page=Math.min(Math.max(page,0),pages-1);
    const box=el('r-list'); box.replaceChildren();
    el('r-filter').hidden=book.notes.length<=pageSize;
    el('r-pager').hidden=pages<=1;
    el('r-num').textContent=(page+1)+' / '+pages;
    el('r-prev').disabled=page===0; el('r-next').disabled=page>=pages-1;
    if (!visible.length) box.append(node('p',lang('No matching topics.','没有匹配的笔记。')));
    for (const {id} of visible.slice(page*pageSize,(page+1)*pageSize)) {
      const row=node('div',undefined,'r-item'), label=nameAt(id);
      const name=node('span',label,'r-name');
      name.title=title(id);
      const time=node('input'), select=node('select');
      time.type='text'; time.inputMode='numeric'; time.maxLength=4;
      time.value=costs[id]; time.id='r-cost-'+id;
      time.setAttribute('aria-label',lang('Minutes for ','分钟数 · ')+label);
      const applyValidity=()=>{
        const v=val(time.value);
        time.setAttribute('aria-invalid',String(!(v>=1&&v<=StudyRoutes.LIMIT.minutes)));
      };
      applyValidity();
      time.addEventListener('input',()=>{costs[id]=time.value;applyValidity();run();});
      select.id='r-use-'+id;
      select.setAttribute('aria-label',lang('Role of ','学习状态 · ')+label);
      const labels=[['open','Option','可选'],['goal','Goal','目标'],['known','Known','已掌握'],['avoid','Skip','跳过']];
      for (const [value,en,cn] of labels) select.add(new Option(lang(en,cn),value));
      select.value=row.dataset.use=uses[id];
      select.addEventListener('change',()=>{
        uses[id]=row.dataset.use=select.value;
        if(select.value!=='goal')deadlines.delete(id);
        syncDeadlines();run();
      });
      row.append(name,time,select); box.append(row);
    }
  }
  function settings() {
    const raw=el('r-budget').value.trim();
    const budget=raw?val(raw):null;
    el('r-budget').setAttribute('aria-invalid',String(budget!==null&&!(budget>=0&&budget<=StudyRoutes.LIMIT.budget)));
    return {goals:byRole('goal'),known:byRole('known'),avoid:byRole('avoid'),minutes:costs.map(val),budget};
  }
  function explain(code) {
    const errors={
      windows:['Use 1–16 windows, each with 0–1,440 whole minutes.','请提供 1 至 16 个时段，每段为 0 至 1,440 的整数分钟。'],
      move:['Use 0–23,040 whole minutes for transfers.','可挪用时间为 0 至 23,040 的整数分钟。'],
      due:['Set a valid deadline for each goal, or leave it open.','请选择有效的目标截止时段，或不设截止时间。'],
      locked:['Choose distinct windows to lock.','请选择不重复的时段进行锁定。'],
      fixed:['No schedule can honor every lock, deadline and the 1,440-minute window limit. Unlock a window, add time or adjust a deadline.','无法同时满足锁定时长、截止时段和每段 1,440 分钟的要求。请解锁时段、增加空档或修改期限。'],
      day:['No order can meet these deadlines within the 1,440-minute limit per window. Add windows or adjust a deadline.','即使每段扩至 1,440 分钟也排不下。请增加时段或改变目标期限。'],
      scope:['More than 30 relevant topics. Try a smaller set of goals or mark prior knowledge.','相关课题超过 30 个。请减少目标，或标记已掌握的课。'],
      size:['Try at most 10,000 notes and 50,000 dependency links.','请减少至 10,000 篇笔记、50,000 条先修链接以内。'],
      goals:['Choose between 1 and 8 goals.','请选择 1 至 8 个目标。'],
      selection:['Check the selected topics.','请核对所选笔记。'],
      minutes:['Use whole minutes from 1 to 1,440 for every topic.','每节课请填写 1 至 1,440 之间的整数分钟。'],
      budget:['Use a whole budget from 0 to 14,400,000 minutes, or leave it blank.','时间上限可以留空，或填写 0 至 14,400,000 之间的整数分钟。'],
      complexity:['Too many alternatives to prove a minimum. Narrow the goals or rule out some options.','方案太多，无法确定最短用时。请减少目标或排除部分选项。'],
      fence:['Close unfinished code fences before planning.','请先补齐未闭合的代码块。'],
      rules:['Check these lines in your draft. Line numbers restart in each imported file.','请检查草稿中这些行。每个导入文件分别从第一行开始计数。'],
      dirty:['Apply the draft or undo your edits to see a fresh plan.','请应用草稿或撤销修改，再查看路线。'],
      reading:['Reading files locally…','正在本地读取文件…'],
      blocked:['No study order reaches every goal.','当前条件下无法依次完成所有目标。'],
      span:['Study dates must be within 358 days of each other. Export smaller groups.','每次导出的学习日相隔不能超过 358 天。请分批勾选。'],
      date:['Use a real study date through 9999-12-23.','请填写有效学习日期，最晚到 9999-12-23。'],
      completed:['Mark 1–24 completed steps.','请勾选 1 至 24 个已完成步骤。']
    };
    return lang(...errors[code]);
  }
  function problem(e) {
    const ul=node('ul',undefined,'r-fail');
    if (e.status==='blocked'&&e.reasons) {
      for (const row of e.reasons.slice(0,24)) {
        const more=row.avoid?lang('skipped','已跳过'):row.options.slice(0,8).map(l=>{
          if (l.to!==null) return nameAt(l.to);
          const issue=l.issue==='Missing'?lang('missing','缺少'):lang('ambiguous','重名');
          return l.target.slice(0,90)+' ('+issue+')';
        }).join(lang(' or ',' 或 '))+(row.options.length>8?' …':'');
        ul.append(node('li',nameAt(row.id)+(row.avoid?' · ':lang(' needs ',' 需要 '))+more));
      }
      if (e.reasons.length>24) ul.append(node('li',lang('Showing 24 blocked topics.','仅显示前 24 个受阻主题。')));
      if (e.reasons.every(row=>!row.avoid && row.options.every(o=>o.to!==null))) {
        ul.append(node('li',lang('These topics form a loop. Check the requirements or mark prior knowledge.','这里存在相互依赖。请核对先修条件，或标记已经掌握的内容。')));
      }
    } else if (e.errors) {
      for (const {id,line,kind} of e.errors.slice(0,12)) {
        const note=id===null?'':nameAt(id)+' · ';
        const info={
          oneof:'@oneof [[A]] [[B]]',minutes:'@minutes 1–1440',needs:'@needs [[A]]',
          before:lang('place rules under a heading','规则放在标题下方'),
          directive:'@minutes / @oneof / @needs'
        }[kind];
        ul.append(node('li',note+lang('line '+line,'第 '+line+' 行')+' · '+info));
      }
      if (e.errors.length>12) ul.append(node('li',lang('Showing 12 errors.','仅显示前 12 处问题。')));
    }
    el('r-summary').textContent=explain(e.code||e.status);
    if (ul.childNodes.length) el('r-bars').append(ul);
  }
  function score(r) {
    const total=node('span'), marks=node('span',undefined,'r-status');
    total.append(node('strong',String(r.total)),lang(' min',' 分钟'));
    if (r.sumAlone>r.total) marks.append(node('span',lang('Save ','节省 ')+m(r.sumAlone-r.total),'r-gain'));
    if (r.slack!==null) {
      const text=r.slack<0 ? lang('Over by ','超出 ')+m(-r.slack) :
        r.slack===0 ? lang('Exactly on budget','刚好用完') : lang('Spare ','剩余 ')+m(r.slack);
      marks.append(node('span',text,r.slack<0?'r-over':'r-gain'));
    }
    const wrap=node('div',undefined,'r-score');
    wrap.append(total,marks);
    el('r-summary').replaceChildren(wrap);
    const bars=el('r-bars'), max=Math.max(r.sumAlone,r.budget||0,1);
    function bar(label,value,cls) {
      const outer=node('div',undefined,'r-bar '+cls), data=node('div',undefined,'r-data');
      data.append(node('span',label),node('b',m(value)));
      const track=node('div',undefined,'r-track'), fill=node('div',undefined,'r-fill');
      track.setAttribute('aria-hidden','true');
      fill.style.width=(100*value/max)+'%'; track.append(fill);
      if (r.budget!==null) {
        const mark=node('div',undefined,'r-tick');
        mark.style.left='calc('+(100*r.budget/max)+'% - 1px)'; track.append(mark);
      }
      outer.append(data,track); bars.append(outer);
    }
    if (r.goals.length>1) {
      bar(lang('Study each goal alone','分开准备'),r.sumAlone,'r-before');
      if (r.duplicate) bar(lang('Keep those routes, count shared topics once','原路线去重'),r.merged,'r-middle');
    }
    bar(lang('Shortest combined route','合并后的最短路线'),r.total,'r-after');
    if (r.budget!==null) bars.append(node('p',lang('White mark · budget ','白线 · 时间上限 ')+m(r.budget),'r-key'));
    if (r.goals.length>1) {
      let s='';
      if (r.duplicate) s+=lang('Studying shared topics once saves ','共用的课只学一次，省下 ')+m(r.duplicate)+lang('. ','。');
      if (r.rerouted) s+=r.duplicate?
        lang('Changing routes saves another ','更换路线又省下 ')+m(r.rerouted)+lang('.','。'):
        lang('No repeated topics in the individual routes. Switching paths saves ','原来的路线没有重复课程。换一种学法，省下 ')+m(r.rerouted)+lang('.','。');
      if (!s) s=lang('The individual routes already reach the same minimum.','逐项准备也能达到同样的最短用时。');
      const keyPoint=node('p',s);
      keyPoint.id='r-why';
      keyPoint.dataset.explanation=s;
      bars.append(keyPoint);
    }
  }
  function impact(step) {
    const opts=settings();
    opts.avoid.push(step.id);
    if(windowed)return windowImpact(opts);
    const other=StudyRoutes.plan(book,opts);
    if (other.status!=='ok') return explain(other.code||other.status);
    const penalty=other.total-chosen.total;
    const text=penalty ? lang('Extra time ','多花 ')+m(penalty) : lang('Same total','总用时不变');
    const order=other.routes[0];
    return text+' · '+m(other.total)+lang(' in all. ','。')+
      order.slice(0,18).map(nameAt).join(' → ')+(order.length>18?' …':'');
  }
  function renderSteps() {
    const r=chosen;
    const rows=StudyRoutes.steps(book,r,route);
    const why=el('r-why');
    if (why) {
      const counts=new Map();
      for (const row of rows) for (const i of row.needs) if (uses[i]!=='known')
        counts.set(i,1+(counts.get(i)||0));
      const shared=[...counts].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1])[0];
      const summary=shared ? lang(
        shared[1]+' steps build on '+nameAt(shared[0])+'. ',
        shared[1]+' 个步骤共用「'+nameAt(shared[0])+'」。'):'';
      why.textContent=summary+why.dataset.explanation;
    }
    const box=el('r-steps');
    box.replaceChildren();
    const hints=[rows.length+lang(rows.length===1?' step':' steps',' 步'),m(r.total)];
    if (r.count>1) hints.push(lang(r.common.length+' in every fastest set','所有最短组合中都有 '+r.common.length+' 步'));
    el('r-plan-hint').textContent=hints.join(' · ');
    const pages=Math.ceil(rows.length/stepPageSize);
    stepPage=Math.max(0,Math.min(stepPage,pages-1));
    el('r-more').hidden=pages<=1;
    el('r-earlier').disabled=stepPage===0;
    el('r-later').disabled=stepPage+1>=pages;
    el('r-current').textContent=(stepPage+1)+' / '+pages;
    const start=stepPage*stepPageSize;
    for (let pos=start;pos<Math.min(start+stepPageSize,rows.length);pos++) {
      const step=rows[pos];
      const i=step.id;
      const item=node('li',undefined,'r-step');
      const label=node('label',undefined,'r-check'), check=node('input');
      check.type='checkbox'; check.checked=completed.has(pos);
      const num=String(pos+1).padStart(2,'0');
      check.setAttribute('aria-label',lang('Completed ','已完成 ')+num+' · '+nameAt(i));
      check.addEventListener('change',()=>{
        if (check.checked) completed.add(pos);
        else completed.delete(pos);
        showMarked();
      });
      label.append(node('span',num),check);
      const body=node('div',undefined,'r-step-main'), top=node('div',undefined,'r-row-top');
      const titleNode=node('strong',nameAt(i));
      titleNode.title=title(i);
      if (step.goal) titleNode.append(node('span',lang('Goal','目标'),'r-badge'));
      if (r.count>1 && !step.common) titleNode.append(node('span',lang('Varies','可替换'),'r-badge r-alt'));
      const start=windowed?lang('Window ','时段 ')+r.slots[pos]+' · ':'';
      const clock=windowed?'':' · '+step.from+'–'+step.until;
      top.append(titleNode,node('span',start+m(step.minutes)+clock,'r-dur'));
      body.append(top);
      if (step.needs.length) {
        const witnesses=step.needs.slice(0,40).map(id=>nameAt(id)+(uses[id]==='known'?lang(' (known)','（已掌握）'):''));
        body.append(node('p',lang('Uses ','先用到 ')+witnesses.join(lang(', ','、'))+(step.needs.length>40?lang(' … (first 40)',' …（前 40 项）'):'')));
      }
      if (book.notes[i].body) {
        const note=node('details');
        note.append(node('summary',lang('Read note','读笔记')));
        note.addEventListener('toggle',()=>{
          if (note.open && note.childElementCount===1) {
            const text=node('div',book.notes[i].body,'r-raw');
            text.tabIndex=0;
            note.append(text);
          }
        });
        body.append(note);
      }
      if (!step.goal) {
        const btn=node('button',lang('What if I skip this?','跳过这节会怎样？'),'r-small');
        btn.setAttribute('aria-label',btn.textContent+' · '+nameAt(i));
        btn.setAttribute('aria-expanded','false');
        const answer=node('p',undefined,'r-impact');
        answer.setAttribute('role','status');
        btn.onclick=()=>{
          const expand=btn.getAttribute('aria-expanded')!=='true';
          btn.setAttribute('aria-expanded',String(expand));
          answer.textContent=expand?impact(step):'';
        };
        body.append(btn,answer);
      }
      item.append(label,body); box.append(item);
    }
    showMarked();
  }
  function compare(r) {
    const area=el('r-compare');
    area.replaceChildren();
    el('r-baseline').hidden=r.goals.length<2;
    for (const row of r.separate) {
      area.append(node('h3',nameAt(row.goal)+' · '+m(row.total)),node('p',list(row.order)));
    }
    area.append(node('p',lang('Sum ','逐项相加 ')+m(r.sumAlone)+lang(' · after removing duplicates ',' · 去重后 ')+m(r.merged)+
      lang(' · after replanning ',' · 重新规划后 ')+m(r.total)));
    if (r.separate.some(row=>row.count>1)) area.append(node('p',lang(
      'At least one goal has tied fastest routes. The comparison uses the first one found. Other ties may share different topics.',
      '个别目标有并列最快的方案。这里取搜索遇到的第一个，换另一种并列方案时，共享的课程可能不同。')));
  }
  function clearMarks() {
    completed.clear(); stepPage=0;
    actualDates.clear();
    el('w-studied').replaceChildren();
    el('r-date').value='';
  }
  function run(clear=true) {
    if (clear) {clearMarks();route=0;}
    const opts=settings();
    const info=[''+book.notes.length+lang(' topics',' 篇笔记'),
      byRole('goal').length+lang(' goals',' 个目标'),
      byRole('known').length+lang(' known',' 篇已掌握'),
      byRole('avoid').length+lang(' skipped',' 篇跳过')];
    el('r-advice').textContent=info.join(' · ')+lang('. Time changes here leave your Markdown untouched.',
      '。在这里修改时间不会改动原文。');
    el('w-tools').hidden=true;
    el('r-baseline').hidden=windowed;
    el('w-json').hidden=!windowed;
    if(windowed)refreshWindowTitle();
    schedule=null;
    const r=chosen=(reading||dirty)?{status:'invalid',code:reading?'reading':'dirty'}:
      windowed?windowPlan(opts):StudyRoutes.plan(book,opts);
    el('r-bars').replaceChildren(); el('r-steps').replaceChildren(); el('r-compare').replaceChildren();
    el('r-walk').hidden=r.status!=='ok';
    if (r.status!=='ok') { problem(r);return; }
    if (route>=r.routes.length) {route=0;clearMarks();}
    if(windowed){
      el('r-variants').replaceChildren();
      windowScore();renderSteps();return;
    }
    score(r);
    const variants=el('r-variants');
    variants.replaceChildren();
    if (r.count>1) {
      const label=node('label',lang(r.count+' fastest sets','共有 '+r.count+' 种最短组合')), choices=node('select');
      choices.id=label.htmlFor='r-variant';
      for (const [k] of r.routes.entries()) choices.add(new Option(lang('Route ','方案 ')+(k+1),k));
      choices.value=String(route);
      choices.onchange=()=>{route=Number(choices.value);clearMarks();renderSteps();};
      variants.append(label,choices);
      if (r.count>r.routes.length) variants.append(node('p',lang('Showing the first 6 sets.','显示前 6 种方案。')));
    }
    compare(r); renderSteps();
  }
  function save(name,contents,type) {
    const a=node('a');
    a.href=URL.createObjectURL(new Blob([contents],{type}));
    a.download=name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  }
  function showMarked() {
    if (windowed) displayStudyDates();
    countMarked();
  }
  function countMarked() {
    el('r-marked').textContent=completed.size+lang(' completed',' 步已完成');
  }
  el('r-save').onclick=()=>{
    if(chosen.status!=='ok')return;
    if(windowed)save('fieldatlas-windows.md',StudySegments.checklist(book,schedule,zh),'text/markdown;charset=utf-8');
    else save('fieldatlas-plan.md',StudyRoutes.checklist(book,chosen,route,zh),'text/markdown;charset=utf-8');
  };
  el('r-date').oninput=countMarked;
  el('r-roster').onclick=()=>{
    if (chosen.status!=='ok') return;
    try {
      if (windowed && [...el('w-studied').querySelectorAll('input')].some(e=>!e.validity.valid)) {
        el('r-marked').textContent=explain('date');
        return;
      }
      const fallback=el('r-date').value;
      const entry=windowed?StudySegments.roster(chosen,[...completed],fallback,
        lengths.map((_,i)=>actualDates.get(i+1))):
        StudyRoutes.roster(chosen.routes[route].length,[...completed],fallback);
      save('study-dates.json',JSON.stringify(entry,null,2)+'\n','application/json');
      showMarked();
    } catch (err) { el('r-marked').textContent=explain(err.code); }
  };
  function showFileMessage() {
    const table={
      size:['Use up to 256 files, 2 MB in total and 1,000,000 characters.','最多 256 个文件、2 MB、100 万个字符。'],
      utf:['Could not read a file. Use UTF-8 text. Draft unchanged.','读取失败，请使用 UTF-8 文本。草稿未改变。'],
      empty:['Start with a nonempty note.','请先填写笔记内容。']
    };
    el('r-file-msg').textContent=lastError?lang(...table[lastError]):'';
  }
  function draft(value,error=null) {
    ticket++;
    reading=false; lastError=error; showFileMessage();
    if (value!==undefined) el('r-source').value=value;
    dirty=el('r-source').value!==source;
    run(false);
  }
  el('r-source').oninput=()=>draft();
  el('r-revert').onclick=()=>draft(source);
  el('r-files').onchange=async e=>{
    const files=[...e.target.files]; e.target.value='';
    if (!files.length) return;
    if (files.length>256||files.reduce((sum,f)=>sum+f.size,0)>2000000) {draft(undefined,'size');return;}
    const stamp=++ticket;
    reading=true;run(false);
    try {
      const result=await Promise.all(files.map(async f=>{
        const value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        if (value.includes('\0')) throw Error();
        return importedNote(f.name,value);
      }));
      if (stamp!==ticket) return;
      const joined=result.join('\n\n');
      if (joined.length>1000000) draft(undefined,'size');
      else draft(joined);
    } catch {if (stamp===ticket) draft(undefined,'utf');}
  };
  el('r-apply').onclick=()=>{
    const value=el('r-source').value;
    if (value.length>1000000) {draft(undefined,'size');return;}
    if (!value.trim()) {draft(undefined,'empty');return;}
    if (value.includes('\0')) {draft(undefined,'utf');return;}
    loadBook(value,[0]);
    if (chosen.status!=='ok') el('r-input').open=true;
    focus('r-result');
  };
  el('r-demo').onclick=()=>{loadBook(demos[sampleName()],[0,1],true); focus('r-result');};
  el('r-find').oninput=()=>{page=0;renderItems();};
  el('r-prev').onclick=()=>{page--;renderItems();focus('r-find');};
  el('r-next').onclick=()=>{page++;renderItems();focus('r-find');};
  el('r-earlier').onclick=()=>{stepPage--;renderSteps();focus('r-h-steps');};
  el('r-later').onclick=()=>{stepPage++;renderSteps();focus('r-h-steps');};
  el('r-edit').onclick=()=>focus('r-notes-title');
  el('r-go').onclick=()=>focus('r-result');
  el('r-reset').onclick=reset;
  el('r-budget').oninput=()=>run();
  el('r-jump').onclick=e=>{e.preventDefault();focus('r-result');};
  el('plan-map').onclick=()=>{
    if (!model.notes.length) {el('status').textContent='Build a nonempty map first.';return;}
    lastLang='';
    loadBook(builtSource,[selected]);
    location.hash='#route';
  };
  window.addEventListener('hashchange',display);
  display();
})();

// Inserted in the planner closure by build.cjs. Both views use the same
// notebook, role assignments and step checklist. Their budgets are separate.
let workspace = "route",
  windowed = false,
  normalBudget = "",
  windowBudget = "",
  schedule = null;
let lengths = ["14", "13", "16", "10"];
const deadlines = new Map();
const locked = new Set();
const actualDates = new Map();

function displayStudyDates() {
  const area = el("w-studied");
  area.replaceChildren();
  const slots = new Map();
  for (const pos of [...completed].sort((a, b) => a - b)) {
    const i = chosen.slots[pos];
    if (!slots.has(i)) slots.set(i, []);
    slots.get(i).push(String(pos + 1).padStart(2, "0"));
  }
  for (const i of actualDates.keys()) if (!slots.has(i)) actualDates.delete(i);
  for (const [i, steps] of slots) {
    const row = node("div", undefined, "w-day");
    const label = node("label", lang("Window ", "时段 ") + i);
    const group = steps.length === 1 ? lang("Step ", "步骤 ") : lang("Steps ", "步骤 ");
    label.append(node("span", group + steps.join(" · ")));
    const input = node("input");
    input.id = label.htmlFor = "w-day-" + i;
    input.type = "date";
    input.min = el("r-date").min;
    input.max = el("r-date").max;
    input.value = actualDates.get(i) || "";
    input.oninput = () => {
      actualDates.set(i, input.value);
      countMarked();
    };
    row.append(label, input);
    area.append(row);
  }
}

function enterWorkspace(target) {
  if (windowed) windowBudget = el("r-budget").value;
  else normalBudget = el("r-budget").value;
  workspace = target;
  windowed = workspace !== "route";
  el("r-budget").value = windowed ? windowBudget : normalBudget;
  if (target === "minute" || target === "locked") el("w-move").value = "1";
  if (target === "locked" && example && lengths.length >= 2) locked.add(2);
  if (target === "early" && example && uses[0] === "goal" && lengths.length >= 2) {
    deadlines.set(0, 2);
    el("w-deadlines").open = true;
  }
}

function windowText() {
  el("w-switch").href = (windowed ? "#route" : "#windows") + lang("", "-zh");
  el("w-switch").textContent = windowed
    ? lang("One session", "连续学习")
    : lang("Fit short breaks", "分段学习");
  el("w-settings").hidden = !windowed;
  el("r-oneday").hidden = windowed;
  el("w-manydays").hidden = !windowed;
  root.classList.toggle("using-windows", windowed);
  if (!windowed) return;
  document.title = lang("FieldAtlas · Study windows", "FieldAtlas · 分段学习");
  el("r-date-label").textContent = lang("Shared date", "统一日期");
  el("r-best").textContent = lang("Your study windows", "分段安排");
  el("r-budget-label").textContent = lang("Study cap (optional)", "学习上限（选填）");
  el("r-edit").textContent = lang("Edit windows ↓", "调整空档 ↓");
}
function refreshWindowTitle() {
  const exact =
    example &&
    lengths.join(",") === "14,13,16,10" &&
    uses.join(",") === "goal,goal,open,open,open,open" &&
    costs.join(",") === "8,10,14,16,14,6" &&
    deadlines.size === 0 &&
    !el("r-budget").value.trim() &&
    !dirty &&
    !reading &&
    Number.isInteger(val(el("w-move").value)) &&
    val(el("w-move").value) <= StudySegments.LIMIT.day * StudySegments.LIMIT.windows;
  if (exact && locked.size === 1 && locked.has(2)) {
    el("r-title").textContent = lang(
      "Lock one break. Move six minutes.",
      "第二段不动，就得挪 6 分钟。",
    );
    el("r-sub").textContent = lang(
      "The second break must stay at 13 minutes. Can the 38-minute route still fit? Try unlocking it.",
      "第二段只有 13 分钟，无法挪用。还能排下 38 分钟的路线吗？试试解锁第二段。",
    );
    return;
  }
  const simple = exact && !locked.size;
  el("r-title").textContent = simple
    ? lang("Move one minute. Save ten.", "挪 1 分钟，少学 10 分钟。")
    : lang("Fit whole lessons into short breaks.", "把整节课排进空档。");
  el("r-sub").textContent = simple
    ? lang(
        "53 free minutes in four windows. Can you fit a 38-minute route without splitting a lesson?",
        "四段空档共 53 分钟。每节课都要连续完成，38 分钟的路线能排下吗？",
      )
    : lang(
        "Choose study windows in order. Compare unused time with extra minutes you actually need.",
        "按顺序填写每段空档，区分可挪用的时间和还要增加的时间。",
      );
}

function resetWindows() {
  deadlines.clear();
  locked.clear();
  if (example && workspace === "locked") locked.add(2);
  const early = example && workspace === "early";
  if (early) deadlines.set(0, 2);
  el("w-deadlines").open = early;
  el("w-details").open = false;
  lengths = example ? ["14", "13", "16", "10"] : ["25", "25", "25"];
  el("w-move").value = example && ["minute", "locked"].includes(workspace) ? "1" : "0";
  syncWindows();
}

function validLength(raw) {
  const n = val(raw);
  return Number.isInteger(n) && n <= StudySegments.LIMIT.day;
}

function readCapacity() {
  const valid = lengths.every(validLength);
  el("w-capacity").textContent = valid ? m(lengths.reduce((s, v) => s + val(v), 0)) : "—";
  el("w-move").setAttribute(
    "aria-invalid",
    String(!(val(el("w-move").value) <= StudySegments.LIMIT.day * StudySegments.LIMIT.windows)),
  );
}

function syncDeadlines() {
  const dates = el("w-dates"),
    goals = byRole("goal");
  dates.replaceChildren();
  el("w-count").textContent = deadlines.size ? " · " + deadlines.size : "";
  if (!goals.length || goals.length > StudyRoutes.LIMIT.goals)
    dates.append(node("p", explain("goals")));
  else
    for (const id of goals) {
      const row = node("div", undefined, "w-goal");
      const label = node("label", nameAt(id)),
        select = node("select");
      label.htmlFor = select.id = "w-by-" + id;
      select.add(new Option(lang("No deadline", "不限"), ""));
      for (let i = 1; i <= lengths.length; i++)
        select.add(new Option(lang("Window ", "时段 ") + i, String(i)));
      select.value = String(deadlines.get(id) || "");
      select.onchange = () => {
        if (select.value) deadlines.set(id, Number(select.value));
        else deadlines.delete(id);
        el("w-count").textContent = deadlines.size ? " · " + deadlines.size : "";
        updateRemoval();
        run();
      };
      row.append(label, select);
      dates.append(row);
    }
  updateRemoval();
}
function updateRemoval() {
  const due = [...deadlines.values()].includes(lengths.length);
  const pinned = due || locked.has(lengths.length);
  el("w-less").disabled = lengths.length === 1 || pinned;
  el("w-less").textContent = due
    ? lang("Last window has a deadline", "末段有截止目标")
    : pinned
      ? lang("Last window locked", "末段已锁定")
      : lang("Remove last", "移除末段");
}
function syncWindows() {
  const inputs = el("w-windows");
  inputs.replaceChildren();
  lengths.forEach((raw, i) => {
    const field = node("div"),
      label = node("label", lang("Window ", "时段 ") + (i + 1)),
      box = node("input");
    box.id = label.htmlFor = "w-time-" + (i + 1);
    box.type = "text";
    box.autocomplete = "off";
    box.inputMode = "numeric";
    box.maxLength = 4;
    box.value = raw;
    box.setAttribute("aria-invalid", String(!validLength(raw)));
    box.oninput = () => {
      lengths[i] = box.value;
      box.setAttribute("aria-invalid", String(!validLength(box.value)));
      readCapacity();
      run();
    };
    const lock = node("button", undefined, "w-lock");
    lock.type = "button";
    lock.id = "w-lock-" + (i + 1);
    lock.setAttribute("aria-describedby", "w-help");
    lock.setAttribute("aria-label", lang("Lock window ", "锁定时段 ") + (i + 1));
    const buttonText = () => {
      const on = locked.has(i + 1);
      lock.textContent = (on ? "✓ " : "") + lang("Lock", "锁定");
      lock.setAttribute("aria-pressed", String(on));
    };
    buttonText();
    lock.onclick = () => {
      if (locked.has(i + 1)) locked.delete(i + 1);
      else locked.add(i + 1);
      buttonText();
      updateRemoval();
      run();
    };
    field.append(label, box, lock);
    inputs.append(field);
  });
  el("w-more").disabled = lengths.length >= StudySegments.LIMIT.windows;
  readCapacity();
  syncDeadlines();
}
function timeOptions(opts) {
  return {
    ...opts,
    windows: lengths.map(val),
    move: val(el("w-move").value),
    due: [...deadlines],
    locked: [...locked],
  };
}
function windowPlan(opts) {
  schedule = StudySegments.plan(book, timeOptions(opts));
  if (schedule.status !== "ok") return schedule;
  return StudySegments.itinerary(book, schedule);
}
function windowImpact(opts) {
  const alt = StudySegments.plan(book, timeOptions(opts));
  if (alt.status !== "ok") return explain(alt.code || alt.status);
  const order = StudySegments.itinerary(book, alt).routes[0];
  return (
    lang("Study ", "学习 ") +
    m(alt.total) +
    lang(" · moved ", " · 挪用 ") +
    m(alt.moved) +
    lang(" · extra ", " · 另需 ") +
    m(alt.added) +
    (alt.over ? lang(" · over cap ", " · 超学习上限 ") + m(alt.over) : "") +
    " · " +
    list(order)
  );
}
function showBlocks(result) {
  const point = result.frontier[result.index],
    bars = el("r-bars");
  const max = Math.max(1, ...result.windows, ...result.adjusted);
  const rows = node("ol", undefined, "w-plan");
  point.blocks.forEach((block, i) => {
    const before = result.windows[i],
      after = result.adjusted[i],
      used = point.used[i];
    const item = node("li"),
      number = node("span", String(i + 1).padStart(2, "0"), "w-number");
    const detail = node("div"),
      line = node("div", undefined, "w-line");
    const text =
      (locked.has(i + 1) ? lang("Locked · ", "锁定 · ") : "") +
      (block.length ? list(block.map(([id]) => id)) : lang("Free", "留空"));
    line.append(node("span", text), node("span", used + " / " + m(after), "w-used"));
    const track = node("div", undefined, "w-track");
    track.setAttribute("aria-hidden", "true");
    const full = node("div", undefined, "w-full");
    full.style.width = (100 * after) / max + "%";
    for (const [id, time] of block) {
      const part = node("span", undefined, result.goals.includes(id) ? "w-finish" : "w-study");
      part.style.width = (100 * time) / after + "%";
      full.append(part);
    }
    track.append(full);
    if (before !== after) {
      const mark = node("span", undefined, "w-mark");
      mark.style.left = "calc(" + (100 * before) / max + "% - 1px)";
      track.append(mark);
    }
    detail.append(line, track);
    if (before !== after) {
      const delta = node("div", undefined, "w-shift");
      delta.append(node("span", lang("Length · ", "时长 · ") + before + " → " + m(after)));
      if (result.extra[i]) delta.append(node("b", lang("Needs ", "另需 ") + m(result.extra[i])));
      detail.append(delta);
    }
    const by = result.due.filter(([, s]) => s === i + 1).map(([id]) => id);
    if (by.length)
      detail.append(node("div", lang("Due here · ", "截止目标 · ") + list(by), "w-byline"));
    item.append(number, detail);
    rows.append(item);
  });
  const legend = node("div", undefined, "w-legend");
  for (const [cls, text] of [
    ["w-study", lang("Preparation", "准备")],
    ["w-finish", lang("Goal", "目标")],
    ["w-free", lang("Unused", "空闲")],
  ]) {
    const label = node("span", text);
    label.prepend(node("i", undefined, cls));
    legend.append(label);
  }
  if (result.added || result.moved)
    legend.append(node("span", lang("White mark · original limit", "白线 · 原空档长度")));
  bars.append(rows, legend);
}
function windowScore() {
  const r = schedule;
  const flexible = StudySegments.choose(r, StudySegments.LIMIT.day * StudySegments.LIMIT.windows);
  const fast = r.frontier[flexible.index];
  const fixed = StudySegments.choose(r, 0);
  const title = node("div", undefined, "r-score w-score"),
    duration = node("span"),
    flags = node("span", undefined, "r-status");
  duration.append(node("strong", String(r.total)), lang(" min", " 分钟"));
  const chip = (label, alert = false) =>
    flags.append(node("span", label, alert ? "r-over" : "r-gain"));
  if (r.fits) chip(lang("Fits", "排得下"));
  if (r.over) chip(lang("Over study cap by ", "超学习上限 ") + m(r.over), true);
  if (r.moved) chip(lang("Moved ", "挪用 ") + m(r.moved));
  if (r.added) chip(lang("Add ", "另需 ") + m(r.added), true);
  if (fixed.total > r.total) chip(lang("Save ", "节省 ") + m(fixed.total - r.total));
  title.append(duration, flags);
  const status = node("div", undefined, "w-status");
  status.append(title);
  if (r.transfer.length) {
    const lines = node("ul", undefined, "w-transfers");
    for (const { from, to, minutes } of r.transfer)
      lines.append(
        node(
          "li",
          lang("Window ", "时段 ") +
            from +
            " → " +
            lang("window ", "时段 ") +
            to +
            " · " +
            m(minutes),
        ),
      );
    status.append(lines);
  }
  el("r-summary").replaceChildren(status);
  showBlocks(r);
  const offer = el("w-offer");
  offer.replaceChildren();
  const required = fast.toMove,
    shifted = r.move > 0;
  if (!r.fits) {
    offer.append(node("b", lang("Proposal only", "仅为调整建议")));
    const note = r.over
      ? lang(
          "The fastest route already exceeds the study cap. Increase it or narrow the goals.",
          "最快方案也超出学习上限。请调高上限或减少目标。",
        )
      : r.locked.length && r.frontier[r.index].shortage > 0
        ? lang(
            "Even unlimited transfers cannot fill these gaps in this plan. Locked minutes stay in their original windows.",
            "这条方案即使不限挪用量，也还需增加时间。锁定时段里的空余时间不能挪走。",
          )
        : r.total > r.capacity
          ? lang(
              "The selected plan needs more time than the original windows contain. Moving minutes alone cannot make this plan fit.",
              "选中的方案超出了原有空档总时长。仅靠挪动无法让这条路线排下。",
            )
          : lang(
              "There is enough time in total, but the allowed transfers are too small.",
              "总时长足够，但目前允许挪用的时间不够。",
            );
    offer.append(node("p", note));
  } else if (fast.total < r.total) {
    offer.append(
      node(
        "b",
        lang("Why not the ", "为什么 ") + m(fast.total) + lang(" route?", " 的路线排不下？"),
      ),
    );
    const group = fast.used
      .map((v, i) =>
        v > r.windows[i]
          ? lang(
              "window " + (i + 1) + " from " + r.windows[i] + " to " + v + " min",
              "第 " + (i + 1) + " 段从 " + r.windows[i] + " 调到 " + v + " 分钟",
            )
          : null,
      )
      .filter(Boolean);
    offer.append(
      node(
        "p",
        lang("A shortest plan needs at least ", "最短路线至少要挪 ") +
          m(required) +
          lang(" moved. Extend ", "。例如把") +
          group.join(lang(", ", "、")) +
          lang(".", "。"),
      ),
    );
  } else if (fixed.total > r.total || fixed.added > r.added) {
    offer.append(
      node(
        "b",
        lang("The total free time stayed at ", "空档总时长仍为 ") + m(r.capacity) + lang(".", "。"),
      ),
    );
    offer.append(
      node(
        "p",
        fixed.added
          ? lang(
              "With fixed windows, the best proposal needs ",
              "固定时段时，最优建议还需额外增加 ",
            ) +
              m(fixed.added) +
              lang(".", "。")
          : lang("The fixed plan takes ", "固定时段需学习 ") +
              m(fixed.total) +
              lang(". This route takes ", "。现在只需 ") +
              m(r.total) +
              lang(".", "。"),
      ),
    );
  } else {
    offer.append(node("b", lang("Shortest route fits.", "最短路线排得下。")));
    offer.append(
      node(
        "p",
        lang("Free minutes after studying · ", "学完还剩 ") +
          m(r.capacity - r.total) +
          lang(".", "。"),
      ),
    );
  }
  const adjust = el("w-adjust");
  adjust.hidden = !required && !shifted;
  const increase = r.move < required;
  adjust.textContent = increase
    ? lang("Allow ", "允许挪用 ") + m(required)
    : lang("Restore fixed windows", "恢复固定空档");
  adjust.onclick = () => {
    const v = increase ? required : 0;
    el("w-move").value = String(v);
    readCapacity();
    run();
    if (adjust.hidden || el("w-tools").hidden) focus("r-result");
    else adjust.focus({ preventScroll: true });
  };
  const early = el("w-early");
  early.hidden = !(example && uses[0] === "goal" && lengths.length >= 2);
  early.textContent =
    deadlines.get(0) === 2
      ? lang("Remove lab deadline", "取消单摆期限")
      : lang("Pendulum by window 2", "前两段做完单摆");
  el("w-tools").hidden = false;
  const why = el("w-reasons");
  why.replaceChildren();
  why.append(
    node(
      "p",
      lang(
        "Each row is a possible route. A deficit counts minutes over the original limit in each window. Only unlocked windows can cover gaps elsewhere.",
        "每行是一种安排。先把每段超出原空档的分钟数相加。其他未锁定时段的空余时间可以挪来补足。",
      ),
    ),
  );
  if (r.pressure) {
    const evidence = node("div", undefined, "w-bound");
    evidence.append(
      node("b", lang("The shortest route in the original windows", "最短路线放回原空档")),
    );
    const proof = r.pressure;
    if (proof.kind === "crowded") {
      const names = proof.topics.map(nameAt).join(lang(", ", "、"));
      evidence.append(
        node(
          "p",
          lang(
            names +
              " need " +
              proof.needed +
              " minutes. Even without other competition, they must fit between study minutes " +
              proof.from +
              " and " +
              proof.until +
              ". Only " +
              proof.available +
              " minutes are available there.",
            "「" +
              names +
              "」合计需要 " +
              proof.needed +
              " 分钟。即使不考虑其他课程争用时间，也只能安排在累计可用时间的第 " +
              proof.from +
              " 至 " +
              proof.until +
              " 分钟之间，只剩 " +
              proof.available +
              " 分钟。",
          ),
        ),
      );
    } else {
      const name = nameAt(proof.id);
      evidence.append(
        node(
          "p",
          lang(
            name +
              " needs " +
              proof.minutes +
              " uninterrupted minutes. Prerequisites push the earliest possible start to at least minute " +
              proof.from +
              ". No single opening then fits before minute " +
              proof.until +
              ".",
            "「" +
              name +
              "」需要连续 " +
              proof.minutes +
              " 分钟。按累计可用时间算，最早也要等到第 " +
              proof.from +
              " 分钟才能开始，无法在第 " +
              proof.until +
              " 分钟前找到足够长的连续空档。",
          ),
        ),
      );
    }
    evidence.append(
      node(
        "p",
        lang(
          "Times count free minutes only. Moving a window can bring a prerequisite forward, so these gaps may shrink when you shift even one minute.",
          "这里只累计空档内的分钟数。即使只挪一分钟，也可能让整节先修课提前完成，改变后续空档。",
        ),
      ),
    );
    why.prepend(evidence);
  }
  const points = node("ol");
  for (const [idx, point] of r.frontier.entries()) {
    const row = node("li");
    const fix = StudySegments.allocation(r.windows, point, r.move, r.locked);
    const label = m(point.total) + (idx === r.index ? lang(" · selected", " · 当前") : "");
    row.append(
      node("b", label),
      node("div", list(point.blocks.flatMap((block) => block.map(([id]) => id)))),
      node("div", lang("Used by window · ", "依次用时 · ") + point.used.join(" / ")),
      node(
        "div",
        lang("Deficit ", "总缺口 ") +
          m(point.deficit) +
          lang(" · moved ", " · 挪用 ") +
          m(fix.moved) +
          lang(" · extra ", " · 另需 ") +
          m(fix.added),
      ),
    );
    points.append(row);
  }
  why.append(
    points,
    node(
      "p",
      lang(
        "Plans first minimize the time over your study cap, then extra minutes, then study time. Transfers are limited by your allowance. Check actual availability before changing a calendar.",
        "先尽量不超学习上限，再尽量少加时间，最后选学习时间更短的方案。挪用量受设置限制，实际日历还要自行核对。",
      ),
    ),
  );
  why.append(
    node(
      "p",
      lang(
        "The JSON download contains numbered topics, estimates, choices and schedules. It omits note titles and text.",
        "编号方案 JSON 包括课题编号、用时、选择和各段安排，不含笔记标题和正文。",
      ),
    ),
  );
}
el("w-more").onclick = () => {
  if (lengths.length < StudySegments.LIMIT.windows) {
    lengths.push("25");
    syncWindows();
    run();
    el("w-time-" + lengths.length).focus();
  }
};
el("w-less").onclick = () => {
  if (
    lengths.length <= 1 ||
    locked.has(lengths.length) ||
    [...deadlines.values()].includes(lengths.length)
  )
    return;
  lengths.pop();
  syncWindows();
  run();
  el("w-time-" + lengths.length).focus();
};
el("w-move").oninput = () => {
  readCapacity();
  run();
};
el("w-early").onclick = () => {
  if (deadlines.get(0) === 2) deadlines.delete(0);
  else deadlines.set(0, 2);
  el("w-deadlines").open = deadlines.size > 0;
  syncDeadlines();
  run();
  el("w-early").focus({ preventScroll: true });
};
el("w-json").onclick = () => {
  if (windowed && schedule?.status === "ok")
    save("fieldatlas-windows.json", JSON.stringify(schedule, null, 2) + "\n", "application/json");
};

"use strict";

// Free time is often several short breaks. Each topic must finish in one
// break. Within a break, prerequisite steps can precede their consumers.
const StudySegments = ((Routes) => {
  const LIMIT = Object.freeze({
    windows: 16,
    topics: 30,
    day: 1440,
    labels: 180000,
    work: 4500000,
  });
  const stop = (code) => {
    throw Object.assign(Error(code), { code });
  };
  const integer = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  const sum = (values) => values.reduce((a, b) => a + b, 0);

  function setup(model, options) {
    const graph = Routes.prepare(model, options);
    const { windows, due = [], move = 0, locked = [] } = options;
    if (
      !Array.isArray(windows) ||
      !windows.length ||
      windows.length > LIMIT.windows ||
      !Array.from(windows).every((x) => integer(x, LIMIT.day))
    )
      stop("windows");
    if (!integer(move, LIMIT.day * LIMIT.windows)) stop("move");
    if (
      !Array.isArray(locked) ||
      locked.length > windows.length ||
      !Array.from(locked).every((i) => integer(i, windows.length) && i > 0) ||
      new Set(locked).size !== locked.length
    )
      stop("locked");
    if (!Array.isArray(due) || due.length > options.goals.length) stop("due");
    const deadlines = new Map();
    for (const pair of due) {
      if (!Array.isArray(pair) || pair.length !== 2) stop("due");
      const [id, end] = pair;
      if (!options.goals.includes(id) || deadlines.has(id) || !integer(end, windows.length) || !end)
        stop("due");
      deadlines.set(id, end);
    }
    if (graph.status === "blocked") return graph;
    const { goals, learned, gates, minutes, budget } = graph;
    // prepare() resolved known and excluded topics and discarded unreachable
    // alternatives. Nothing outside this closure can help an optimal route.
    const live = new Set(goals.filter((i) => !learned.has(i)));
    for (const i of live) {
      const { must, any } = gates[i];
      for (const x of must) live.add(x);
      for (const group of any) for (const x of group) live.add(x);
      if (live.size > LIMIT.topics) stop("scope");
    }
    const ids = [...live].sort((a, b) => a - b);
    const bits = new Map(ids.map((id, i) => [id, 1 << i]));
    const mask = (arr) => arr.reduce((s, id) => s | (bits.get(id) || 0), 0);
    const rows = ids.map((id) => ({
      id,
      bit: bits.get(id),
      minutes: minutes[id],
      must: mask(gates[id].must),
      any: [...new Set(gates[id].any.map(mask))],
    }));
    const required = windows.map((_, i) =>
      mask(goals.filter((id) => (deadlines.get(id) ?? windows.length) <= i + 1)),
    );
    return {
      goals,
      known: [...learned].sort((a, b) => a - b),
      goalMask: mask(goals),
      rows,
      required,
      windows: [...windows],
      capacity: sum(windows),
      locked: [...locked].sort((a, b) => a - b),
      budget,
      due: [...deadlines].sort(([a], [b]) => a - b),
      move,
    };
  }

  // For identical completed sets in the same window, a smaller load leaves
  // more room for every continuation. A smaller deficit needs no more
  // transfers, and less study in flexible windows needs no more new time.
  // Remember both. Spare time in a locked window cannot pay another bill.
  function search(graph) {
    const { windows, rows, goalMask, required } = graph;
    const flexible = windows.map((_, i) => !graph.locked.includes(i + 1));
    const movableCapacity = sum(windows.filter((_, i) => flexible[i]));
    let labels = 0,
      work = 0;
    function charge(n = 1) {
      if ((work += n) > LIMIT.work) stop("complexity");
    }
    const done = new Map();
    function put(layer, mask, i, load, total, deficit, flex, tail) {
      charge();
      if ((mask & goalMask) === goalMask) {
        // At equal study time, a larger deficit may still need fewer extra
        // minutes if more of the work fits inside the fixed windows.
        const shortage = Math.max(0, flex - movableCapacity);
        const list = done.get(total) || [];
        charge(list.length * 2);
        if (list.some((p) => p.deficit <= deficit && p.shortage <= shortage)) return;
        const best = list.filter((p) => p.deficit < deficit || p.shortage < shortage);
        best.push({ total, deficit, shortage, tail });
        done.set(total, best);
        return;
      }
      if (!layer.has(mask)) layer.set(mask, new Array(windows.length));
      const bins = layer.get(mask);
      const candidates = bins[i] || (bins[i] = []);
      charge(candidates.length * 2);
      for (const p of candidates)
        if (p.load <= load && p.deficit <= deficit && p.flex <= flex) return;
      if (++labels > LIMIT.labels) stop("complexity");
      let keep = 0;
      for (const p of candidates)
        if (p.load < load || p.deficit < deficit || p.flex < flex) candidates[keep++] = p;
      candidates.length = keep;
      candidates.push({ load, total, deficit, flex, tail });
    }
    let layer = new Map();
    put(layer, 0, 0, 0, 0, 0, 0, null);
    while (layer.size) {
      const next = new Map();
      for (const [mask, bins] of layer) {
        charge(rows.length);
        const ready = rows.filter((row) => {
          if (row.bit & mask || (row.must & mask) !== row.must) return false;
          charge(row.any.length);
          return row.any.every((group) => group & mask);
        });
        for (let i = 0; i < windows.length; i++) {
          if (!bins[i]) continue;
          for (const p of bins[i]) {
            // Advancing a window keeps this layer and closes its capacity.
            if (i + 1 < windows.length && (mask & required[i]) === required[i])
              put(layer, mask, i + 1, 0, p.total, p.deficit, p.flex, p.tail);
            const available = Math.max(0, windows[i] - p.load);
            charge(ready.length);
            for (const row of ready) {
              const load = p.load + row.minutes;
              if (load > (flexible[i] ? LIMIT.day : windows[i])) continue;
              const more = Math.max(0, row.minutes - available);
              const flex = p.flex + (flexible[i] ? row.minutes : 0);
              put(next, mask | row.bit, i, load, p.total + row.minutes, p.deficit + more, flex, {
                id: row.id,
                window: i,
                minutes: row.minutes,
                prev: p.tail,
              });
            }
          }
        }
      }
      layer = next;
    }
    // Increasing any of these three costs can never help the objective.
    // Sorting also settles ties in added minutes by duration, then by moves.
    const frontier = [];
    const ordered = [...done.values()]
      .flat()
      .sort((a, b) => a.total - b.total || a.deficit - b.deficit || a.shortage - b.shortage);
    for (const candidate of ordered) {
      const { tail, total, deficit, shortage } = candidate;
      charge(frontier.length);
      if (frontier.some((q) => q.deficit <= deficit && q.shortage <= shortage)) continue;
      const blocks = windows.map(() => []);
      for (let step = tail; step; step = step.prev)
        blocks[step.window].push([step.id, step.minutes]);
      for (const block of blocks) block.reverse();
      const used = blocks.map((block) => sum(block.map(([, time]) => time)));
      frontier.push({ total, deficit, shortage, toMove: deficit - shortage, blocks, used });
    }
    return { frontier, labels };
  }

  // A minute of unused capacity may pay for one minute of deficit elsewhere.
  // Construct an actual transfer plan. No donor or recipient is double-counted.
  function allocation(windows, point, move, locked = []) {
    const remaining = windows.map((w, i) =>
      locked.includes(i + 1) ? 0 : Math.max(0, w - point.used[i]),
    );
    const transfer = [],
      extra = windows.map(() => 0),
      adjusted = windows.slice();
    let left = move,
      donor = 0;
    for (let i = 0; i < windows.length; i++) {
      let gap = Math.max(0, point.used[i] - windows[i]);
      while (left && gap) {
        while (donor < remaining.length && !remaining[donor]) donor++;
        if (donor >= remaining.length) break;
        const amount = Math.min(gap, left, remaining[donor]);
        remaining[donor] -= amount;
        adjusted[donor] -= amount;
        adjusted[i] += amount;
        left -= amount;
        gap -= amount;
        transfer.push({ from: donor + 1, to: i + 1, minutes: amount });
      }
      extra[i] = gap;
      adjusted[i] += gap;
    }
    return { transfer, extra, adjusted, moved: move - left, added: sum(extra) };
  }

  function choose(result, move) {
    if (result.status !== "ok" || !integer(move, LIMIT.day * LIMIT.windows)) stop("move");
    const { budget, windows, frontier } = result;
    let best = null;
    for (const [index, p] of frontier.entries()) {
      const over = budget === null ? 0 : Math.max(0, p.total - budget);
      const added = Math.max(p.shortage, p.deficit - move);
      if (!best || over < best.over || (over === best.over && added < best.added))
        best = { index, total: p.total, over, added };
    }
    const repair = allocation(windows, frontier[best.index], move, result.locked);
    return { ...result, move, ...best, ...repair, fits: best.over === 0 && repair.added === 0 };
  }

  // Explain some failures without enumerating orders. Count only available
  // minutes, concatenating the windows. Ignore competition for time while
  // deriving optimistic prerequisite finish times for this *one* topic set.
  function pressure(graph, point) {
    if (!point.deficit) return null;
    const ordered = new Set(point.blocks.flatMap((b) => b.map(([id]) => id)));
    const tasks = graph.rows.filter((row) => ordered.has(row.id));
    const ends = new Map(tasks.map((row) => [row.id, 0]));
    const due = new Map(graph.due);
    let total = 0;
    const stops = graph.windows.map((w) => (total += w));
    const when = (id) => stops[(due.get(id) || stops.length) - 1];
    const complete = (ready, duration) => {
      let start = 0;
      for (const end of stops) {
        const finish = Math.max(ready, start) + duration;
        if (finish <= end) return finish;
        start = end;
      }
      return Infinity;
    };
    const parentEnd = (group, any) => {
      let best = any ? Infinity : 0;
      for (const x of tasks) {
        if (!(group & x.bit)) continue;
        const at = ends.get(x.id);
        best = any ? Math.min(best, at) : Math.max(best, at);
      }
      return best;
    };
    const release = (t) =>
      t.any.reduce((v, g) => Math.max(v, parentEnd(g, true)), parentEnd(t.must, false));
    for (let pass = 0; pass < tasks.length; pass++) {
      let stable = true;
      for (const task of tasks) {
        const start = release(task),
          finish = complete(start, task.minutes);
        if (finish > when(task.id))
          return {
            kind: "window",
            id: task.id,
            minutes: task.minutes,
            from: start,
            until: when(task.id),
            earliestFinish: Number.isFinite(finish) ? finish : null,
          };
        if (finish > ends.get(task.id)) {
          ends.set(task.id, finish);
          stable = false;
        }
      }
      if (stable) break;
    }
    let best = null;
    const intervals = tasks.map((t) => ({
      id: t.id,
      minutes: t.minutes,
      from: release(t),
      until: when(t.id),
    }));
    for (const from of new Set([0, ...intervals.map((x) => x.from)])) {
      for (const until of new Set(intervals.map((x) => x.until))) {
        if (until <= from) continue;
        const inside = intervals.filter((t) => t.from >= from && t.until <= until);
        const needed = sum(inside.map((t) => t.minutes)),
          available = until - from;
        if (needed <= available || (best && needed - available <= best.needed - best.available))
          continue;
        best = { kind: "crowded", from, until, needed, available, topics: inside.map((t) => t.id) };
      }
    }
    return best;
  }

  function plan(model, options = {}) {
    try {
      const graph = setup(model, options);
      if (graph.status === "blocked") return graph;
      const { goals, known, windows, budget, due, capacity, move, locked } = graph;
      const { frontier, labels } = search(graph);
      if (!frontier.length) return { status: "blocked", code: locked.length ? "fixed" : "day" };
      return choose(
        {
          status: "ok",
          format: "fieldatlas-windows/1",
          goals,
          known,
          windows,
          locked,
          budget,
          due,
          capacity,
          frontier,
          labels,
          pressure: pressure(graph, frontier[0]),
        },
        move,
      );
    } catch (e) {
      if (!e.code) throw e;
      return {
        status: ["complexity", "scope"].includes(e.code) ? "limit" : "invalid",
        code: e.code,
      };
    }
  }
  function itinerary(model, report) {
    if (report.status !== "ok") stop("result");
    const point = report.frontier[report.index];
    const order = point.blocks.flatMap((block) => block.map(([id]) => id));
    const minutes = model.notes.map((note) => note.minutes);
    for (const block of point.blocks) for (const [id, amount] of block) minutes[id] = amount;
    return {
      status: "ok",
      goals: report.goals,
      known: report.known,
      routes: [order],
      common: order,
      total: point.total,
      count: 1,
      minutes,
      slots: point.blocks.flatMap((block, i) => block.map(() => i + 1)),
    };
  }

  // Days are indexed by window, including empty windows. Only checked steps
  // become records. Never infer a study date from the proposed schedule.
  function roster(course, positions, fallback, days = []) {
    if (!Array.isArray(course?.slots) || !Array.isArray(days)) stop("completed");
    return Routes.rosterForSteps(course.slots.length, positions, (i) => {
      const slot = course.slots[i];
      if (!integer(slot, LIMIT.windows) || !slot) stop("completed");
      const day = days[slot - 1];
      return day == null || day === "" ? fallback : day;
    });
  }

  function checklist(model, report, zh = false) {
    const tr = (en, cn) => (zh ? cn : en);
    const course = itinerary(model, report);
    const raw = Routes.checklist(model, course, 0, zh).split("\n");
    const lines = [
      tr("# Study windows", "# 分段学习清单"),
      "",
      report.fits
        ? tr("Fits the selected limits.", "符合所选限制。")
        : tr("Proposal only. Adjust the limits before using it.", "调整建议，尚未满足现有条件。"),
      tr("Study minutes · ", "学习分钟数 · ") + report.total,
      tr("Moved minutes · ", "挪动分钟数 · ") + report.moved,
      tr("Extra minutes needed · ", "还需增加分钟数 · ") + report.added,
    ];
    if (report.budget !== null)
      lines.push(
        tr("Study limit · ", "学习上限 · ") +
          report.budget +
          tr(" min. Over by ", " 分钟。超出 ") +
          report.over +
          tr(" min.", " 分钟。"),
      );
    for (const x of report.transfer)
      lines.push(
        tr("Move ", "挪动 ") +
          x.minutes +
          tr(" min · window ", " 分钟 · 时段 ") +
          x.from +
          " → " +
          x.to,
      );
    const known = raw.find((line) => line.startsWith(zh ? "已掌握" : "Assumed known"));
    if (known) lines.push("", known);
    const tasks = raw.filter((line) => line.startsWith("- [ ]"));
    const point = report.frontier[report.index];
    let j = 0;
    for (const [i, block] of point.blocks.entries()) {
      lines.push(
        "",
        tr("## Window ", "## 时段 ") +
          (i + 1) +
          " · " +
          report.windows[i] +
          " → " +
          report.adjusted[i] +
          tr(" min", " 分钟") +
          (report.locked.includes(i + 1) ? tr(" · locked", " · 已锁定") : ""),
        "",
      );
      if (report.extra[i])
        lines.push(
          tr("Add ", "需增加 ") +
            report.extra[i] +
            tr(" min before using this window.", " 分钟才可按此执行。"),
          "",
        );
      for (const _ of block) lines.push(tasks[j++]);
      if (!block.length) lines.push(tr("Free", "留空"));
      const by = report.due.filter(([, end]) => end === i + 1);
      if (by.length)
        lines.push(
          "",
          tr("Due by the end of this window · notes ", "本时段结束前需完成 · 笔记 ") +
            by.map(([id]) => id + 1).join(", "),
        );
    }
    return lines.join("\n") + "\n";
  }

  return { plan, choose, allocation, itinerary, checklist, roster, LIMIT };
})(typeof module !== "undefined" && module.exports ? require("./routes.cjs") : StudyRoutes);
if (typeof module !== "undefined" && module.exports) module.exports = StudySegments;

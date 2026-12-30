"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { parseNotebook } = require("./src/core.cjs");
const routes = require("./src/routes.cjs");
const S = require("./src/segments.cjs");

const labs = (lang) =>
  parseNotebook(fs.readFileSync(path.join(__dirname, "examples/labs" + lang + ".md"), "utf8"));
const settings = { goals: [0, 1], windows: [14, 13, 16, 10] };
const compare = (model, opts = {}) => S.plan(model, { ...settings, ...opts });
const pairs = (report) => report.frontier.map(({ total, deficit }) => [total, deficit]);
const best = (report) => [report.total, report.moved, report.added, report.fits];

for (const lang of ["", "-zh"]) {
  test("One transferred minute buys back ten study minutes " + (lang || "en"), () => {
    const graph = labs(lang);
    const original = compare(graph);
    assert.deepEqual(pairs(original), [
      [38, 1],
      [48, 0],
    ]);
    assert.deepEqual(best(original), [48, 0, 0, true]);
    assert.deepEqual(original.frontier[1].used, [14, 8, 16, 10]);
    const shifted = S.choose(original, 1);
    assert.deepEqual(best(shifted), [38, 1, 0, true]);
    assert.deepEqual(shifted.adjusted, [13, 14, 16, 10]);
    assert.deepEqual(shifted.transfer, [{ from: 1, to: 2, minutes: 1 }]);
    assert.deepEqual(shifted, compare(graph, { move: 1 }));
    assert.deepEqual(S.choose(shifted, 0), original);
    assert.deepEqual(S.itinerary(graph, original).routes, [[2, 0, 3, 1]]);
    assert.deepEqual(S.itinerary(graph, shifted).routes, [[5, 4, 0, 1]]);
    assert.deepEqual(S.itinerary(graph, shifted).slots, [1, 2, 3, 4]);
    assert.deepEqual(
      routes.steps(graph, S.itinerary(graph, shifted)).map((t) => t.needs),
      [[], [5], [4], [4]],
    );
    const list = S.checklist(graph, shifted, !!lang);
    assert.match(list, /14 → 13/);
    assert.match(list, /13 → 14/);
    assert.equal(list.split("- [ ]").length, 5);
    assert(!JSON.stringify(shifted).includes(graph.notes[5].title));
  });
}
test("A deadline can change the break that needs time as well as the transfer", () => {
  const r = compare(labs(""), { due: [[0, 2]], move: 1 });
  assert.deepEqual(pairs(r), [
    [38, 6],
    [48, 0],
  ]);
  assert.deepEqual(best(r), [48, 0, 0, true]);
  const feasible = S.choose(r, 6);
  assert.deepEqual(feasible.transfer, [
    { from: 2, to: 1, minutes: 5 },
    { from: 3, to: 1, minutes: 1 },
  ]);
  assert.deepEqual(best(feasible), [38, 6, 0, true]);
  assert.deepEqual(feasible.frontier[0].used, [20, 8, 10, 0]);
  assert.match(S.checklist(labs(""), feasible), /Due by the end/);
});
test("A study cap can bind independently of the total available minutes", () => {
  const r = compare(labs(""), { budget: 40 });
  assert.deepEqual(best(r), [38, 0, 1, false]);
  assert.equal(r.over, 0);
  assert.deepEqual(r.extra, [0, 1, 0, 0]);
  assert.deepEqual(best(S.choose(r, 1)), [38, 1, 0, true]);
  const impossible = compare(labs(""), { budget: 30, move: 1 });
  assert.equal(impossible.over, 8);
  assert.equal(impossible.fits, false);
  assert.match(S.checklist(labs(""), impossible), /Proposal only/);
});
test("Transfers conserve time. A true capacity shortfall can never disappear", () => {
  const graph = parseNotebook("# Results\n@minutes 9\n@needs Method\n# Method\n@minutes 8");
  const r = S.plan(graph, { goals: [0], windows: [1, 12] });
  assert.deepEqual(pairs(r), [[17, 5]]);
  assert.deepEqual(r.frontier[0].used, [0, 17]);
  const bestCase = S.choose(r, 40);
  assert.deepEqual(best(bestCase), [17, 1, 4, false]);
  assert.deepEqual(bestCase.adjusted, [0, 17]);
  assert.deepEqual(bestCase.extra, [0, 4]);
  assert.equal(bestCase.frontier[0].shortage, 4);
});
test("A known topic is free. Skipped and unavailable alternatives stay out", () => {
  const g = labs("");
  assert.deepEqual(best(compare(g, { known: [2] })), [34, 0, 0, true]);
  assert.deepEqual(pairs(compare(g, { avoid: [4] })), [[48, 0]]);
  assert.equal(compare(g, { avoid: [3, 4] }).status, "blocked");
  const r = compare(g, { windows: [0], known: [0, 1], due: [[0, 1]] });
  assert.deepEqual(best(r), [0, 0, 0, true]);
  assert.deepEqual(S.itinerary(g, r).routes, [[]]);
  assert.deepEqual(r.frontier[0].blocks, [[]]);
});
test("Logical dependencies are strict even within a single block", () => {
  const g = parseNotebook("# A\n@needs B\n# B\n@oneof [[A]] [[C]]\n# C\n@needs Missing");
  assert.equal(S.plan(g, { goals: [0], windows: [100] }).status, "blocked");
  const r = S.plan(g, { goals: [0], known: [2], windows: [20] });
  assert.deepEqual(r.frontier[0].blocks, [
    [
      [1, 10],
      [0, 10],
    ],
  ]);
  const r2 = S.plan(g, { goals: [0], known: [2], windows: [0, 20], due: [[0, 1]] });
  assert.equal(r2.added, 20);
  assert.equal(S.choose(r2, 20).added, 0);
  assert.equal(r2.added, 20);
});
test("A day cannot grow past 1440 minutes, even if another day has room", () => {
  const x = parseNotebook("# A\n@minutes 1400\n@needs B\n# B\n@minutes 41");
  const r = { goals: [0], windows: [1440, 1440] };
  assert.deepEqual(S.plan(x, { ...r, due: [[0, 1]] }), { status: "blocked", code: "day" });
  assert.deepEqual(S.plan(x, r).frontier[0].used, [41, 1400]);
});
test("Reject noninteger durations, invalid deadlines, unknown goals and impossible limits", () => {
  const g = labs("");
  for (const windows of [[], [1441], [-1], [1.01], ["3"], null, Array(17).fill(1), Array(3)])
    assert.equal(compare(g, { windows }).code, "windows");
  for (const due of [
    [[0, 0]],
    [[0, 5]],
    [[2, 3]],
    [
      [0, 2],
      [0, 3],
    ],
    [[0, 1, 2]],
    null,
    ["1=2"],
  ])
    assert.equal(compare(g, { due }).code, "due");
  for (const move of [-1, 23500, 0.1, "1", NaN]) assert.equal(compare(g, { move }).code, "move");
  assert.equal(compare(g, { goals: [99] }).code, "goals");
  assert.throws(() => S.choose(compare(g), -1), /move/);
});
test("Limit responses expose no unproved shortcut, unrelated notes are cheap", () => {
  const make = (n, links = n) =>
    parseNotebook(
      "# Target\n@needs " +
        Array.from({ length: links }, (_, j) => "[[N" + j + "]]").join(" ") +
        "\n" +
        Array.from({ length: n }, (_, j) => "# N" + j).join("\n"),
    );
  const opts = { goals: [0], windows: [10, 20, 30, 40, 50] };
  assert.deepEqual(S.plan(make(32), opts), { status: "limit", code: "scope" });
  assert.deepEqual(S.plan(make(16), opts), { status: "limit", code: "complexity" });
  assert.equal(S.plan(make(1000, 2), opts).total, 30);
});
test("A six-topic integer regression never uses a lesson twice or credits negative time", () => {
  const g = parseNotebook(
    [
      "# T0",
      "# T1",
      "# T2",
      "@oneof [[T0]] [[T1]]",
      "# T3",
      "@needs T2",
      "@oneof [[T1]] [[T0]]",
      "# T4",
      "@oneof [[T3]] [[T1]]",
      "# T5",
      "@oneof [[T1]] [[T2]] [[T3]] [[T4]]",
      "@oneof [[T3]] [[T2]] [[T0]] [[T1]]",
    ].join("\n"),
  );
  const r = S.plan(g, {
    goals: [3, 4, 5],
    windows: [9, 14],
    due: [[4, 2]],
    minutes: [12, 14, 3, 11, 3, 4],
  });
  assert.deepEqual(pairs(r), [[33, 10]]);
  const ids = S.itinerary(g, r).routes[0];
  assert.equal(new Set(ids).size, 5);
  assert.equal(ids.length, 5);
  assert.equal(r.added, 10);
});
function cli(...args) {
  return spawnSync(
    process.execPath,
    ["route.cjs", "examples/labs.md", "--goal", "Pendulum lab", "--goal", "Spring lab", ...args],
    { cwd: __dirname, encoding: "utf8" },
  );
}
test("The CLI emits title-free JSON or a private checklist and keeps the original planner", () => {
  const w = ["--windows", "14,13,16,10"];
  const result = cli(...w, "--move", "1");
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), compare(labs(""), { move: 1 }));
  assert.match(cli(...w, "--markdown").stdout, /Pendulum formula/);
  const short = cli(...w, "--budget", "40");
  assert.equal(short.status, 1);
  assert.equal(JSON.parse(short.stdout).added, 1);
  const early = cli(...w, "--move", "1", "--by", "Pendulum lab", "2");
  assert.equal(JSON.parse(early.stdout).total, 48);
  assert.equal(JSON.parse(cli().stdout).total, 38);
  for (const args of [
    ["--move", "1"],
    ["--by", "Spring lab", "2"],
    [...w, "--windows", "3"],
    ["--windows", "3,,4"],
    [...w, "--by", "Spring lab", "5"],
    [...w, "--move", "-1"],
  ])
    assert.equal(cli(...args).status, 2);
});

test("Compare every point with all assignments in small notebooks", () => {
  let seed = 918139;
  const rand = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  for (let trial = 0; trial < 650; trial++) {
    const n = 2 + rand(5),
      ids = Array.from({ length: n }, (_, i) => i);
    const windows = Array.from({ length: 1 + rand(4) }, () => rand(18));
    const known = [],
      avoid = [],
      goals = [0, 1];
    const due = rand(2) ? [[0, 1 + rand(windows.length)]] : [];
    const source = ids
      .map((i) => {
        const parts = ["# T" + i];
        if (i >= 2 && rand(6) === 0) (rand(2) ? known : avoid).push(i);
        if (rand(6) === 0) parts.push("@needs T" + rand(n + 1));
        if (rand(2) === 0) {
          const a = rand(n),
            b = (a + 1 + rand(n - 1)) % n;
          parts.push("@oneof [[T" + a + "]] [[T" + b + "]]");
        }
        return parts.join("\n");
      })
      .join("\n");
    const minutes = ids.map(() => 1 + rand(12)),
      budget = rand(2) ? null : rand(30);
    const model = parseNotebook(source);
    const locked = trial < 300 ? [] : windows.flatMap((_, i) => (rand(2) ? [i + 1] : []));
    const result = S.plan(model, { goals, windows, known, avoid, minutes, due, budget, locked });
    // This reference solver assigns notes to complete windows first. Within
    // each window it repeatedly takes every available prerequisite.
    const row = ids.map(() => 0),
      costs = new Map();
    const canLearn = (i, seen) => {
      const has = (link) => seen.has(link.to);
      return (
        model.notes[i].links.every((link) => !link.prerequisite || has(link)) &&
        model.notes[i].groups.every((g) => g.some(has))
      );
    };
    function generate(j) {
      if (j < n) {
        if (known.includes(j) || avoid.includes(j)) {
          row[j] = 0;
          generate(j + 1);
          return;
        }
        const last = due.find(([id]) => j === id)?.[1] ?? windows.length;
        for (let s = goals.includes(j) ? 1 : 0; s <= last; s++) {
          row[j] = s;
          generate(j + 1);
        }
        return;
      }
      const seen = new Set(known);
      let total = 0,
        spare = 0,
        deficit = 0;
      for (let s = 1; s <= windows.length; s++) {
        let load = 0,
          more = ids.filter((i) => row[i] === s);
        while (more.length) {
          const available = more.filter((i) => canLearn(i, seen));
          if (!available.length) return;
          for (const i of available) {
            seen.add(i);
            load += minutes[i];
          }
          more = more.filter((i) => !seen.has(i));
        }
        if (locked.includes(s) && load > windows[s - 1]) return;
        if (!locked.includes(s)) spare += Math.max(0, windows[s - 1] - load);
        total += load;
        deficit += Math.max(0, load - windows[s - 1]);
      }
      const triple = [total, deficit, Math.max(0, deficit - spare)];
      costs.set(triple.join(","), triple);
    }
    generate(0);
    if (!costs.size) {
      assert.equal(result.status, "blocked");
      continue;
    }
    const all = [...costs.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const efficient = all.filter(
      (point) => !all.some((other) => other !== point && other.every((v, i) => v <= point[i])),
    );
    assert.deepEqual(
      result.frontier.map((p) => [p.total, p.deficit, p.shortage]),
      efficient,
    );
    for (const p of result.frontier) {
      const seen = new Set(known);
      for (const [s, items] of p.blocks.entries()) {
        let duration = 0;
        for (const [id, t] of items) {
          assert(!seen.has(id) && !avoid.includes(id) && canLearn(id, seen));
          assert.equal(t, minutes[id]);
          duration += t;
          seen.add(id);
        }
        for (const [id, end] of due) if (end === s + 1) assert(seen.has(id));
        assert.equal(p.used[s], duration);
      }
      assert(goals.every((i) => seen.has(i)));
    }
    for (const limit of [0, 1, 3, 14, 60]) {
      const selected = S.choose(result, limit);
      const choices = all.map(([t, d, shortage]) => {
        const moved = Math.min(d, limit, d - shortage);
        return [budget === null ? 0 : Math.max(0, t - budget), d - moved, t, moved];
      });
      choices.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);
      assert.deepEqual([selected.over, selected.added, selected.total, selected.moved], choices[0]);
      const adjusted = windows.slice();
      for (const { from, to, minutes } of selected.transfer) {
        assert(!locked.includes(from) && !locked.includes(to));
        adjusted[from - 1] -= minutes;
        adjusted[to - 1] += minutes;
      }
      assert.deepEqual(
        adjusted.map((v, i) => v + selected.extra[i]),
        selected.adjusted,
      );
      assert(selected.adjusted.every((v, i) => v >= selected.frontier[selected.index].used[i]));
      for (const i of locked) assert.equal(selected.adjusted[i - 1], windows[i - 1]);
    }
  }
});

test("A congestion explanation refers to the original windows, even after a transfer", () => {
  const g = labs("");
  const x = compare(g);
  assert.deepEqual(x.pressure, {
    kind: "crowded",
    from: 41,
    until: 53,
    needed: 18,
    available: 12,
    topics: [0, 1],
  });
  assert.deepEqual(S.choose(x, 1).pressure, x.pressure);
  assert.equal(compare(g, { windows: [13, 14, 16, 10] }).pressure, null);
  assert.deepEqual(compare(g, { due: [[0, 2]] }).pressure, {
    kind: "window",
    id: 0,
    minutes: 8,
    from: 41,
    until: 27,
    earliestFinish: 51,
  });
  const big = S.plan(parseNotebook("# Read\n@minutes 31"), { goals: [0], windows: [30, 30] });
  assert.equal(big.pressure.earliestFinish, null);
  assert.equal(big.pressure.minutes, 31);
});

test("Only completed steps inherit the actual day of their own window", () => {
  const course = S.itinerary(labs("-zh"), compare(labs("-zh")));
  const order = [3, 0, 1];
  assert.deepEqual(
    S.roster(course, order, "2028-02-27", ["", "2028-02-28", "invalid", "2028-02-29"]),
    {
      format: "study-dates/1",
      topics: [
        { topic: "Step 01", studied: "2028-02-27" },
        { topic: "Step 02", studied: "2028-02-28" },
        { topic: "Step 04", studied: "2028-02-29" },
      ],
    },
  );
  assert.deepEqual(order, [3, 0, 1]);
  assert.deepEqual(S.roster(course, order, "2028-02-27"), routes.roster(4, order, "2028-02-27"));
  const grouped = { slots: [1, 3, 3, 4] };
  assert.deepEqual(
    S.roster(grouped, [1, 2], "", ["", "", "2028-02-29"]),
    routes.roster(4, [1, 2], "2028-02-29"),
  );
  assert.throws(() => S.roster(grouped, [0, 2], "", ["", "", "2028-02-29"]), { code: "date" });
});

test("Bad dates and out-of-range calendar imports never silently use a default", () => {
  const course = { slots: [1, 3, 3, 4] };
  for (const day of ["2027-02-29", "2028-13-01", "9999-12-24", " ", false, {}])
    assert.throws(() => S.roster(course, [1], "2028-02-10", ["", "", day]), { code: "date" });
  for (const order of [[], [0, 0], [-1], [30], Array.from({ length: 25 }, (_, i) => i)])
    assert.throws(() => S.roster({ slots: Array(30).fill(1) }, order, "2028-01-01"), {
      code: "completed",
    });
  assert.equal(S.roster(course, [2, 0], "2027-01-01", ["", "", "2027-12-25"]).topics.length, 2);
  assert.throws(() => S.roster(course, [0, 2], "2027-01-01", ["", "", "2027-12-26"]), {
    code: "span",
  });
  assert.throws(() => S.roster({ slots: [0] }, [0], "2028-01-01"), { code: "completed" });
});

test("A protected second break raises the transfer threshold from one to six", () => {
  const model = labs("");
  const draft = compare(model, { locked: [2], move: 1 });
  assert.deepEqual(best(draft), [48, 0, 0, true]);
  assert.deepEqual(pairs(draft), [
    [38, 6],
    [48, 0],
  ]);
  assert.deepEqual(best(S.choose(draft, 5)), [48, 0, 0, true]);
  const ok = S.choose(draft, 6);
  assert.deepEqual(best(ok), [38, 6, 0, true]);
  assert.equal(ok.adjusted[1], 13);
  assert.ok(ok.transfer.every((t) => t.from !== 2 && t.to !== 2));
  assert.match(S.checklist(model, ok), /Window 2 · 13 → 13 min · locked/);
  const args = ["--windows", "14,13,16,10", "--move", "6", "--lock", "2"];
  assert.deepEqual(JSON.parse(cli(...args).stdout), ok);
  assert.deepEqual(JSON.parse(cli(...args, "--lock", "1").stdout).locked, [1, 2]);
  assert.equal(cli(...args, "--lock", "2").status, 2);
  assert.equal(cli("--lock", "1").status, 2);
  for (const locked of [[0], [1.5], [5], [1, 1], Array(1), [null], {}, null])
    assert.deepEqual(compare(model, { locked }), { status: "invalid", code: "locked" });
});
test("At equal duration a larger gap may be the only repair made entirely of moves", () => {
  // 15+3+10. Either let the last window grow by one and waste 7 locked
  // minutes, or move 3 minutes into the first window and fill the middle one.
  const model = parseNotebook(
    "# Start\n@minutes 15\n# Practice\n@minutes 3\n@needs Start\n# Quiz\n@minutes 10\n@needs Practice",
  );
  const r = S.plan(model, { goals: [2], windows: [15, 10, 9], locked: [2] });
  assert.deepEqual(
    r.frontier.map((p) => [p.total, p.deficit, p.shortage]),
    [
      [28, 1, 1],
      [28, 3, 0],
    ],
  );
  assert.deepEqual(best(r), [28, 0, 1, false]);
  assert.deepEqual(best(S.choose(r, 2)), [28, 0, 1, false]);
  assert.deepEqual(best(S.choose(r, 3)), [28, 3, 0, true]);
  assert.deepEqual(S.choose(r, 3).adjusted, [18, 10, 6]);
  assert.deepEqual(S.plan(model, { goals: [2], windows: [15, 10, 9], locked: [3, 2, 1] }), {
    status: "blocked",
    code: "fixed",
  });
  assert.deepEqual(best(S.plan(model, { goals: [2], windows: [15, 10, 10], locked: [3, 2, 1] })), [
    28,
    0,
    0,
    true,
  ]);
});

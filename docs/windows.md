# When a shorter route will not fit

[Four breaks](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows) · [One transfer](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#minute) · [One lock](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#locked) · [Earlier deadline](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#early) · [中文](../README.zh-CN.md)

A 14-minute lesson cannot fit into two 7-minute breaks. The only changes FieldAtlas can suggest are taking another set of lessons, moving unused time from a different break, or asking for more time. Each lesson runs once, in one piece. Prerequisites can finish in the same window before their consumers. Breaks are in chronological order, with no cost for switching topics.

## A counterexample you can check on paper

The browser example pairs the [lab notes](../examples/labs.md) with four windows of **14, 13, 16 and 10 minutes**. The shortest route needs just 38 of those 53 minutes. It starts with Acceleration (6) and Oscillator model (14). The earliest the model can finish is two minutes before the end of window 3. At that point only **12 minutes** remain and the two experiments need **18**. Allowing a lesson to cross a boundary would change the problem.

| What may change | Used minutes by window | Study |
| --- | --- | --- |
| Keep all four lengths | 14, 8, 16, 10 | 48 min |
| Move 1 minute from 1 to 2 | 6, 14, 8, 10 | 38 min |
| Lock 2 and allow 1 minute | 14, 8, 16, 10 | 48 min |
| Lock 2 and allow 6 minutes | 20, 8, 10, 0 | 38 min |

With window 2 locked, putting the model in window 1 requires extending it by six. Waiting until window 3 leaves a six-minute shortfall for the labs. Both bounds count the same shortage in different scenarios. The last row moves six minutes from window 3 to 1 and fills the first window with the two prerequisite lessons.

Try setting the pendulum deadline to window 2 instead. Both it and the model cannot fit there, even if the original first window donates eight minutes after Acceleration. The first two breaks have 27 minutes together and the three steps need 28. The model could share window 2 with the pendulum only after moving **nine** minutes there. Putting it with Acceleration in the first window needs only six. The example has ample free time later to make that change.

## Reproduce it locally

Run in the repository root with Node.js 22 or newer. No dependencies or service are required.

```sh
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --windows 14,13,16,10
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --windows 14,13,16,10 --move 1 --budget 40 --markdown
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --windows 14,13,16,10 --lock 2 --move 6 --markdown
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --windows 14,13,16,10 --by "Pendulum lab" 2 --move 6
```

- `--windows` takes 1–16 whole lengths in minutes. Zero means no time available yet. A zero-length window can receive minutes unless locked.
- `--move` limits the sum of transfers. The default is zero. A minute moved from A to B counts **once**. Each unlocked window can donate to or receive from any other unlocked window, in either direction. Confirm that such movement is possible in your real schedule.
- Repeat `--lock N` for any windows that cannot give, receive or add minutes. You can still study in them. In the editor a lock constrains the planner only. You can still edit the length yourself.
- Repeat `--by "Goal" N` to set at most one inclusive deadline per goal. Window numbers start at 1. The planner never moves the deadline.
- The optional `--budget` limits minutes of **study**. It can be smaller than total free time. The [usual goal and prerequisite rules](planner.md) still apply.
- Exit 0 means the result fits all constraints. Exit 1 means a proposal needs more study budget or extra availability, or no order can satisfy the hard constraints. Exit 2 means invalid input or search limits. Check `status` and `fits` before using a report.

## What to read in the result

A successful `fieldatlas-windows/1` result has `status: "ok"` even when the best proposal needs more time. The `index` field selects one row in `frontier`. Each row's `blocks` contains one array per window. Each entry is a pair of a **zero-based** note ID and its duration. `used` lists the load of each window. `due` pairs a note ID with a **one-based** deadline. `transfer` lists actual movements between numbered windows. Apply these movements to `windows` and then add `extra` to reproduce `adjusted`. `over` is the amount above the study cap.

The browser can show a bottleneck for the first, shortest candidate under the **original** window lengths. It computes optimistic earliest finish times while ignoring competing work, then looks for either a lesson with no possible interval or a group forced into too little time. The clock counts available minutes only. Such an explanation concerns the chosen set of notes. A missing explanation does not imply a fit. A change of one minute can free an earlier window for a whole lesson, so a six-minute bottleneck need not cost six transferred minutes.

**Save IDs** omits note titles and text but retains structure, timing, chosen IDs and options. **Get checklist** contains titles. Both can reveal information about your notebook. **Save dates** writes only checked step numbers and actual dates, never planned dates. A date entered for a specific window overrides the shared date. Export up to 24 steps at a time with no more than 358 days between the first and last study date. This leaves room for the default [Review Calendar](https://github.com/DamienHarry/review-calendar-ics) schedule. Clear completion marks by changing the plan. Changing display language keeps them.

## Why the minimum holds

For one assignment let `T` be total study minutes and `D` the sum of the positive differences `used[i] - windows[i]`. Each locked load must already fit. Let `U` be unused minutes **in unlocked windows**. With allowance `M` the most you can move is `min(D,U,M)`. A pass through donors and recipients attains it because every unlocked pair is eligible.

- `shortage = max(0, D - U)` is the irreducible number of new minutes for this assignment. It also equals the positive part of study minutes in unlocked windows minus their combined capacity.
- `toMove = D - shortage` suffices to attain that lower bound.
- `added = max(shortage, D - M)`. A positive `added` signals that the proposal requires additional availability.

The solver compares assignments in this order, using the next criterion only to break a tie.

1. Minutes over the study budget, zero if unspecified.
2. Additional minutes beyond allowed moves.
3. Study minutes.
4. Actual moved minutes.

[The search](../src/segments.cjs) groups partial schedules by the set of completed notes and current window. A step appends a ready lesson or advances to the next window after checking deadlines. A state can be dropped when another in that group uses no more of the current window, has no larger deficit and has studied no longer in unlocked windows. They have identical total study time and available topics. Every continuation of the dropped state can be replayed from the better one. Its incremental deficit cannot increase. This also preserves hard locks and deadlines.

At completion we retain only nondominated triples `(T, D, shortage)` and one witness per triple. All four ranking criteria are monotone in those costs under lexicographic comparison. In particular, if added minutes tie, fewer deficit minutes mean fewer transfers. The frontier may contain several arrangements with the same duration.

**Why keep the third cost?** Put a 15-minute introduction, a 3-minute exercise and a 10-minute quiz in sequence. Use windows of 15, 10 and 9 minutes and lock the middle one. Studying one lesson per window needs a new minute because the seven spare minutes in the middle are locked. Putting the exercise with the introduction creates a larger three-minute gap, but you can now pay for it entirely from the last window. At allowance 3 only the second arrangement fits.

## Bounds and checks

The planner accepts up to eight goals. After known, excluded and unreachable branches are resolved, the combined dependency closure can contain up to 30 topics. Original and adjusted windows are capped at 1,440 minutes each. The transfer limit is 23,040. Search is exponential in the worst case. The code stops after 180,000 retained labels or 4,500,000 units of search work and reports a limit instead of presenting an unverified minimum.

Run `node --test segments.test.cjs`. The independent reference enumerates topic-to-window assignments, checks within-window reachability and compares every efficient triple and five allowances on 650 small notebooks. `python checks/windows.py chromium firefox webkit` exercises the generated HTML with Playwright, including locks, exports and multiple actual study dates.

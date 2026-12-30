# How FieldAtlas finds a route

[Try the two labs](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route) · [Planner source](../src/routes.cjs) · [Independent checks](../route.test.cjs)

Each topic has a positive integer duration. A mandatory link is one requirement. An `@oneof` line is one requirement that has multiple possible witnesses. A topic may be studied when **each** requirement already has at least one learned witness. Studying a topic makes it available to all remaining goals. Known topics start learned. Skipped topics may never be studied.

The optimization target is the sum of durations of newly learned topics. Every goal must be available at the end. There are no prerequisites inferred from ordinary links, no negative costs, deadlines per step, partial credit, forgetting or parallel study.

## Why calculating each goal separately can lose time

| Plan | Minutes |
| --- | --- |
| Pendulum formula and lab | 14 + 8 = **22** |
| Spring formula and lab | 16 + 10 = **26** |
| Both formulas and both labs | 14 + 16 + 8 + 10 = **48** |
| Acceleration, model and both labs | 6 + 14 + 8 + 10 = **38** |

Every individual route is already faster than using the model for that lab alone. Removing exact duplicates from those routes still leaves 48 minutes. The choice of preparation changes when both goals are considered together.

For a general notebook let A be the sum of the fastest individual times, B the duration of the union of one such set per goal and C the joint minimum. The comparison splits the saving into A − B for removed duplicates and B − C for changing sets. A union of individually feasible plans is feasible. Replay each in turn, skipping topics already learned. Consequently A ≥ B ≥ C. If a goal has several fastest sets, the app uses the first discovered set for B. Another tied choice can change the split while leaving A and C fixed.

## Search

1. Seed the learned set with known topics. Activate every permitted topic whose requirements are satisfied, then notify its consumers. Missing or ambiguous links never satisfy a requirement. A group with another reachable member can still fire. At the fixed point, remaining topics cannot be next in any valid order. For a blocked goal, follow one unsatisfied group per blocked topic. This yields a finite explanation, even around a cycle.
2. Drop groups that already have a known member. Remove impossible choices, turn single choices into mandatory links and close the requested goals under these links. A search state is a **set of selected topics**. The key is its sorted sequence of IDs. The same set reached through another sequence of choices has the same costs and futures.
3. For a requirement that has no member selected, any feasible extension needs at least one of its members. Branch on each possible member and close the new set under mandatory links. Choosing a small group first reduces branching.
4. Once all requirements have a selected witness, try to study only the selected topics with the forward pass. A success supplies a legal order. No proper superset can tie it because every additional topic costs at least one minute. A failure needs special handling below.
5. Prune costs above the best known feasible cost, keeping ties. Count optimal sets and track their union and intersection. Report one legal ordering per displayed set.

### A selected witness can still be too late

```markdown
# A
@oneof [[B]] [[X]]
# B
@oneof [[A]] [[Y]]
# X
@minutes 30
# Y
@minutes 2
```

For goals A and B, selecting just A and B appears to cover both requirements. Neither can start. Y → B → A takes 22 minutes. Rejecting the cycle outright would miss the solution.

To reproduce this case, paste the four notes above into the planner. Set A and B to **Goal**. Mark Y **Skip** and the minimum rises to 50. Mark X **Skip** as well and neither goal can be reached. Set B to **Known** and A takes just 10 minutes.

After the restricted pass stalls, consider the **first** still-stuck selected topic to be studied in any feasible extension. All its mandatory prerequisites must be available. Every unsatisfied group must have a member outside the current selection. For each possible first topic, take one such unsatisfied group. Branch over the union of the outside members of those groups. Each feasible extension contains at least one of them. Repeating this rule eventually finds every minimum set within the search budget.

## Boundaries and reproducibility

- At most 10,000 notes, 50,000 requirement links, eight goals and 1,440 minutes per note. Link names follow the map parser's normalized title, `.md` suffix and single-note filename rules. Each goal must be identified unambiguously on the CLI.
- The single-goal comparisons and joint search share limits of 24,000 evaluated states and six million charged operations. These internal counters bound branching and traversal work. Exhausting a limit produces an explicit failure with no best-so-far estimate. Runtime can grow exponentially with alternative groups.
- The UI shows up to six tied sets, 48 steps per page, up to 40 prerequisite witnesses per step, the first 80 steps per comparison and up to 24 lines of a blocked explanation. JSON contains all blocked reasons with names omitted. An unavailable reference in a group is represented by a null target ID and an issue type. The checklist preserves the full route.
- Costs do not predict learning outcomes. Compare scenarios, check assumptions, and make changes to your own notebook separately. An unclosed fence or invalid planning directive prevents calculation until fixed. Keep file boundary comments intact.
- Default tests compare against an independent forward enumeration of all reachable subsets on 1,500 small graphs, including missing references, alternate choices, ties, exclusions and cycles. For a larger deterministic run on a POSIX shell use `ATLAS_RUNS=100000 node --test --test-name-pattern="arbitrary graphs" route.test.cjs`. The oracle checks cost, number of sets, intersection, union and the individual goal baselines.

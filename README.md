# FieldAtlas

[Try four breaks](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows) · [Try two labs](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route) · [中文说明](README.zh-CN.md) · [Explore a notebook](https://damienharry.github.io/DamienHarry/demos/fieldatlas/) · [How the planner works](docs/planner.md)

**Can you study for 38 minutes in 53 minutes of free time?** Try four breaks of 14, 13, 16 and 10 minutes. The model you need takes 14 minutes and has a prerequisite. It cannot fit into the second break. **Move one free minute** from the first break to the second and you can skip two separate formulas. Study time falls from **48 to 38 minutes**.

[![Two lab goals in four short windows. The default schedule takes 48 minutes. Allowing a one-minute transfer unlocks the shorter route.](docs/windows.png)](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows)

### Try a constraint that changes the answer

- [Allow one minute](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#minute). The total stays at 53 minutes. The white ticks mark the original window lengths.
- [Lock the second break](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#locked). The lesson now has to fit elsewhere. To recover the 38-minute route, move **six** minutes from the third break to the first.
- [Finish the pendulum lab early](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#early) or try your own deadlines. Lock a window that cannot give or receive time. If a plan needs additional minutes the result tells you how many, separately from transfers.

For your own schedule, import a Markdown notebook first, then enter up to 16 windows in order. Choose a study cap only if you want to limit study time separately. The [worked example and algorithm](docs/windows.md) explain how to check the result, including the 30-topic search limit for the relevant part of your notebook.

### What if you have one uninterrupted session?

**Can two labs fit into 40 minutes?** The quickest routes on their own take 22 and 26 minutes. There is nothing to deduplicate. Learn one model that works for both and you can finish in **38 minutes**.

FieldAtlas reads Markdown, checks prerequisite links, and finds a shortest study plan for up to eight goals. Download [index.html](index.html), open it and choose **Plan two labs**. The whole app runs locally, with no build step, account, external assets or network access.

[![Timing comparison for the pendulum and spring labs. Separate preparation takes 48 minutes, sharing a model takes 38 and leaves two minutes.](docs/route.png)](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route)

### Try changing one assumption

| In the [example notes](examples/labs.md) | Result |
| --- | --- |
| Keep the defaults | Acceleration (6) → Oscillator model (14) → Pendulum lab (8) → Spring lab (10). |
| Select **What if I skip this?** under Oscillator model | A preview shows the two formulas and 48 minutes. Your plan stays put. |
| Mark Pendulum formula **Known** | 34 minutes. The spring formula now beats the shared model. |
| Reset choices, then change Acceleration from 6 to 16 | Two sets tie at 48 minutes. Switch between them to see which steps vary. |

### Plan from your own notes

Open **Import or edit Markdown** in the planner, paste notes or choose files, and **Apply draft**. Choose **Goal**, **Known**, **Skip** or **Option** on each row. The first topic is selected by default. A known topic already counts as learned and stops the search through its own prerequisites. Skipped topics are excluded entirely.

```markdown
# Lab
@minutes 8
@needs Safety
@oneof [[Walkthrough]] [[Practice]]

# Safety
@minutes 3

# Walkthrough
@minutes 12

# Practice
@minutes 9
```

This example takes 20 minutes. A topic costs 10 minutes by default, or 1–1,440 whole minutes with `@minutes`. Each `@oneof` line needs at least one earlier topic from its list of space-separated links. Every line must be satisfied. A plain `[[link]]` is a reference only. Table edits leave the Markdown intact. Estimates are additive and exclude breaks.

Use the **time budget** to check a plan. A blank budget means no limit. The result distinguishes removing duplicate work from choosing a different set of topics. Equal-length sequences through the same set count once. When multiple sets tie, you can inspect up to six and see which topics appear in all of them. An unfinished code fence, malformed rule or exhausted search budget produces an explanation.

**Get checklist** includes topic titles, ordering and timing. **After studying** lets you mark up to 24 finished steps. Give the session a date, or in the short-break planner enter the actual date of each window. A blank window date uses the shared date. Import the resulting `study-dates.json` into [Review Calendar](https://damienharry.github.io/review-calendar-ics/#balance) with **Open JSON**. The file contains only step numbers and dates. Keep your checklist to match numbers to topics. Changes to plan inputs or the selected route clear completion marks. Nothing is saved across reloads.

### Command line

With Node.js 22 or newer, run from the repository root.

```sh
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --budget 40
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --windows 14,13,16,10 --lock 2 --move 6
node route.cjs examples/labs.md --goal "Pendulum lab" --goal "Spring lab" --avoid "Oscillator model" --markdown
```

Repeat `--goal`, `--known` and `--avoid` with unique heading titles. You can pass several files. JSON uses zero-based IDs in notebook order and omits titles. It still reveals graph relationships and timing. `--markdown` includes titles. Exit 0 means a valid plan within budget, 1 means blocked, over budget or needing extra time, and 2 means invalid input or search limit.

## Try it

The notebook map is the initial view. It follows mandatory links, with alternative links visible as references. Select **Plan from the built map** to include alternatives, minutes and other goals. It copies the last successful build and leaves draft edits alone.

1. Download [`index.html`](index.html) and open it in a modern browser. The bundled oscillator notebook is already loaded.
2. Select **Harmonic oscillator**. Its prerequisite chain leads through vectors and derivatives; its link to **Phase space** appears in the unresolved queue.
3. Edit the source notes and select **Build map**. Add `# Phase space` followed by a short explanation to resolve the gap.
4. To use your own notes, replace the sample or select **Import files** to append multiple Markdown documents. **Export checklist** saves a Markdown to-do list for the current map.

### Trace a change in both directions

Select **Vectors**, then open **Topics that depend on this**. Each distance counts the fewest prerequisite links from a dependent back to Vectors. Click a topic or the intermediate step to inspect the connection. Ordinary references and ambiguous titles do not contribute. The panel lists up to 100 dependents. The downloaded checklist includes every result.

If you see a cycle, the first repeated chain is printed in order, for example `Kinematics → Velocity → Kinematics`. Check one of those declarations before relying on the study order. The screen limits long chains to 24 titles. The export keeps the full cycle.

## Reproducible physics examples

[Harmonic oscillator convergence](examples/oscillator/README.md) connects FieldAtlas notes to Phase Loom trajectories. Compare numerical errors at the same physical time and see why the choice of sample can change the apparent convergence order.

[When does the small-angle pendulum approximation fail?](examples/pendulum/README.md) is a downloadable Python notebook. Change the release angle and compare the model approximation with time-step error.

## Notebook format

```markdown
# Harmonic oscillator
Prerequisites: [[Newton's second law]], [[Differential equations]]

Compare the energy transfer in [[Conservation of energy|energy conservation]].

# Newton's second law
Net force equals the rate of change of momentum.
```

- A level-one Markdown heading starts a topic; other headings remain part of that note.
- Wiki links are case-insensitive and accept display aliases and heading suffixes. Use a line starting with `Prerequisites`, `先修`, `先修知识`, or `先修知識`, followed by `:` or `：`, to mark prerequisite links. For example, `先修知识： [[矢量分析]]`. Ordinary links are only related topics.
- Paste notes from [Physics Notebook Atlas](https://github.com/DamienHarry/DamienHarry/tree/main/projects/physics-notebook-atlas) using a single literal title per line, such as `@needs Light waves`. FieldAtlas also accepts `@needs [[Light waves]] [[Phase]]`. Resolution follows FieldAtlas rules for case and aliases.
- Import up to 256 UTF-8 files per batch, 2 MB in total, with a 1,000,000 UTF-16 unit draft limit. Starting another import, editing or rebuilding the draft cancels any older read.
- Imported files are appended with boundary comments. Keep these comments when editing or copying the draft: each file is mapped separately, so an unfinished code block cannot hide later files. Open fences are listed under **Review notebook** and in the exported checklist.
- Leading, closed YAML frontmatter in imported files stays in the editor but is not used to create topics or links. A file with one topic can be linked by its filename stem when unambiguous; a real title wins over a filename alias. A file without a level-one heading gets a topic from its filename. A file with several headings does not get a filename alias.
- Missing and ambiguous targets are reported instead of guessed. The selected topic’s **Study path gaps** list names only missing or ambiguous prerequisites encountered along that topic’s prerequisite chain, and identifies the source note for each. Cycles are flagged separately, and the study order still includes the resolved prerequisites. The **Review notebook** panel and the exported checklist’s **Unresolved links** section keep the full notebook-wide report.
- The tool is not a complete Markdown renderer: it shows note text as text. It does not read a whole vault automatically or support relative-path wiki link resolution. Draft text is not saved across reloads, and no notes are uploaded.

## Tests

Edit the source files in [src](src) and the two sample notebooks, then run `node build.cjs`. The generated single file includes the parser and planner plus a content security policy for those exact scripts and styles.

```sh
node build.cjs --check
node --test test.cjs route.test.cjs segments.test.cjs
node --test examples/oscillator/compare.test.cjs
python -B -m unittest discover -s examples/pendulum
```

The tests exercise actual map controls, compare planner results with independent enumeration of reachable study sets, and check calendar and CLI outputs. With Python Playwright and its browser engines installed, `python checks/browser.py chromium firefox webkit` checks imports, downloads and language switching offline. Run `python checks/windows.py chromium firefox webkit` for short breaks, locked windows, deadlines and exports across study dates.

## License

[MIT](LICENSE). The source and bundled physics notes were written for FieldAtlas. No third-party code, logos, or datasets are bundled.

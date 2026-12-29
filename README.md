# FieldAtlas

**Find the gap before it interrupts your study session.**

FieldAtlas is a local-first concept map for physics notes. Select a topic to see its immediate connections, trace explicitly marked prerequisites in study order, and export a checklist of unresolved notes. The selected study path shows which missing or ambiguous requirements block that topic, even when those requirements are several notes away. No cloud service, install, account, dependencies, or build step.
[Try the sample notebook](https://damienharry.github.io/DamienHarry/demos/fieldatlas/)

## Try it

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

Run `node --test test.cjs` with Node.js. Tests extract the parser and graph functions from the shipped HTML and exercise the actual import, rebuild, and checklist export controls in a DOM harness.

## License

[MIT](LICENSE). The source and bundled physics notes were written for FieldAtlas. No third-party code, logos, or datasets are bundled.

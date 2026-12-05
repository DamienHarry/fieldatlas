# FieldAtlas

**Find the gap before it interrupts your study session.**

FieldAtlas is a local-first concept map for physics notes. Select a topic to see its immediate connections, trace explicitly marked prerequisites in study order, and export a checklist of unresolved notes. No cloud service, install, account, dependencies, or build step.

## Try it

1. Download [`index.html`](index.html) and open it in a modern browser. The bundled oscillator notebook is already loaded.
2. Select **Harmonic oscillator**. Its prerequisite chain leads through vectors and derivatives; its link to **Phase space** appears in the unresolved queue.
3. Edit the source notes and select **Build map**. Add `# Phase space` followed by a short explanation to resolve the gap.
4. To use your own notes, replace the sample or select **Import files** to append multiple Markdown documents. **Export checklist** saves a Markdown to-do list for the current map.

## Reproducible physics example

[Harmonic oscillator convergence](examples/oscillator/README.md) connects FieldAtlas notes to Phase Loom trajectories. Compare numerical errors at the same physical time and see why the choice of sample can change the apparent convergence order.

## Notebook format

```markdown
# Harmonic oscillator
Prerequisites: [[Newton's second law]], [[Differential equations]]

Compare the energy transfer in [[Conservation of energy|energy conservation]].

# Newton's second law
Net force equals the rate of change of momentum.
```

- A level-one Markdown heading starts a topic; other headings remain part of that note.
- Wiki links are case-insensitive and accept display aliases and heading suffixes. Links on an explicit `Prerequisites:` line are used for study order; ordinary links are only related topics.
- Imported files are appended with boundary comments. Keep these comments when editing or copying the draft: each file is mapped separately, so an unfinished code block cannot hide later files. Open fences are listed under **Review notebook** and in the exported checklist.
- Leading, closed YAML frontmatter in imported files stays in the editor but is not used to create topics or links. A file with one topic can be linked by its filename stem when unambiguous; a real title wins over a filename alias. A file without a level-one heading gets a topic from its filename. A file with several headings does not get a filename alias.
- Missing and duplicate-title targets are reported instead of guessed. Cycles are flagged, and the study order includes only resolved prerequisites.
- The tool is not a complete Markdown renderer: it shows note text as text. It does not read a whole vault automatically or support relative-path wiki link resolution. Draft text is not saved across reloads, and no notes are uploaded.

## Tests

Run `node --test test.cjs` with Node.js. Tests extract the parser and graph functions from the shipped HTML and exercise the actual import and rebuild controls in a DOM harness.

## License

[MIT](LICENSE). The source and bundled physics notes were written for FieldAtlas. No third-party code, logos, or datasets are bundled.

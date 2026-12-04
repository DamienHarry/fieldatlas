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
- A bare imported file gets a heading from its filename. Files starting with a level-one heading retain that heading.
- Missing and duplicate-title targets are reported instead of guessed. Cycles are flagged, and the study order includes only resolved prerequisites.
- The tool is not a complete Markdown renderer: it shows note text as text. It does not read a whole vault automatically or support relative-path wiki link resolution. Draft text is not saved across reloads, and no notes are uploaded.

## Tests

Run `node --test test.cjs` with Node.js. Tests extract the parser and graph functions from the shipped HTML to exercise the same implementation used in the browser.

## License

[MIT](LICENSE). The source and bundled physics notes were written for FieldAtlas. No third-party code, logos, or datasets are bundled.

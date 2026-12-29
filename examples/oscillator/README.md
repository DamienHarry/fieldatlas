# Harmonic oscillator: when one sample hides the error

This lesson connects the [FieldAtlas study map](../../README.md) to a numerical experiment using [Phase Loom](https://github.com/DamienHarry/phase-loom). Phase Loom computes the trajectories; this lesson validates and analyzes its CSV exports. No new solver is bundled.

## Preview it in the browser

Choose **Try the 32-step lesson** in [Phase Loom](https://damienharry.github.io/phase-loom/). The live comparison table shows the quarter-period, final and peak ratios. Move to **End** to see why final-sample error can be misleading. For the independent check below, choose **Export trajectory CSV** for each resolution. The separate comparison CSV is an analysis table with a different schema.

## Model and error metric

Set mass and spring constant to 1, with initial position 1 and velocity 0. The equations are x'=v and v'=-x, so the analytic trajectory is x(t)=cos(t), v(t)=-sin(t), with energy E=(x²+v²)/2=0.5. All variables use the simulator's normalized units. Here the state error at a time is the Euclidean norm of the position and velocity errors; energy drift is a separate quantity.

## Reproduce it

1. Open Phase Loom's [experiment](https://damienharry.github.io/phase-loom/) or use the local application at the [reference commit](https://github.com/DamienHarry/phase-loom/tree/f0383ab36f3937bffe8d0ed15f0db0b9f72cc77e).
2. For **Symplectic Euler**, run **3 periods** at **32 steps per period**, export CSV, and save it as `symplectic-32.csv`. Repeat at **64 steps per period** as `symplectic-64.csv`. Use the same integrator for both files; the CSV format does not record the method.
3. From this lesson's directory, run `node compare.cjs symplectic-32.csv symplectic-64.csv` (Node.js 18+; no packages).
4. Repeat for **Velocity Verlet**. For a third comparison, run **Euler** (the explicit method). Use the reference commit above if the browser demo changes.

Each coarse/fine pair has 97 and 193 states, including the common initial state. The script checks sample count, the time grid, and consistency of the energy column with x and v. The output reports the ratio (error with 32 steps)/(error with 64 steps) at t=π/2, at t=6π, and using the maximum over each sampled trajectory. A null ratio means that the fine result has exactly zero error at that metric.

| Integrator | Error ratio at a quarter period → three periods | Peak ratio |
| --- | ---: | ---: |
| Explicit Euler | 2.061 → 3.420 | 3.420 |
| Symplectic Euler | 2.034 → 4.047 | 2.256 |
| Velocity Verlet | 4.010 → 3.998 | 4.004 |

The last column compares the peak errors over all sampled times.

A factor of 2 or 4 is consistent with first- or second-order error, respectively, **when the leading term is visible and the step sizes are small enough**. At this particular whole-period endpoint, symplectic Euler looks second order even though it is first order in general. At the quarter period, that misleading agreement disappears. Two grid resolutions do not prove the order of a method: repeat at finer grids and inspect an off-period point or trajectory-wide error. Neither of those replaces an independent check of energy drift.

For a regression sanity check, **Exact** should report state differences at the level of floating-point roundoff. To run the bundled analysis tests from the repo root, use `node --test examples/oscillator/compare.test.cjs`.

## Continue in FieldAtlas

Import [oscillator-notes.md](oscillator-notes.md) **after clearing the demo notes** to avoid duplicate concept titles. Start with **Harmonic oscillator benchmark**, trace the prerequisite order, then add your measured ratios and explain the endpoint effect in your own words.

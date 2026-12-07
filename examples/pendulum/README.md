# Nonlinear pendulum: two meanings of 1%

[Download or inspect the notebook](pendulum.ipynb). Open it in a local Jupyter
environment with a Python 3 kernel and run all cells. The notebook itself imports
only Python's standard library and needs no data, API key, or network call.
To check the published notebook from a plain Python installation instead, run
`python3 -m unittest discover -s examples/pendulum -v` from the repo root.

For an ideal, undamped pendulum released from rest, let **T** be the true period
and **T₀** its small-angle approximation. The two thresholds are different:

| What “1%” means | Initial angle |
| --- | ---: |
| True period is 1% longer than T₀, using (T − T₀)/T₀ | 22.81385° |
| Small-angle approximation is 1% too short, using (T − T₀)/T | 22.92773° |

At 60°, the true period is about 6.74300141925 in units of √(L/g). It is
7.31820% longer than T₀. Measured relative to the true period, T₀ is 6.81916%
too short. Separately, halving the tested velocity-Verlet step shrinks the
numerical period error by about four at each refinement.

**Try it:** change the final cell's angle to 15°, 30°, or 90°. How does the
small-angle approximation error change? Why does reducing the step not remove
that physical approximation error? The notebook models a point mass on an ideal
rigid, massless link, with no driving or damping. It doesn't model a particular
measurement.

References: [NIST DLMF §22.19(i), nonlinear period](https://dlmf.nist.gov/22.19.i)
and [§19.8.5, arithmetic–geometric mean](https://dlmf.nist.gov/19.8.E5).

For a companion concept map, import [the Chinese Markdown notes](pendulum-notes.md)
into FieldAtlas and select **非线性单摆周期**.

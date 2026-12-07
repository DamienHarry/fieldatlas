"""Run the distributed notebook's Python cells and check independent controls.

This is a standard-library source/contract test, not a Jupyter kernel run.
"""

from contextlib import redirect_stdout
from io import StringIO
import json
from math import cos, fsum, pi, radians, sin, sqrt, tau
from pathlib import Path
import unittest


NOTEBOOK = Path(__file__).with_name("pendulum.ipynb")


def quadrature_ratio(angle_degrees, panels=4096):
    """Composite Simpson reference for 2K(sin(amplitude/2))/pi, without AGM.

    Pendulum period: https://dlmf.nist.gov/22.19.i
    Integral definition: https://dlmf.nist.gov/19.2.E4
    """
    complementary = cos(radians(angle_degrees) / 2)
    width = pi / (2 * panels)

    def integrand(u):
        # Equivalent to 1/sqrt(1-k*k*sin(u)**2), avoiding cancellation near pi/2.
        return 1 / sqrt(cos(u) ** 2 + (complementary * sin(u)) ** 2)

    weighted = fsum(
        (4 if i % 2 else 2) * integrand(i * width)
        for i in range(1, panels)
    )
    return 2 / pi * width / 3 * (integrand(0) + weighted + integrand(pi / 2))


class NotebookContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        notebook = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
        namespace = {"__name__": "__pendulum_notebook__"}
        code_count = 0
        with redirect_stdout(StringIO()):
            for index, cell in enumerate(notebook["cells"], 1):
                if cell["cell_type"] == "code":
                    code_count += 1
                    source = "".join(cell["source"])
                    label = f"{NOTEBOOK.name} cell {index}"
                    exec(compile(source, label, "exec"), namespace)
        if code_count < 2:
            raise AssertionError(f"expected an analytic and numerical cell, found {code_count}")
        cls.notebook = namespace

    def test_zero_amplitude_is_an_analytic_limit_not_a_trajectory(self):
        self.assertEqual(self.notebook["period_ratio"](0), 1.0)
        self.assertAlmostEqual(quadrature_ratio(0), 1.0, delta=1e-14)
        with self.assertRaises(ValueError):
            self.notebook["numerical_period"](0, 0.02, 10.0)

    def test_period_ratio_rejects_nonoscillating_or_invalid_amplitudes(self):
        for angle in (-1, 180, 181, float("nan"), float("inf")):
            with self.subTest(angle=angle), self.assertRaises(ValueError):
                self.notebook["period_ratio"](angle)

    def test_finite_large_angle_period_matches_independent_quadrature(self):
        period_ratio = self.notebook["period_ratio"]
        previous = 1
        for angle in (15, 60, 120, 170, 179.5):
            actual = period_ratio(angle)
            reference = quadrature_ratio(angle)
            with self.subTest(angle=angle):
                self.assertGreater(actual, previous)
                self.assertAlmostEqual(reference, quadrature_ratio(angle, 8192), delta=1e-11)
                self.assertAlmostEqual(actual, reference, delta=1e-11)
            previous = actual

    def test_distinct_one_percent_thresholds_back_substitute_independently(self):
        threshold = self.notebook["threshold"]
        cases = ((1.01, (22.81, 22.82)), (1 / 0.99, (22.92, 22.94)))
        for target, (lower, upper) in cases:
            with self.subTest(target=target):
                crossing = threshold(target)
                self.assertLess(lower, crossing)
                self.assertLess(crossing, upper)
                self.assertAlmostEqual(quadrature_ratio(crossing), target, delta=1e-10)
                self.assertLess(quadrature_ratio(crossing - 0.001), target)
                self.assertGreater(quadrature_ratio(crossing + 0.001), target)

    def test_numerical_refinement_approaches_nonlinear_not_small_angle_period(self):
        numerical_period = self.notebook["numerical_period"]
        reference = tau * quadrature_ratio(60)
        estimates = [numerical_period(60, step, 2 * reference) for step in (0.04, 0.02, 0.01)]
        errors = [abs(estimate - reference) for estimate in estimates]
        self.assertLess(errors[-1], 5e-5)
        self.assertGreater(abs(estimates[-1] - tau), 0.4)
        for coarse, fine in zip(errors, errors[1:]):
            self.assertGreater(fine, 0)
            self.assertGreater(coarse / fine, 3.8)
            self.assertLess(coarse / fine, 4.2)
        with self.assertRaises(ValueError):
            numerical_period(60, 0.02, 0.5)


if __name__ == "__main__":
    unittest.main()

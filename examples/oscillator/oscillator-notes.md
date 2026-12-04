# Harmonic oscillator benchmark
Prerequisites: [[Normalized model]], [[Analytic reference]], [[State error]]

Compare the same integration method at 32 and 64 steps per period for three periods. What visible order do you get at the final endpoint and at one quarter period? Check [[Energy drift]] separately.

# Normalized model

Use m = k = 1 and initial state x = 1, v = 0. The equations are x' = v, v' = -x.

# Analytic reference
Prerequisites: [[Normalized model]]

Position is cos(t), and velocity is -sin(t). The period is 2π.

# State error
Prerequisites: [[Analytic reference]]

Use the Euclidean distance between the simulated and analytic position–velocity pairs at the same time.

# Energy drift
Prerequisites: [[Normalized model]]

The analytic energy is 0.5. Compare maximum absolute energy drift separately from state error.

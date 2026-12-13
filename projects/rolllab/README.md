# 01 · RollLab

Control the position of a ball on a tilting beam. The first prototype uses the [shared dashboard](../../dashboard/) for visualization and a simplified numerical model. Its geometry illustrates a concept. No hardware dimensions, trained policies or physical results have been validated.

## Roadmap

- Define travel, tolerances, actuator requirements and a bill of materials.
- Design and print the base, beam, pivot, servo linkage and camera mount.
- Implement manual control, sensing, calibration and a physical PID baseline.
- Build a MuJoCo environment with Gymnasium tasks for balance, reaching, tracking, disturbance recovery and vision.
- Train and evaluate PPO and SAC against the baseline. Measure transfer on hardware.

## Layout

| Directory | Intended contents |
| --- | --- |
| hardware/ | Parametric CAD, print files, electronics and assembly instructions |
| firmware/ | ESP32 controller and telemetry |
| src/rolllab/ | Simulation, control, perception and hardware adapters |
| configs/ | Reproducible task and training settings |
| tests/ | Model and device integration checks |

The browser demo currently lives entirely in the dashboard. Empty folders reserve space for later milestones.

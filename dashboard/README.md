# RollLab workbench

A client-side React and Three.js preview of the [RollLab](../projects/rolllab/) ball and beam system. All geometry and textures are generated locally. The model is illustrative and has no physical calibration.

## Local development

Use Node.js 20.15+ and npm from this directory. Run `npm ci` once for a fresh checkout. Start `npm run dev` and open [127.0.0.1:4173](http://127.0.0.1:4173). The server watches source changes. Reload the page after editing. Restart it after editing index.html.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check strict TypeScript types |
| `npm test` | Check repeatability, limits, PID response and CSV fields |
| `npm run build` | Generate a static bundle in dist/ |

## Compare the model with a camera

Choose **Simulation** for the orbitable view, **Camera** for a fixed view or **Split** for both. Narrow screens stack the two views. The default **Simulated feed** uses a second virtual camera pointed at the same model.

Switching views sweeps a blue wireframe across the instrument. The two virtual 3D views share a camera orbit during the transition. Live video and 2D views use image contours. Enable reduced motion in system settings for an immediate switch.

In Camera or Split, choose **Connect webcam** and allow video access on localhost or HTTPS. Select a camera if several inputs are available. **Live webcam** identifies the actual device image. You can switch back and forth while connected. **Stop webcam**, leaving the workbench, or hiding the tab releases the device.

The browser requests video only. Frames stay in memory for display and transitions. Saved runs and CSV files contain simulated telemetry only. Pause, speed and replay control the simulation independently of the live feed. There is no time alignment, ball tracking or real actuator control yet.

## Try a run

1. Drag the 3D view to orbit. Zoom with the wheel. Toggle **Ball diagnostics** next to 2D for a readout attached to the ball. Choose 2D for a front elevation. The app falls back to this view if WebGL is unavailable.
2. Select **PID**, choose **Hold position** and move the target. Use **Apply impulse** to add a 240 mm/s velocity change toward the centre. It resumes paused playback.
3. Switch between a constant reference, a sine wave and a step reference. A negative amplitude reverses the reference. **Manual** sets the requested beam angle. **PPO** and **SAC** are illustrative feedback profiles without trained weights.
4. Click a telemetry row to change the active plot or open **Telemetry** to inspect all signals. Hover over the plotted history for a timestamp and value.
5. Use **Save run** to capture the rolling buffer in this browser's IndexedDB. Open **Runs** to replay, scrub, export or delete a snapshot. Restart clears only the live buffer. The initial preview includes 12 simulated seconds. Snapshots contain up to 30,000 samples (10 minutes). The list shows the last controller and task for each snapshot.
6. **Export CSV** downloads the current buffer or full replay. Keep a separate copy for long-term storage. Clearing site data removes saved runs. Different browser profiles, ports and origins have separate storage.

## Data path

- `src/model.ts` defines Sample, the fixed-step source and CSV format. Simulation time advances in 20 ms steps and can slow down on a busy or hidden tab. The model approximates rolling acceleration with damping, a first-order actuator response and lossy end stops. Travel is ±150 mm and tilt is limited to ±8°. Increasing angle rolls the ball toward positive x.
- `src/main.tsx` controls playback and the current window. `src/views.tsx` and `src/scene.ts` display the same samples. `src/archive.ts` handles local persistence.
- `src/scene.ts` constructs the instrument from Three.js primitives, procedural textures and linkage geometry. `src/blueprint.ts` reuses their world transforms for the outline pass. `src/scan.ts` composites the transition locally. The demo has no MuJoCo dependency.
- CSV includes source, time in seconds, position and target in mm, velocity and impulse in mm/s, commanded and applied angles in degrees, reward, controller and task. Reward is exp(−|tracking error|/75 − |angle|/30). It is a display metric for the preview.
- A future hardware adapter will need timestamped, validated frames with measured units, an explicit source identifier, drop and latency handling, and independent device controls. The current source is synchronous. Chart lookup assumes 50 Hz samples. Use timestamp-based lookup or resample before displaying irregular streams. Keep measured, commanded and estimated quantities distinct.

The preview includes local webcam display. Robot transport, policy inference and training remain future work.

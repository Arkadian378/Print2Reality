# Print2Reality dashboard

A client-side React and Three.js preview of the [RollLab](../projects/rolllab/) ball and beam system. All geometry and textures are generated locally. The model is illustrative and has no physical calibration.

## Local development

Use Node.js 20.15+ and npm from this directory. Run `npm ci` once for a fresh checkout. Start `npm run dev` and open [127.0.0.1:4173](http://127.0.0.1:4173). The server watches source changes. Reload the page after editing. Restart it after editing index.html.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check strict TypeScript types |
| `npm test` | Run model, assembly, lab and journal tests |
| `npm run test:visual` | Build and check the journal in an isolated headless Chrome profile at five viewport widths. Requires Google Chrome. Screenshots go to `node_modules/.screenshots/` and use synthetic data. |
| `npm run test:labs` | Check Home, lab navigation, synthetic CSV imports and compact layouts at five widths in headless Chrome. |
| `npm run build` | Generate a static bundle in dist/ |

## Project Hub and Labs

Home is the starting page. Select a project card to inspect its latest linked STL, activity, recorded costs and milestone status. RollLab has a built-in illustration. Other projects appear when their notebook is connected. Open **Workbench** to use the original simulator or follow a shortcut to a lab. The workbench clock pauses in Home, Labs and Journal. Leaving a lab releases its temporary files and resets its working selection.

| View | Direct route | First exercise |
| --- | --- | --- |
| Project Hub | `#home` | Select a project, rotate its preview and open its journal. |
| Control Lab | `#labs/control-lab` | Change Kp, Ki and Kd, add an impulse, then save a named preset. |
| Experiments | `#labs/experiments` | Add three illustrative profiles, then compare an exported CSV or a saved run. |
| Training Center | `#labs/training-center` | Download the CSV header, import a log and compare two checkpoints. |
| Vision Lab | `#labs/vision-lab` | Check the synthetic orange target, then opt into the webcam and calibrate two marks. |
| Engineering Lab | `#labs/engineering-lab` | Select a group, play the assembly tour, enter reusable quantities and inspect two STL files. |
| Digital Twin | `#labs/digital-twin` | Compare the two PID demos, then load paired traces and an optional recording. |
| Showcase | `#labs/showcase` | Choose a saved replay or CSV, attach a video, set its offset and enter fullscreen. |

### Control and experiments

The PID preview recomputes 12 seconds at 50 Hz. The integral is bounded and accumulates near the target. Derivative feedback uses negative ball velocity. **Restart workbench with PID** replaces the live buffer and schedules the selected impulse. Save the previous buffer first. Presets and reusable inventory counts live in browser storage, separately from the notebook. Inventory represents illustrative groups. Actual costs belong in the journal.

RMSE weights samples equally. Overshoot is the largest excursion past the latest fixed reference in the direction of the initial error. Settling requires the last 0.5 seconds or longer to remain within ±2 mm. A new reference or impulse restarts that measurement. For comparable trials use matching tasks, sampling schedules, initial conditions, disturbances and durations. Experiments displays up to six trials. Action frequencies group raw commands by nearest degree. SVG exports include axis labels and series names. Long traces are decimated for display and SVG export. Use the original samples for analysis.

### File formats and timing

Use comma-separated UTF-8 files with a header, unique column names, decimal points and finite numeric measurements. Direct CSV imports accept up to 16 MiB per file.

- **Telemetry** requires 2 to 150,000 rows with strictly increasing `time_s` and `position_mm`. Experiments also needs `target_mm` and `action_raw_deg`. Digital Twin and Showcase need `angle_deg`. Add `source` and `controller` for identification. Workbench CSV includes the three PID terms in degrees when recorded. Older runs can have empty term columns.
- **Digital Twin** interpolates A at each overlapping B timestamp plus the entered offset. The position difference is calibrated B minus A. Linear interpolation spans gaps, so inspect missing samples before interpreting a trace. The latency chart reads `latency_ms` from B. It does not infer delays from curve alignment. Enter the A timestamp corresponding to the first video frame. The default assumes zero. Overlay scale, translation and opacity support visual inspection only. Numeric comparisons use the CSV measurements. The two built-in traces are simulations.
- **Training** accepts up to 100,000 rows. Each unique `run,seed,step` needs at least one of `reward,entropy,policy_loss,value_loss,gpu_pct,cpu_pct,memory_mb,cost_eur`. Step is a nonnegative integer. Use one run name per configuration across independent seeds. Optional columns are `host,params,checkpoint`. Quote fields containing commas. Add a named checkpoint to enable paired inspection and manual attachment of rollout videos. To monitor a changing log, link a file ending in `.training.csv` in a notebook entry and select it in Training Center with auto-refresh enabled. Remote logs must already be available locally. The dashboard reads metrics without launching jobs or executing checkpoint files.
- **Training curves** use the available seeds at each exact step. A shaded band requires at least two observations at every plotted step. It represents pointwise Student t intervals for independent seeds, using at most 30 degrees of freedom for the critical value. Treat small samples and missing seeds cautiously.
- **Vision** runs a browser HSV threshold and tracks the largest four-connected region in a 480 × 270 processing image. Hue wraps across red when the start exceeds the end. Region share measures how much of the mask belongs to that component. It is not a detection probability. Two points define a linear scale with zero at the midpoint. Recalibrate after moving the camera. The tracker processes frames locally and sends no actuator commands.
- **Showcase** plays on telemetry time, with an optional muted video. The director switches between the model, blueprint and recording. Reduced motion starts paused with a fixed camera. The 2D fallback has no wireframe pass. Verify the offset, filename and source label before presenting.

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

## Project journal

Choose **Journal** or open [the journal directly](http://127.0.0.1:4173/#journal). Opening it pauses the workbench clock and releases the camera. The model on the cover is a separate illustration. Drag to orbit, switch to Blueprint for outlines or use the automatic 2D fallback without WebGL.

**Journey** groups projects and their latest entries. **Overview** shows the current milestone. Select a point on the roadmap to read its goal, checks, dependencies and linked notes. Sequence numbers describe the plan. A later prototype can exist while earlier work is still in review.

### Read a notebook on your device

Use **Open notebook** and select a dedicated folder containing `journal.json`. Use the same browser profile and URL on subsequent visits. The app reads the originals on your device and never publishes them.

- **Auto-refresh** means the app can read the directory directly. On supported browsers, IndexedDB remembers the read-only folder handle. Opening Home, Labs or Journal checks permission before restoring it. If access has expired, select **Reconnect**. **Disconnect** forgets the saved handle. You can also revoke access in your browser settings.
- While Journal is visible, the app checks filenames, sizes and modification times every five seconds and when the window regains focus. A failed read leaves the previous version visible while it retries. Use **Refresh notebook** to force a full read.
- **Live this session** means the browser cannot store the handle. **Snapshot** means it cannot watch the folder. Reselect the folder to read changes in snapshot mode. For automatic updates use a browser with directory handles on the local dashboard URL.
- Press **⌘ K** or **Ctrl K**, or select the search icon beside the project name. Search across projects, milestones, note text, filenames and experiment records. Select any result to open it. Attachment contents are outside the search index.

The following minimal example adds all Markdown files directly inside a folder named `entries`. Each file can start with a heading such as `# 2026-01-01 · Bench notes`. Metadata is optional for individual entries. Use paths relative to the selected folder with forward slashes.

```json
{
  "folders": {
    "entries": {"project": "rolllab"},
    "studies": {"project": "rolllab", "research": true}
  },
  "entries": {
    "entries/example.md": {
      "phase": 9,
      "phaseState": "Prototype",
      "kind": "Interface",
      "attachments": ["media/view.png"]
    }
  },
  "ledgers": [
    {"project": "rolllab", "register": "Manufacturing", "folder": "prints"},
    {"project": "rolllab", "register": "Costs", "folder": "purchases"}
  ],
  "experiments": ["trials"]
}
```

- **Timeline** searches headings, dates, text and filenames. Use category and milestone filters together. **Archive** groups linked files and compares still images with a movable divider. Markdown, CSV, text, JSON and browser-supported images, videos and PDFs have inline readers. Save other formats for their native applications.
- **Excel** previews XLSX files up to 16 MiB with a 24 MiB limit on expanded worksheet data. Choose a sheet to inspect up to 500 populated rows and the first 64 columns. The viewer shows stored values or formula text without running calculations or loading external references. Dates may appear as serial numbers.
- **STL** previews ASCII and binary meshes up to 32 MiB in WebGL. Drag to orbit, scroll to zoom, switch to wireframe or reset the view. Bounds reflect the original coordinates. STL carries no unit declaration.
- **Research** separates research entries from experiment records. Each JSON record in a trial folder needs a project and a unique nonempty ID. Include `source`, `controller`, `seed` and scalar `metrics` with units in their names. Use `runId` for a RollLab demo saved in this browser origin. Put linked media in the trial folder and set `telemetry` and `video` to folder-relative paths from the notebook root. CSV signals must be numeric. Use a monotonic seconds column named `time_s`, `t_s` or `t`. Only supply `videoOffsetSeconds` when measured. Telemetry time equals video time plus this offset. Without it, playback is independent.
- **Manufacturing** reads CSV rows including `date,part,revision,mass_g,outcome`. Keep failures in the register. **Costs** reads `date,component,quantity,unit_price_eur,shipping_eur,reused,compute_eur`. Enter actual purchases only. Reused parts marked yes, true or 1 add no purchase cost. Charge each delivery once. A CSV project column overrides the register default.
- To add projects, supply a `projects` array matching the Project type in [projects.ts](src/journal/projects.ts). Assign a folder or individual entry to the project ID. The first phase has index zero. A phase depends on its predecessor unless its `requires` array overrides this. Only explicit `Complete` states count toward progress. To change a phase, add `phase` and `phaseState` to an entry. The newest dated status for that project and phase takes precedence, with higher numbered filenames first on the same day. Ordinary notes leave the state unchanged. A new review can reopen a phase. The next milestone is the first unfinished one whose dependencies are complete.

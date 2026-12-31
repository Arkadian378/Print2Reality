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

Home is the starting page. Search the four laboratory groups by name or function. In Labs, open the current laboratory name to switch tools. Escape closes the menu. Select a project card to inspect its latest linked STL, activity, recorded costs and milestone status. RollLab has a built-in illustration. Other projects appear when their notebook is connected. Open **Workbench** to use the original simulator or follow a shortcut to a lab. The workbench clock pauses in Home, Labs and Journal. Leaving a lab releases its temporary files and resets its working selection.

| View | Direct route | First exercise |
| --- | --- | --- |
| Project Hub | `#home` | Select a project, rotate its preview and open its journal. |
| Control Lab | `#labs/control-lab` | Change Kp, Ki and Kd, add an impulse, then save a named preset. |
| Experiment Time Machine | `#labs/experiment-time-machine` | Freeze at frame 299, add an impulse and compare the two trajectories. |
| Policy Battle | `#labs/policy-battle` | Select two profiles or load dense weights, then run a paired series. |
| Co-Design | `#labs/co-design` | Evaluate the delay and Kp grid and inspect the first ranked candidate. |
| Experiments | `#labs/experiments` | Add three illustrative profiles, then compare an exported CSV or a saved run. |
| Training Center | `#labs/training-center` | Download the CSV header, import a log and compare two checkpoints. |
| Vision Lab | `#labs/vision-lab` | Check the synthetic orange target, then opt into the webcam and calibrate two marks. |
| Engineering Lab | `#labs/engineering-lab` | Select a group, play the assembly tour, enter reusable quantities and inspect two STL files. |
| Digital Twin | `#labs/digital-twin` | Compare the two PID demos, then load paired traces and an optional recording. |
| Showcase | `#labs/showcase` | Choose a saved replay or CSV, attach a video, set its offset and enter fullscreen. |
| Research Studio | `#labs/research-studio` | Insert a target step and impulse. Compare matching seeds, select a failure and export the report. |
| Policy Lab | `#labs/policy-lab` | Click the action map, inspect a neuron and play the multi-agent example. |
| Instruments | `#labs/instruments` | Fit motion coefficients, inspect a sensor log or verify a calibration. |
| Workshop | `#labs/workshop` | Add a print, reusable part, maintenance record, quote or project relationship. |
| Motion Lab | `#labs/motion-lab` | Compare trajectories, inspect force estimates and toggle transparent housings. |
| Virtual Laboratory | `#labs/virtual-laboratory` | Select a bench, orbit the preview and open its project journal. |

### Run a reproducible browser experiment

1. Open **Research Studio**. The Scenario Editor samples 12 seconds at 50 Hz. The initial reference starts at tick zero. Each subsequent event holds a target in millimetres and optionally adds a single velocity impulse in mm/s. Insert a cue in a free interval, then adjust the controls. Restarting a protocol changes the active configuration. Save named versions in **Reproducibility** first.
2. **Reward Designer** adds three weighted terms. Tracking is one minus absolute error divided by 300 mm. Tilt and motion subtract absolute tilt divided by 8° and absolute velocity divided by 500 mm/s respectively. The paired labs share these weights. The live workbench retains its original reward.
3. **Domain Randomization** varies initial position, drag, relative mass and integer command delay once per episode. It adds independent uniform measurement noise at each step. Relative mass divides the viscous drag coefficient in this simplified preview. The sensitivity chart varies one distribution width at five settings, keeping the other ranges and PID seeds fixed.
4. **Benchmark Arena** evaluates 1 to 100 consecutive seeds per profile. All profiles receive the same parameter draws and noise sequence for each seed. The ranking sorts by mean episode RMSE. The SD column uses the sample standard deviation across seeds. PPO and SAC here are hand-written demonstrations. This comparison cannot establish performance of learned policies.
5. **Failure Analysis** flags contact with an end stop or 15 consecutive samples at or above the absolute error threshold. Click a failure time to inspect up to three prior seconds. Scores include the full episode. A large reference step can cause a failure even if the controller later recovers.
6. In **Reproducibility**, save a snapshot, edit the protocol and save again to branch from the selected snapshot. Select an earlier node to restore its configuration. Enter a verified revision and optional checkpoint reference. **Load public history** queries the public GitHub commits and releases endpoints on demand. Only the repository name and fixed query parameters go to the API. No notebook data, filenames, tokens or local revisions are sent. The newest commit may differ from the build in use.
7. Export the manifest, PDF report, LaTeX table and per-trial CSV. The manifest contains the protocol, reference metadata, runtime library versions and trial results. Import it to rerun the model and compare the results. Use the same dashboard checkout and lockfile when reproducing a run. Browser math can differ in the last decimal places. Checkpoint references do not load or execute files.

### Paired replay

The three paired labs use the last locally saved Research Studio protocol, or its defaults. The selected seed controls both traces. Each replay has 600 samples at 50 Hz, from 0 to 11.98 s. Scrub or play the model at 0.25× to 2× and inspect position, angle or velocity. A is solid and B is translucent. WebGL provides orbit controls. The fallback draws both front elevations. The score covers the full trial, independently of the playhead.

**Experiment Time Machine** starts with PID. Choose **Freeze here** before the final frame. The fork reproduces the selected timeline through that sample, including the ball state, filtered tilt, PID memory and pending commands. At the next tick the new controller, gains, mass ratio and drag take effect. A controller switch clears the PID integral. The extra impulse defaults to +150 mm/s and adds to any event at that tick. Set it to zero to isolate another change. The original targets, noise sequence and later scenario events remain in place.

Each new branch replaces subsequent branch edits. Select its parent or any earlier branch for comparison. Changing the seed varies the starting scenario while keeping the absolute values in each edit. Up to 12 branches fit in a session. **Active CSV** saves the displayed A trace. **Export timelines** saves the protocol, seed and branch history. **Restore timelines JSON** replaces this tab's timelines and reconstructs the runs after validating their ancestry. Research Studio settings stay unchanged. A telemetry CSV alone lacks the hidden state required to fork a run.

**Policy Battle** offers separate selectors and optional Policy Lab weight files for A and B. Imported networks receive noisy absolute position and velocity after any impulse. They have no target input, so use a hold at zero for networks trained to balance at the origin. Both sides see the same seeded perturbations. **Run series** compares the mean per-seed RMSE and reports wins, exact ties and failures. Select a seed in the results to replay it. Exported JSON contains filenames, protocol and results. Retain the original weight files separately.

**Co-Design** explores the existing demo only. Choose a row parameter and a column gain. **Evaluate grid** runs all 25 combinations on the protocol's seeds, holding each pair fixed and leaving the other settings unchanged. Click a cell to compare its replay against the original PID configuration. Rank by mean trial RMSE, failed trials or mean absolute tilt. Lower is better for each criterion. Ties use RMSE, failures and absolute tilt in that order. The first entry can still fail every trial. Check the failure count and threshold before drawing conclusions. Export the grid CSV together with the corresponding Research Studio manifest to retain scenario details. No physical design or actuator settings are generated.

### Inspect a policy or team

**Policy Lab** reads a JSON array with 1 to 6 dense layers. Each layer has `weights` (one row per output neuron) and `bias` (one number per output neuron). Use finite numbers of magnitude at most 10¹², at most 32 neurons per layer and one final output. The example uses two inputs, position divided by 150 mm and velocity divided by 500 mm/s. Every layer applies tanh, then the scalar output is multiplied by 8°. Only use weights with the same observation scaling, architecture and action convention. This inspector runs independently of the benchmark.

The **MARL Inspector** accepts up to 50,000 CSV rows with `time_s,agent,observation,action,reward,to,message`. Use a unique agent per timestamp. Reward and time are numeric. Observations and actions may contain quoted vector text. The last two fields are optional. The frame view shows records present at the selected timestamp and supports groups of six agent reward curves.

### Bench tools

- **System Identification** fits acceleration to a gain times the sine of the applied angle minus drag times the previous velocity. Use the Digital Twin columns plus `velocity_mm_s`. Synchronize measurements first. The tool excludes marked impulses and end-stop samples. Differencing amplifies measurement noise. A low fitting error alone gives no independent hardware validation.
- **Hardware Health** reads `time_s` and any combination of `temperature_c,voltage_v,current_a`. Use strictly increasing timestamps and up to 100,000 rows. Connect a notebook with auto-refresh and select a linked `.health.csv` file to monitor changing exports. Thresholds highlight records for review. No safety interlock or actuator connection is provided.
- **Calibration Wizard** computes a scale and offset from two pairs of sensor readings and reference values. Use a third reading to inspect the residual before saving. Checks remain local and have no automatic effect on a device.
- **Workshop** records print duration, material, mass and outcome, shared part availability, service history and quotations. The budget multiplies unit quotes by quantities and subtracts reusable quantities before adding shipping. Actual expenses come only from the read-only project ledger. Avoid duplicating delivery charges. The graph includes notebook entries, studies and local records. Enter matching subject and object names to connect components, issues and decisions. CSV and JSON exports are manual backups. The Engineering Lab checklist covers the six illustrated groups and is separate from manufacturing instructions.
- **Motion Lab** uses the Digital Twin CSV format and optional velocity. The second trajectory is interpolated at elapsed times from the first. Derivatives use local quadratic fits on actual timestamps, including at the endpoints. With only two samples, the slope gives velocity from positions or acceleration from velocities. Two positions alone leave acceleration and axial force unknown. Axial force uses the assumed mass times acceleration. Gravity moment uses the ball position as the lever arm with a cosine correction. Arrow lengths are compressed independently and values are illustrative. The heatmap counts samples in 5 mm bins, so unequal sampling rates affect density.
- **Virtual Laboratory** creates a bench per notebook project. Selecting a bench loads its latest linked STL when readable, subject to the journal mesh size limit. Orbit or use the project buttons. An abstract wireframe marks a concept without a model.

### Present and record

In **Showcase**, set the shot selector to Director. Split cues, adjust the starting percentage, heading and caption and save the timeline as JSON. Video cues use the model until a clip is attached. For recording, pause at the desired start and select **Record from playhead**. Stop and save before leaving, or wait for the loop boundary. The browser records the composed canvas locally at 1280 × 720, with a target of 30 frames per second. It needs WebGL, canvas capture and MediaRecorder. The available codec and file extension depend on the browser. Review source labels, filenames and video content before sharing.

Click **Sound off** to enable short Web Audio effects for button presses, shot changes and impulse events. Sound starts disabled, uses no microphone and stays out of recorded video. Leaving Labs releases the audio context. The browser stores named protocols, workshop records, assembly review progress, calibration checks and camera cues under the current origin. Export data before changing device, origin or browser profile.

### Control and experiments

The PID preview recomputes 12 seconds at 50 Hz. The integral is bounded and accumulates near the target. Derivative feedback uses negative ball velocity. **Restart workbench with PID** replaces the live buffer and schedules the selected impulse. Save the previous buffer first. Presets and reusable inventory counts live in browser storage, separately from the notebook. Inventory represents illustrative groups. Actual costs belong in the journal.

RMSE weights samples equally. Overshoot is the largest excursion past the latest fixed reference in the direction of the initial error. Settling requires the last 0.5 seconds or longer to remain within ±2 mm. A new reference or impulse restarts that measurement. For comparable trials use matching tasks, sampling schedules, initial conditions, disturbances and durations. Experiments displays up to six trials. Action frequencies group raw commands by nearest degree. SVG exports include axis labels and series names. Long traces retain the endpoints and local minima and maxima in acquisition order for display and SVG export. Use the original samples for analysis.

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

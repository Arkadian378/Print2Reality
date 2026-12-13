# Print2Reality

A collection of 3D-printable robotics experiments, from mechanical design to learned control.

| Project | System | Current state |
| --- | --- | --- |
| [01 · RollLab](projects/rolllab/) | Ball and beam | Interactive simulation and optional live webcam comparison |

## Run the workbench

With Node.js 20.15+ and npm installed, run the following from the repository root on a fresh checkout.

```sh
cd dashboard
npm ci
npm run dev
```

For subsequent starts, run only `npm run dev` from `dashboard/`. Stop the server with Ctrl+C before reinstalling dependencies. On Windows the running server locks `esbuild.exe` and can cause `npm ci` to fail with `EPERM`.

Open [the local dashboard](http://127.0.0.1:4173). The demo runs entirely in your browser. It requires no GPU training, hardware connection or external account.

[Dashboard guide](dashboard/) · [RollLab hardware and software plan](projects/rolllab/README.md)

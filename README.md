# SkyLift

A kid-friendly workout you can install on a phone. An animated buddy demonstrates five bodyweight moves, then hoists a giant barbell into the sky.

The sky hoist waits until today's workout goal is met. The goal starts at 3 and can be set to 2, 3, 4, or 5. Meeting it adds one trophy and continues the day streak. Extra workouts that day are a bonus. Quick Demo Mode walks the same path and does not save the streak.

Home can switch between No Weights and Light Dumbbells (5–10 lb, slow and steady). Both modes count the same toward the daily goal. Each workout draws a fresh five moves from its library, and Shuffle rolls another set. While a workout is running, the page asks the screen to stay awake.

The buddy and the background follow the nearest holiday: New Year's, Valentine's Day, St. Patrick's Day, Easter, the Fourth of July, Halloween, Thanksgiving, or Christmas. Easter and Thanksgiving are computed for the current year. A small Home menu can preview any holiday, or switch back to Auto. That choice stays on the device.

Everything stays on the device. The daily count, streak, trophies, goal, mute setting, and holiday choice live in `localStorage`, keyed by the local date. There is no account and no server.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints. On a phone, add it to the home screen after `npm run build && npm run preview`.

`npm run build` writes a relative site to `docs/`, including `docs/.nojekyll`. That folder can be published with GitHub Pages from the `main` branch `/docs` folder, including under a project path such as `/skylift/`.

## Checks

```bash
npm test
npm run build
```

## Add a move

Append an entry to `BODYWEIGHT` or `DUMBBELLS` in `src/exercises.ts` with an id, a one-line cue, a loop length, a focus (`legs`, `arms`, or `whole`), a prop (`none`, `pair`, or `single`), and a `poseAt(phase)` function. `phase` runs from 0 to 1 and then repeats. A workout uses five moves drawn from that library.

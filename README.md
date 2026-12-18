# SkyLift

A kid-friendly workout you can install on a phone. An animated buddy demonstrates five bodyweight moves, then hoists a giant barbell into the sky.

Everything stays on the device. Streaks, trophies, and the mute setting live in `localStorage`. There is no account and no server.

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

Append an entry to `EXERCISES` in `src/exercises.ts` with an id, a one-line cue, a loop length, and a `poseAt(phase)` function. `phase` runs from 0 to 1 and then repeats. The home list, the timer, and the finale follow that list automatically.

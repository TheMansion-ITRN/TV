# ⚡ Metal Drum Trainer

A free, no-install web app for learning metal drums as fast as possible — from your first beat to blast beats.
Runs entirely in the browser (all drum sounds are synthesized), and is hosted for free with **GitHub Pages**.

## Run it from GitHub (one-time setup, ~1 minute)

1. Merge this code into your `main` branch.
2. In the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Go to the **Actions** tab → *Deploy Metal Drum Trainer to GitHub Pages* → **Run workflow** (it also runs automatically on every push to `main`).
4. Open `https://<your-github-username>.github.io/<repo-name>/` — bookmark it, it works on desktop, tablet and phone.

> Running locally instead? Just double-click `index.html`. No server or build step needed.

## 📱 Use it on iPhone / iPad

1. Open your GitHub Pages link in **Safari**.
2. Tap **Share** → **Add to Home Screen**.
3. Launch it from the home-screen icon: it runs fullscreen like a normal app and **works offline**.

On a phone you get **touch drum pads** (Cymbal, Tom, Snare, Kick L, Kick R) to tap along and get scored, a bottom tab bar,
and a slide-out lesson list. The screen stays awake while you play. For a practice pad or acoustic kit, enable the
**microphone** in *Settings & Input* (use headphones), then run **latency calibration** once.

Notes for iPhone: MIDI e-kits aren't supported by iOS Safari (use a computer with Chrome/Edge for that).
On iOS 16 and older, flip the ring/silent switch to *ring* if there is no sound.

## What's inside

| Feature | Why it makes you learn faster |
|---|---|
| **18-lesson curriculum in 5 stages** – foundations, double bass, thrash/D-beat, blast beats (hammer, traditional, bomb), breakdowns, triplets & fills | A proven order: each lesson builds the exact skill the next one needs |
| **Speed Trainer** – *Ladder*, *Adaptive* and *Burst (overspeed)* modes | Start slow and clean, climb automatically, break plateaus |
| **Timing Score** – play along on the keyboard, a **MIDI e-kit** or a **practice pad via microphone** | Perfect / good / ok / miss judgement and an early–late meter show exactly where you rush or drag |
| **Adaptive tempo** | Only speeds up when you're ≥ 90 % accurate, so you never practise mistakes |
| **Daily 25-minute routine** generated from your progress | Warm-up → feet → main lesson → review → overspeed, with a block timer |
| **Progress tracking** – personal-best BPM per lesson, mastery, practice minutes, daily 🔥 streak | Saved in your browser (localStorage) |
| **Pattern Sandbox** – click-to-edit grid (8ths, triplets, 16ths, 16th triplets) | Recreate grooves from songs you love and speed-train them |
| **Latency calibration** per input | Accurate scoring on any computer |

### Keyboard controls

| Key | Drum |
|---|---|
| `F` / `J` | Kick (left / right foot) — on phones use the touch pads |
| `D` | Snare |
| `K` | Cymbals (hi-hat, ride, crash, china) |
| `L` / `S` | Toms |
| `Space` | Play / stop |

### Reading the grid

Columns are steps (counted `1 e & a`), rows are drums. `>` = accent, `( )` = ghost note, `o` = open hi-hat.
The **Hands** / **Feet** rows show the sticking (R/L). Tempo is always in quarter notes; *notes/sec* shows the real speed.

## Files

```
index.html            app shell
css/style.css         styling
js/audio.js           Web Audio drum synth (kick, snare, hats, ride, crash, china, toms, click)
js/lessons.js         curriculum – add your own lessons here
js/app.js             player, speed trainer, scoring, MIDI/mic input, routine, progress
manifest.webmanifest  home-screen app info (name, icons)
sw.js                 offline cache – bump VERSION when you change files
icons/                app icons
.github/workflows/    GitHub Pages deployment
```

Practise safely: use hearing protection on a real kit, stay relaxed, and stop if anything hurts. 🤘

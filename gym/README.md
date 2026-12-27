# Gym

A phone-friendly workout log: start a routine, fill in each set, and watch the numbers go up.

Plain HTML, CSS and JavaScript: no build step and no server. It works offline (handy in a gym basement) and installs on your phone's home screen.

## Getting started
The first time, pick a starter program: **Full body** (3 days), **Push / Pull / Legs** (3 or 6 days) or **Upper / Lower** (4 days). Or build your own routines. Every exercise, set and rep can be changed later.

## The four tabs

| Tab | What's there |
|---|---|
| **Train** | The routine that's **up next** (routines take turns) with one big Start button, or the others and an empty workout. **This week**: workouts done against your weekly goal, and how many weeks in a row you've met it. Your **last workout** and your **body weight**. |
| **Routines** | Each routine's exercises with sets × reps. Tap one to change the order, add or remove exercises, and set sets and reps with + and −. Add a starter program any time. |
| **History** | A month calendar with a dot on each workout day, monthly totals (workouts, time, weight lifted) and every workout with its sets. Tap a day to see just that day. **Log a past workout** if you forgot to use the app. |
| **Progress** | **Workouts per week** for the last 12 weeks against your goal, your **body weight** trend, and every exercise you've done with its best. Tap an exercise for its records, a chart of your estimated 1-rep max (or heaviest weight for high-rep work), and every time you did it. |

## Workouts & exercises (Settings)
**Settings → Workouts & exercises** lists everything in three tabs: **Workouts** (your routines), **Exercises** (grouped by muscle, with search) and **Splits**. Each row has edit and delete, and each tab has **Add**. Deleting a workout can be undone from the message that pops up. Deleting an exercise you've logged keeps its sets in History and moves it to *Deleted exercises*, where **Bring back** restores it; one you never logged is removed completely.

## Splits: a different plan each week
A **split** is a week's plan: how many days, and which routines in what order. Save as many as you like (say a 3-day, a 4-day and a 6-day one) under **Routines → Splits**. A routine can be in several splits.

At the top of **Train**, pick the split for this week. **Up next** then goes through that split's routines in order, and your weekly goal becomes its number of days. On Monday it asks again (*New week: which split?*) and keeps last week's until you change it. Each week remembers its own split, so a 3-day week and a 6-day week are each measured against their own goal in the streak and the Progress chart. Adding a starter program also saves it as a split (Push / Pull / Legs gives a 3-day and a 6-day one).

## During a workout
- Each set shows **what you did last time**. Empty boxes show grey numbers: the weight and reps the app suggests. Tick the box and the grey numbers are used, so a set you repeat is one tap.
- **Progression nudge:** if you hit your goal reps on every set last time, it suggests a bit more weight (+5 lb, +10 lb for legs and deadlifts, +2.5 kg in kilograms). If not, it says to stay put.
- Ticking a set starts the **rest timer** at the bottom (−15, +15, Skip). It beeps and buzzes when time's up. Set the length, or turn it off, in Settings.
- **Dumbbell / cable switch:** exercises you can do more than one way (lateral raises, flyes, curls, rows, pushdowns…) have a switch under their name. Cables busy, or someone on the bench? Tap **Dumbbell**. Bench, overhead press, squat, rows and RDLs can switch to dumbbells too. Each one keeps its own last-time numbers, weight suggestions and records, since 20 lb on a cable isn't 20 lb dumbbells. Turn the switch on for any exercise during a workout: **⋯**, then tick the equipment under **Equipment**, or pick the options under **Edit** on its page (barbell, dumbbell, cable, machine, Smith machine, band, kettlebell). A routine can say which one you usually use, and an exercise's page shows its records for each.
- Tap a set number to mark it a **warm-up** (W): it's not counted in records.
- **⋯** on an exercise: a note for today, move it up or down, swap it for another exercise, or remove it.
- **Finish workout** saves only the ticked sets and shows any **new records** (PRs).
- The workout keeps going if you close the app. The Train tab turns into **Workout** with a dot until you finish.

Exercises log weight × reps, bodyweight reps (with optional added weight), or time and distance for cardio.

**Settings** (the gear on Train): pounds or kilograms, weekly goal, rest timer length, light/dark, account, backup and restore, **Download all (ZIP)**, sample data, erase.

## Download all (ZIP)
One tap in Settings → Your data saves `gym-export-<date>.zip` with separate spreadsheet files: `sessions.csv` (workouts you did), `lifts.csv` (every set), `cardio.csv` (runs and other time and distance work), `planned_routines.csv` (your routines, kept apart from sessions), `weigh_ins.csv`, `personal_records.csv`, `goals.csv`, `notes.csv`, `exercises.csv`, `measurements.csv` (headings only; the app doesn't record measurements yet) and `gym-backup.json`, which **Restore backup** reads. Every row keeps the same ID from one export to the next, so a newer export replaces an older one row for row. The ZIP is made on the phone; nothing is uploaded.

## Using it on your phone
Open **https://benjaminbarber236-hue.github.io/Custom-Concepts/gym/** in Safari, then tap **Share → Add to Home Screen**. On Android use Chrome, **⋮ → Install app**.

Sign in with the same email and password as Job Tracker. Your log goes to the same Supabase database (rows named `gym-…` in the `docs` table, so the apps never mix) and syncs between your phone and computer. A copy stays on the phone, so it works without signal and syncs when you're back online. **Skip** on the sign-in screen keeps the log on that phone only.

## Files
```
index.html              app shell
css/styles.css          styles (light and dark)
js/util.js              dates, icons, toast, bottom sheet (shared with Life and Cabins)
js/programs.js          the starting exercise list and starter programs
js/store.js             data (phone or Supabase), records, suggestions
js/sample.js            sample data (8 weeks of Push / Pull / Legs)
js/export.js            Download all: CSV files in one ZIP
js/app.js               screens, workout logger, rest timer, charts
js/supabase.js          Supabase client (same file as Job Tracker)
sw.js, manifest.webmanifest, icons/   offline support and home-screen install
tools/build-demo.js     builds a single-file demo with sample data
```

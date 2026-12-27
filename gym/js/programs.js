// Starting exercise library and starter programs. Everything here can be edited in the app.
// Exercise kinds: weight (weight × reps), body (bodyweight reps, optional added weight), time (minutes, distance).
window.L = window.L || {};
L.programs = (function () {
  const MUSCLES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Cardio', 'Other'];
  const EQUIP = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Smith machine', 'Band', 'Kettlebell', 'Trap bar'];
  // Exercises that are commonly done more than one way. The first is the usual default.
  const EQUIP_BY_NAME = {
    'Lateral raise': ['Dumbbell', 'Cable', 'Machine'], 'Rear delt fly': ['Dumbbell', 'Cable', 'Machine'],
    'Chest fly (cable or machine)': ['Cable', 'Machine', 'Dumbbell'], 'Face pull': ['Cable', 'Band'],
    'Triceps pushdown': ['Cable', 'Band'], 'Overhead triceps extension': ['Dumbbell', 'Cable'],
    'Dumbbell curl': ['Dumbbell', 'Cable'], 'Barbell curl': ['Barbell', 'Dumbbell', 'Cable'], 'Hammer curl': ['Dumbbell', 'Cable'],
    'Seated cable row': ['Cable', 'Machine'], 'Dumbbell row': ['Dumbbell', 'Cable'], 'Lat pulldown': ['Cable', 'Machine'],
    'Overhead press': ['Barbell', 'Dumbbell', 'Smith machine'], 'Dumbbell shoulder press': ['Dumbbell', 'Machine'],
    'Bench press': ['Barbell', 'Dumbbell', 'Smith machine'], 'Incline dumbbell press': ['Dumbbell', 'Barbell', 'Machine'],
    'Squat': ['Barbell', 'Smith machine', 'Dumbbell'], 'Goblet squat': ['Dumbbell', 'Kettlebell'], 'Calf raise': ['Machine', 'Smith machine', 'Dumbbell'],
    'Hip thrust': ['Barbell', 'Machine', 'Dumbbell'], 'Barbell row': ['Barbell', 'Dumbbell', 'Cable'], 'Romanian deadlift': ['Barbell', 'Dumbbell'], 'Front squat': ['Barbell', 'Smith machine'], 'Deadlift': ['Barbell', 'Trap bar'], 'Skull crusher': ['Barbell', 'Dumbbell'], 'Cable crunch': ['Cable', 'Machine'],
  };
  const KINDS = [['weight', 'Weight × reps'], ['body', 'Bodyweight reps'], ['time', 'Time & distance']];

  // [name, muscle, kind]
  const EXERCISES = [
    ['Bench press', 'Chest', 'weight'], ['Incline dumbbell press', 'Chest', 'weight'], ['Dumbbell bench press', 'Chest', 'weight'],
    ['Chest fly (cable or machine)', 'Chest', 'weight'], ['Push-up', 'Chest', 'body'], ['Dip', 'Chest', 'body'],
    ['Deadlift', 'Back', 'weight'], ['Barbell row', 'Back', 'weight'], ['Dumbbell row', 'Back', 'weight'], ['Lat pulldown', 'Back', 'weight'],
    ['Seated cable row', 'Back', 'weight'], ['Pull-up', 'Back', 'body'], ['Chin-up', 'Back', 'body'], ['Face pull', 'Back', 'weight'],
    ['Squat', 'Legs', 'weight'], ['Front squat', 'Legs', 'weight'], ['Romanian deadlift', 'Legs', 'weight'], ['Leg press', 'Legs', 'weight'],
    ['Walking lunge', 'Legs', 'weight'], ['Bulgarian split squat', 'Legs', 'weight'], ['Leg curl', 'Legs', 'weight'], ['Leg extension', 'Legs', 'weight'],
    ['Hip thrust', 'Legs', 'weight'], ['Goblet squat', 'Legs', 'weight'], ['Calf raise', 'Legs', 'weight'],
    ['Overhead press', 'Shoulders', 'weight'], ['Dumbbell shoulder press', 'Shoulders', 'weight'], ['Lateral raise', 'Shoulders', 'weight'], ['Rear delt fly', 'Shoulders', 'weight'],
    ['Barbell curl', 'Arms', 'weight'], ['Dumbbell curl', 'Arms', 'weight'], ['Hammer curl', 'Arms', 'weight'],
    ['Triceps pushdown', 'Arms', 'weight'], ['Overhead triceps extension', 'Arms', 'weight'], ['Skull crusher', 'Arms', 'weight'],
    ['Plank (seconds)', 'Core', 'body'], ['Hanging leg raise', 'Core', 'body'], ['Cable crunch', 'Core', 'weight'], ['Ab wheel', 'Core', 'body'],
    ['Treadmill', 'Cardio', 'time'], ['Bike', 'Cardio', 'time'], ['Rower', 'Cardio', 'time'], ['Stair climber', 'Cardio', 'time'], ['Walk', 'Cardio', 'time'],
  ];

  // Each routine: [name, [[exercise name, sets, reps], ...]]
  const PROGRAMS = [
    { id: 'full', name: 'Full body', days: '3 days a week', splits: [['Full body (3 days)', 3]], blurb: 'Two workouts you alternate: A, B, A one week, B, A, B the next. Great for starting out or getting back in.', routines: [
      ['Full body A', [['Squat', 3, 5], ['Bench press', 3, 5], ['Barbell row', 3, 8], ['Dumbbell curl', 2, 12], ['Plank (seconds)', 3, 45]]],
      ['Full body B', [['Deadlift', 1, 5], ['Overhead press', 3, 8], ['Lat pulldown', 3, 10], ['Walking lunge', 2, 10], ['Triceps pushdown', 2, 12]]],
    ] },
    { id: 'ppl', name: 'Push / Pull / Legs', days: '3 or 6 days a week', splits: [['PPL (3 days)', 3], ['PPL twice (6 days)', 6]], blurb: 'Chest, shoulders and triceps; back and biceps; then legs. Run it once or twice through each week.', routines: [
      ['Push', [['Bench press', 4, 6], ['Overhead press', 3, 8], ['Incline dumbbell press', 3, 10], ['Lateral raise', 3, 15], ['Triceps pushdown', 3, 12]]],
      ['Pull', [['Deadlift', 2, 5], ['Pull-up', 3, 8], ['Seated cable row', 3, 10], ['Face pull', 3, 15], ['Dumbbell curl', 3, 12]]],
      ['Legs', [['Squat', 4, 6], ['Romanian deadlift', 3, 8], ['Leg press', 3, 12], ['Leg curl', 3, 12], ['Calf raise', 4, 15]]],
    ] },
    { id: 'ul', name: 'Upper / Lower', days: '4 days a week', splits: [['Upper / Lower (4 days)', 4]], blurb: 'Two upper-body days and two lower-body days. A heavier day and a lighter day for each.', routines: [
      ['Upper 1', [['Bench press', 4, 5], ['Barbell row', 4, 6], ['Overhead press', 3, 8], ['Lat pulldown', 3, 10], ['Barbell curl', 2, 10]]],
      ['Lower 1', [['Squat', 4, 5], ['Romanian deadlift', 3, 8], ['Leg press', 3, 10], ['Calf raise', 3, 15], ['Hanging leg raise', 3, 10]]],
      ['Upper 2', [['Incline dumbbell press', 3, 10], ['Pull-up', 3, 8], ['Dumbbell shoulder press', 3, 10], ['Seated cable row', 3, 12], ['Triceps pushdown', 3, 12]]],
      ['Lower 2', [['Deadlift', 3, 5], ['Bulgarian split squat', 3, 10], ['Leg curl', 3, 12], ['Leg extension', 3, 12], ['Plank (seconds)', 3, 60]]],
    ] },
  ];

  return { MUSCLES, EQUIP, EQUIP_BY_NAME, KINDS, EXERCISES, PROGRAMS };
})();

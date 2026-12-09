/* Curriculum. Patterns are written as one character per step:
     x = normal hit, X = accent, g = ghost note, o = open hi-hat (hh lane), . = rest
   A lane string shorter than the pattern is repeated (so "x.xx" = gallop every beat).
   sub = steps per beat (2 = 8ths, 3 = 8th triplets, 4 = 16ths).  BPM = quarter notes. */
window.STAGES = [
  { id: 1, name: 'Stage 1 · Foundations', blurb: 'Time feel and hand control. Everything later is built on this.' },
  { id: 2, name: 'Stage 2 · Feet & Double Bass', blurb: 'Even, relaxed kicks with both feet.' },
  { id: 3, name: 'Stage 3 · Thrash & Punk Drive', blurb: 'The fast, galloping engines of thrash.' },
  { id: 4, name: 'Stage 4 · Blast Beats', blurb: 'Extreme metal speed, built up the smart way.' },
  { id: 5, name: 'Stage 5 · Grooves, Fills & Triplets', blurb: 'Breakdowns, fills and triplet feel to make it music.' },
];

window.LESSONS = [
  {
    id: 'rock-beat', stage: 1, title: 'The Basic Metal Beat',
    sub: 2, beats: 4, start: 60, target: 140,
    lanes: { hh: 'x', sn: '..x...x.', kk: 'x...x...' },
    goal: 'Lock 8th notes on the hi-hat with snare on 2 & 4 and kick on 1 & 3.',
    tips: [
      'Count out loud: "1 & 2 & 3 & 4 &". Counting is the fastest way to internalise time.',
      'Keep the hi-hat soft and the snare loud: dynamics make it sound like a real drummer.',
      'Sit at a height where your thighs slope slightly down. Good posture = speed later.',
    ],
  },
  {
    id: 'singles', stage: 1, title: 'Single Strokes (RLRL)',
    sub: 4, beats: 4, start: 60, target: 160,
    lanes: { sn: 'Xxxx', kk: 'x...' },
    stick: 'RLRL',
    goal: 'Perfectly even 16th notes alternating hands. The #1 rudiment for metal speed.',
    tips: [
      'Let the stick rebound: throw it down and let it come back up. Do not "press" into the pad.',
      'Grip with thumb + index finger (fulcrum); the back fingers stay loose.',
      'Both hands must sound identical. Record yourself — the weak hand is usually louder or late.',
      'Kicks on quarter notes keep you honest about time.',
    ],
  },
  {
    id: 'doubles', stage: 1, title: 'Double Strokes (RRLL)',
    sub: 4, beats: 4, start: 60, target: 150,
    lanes: { sn: 'Xxxx', kk: 'x...' },
    stick: 'RRLL',
    goal: 'Two even strokes per hand. The second stroke must be as loud as the first.',
    tips: [
      'First stroke from the wrist, second stroke from the fingers pulling the stick back.',
      'At slow tempos play both strokes with the wrist; let fingers take over as you speed up.',
      'Doubles are the secret behind fast fills and one-handed tricks later.',
    ],
  },
  {
    id: 'paradiddle', stage: 1, title: 'Single Paradiddle',
    sub: 4, beats: 4, start: 60, target: 140,
    lanes: { sn: 'Xxxx', kk: 'x...' },
    stick: 'RLRRLRLL',
    goal: 'Combine singles and doubles. Accent the first note of each group.',
    tips: [
      'Accents are played from a higher stick height; unaccented notes stay low (2–3 cm).',
      'This rudiment builds the hand coordination you will use around the toms.',
      'Try moving the right hand to the hi-hat for an instant groove.',
    ],
  },
  {
    id: 'kick-8ths', stage: 2, title: 'Kick Control: 8ths, One Foot',
    sub: 2, beats: 4, start: 60, target: 150,
    lanes: { hh: 'x.', sn: '..x...x.', kk: 'x' },
    goal: 'Steady 8th notes with your strong foot under a simple beat.',
    tips: [
      'Heel-up technique: the motion comes from the ankle and the leg, not just the toes.',
      'Play from the ball of the foot; keep the beater off the head after each stroke (or let it rebound — pick one and be consistent).',
      'Loosen the spring tension if your foot feels fatigued quickly.',
    ],
  },
  {
    id: 'db-8ths', stage: 2, title: 'Double Bass: Alternating 8ths',
    sub: 2, beats: 4, start: 60, target: 160,
    lanes: { cr: 'x.......', hh: '..x.x.x.', sn: '..x...x.', kk: 'x' },
    foot: 'RL',
    goal: 'Introduce the weak foot. Both feet must sound exactly the same.',
    tips: [
      'Start with your RIGHT foot on the beat (R L R L).',
      'Practise feet alone first while counting out loud, then add the hands.',
      'If your left foot is behind, practise it alone at a slow tempo for a few minutes every day.',
      'Turn off "Play groove audio" to hear only the click and your own feet.',
    ],
  },
  {
    id: 'db-16ths', stage: 2, title: 'Double Bass: 16th Notes',
    sub: 4, beats: 4, start: 60, target: 180,
    lanes: { rd: 'x...', sn: '....x.......x...', kk: 'x' },
    foot: 'RLRL',
    goal: 'The classic continuous double-bass roll under a half-time feel.',
    tips: [
      'Below ~140 BPM use bigger leg motion; above ~160 BPM switch to ankle motion with smaller strokes.',
      'Hands stay relaxed and on the grid — do not let the feet drag the hands.',
      'Practise in short bursts (30–60 s) with rests in between; endurance comes from relaxation, not force.',
    ],
  },
  {
    id: 'gallop', stage: 2, title: 'The Gallop',
    sub: 4, beats: 4, start: 60, target: 170,
    lanes: { cr: 'x...', sn: '....x.......x...', kk: 'x.xx' },
    goal: '"1 – e-and-a" gallop (8th + two 16ths). Iconic in heavy metal.',
    tips: [
      'Feet: R . L R (or R . R L if you play single-foot). Pick one and stay consistent.',
      'Say "gal-lop-a" out loud with the rhythm.',
      'Keep the space after the first note — beginners rush the gap.',
    ],
  },
  {
    id: 'rev-gallop', stage: 2, title: 'The Reverse Gallop',
    sub: 4, beats: 4, start: 60, target: 170,
    lanes: { cr: 'x...', sn: '....x.......x...', kk: 'xx.x' },
    goal: 'Two 16ths then an 8th: "1-e — a". Pairs with chugging guitar riffs.',
    tips: [
      'Feet: R L . R — the next beat starts with the right foot again.',
      'Alternate one bar of gallop with one bar of reverse gallop for a great workout.',
    ],
  },
  {
    id: 'thrash', stage: 3, title: 'The Thrash Beat (Skank Beat)',
    sub: 2, beats: 4, start: 90, target: 210,
    lanes: { cr: 'x.x.x.x.', sn: '.x.x.x.x', kk: 'x.x.x.x.' },
    goal: 'Kick + cymbal on the beat, snare on every "&". The engine of thrash metal.',
    tips: [
      'Think "boom-CHAK boom-CHAK". The snare upbeat is what drives the song.',
      'Stay loose — the faster this gets, the smaller your motions should be.',
      'Use the ride or the hi-hat instead of crash to change the colour.',
    ],
  },
  {
    id: 'dbeat', stage: 3, title: 'The D-Beat',
    sub: 2, beats: 4, start: 80, target: 200,
    lanes: { hh: 'x', sn: '..x...x.', kk: 'x..xx...' },
    goal: 'The punk/crust/black-metal drive: kick 1, "&" of 2, and 3.',
    tips: [
      'Count it: "BOOM . CHAK-boom BOOM . CHAK ."',
      'Very common in crust, black and death metal — you will hear it everywhere once you know it.',
    ],
  },
  {
    id: 'thrash-db', stage: 3, title: 'Thrash Beat over Double Bass',
    sub: 4, beats: 4, start: 70, target: 180,
    lanes: { cr: 'x.x.x.x.x.x.x.x.', sn: '..x...x...x...x.', kk: 'x' },
    foot: 'RLRL',
    goal: 'Hands play a thrash beat while feet roll 16ths. Your first "big metal" groove.',
    tips: [
      'Get the hands perfect over a single-kick version first, then fill in with the feet.',
      'Cymbal and right foot land together on every 8th note.',
    ],
  },
  {
    id: 'hammer', stage: 4, title: 'Hammer Blast',
    sub: 4, beats: 4, start: 60, target: 180,
    lanes: { cr: 'x', sn: 'x', kk: 'x' },
    goal: 'Kick, snare and cymbal all together on every 16th note.',
    tips: [
      'Start at a tempo where it feels EASY. Blasts are about relaxation more than strength.',
      'Use a fulcrum grip and let the stick bounce; tension kills speed and causes injury.',
      'Alternate feet (RLRL) for the kick once you go past ~140 BPM.',
    ],
  },
  {
    id: 'trad-blast', stage: 4, title: 'Traditional Blast',
    sub: 4, beats: 4, start: 60, target: 200,
    lanes: { rd: 'x.', sn: '.x', kk: 'x.' },
    goal: 'Kick + cymbal together, snare in between — alternating 16ths.',
    tips: [
      'Think of it as single strokes split between hands and foot.',
      'Practise hands alone (cymbal-snare) on a pad, then add the kick.',
      'Watch the snare: it tends to get quieter as you speed up. Keep it strong.',
    ],
  },
  {
    id: 'bomb-blast', stage: 4, title: 'Bomb Blast',
    sub: 4, beats: 4, start: 60, target: 180,
    lanes: { cr: 'x.', sn: '.x', kk: 'x' },
    foot: 'RLRL',
    goal: 'Traditional-blast hands over continuous double-bass 16ths.',
    tips: [
      'Needs Stage 2 double bass to be solid first.',
      'Your right foot lines up with the cymbal; your left foot lines up with the snare.',
    ],
  },
  {
    id: 'breakdown', stage: 5, title: 'Half-Time Breakdown',
    sub: 4, beats: 4, start: 60, target: 140,
    lanes: { ch: 'x...x...x...x...', sn: '........X.......', kk: 'x..x..x...x.x..x' },
    goal: 'Syncopated kicks under a half-time china groove. Heavy and precise.',
    tips: [
      'Breakdowns are about precision, not speed. Kicks must lock perfectly with the click.',
      'Hit the china with the shoulder of the stick for a trashier sound.',
    ],
  },
  {
    id: 'triplet-db', stage: 5, title: 'Triplet Double Bass Shuffle',
    sub: 3, beats: 4, start: 60, target: 150,
    lanes: { rd: 'x..', sn: '...x.....x..', kk: 'x' },
    foot: 'RLR LRL',
    goal: 'Continuous triplets with the feet — note the lead foot alternates every beat!',
    tips: [
      'Count "1-trip-let 2-trip-let". Beat 1 starts R, beat 2 starts L.',
      'Triplets feel completely different from 16ths: switch between this and lesson "Double Bass: 16th Notes" to build control.',
    ],
  },
  {
    id: 'tom-fill', stage: 5, title: '16th-Note Tom Fill into Crash',
    sub: 4, beats: 8, start: 60, target: 160,
    lanes: {
      cr: 'x...............................',
      hh: '..x.x.x.x.x.x.x.................',
      sn: '....x.......x...xxxx............',
      t1: '....................xxxx........',
      t2: '........................xxxx....',
      ft: '............................xxxx',
      kk: 'x.......x.......x...x...x...x...',
    },
    stick: '................RLRLRLRLRLRLRLRL',
    goal: 'One bar of groove, one bar of fill that lands on the crash. Feel the "1".',
    tips: [
      'The fill is just single strokes moving around the kit — the work from Stage 1 pays off here.',
      'The most important note of any fill is the crash on the next "1". Never miss it.',
      'Keep the kicks on quarter notes during the fill to stay anchored.',
    ],
  },
];

window.CUSTOM_LESSON_DEFAULT = {
  id: 'custom', stage: 0, title: 'Pattern Sandbox',
  sub: 4, beats: 4, start: 80, target: 160,
  lanes: { cr: 'x...............', hh: '..x.x.x.x.x.x.x.', sn: '....x.......x...', kk: 'x.x...x.x.x...x.' },
  goal: 'Build your own pattern: click any cell to cycle normal → accent → ghost → off.',
  tips: ['Recreate a groove from a song you love and speed-train it.', 'Your sandbox pattern is saved automatically in this browser.'],
};

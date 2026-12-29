'use strict';
/* Which lure types to use for a fish, with a drawing of each, and how to jig them. Everything is in this file, so it
   works with no signal. The fishing spots panel shows it: Lures.view(fish, { ice, date }). Lures.jigging(ice, fish) is the
   how-to alone, also under How to jig in More. Advice follows the Minnesota DNR's fishing guides where they cover a
   fish, and common practice elsewhere. The drawings are our own. Lure types only, no brands. */
window.Lures = (() => {
  /* ---------- drawings, 120 by 72, nose to the left ---------- */
  const INK = '#23302a', STEEL = '#7b878c', SILVER = '#d3dbde', GOLD = '#e2b23c', RED = '#d1412f', ORANGE = '#f0812b', LIME = '#b9d63a', GREEN = '#4f8a4b', BLUE = '#4a7fa5', WHITE = '#fbfaf3', PINK = '#ea8a94', BROWN = '#8a5a3c', FISH = '#a9b59b';
  const p = (d, fill = 'none', stroke = INK, w = 1.5) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const o = (x, y, r, fill, stroke = INK, w = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const oval = (x, y, a, b, fill, turn = 0, stroke = INK) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" transform="rotate(${turn} ${x} ${y})"/>`;
  const eye = (x, y, r = 2.6) => o(x, y, r, WHITE, INK, 1) + o(x, y, r * .45, INK, INK, .5);
  const line = d => p(d, 'none', '#5f7480', 1), steel = (d, w = 1.7) => p(d, 'none', '#56636a', w), ring = (x, y) => o(x, y, 2, 'none', '#56636a', 1.3);
  const treble = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${ring(0, 1)}${steel('M0 3v9c0 7-8 7-8 0l2.500 2M0 12c0 7 8 7 8 0l-2.500 2M0 12v5')}</g>`;
  // A minnow facing left, tail at x + n
  const minnow = (x, y, n, fill = FISH) => p(`M${x} ${y}q${n * .3} ${-n * .2} ${n * .8} ${-n * .02}l${n * .2} ${-n * .12}l${-n * .05} ${n * .15}l${n * .05} ${n * .15}l${-n * .2} ${-n * .12}q${-n * .5} ${n * .16} ${-n * .8} ${-n * .04}z`, fill, INK, 1.3) + eye(x + n * .13, y - n * .02, Math.max(1.5, n * .035));
  const leech = (x, y) => p(`M${x} ${y}q8-9 15-1t15-3q-3 10-13 9t-17-5z`, '#4a3a33', INK, 1);
  const skirt = (x, y, n, c1, c2) => [-13, -8, -3, 2, 7, 12].map((d, i) => p(`M${x} ${y + d * .3}q${n * .5} ${d * .5} ${n - Math.abs(d) * .4} ${d}`, 'none', i % 2 ? c1 : c2, 3.2)).join('');
  const DRAW = {
    jig: () => line('M24 2L30 22') + steel('M34 30H78c13 0 13-19 1-18l3 4') + minnow(42, 33, 56) + o(32, 29, 9, ORANGE) + ring(30, 19) + eye(29, 28),
    plastic: () => line('M18 2L24 22') + steel('M30 32H66c12 0 12-19 1-18l3 4') + p('M34 25q20-3 42 4q10 3 17-3q6-9 14-7q-1 6-4 9q5 8 3 15q-10 0-14-9q-6 5-16 6q-22 3-42-1z', LIME) + o(27, 31, 10, RED) + ring(24, 20) + eye(24, 30),
    tiny: () => line('M50 2V18') + steel('M56 30l22 14c10 8 1 20-9 12l4-1') + oval(50, 29, 11, 8, PINK, 32) + ring(49, 19) + eye(46, 27) + p('M66 47q12-8 21-2q8 6 4 12q-6 1-8-3q-7-4-14 1q-6-3-3-8z', '#f4e3b4', INK, 1.2) + p('M73 46l2 7M80 45l0 7M86 48l-3 6', 'none', '#b79d5d', 1),
    spoon: () => line('M36 2V11') + ring(36, 12) + p('M36 14q14 4 22 21q6 13 2 17q-7 1-17-10Q31 28 36 14z', GOLD) + p('M39 20q10 6 16 21', 'none', '#f8e3a0', 3) + p('M36 14q-2 8 2 17q10-4 12-9q-7-7-14-8z', RED, INK, 1) + treble(61, 51, .85) + p('M61 62q6-8 15-7q3 5-1 9q-8 3-14-2z', FISH, INK, 1.1) + eye(71, 58, 1.8),
    glide: () => line('M56 2V17') + ring(56, 18) + p('M22 33q14-15 38-13q20 1 32 12q-16 11-36 11q-22 0-34-10z', SILVER) + p('M22 33q14-15 38-13q20 1 32 12q-34-9-70 1z', BLUE, INK, 1) + p('M90 31l19-9q-3 9 0 17z', '#f3c6b2') + eye(32, 31, 3) + steel('M24 34q-14 2-12-9l3 3M92 33q9 3 12-7') + treble(56, 42, .9),
    rattle: () => line('M44 2V14') + ring(45, 16) + p('M16 36q9-19 32-20q26 0 46 21q-20 15-44 15q-25-1-34-16z', RED) + p('M16 36q9-19 32-20q18 0 33 11q-33-3-65 9z', '#7c2119', INK, 1) + p('M40 27q5 10 0 22', 'none', INK, 1) + eye(28, 33, 3.4) + treble(43, 51, .8) + treble(94, 37, .8),
    crank: () => line('M2 26L22 30') + p('M27 38L8 52q-4 4 1 6q7 0 24-13z', '#e8f1f3', STEEL) + ring(24, 31) + p('M22 32q12-17 36-15q22 2 36 15q-16 14-38 14q-24 0-34-14z', LIME) + p('M22 32q12-17 36-15q22 2 36 15q-35-8-72 0z', GREEN, INK, 1) + p('M46 25l3 14M57 24l2 16M68 25l1 13', 'none', '#2f5b33', 2.6) + eye(33, 30, 3) + treble(53, 45, .8) + treble(94, 32, .8),
    jerk: () => line('M2 25L12 30') + p('M16 36L7 45q2 3 6 1l9-7z', '#e8f1f3', STEEL) + ring(13, 31) + p('M12 33q18-10 48-9q30 1 46 9q-20 9-48 9q-32 0-46-9z', SILVER) + p('M12 33q18-10 48-9q30 1 46 9q-46-5-94 0z', '#33505f', INK, 1) + eye(22, 32, 2.8) + treble(36, 40, .75) + treble(66, 41, .75) + treble(106, 33, .75),
    wobbler: () => line('M2 20L14 26') + ring(17, 27) + p('M19 28q22-18 52-8q23 8 25 18q-12 11-36 9q-28-2-41-19z', RED) + p('M34 24q16 4 18 21M54 19q14 8 16 28M76 23q8 8 9 21', 'none', WHITE, 5) + p('M19 28q22-18 52-8q23 8 25 18q-12 11-36 9q-28-2-41-19z') + ring(98, 39) + treble(100, 40, .95),
    spinnerbait: () => line('M4 34L22 35') + steel('M36 51L24 35L78 13') + oval(91, 18, 14, 6.500, GOLD, 24) + oval(60, 26, 9, 5, SILVER, 24) + steel('M42 52h50c10 0 10-15 1-14l3 3') + skirt(46, 52, 44, WHITE, LIME) + p('M30 52q4-8 16-6v12q-12 2-16-6z', WHITE) + eye(37, 51),
    inline: () => line('M2 33H12') + steel('M14 33H92') + ring(12, 33) + oval(33, 25, 14, 6.500, SILVER, -28) + o(48, 33, 3, RED) + p('M52 33q4-6 13-5q10 1 14 5q-4 4-14 5q-9 1-13-5z', GOLD) + o(83, 33, 2.600, RED) + treble(93, 34, .95),
    bucktail: () => line('M2 26H8') + steel('M10 26H96') + ring(9, 26) + oval(23, 15, 15, 9, GOLD, -26) + oval(38, 38, 15, 9, GOLD, 24) + o(47, 26, 4, INK) + [-12, -8, -4, 0, 4, 8, 12].map((d, i) => p(`M50 26q28 ${d * .6} ${58 - Math.abs(d)} ${d * 1.500}`, 'none', i % 2 ? '#2e2a33' : ORANGE, 4)).join('') + treble(74, 30, 1.1) + treble(99, 28, 1.1),
    harness: () => line('M2 26H26') + oval(33, 18, 9, 5.500, ORANGE, -30) + o(35, 27, 2.800, LIME) + o(41, 27, 2.800, RED) + o(47, 27, 2.800, LIME) + line('M49 27H56') + steel('M56 27h7c8 0 8 12 0 11l2-3M83 30h7c8 0 8 12 0 11l2-3') + p('M57 28q12-8 20 1t18 0t16 13', 'none', INK, 7.500) + p('M57 28q12-8 20 1t18 0t16 13', 'none', '#b5705e', 5),
    liverig: () => line('M2 14L18 28') + p('M12 24q8-4 13 1q8 11 6 23q-9 1-14-7q-8-11-5-17z', STEEL) + line('M27 36L40 46') + o(41, 47, 2.600, RED) + line('M43 47q16 7 30-3') + steel('M73 44h6c9 0 9 13 0 12l2-3') + leech(76, 43),
    bobber: () => p('M0 22q10-4 20 0t20 0t20 0t20 0t20 0t20 0', 'none', BLUE, 1.500) + steel('M40 2V12', 2) + p('M40 8q7 6 7 14H33q0-8 7-14z', RED) + p('M33 22h14q0 8-7 14q-7-6-7-14z', WHITE) + line('M40 36V46') + o(40, 47, 2, STEEL) + line('M40 49q0 7 13 8') + steel('M53 57h3c6 0 6 9 0 9') + minnow(56, 58, 42),
    worm: () => line('M6 2L18 20') + p('M12 22l14-6l2 11q-8 4-16-5z', STEEL) + p('M27 21q18-4 28 7t26 5q12-5 11-16q12 2 11 13q-3 17-24 16q-17-1-27-10t-25-5z', '#5b3f77') + p('M36 21l-1 9M45 24l-4 8M54 31l-5 7M64 36l-3 8', 'none', '#8a6fa8', 1.300) + steel('M27 24l12 22c6 9 16 1 9-7'),
    tube: () => line('M30 2V18') + ring(30, 19) + [-8, -4, 0, 4, 8].map(d => p(`M70 33q14 ${d * .3} 26 ${d * 1.400}`, 'none', '#c9cfc4', 3)).join('') + p('M18 33q2-11 16-11l38 3q4 8 0 16l-38 3q-14 0-16-11z', WHITE) + o(48, 30, 1.200, BLUE, BLUE) + o(56, 36, 1.200, BLUE, BLUE) + o(64, 30, 1.200, BLUE, BLUE) + steel('M58 24q3-13 14-9l-2 4') + eye(26, 32),
    topwater: () => p('M0 42q10-4 20 0t20 0t20 0t20 0t20 0t20 0', 'none', BLUE, 1.500) + line('M2 28L18 33') + treble(48, 43, .75) + treble(97, 36, .75) + p('M20 25q8 8 0 17q20 8 44 4q24-3 32-10q-10-9-32-12q-26-4-44 1z', WHITE) + p('M20 25q18-5 44-1q22 3 32 12q-34-9-73-6z', '#d9a93b', INK, 1) + p('M20 25q8 8 0 17', RED) + eye(33, 32, 3) + p('M10 38l-6-7M8 46l-7 1', 'none', BLUE, 1.500),
    frog: () => line('M4 24L18 31') + p('M66 38q18-8 22 3t20 5M66 34q18-14 26-6t18-6', 'none', GREEN, 4) + p('M18 34q8-15 28-15q20 2 26 17q-10 13-28 12q-20-1-26-14z', GREEN) + p('M20 38q24 12 50-1q-10 12-26 11q-17-1-24-10z', '#f1e9b8', INK, 1) + eye(34, 23, 4) + steel('M48 40q10-2 21-14l-6 1'),
    rubber: () => line('M2 22L12 28') + ring(13, 29) + p('M13 31q16-15 42-13q18 2 26 12q8 2 12-3q6-10 16-13q3 10-3 18q5 9 0 18q-11-4-15-14q-5-3-11 1q-9 9-27 9q-28 1-40-15z', '#b7c98d') + p('M13 31q16-15 42-13q18 2 26 12q-34-7-68 1z', GREEN, INK, 1) + p('M44 18l7-9l9 10z', GREEN) + eye(24, 29, 3) + treble(40, 45, .95) + treble(66, 42, .95),
    skirted: () => line('M10 2L22 20') + steel('M34 34H80c13 0 13-20 1-19l3 4') + skirt(38, 35, 40, BROWN, '#3f5a38') + p('M70 35q14-8 16-16q8 6 3 15q12 0 15 7q-10 5-18-1q-9 4-16-5z', '#6d4a36') + p('M18 36q3-14 16-12q7 4 7 11q0 7-6 9q-13 2-17-8z', '#3f5a38') + ring(23, 22) + eye(29, 33),
    beetle: () => line('M4 32L22 38') + steel('M34 46L23 38L52 13') + oval(61, 18, 12, 6, SILVER, 34) + steel('M40 47h24c11 0 11-16 1-15l3 3') + p('M42 41q14-2 24 4q10-6 20-3q-7 6 0 13q-11 2-20-5q-12 5-24 3z', LIME) + p('M44 47h20', 'none', INK, 2) + o(36, 47, 7, INK) + eye(34, 46, 2.200),
    hair: () => line('M20 2L25 21') + steel('M34 31H70c12 0 12-18 1-17l3 4') + [-10, -6, -2, 2, 6, 10].map((d, i) => p(`M40 ${31 + d * .4}q26 ${d * .3} ${58 - Math.abs(d)} ${d}`, 'none', i % 2 ? WHITE : '#cdd3cb', 4.500)).join('') + p('M38 24v14', 'none', RED, 4) + o(29, 31, 10, WHITE) + ring(26, 20) + eye(26, 30),
    tipup: () => p('M0 32H38V42H0zM68 32h52V42H68z', WHITE, '#9db4bf') + p('M22 28L88 22', 'none', BROWN, 5) + steel('M53 26V60', 2.500) + oval(53, 57, 9, 5, STEEL) + steel('M34 26L40 4', 1.500) + p('M40 4l18 4l-20 8z', ORANGE) + line('M61 58q8 2 14 1') + steel('M75 59h3c6 0 6 8 0 8') + minnow(78, 58, 34),
    bottom: () => line('M2 8L26 34') + p('M22 30q8-3 13 4q4 9-1 13q-9 1-13-6q-3-7 1-11z', STEEL) + line('M34 45L46 53') + steel('M46 53l6 2', 3) + line('M52 55q12 4 22-5') + steel('M74 50h9c12 0 12-17 0-17l4 3', 2) + p('M76 43l16-3l4 13l-17 4z', '#cf8f86') + p('M80 45l10-2', 'none', '#f0c9bf', 2) + p('M0 66q30-5 60 0t60-1', 'none', BROWN, 2),
  };
  /* ---------- lure types: name, how to use it, and whether it is jigged ---------- */
  const LURES = {
    jig: ['Jig and minnow', 'Let it touch bottom, lift it a few inches, let it settle, and wait.', 1],
    plastic: ['Jig with a soft plastic tail', 'Cast, let it sink, then swim it back slowly just off the bottom with small hops.', 1],
    tiny: ['Tiny jig with a waxworm', 'Barely shake the rod tip. Stop often and hold it still.', 1],
    spoon: ['Jigging spoon', 'Lift it and let it flutter down, then hold still. Pinch a minnow head on the hook.', 1],
    glide: ['Gliding minnow lure', 'Snap it up and let it swim out to the side, then wait for it to come to a stop.', 1],
    rattle: ['Rattling lipless crankbait', 'Rip it up so it shakes, then let it drop. Its noise calls fish from farther away.', 1],
    crank: ['Crankbait', 'Troll it slowly or cast and reel steadily. It should wobble and tick near the bottom or weed tops.'],
    jerk: ['Long minnow bait', 'Pull, pull, then pause. Fish usually hit on the pause.'],
    wobbler: ['Casting spoon', 'Cast and reel just fast enough for it to wobble. Let it flutter down now and then.'],
    spinnerbait: ['Spinnerbait', 'Reel it past weeds and brush so the blades keep turning. It snags less than most lures.'],
    inline: ['In-line spinner', 'Cast and reel steadily, just fast enough to feel the blade turn.'],
    bucktail: ['Big bucktail spinner', 'Cast and reel steadily. Finish every cast with a wide figure eight beside the boat.'],
    harness: ['Spinner rig with a nightcrawler', 'Troll it slowly behind a sinker that ticks along the bottom.'],
    liverig: ['Slip-sinker rig with a leech or minnow', 'Drift it along the bottom. When you feel a tap, give line for a few seconds, then set the hook.'],
    bobber: ['Slip bobber with live bait', 'Set the depth so the bait hangs just above the fish, and leave it alone.'],
    worm: ['Plastic worm', 'Let it sink into the weeds, drag it a little, and watch the line for a twitch.'],
    tube: ['Tube jig', 'Let it spiral down, hop it once or twice, and hold.', 1],
    topwater: ['Surface lure', 'Early or late on calm water: twitch it, let the rings fade, twitch again.'],
    frog: ['Weedless frog', 'Hop it over lily pads and thick weeds. Wait until you feel the fish before you pull.'],
    rubber: ['Big soft swimbait', 'Reel it slowly with long pulls and drops along weed edges and rocks.'],
    skirted: ['Skirted jig with a plastic trailer', 'Drop it beside weeds, docks or wood. Shake it in place, then move it a foot.', 1],
    beetle: ['Small spinner jig', 'Cast and reel slowly past weed edges, just fast enough to turn the blade.'],
    hair: ['White hair jig', 'Drop it to the fish, then lift and drop in long, smooth strokes.', 1],
    tipup: ['Tip-up with a live minnow', 'Set the minnow under the ice and watch for the flag. Give the hole a small tug every half hour.'],
    bottom: ['Bottom rig with cut bait or nightcrawler', 'Let it sit on the bottom. Best after dark.'],
  };
  /* ---------- fish: usual inland season, then each lure's size or color on ice and in open water, then the best three
     or four for each part of the year, best first ---------- */
  const ALL = 'open all year', WALLEYE = 'mid-May to the end of February';
  const FISHES = {
    walleye: { name: 'walleye', season: WALLEYE,
      ice: { spoon: '1/8 to 1/4 oz, gold or glow', glide: 'About 2 inches', rattle: 'Small, 1/4 oz or less', jig: '1/8 oz or less, under a bobber or on a rod left still' },
      open: { jig: '1/8 to 3/8 oz, just enough to feel bottom', liverig: 'Leech in summer, minnow in fall', harness: '1 mph or a little faster', crank: '2 to 3 inches, perch colors', bobber: 'Leech or minnow over rocks', plastic: '1/8 to 1/4 oz, 3-inch tail', jerk: '3 to 5 inches, after dark near shore' },
      early: ['spoon', 'glide', 'rattle'], mid: ['spoon', 'jig', 'glide'], late: ['spoon', 'glide', 'jig'], spring: ['jig', 'bobber', 'plastic'], summer: ['liverig', 'harness', 'crank', 'bobber'], fall: ['jig', 'crank', 'jerk'] },
    pike: { name: 'northern pike', season: WALLEYE, note: 'Use a steel or heavy fluorocarbon leader. Pike teeth cut line.',
      ice: { tipup: 'Sucker or shiner, 4 to 8 inches', rattle: '1/2 oz or so', spoon: '1/2 oz or bigger, silver or gold' },
      open: { wobbler: '1/2 to 1 oz, red and white', spinnerbait: '1/2 oz, white or bright', inline: 'Large blade', jerk: '5 to 7 inches', bobber: 'Large bobber with a sucker minnow', rubber: '5 to 7 inches' },
      early: ['tipup', 'rattle', 'spoon'], mid: ['tipup', 'spoon'], late: ['tipup', 'spoon', 'rattle'], spring: ['wobbler', 'spinnerbait', 'bobber'], summer: ['spinnerbait', 'wobbler', 'inline'], fall: ['jerk', 'wobbler', 'rubber'] },
    perch: { name: 'yellow perch', season: ALL,
      ice: { spoon: '1/16 to 1/8 oz, with a waxworm or minnow head', tiny: '1/32 to 1/16 oz', glide: 'The smallest size', bobber: 'Small minnow, a few inches off bottom' },
      open: { jig: '1/16 to 1/8 oz with a small minnow', bobber: 'Small minnow or piece of worm', beetle: '1/16 oz', plastic: '1/16 oz, 2-inch tail' },
      early: ['spoon', 'tiny', 'glide'], mid: ['tiny', 'spoon', 'bobber'], late: ['spoon', 'tiny', 'bobber'], spring: ['jig', 'bobber', 'beetle'], summer: ['bobber', 'jig', 'plastic'], fall: ['jig', 'bobber', 'plastic'] },
    crappie: { name: 'crappie', season: ALL, note: 'Crappies feed upward, so keep the lure a little above them.',
      ice: { tiny: '1/32 to 1/16 oz, waxworm or small plastic', spoon: '1/16 oz, glow after dark', bobber: 'Small crappie minnow' },
      open: { plastic: '1/32 to 1/16 oz, 2-inch tail', bobber: 'Small minnow near brush and reeds', beetle: '1/16 to 1/8 oz', crank: '1 to 2 inches, trolled slowly' },
      early: ['tiny', 'spoon', 'bobber'], mid: ['tiny', 'bobber', 'spoon'], late: ['tiny', 'spoon', 'bobber'], spring: ['bobber', 'plastic', 'beetle'], summer: ['plastic', 'crank', 'beetle'], fall: ['plastic', 'bobber'] },
    bluegill: { name: 'bluegill and sunfish', season: ALL, note: 'Small mouths: go small on the lure, hook and line.',
      ice: { tiny: '1/64 to 1/32 oz', bobber: 'Tiny bobber with a waxworm' },
      open: { bobber: 'Small hook, piece of worm or small leech', tiny: '1/32 oz, under a bobber or on its own', beetle: '1/32 oz, the smallest size' },
      early: ['tiny', 'bobber'], mid: ['tiny', 'bobber'], late: ['tiny', 'bobber'], spring: ['bobber', 'tiny', 'beetle'], summer: ['bobber', 'beetle', 'tiny'], fall: ['bobber', 'tiny'] },
    bass: { name: 'largemouth bass', season: 'late May to the end of February for keeping them (from mid-May in the northeast), and catch and release the rest of the year',
      ice: { spoon: '1/8 to 1/4 oz', tiny: '1/16 oz with a small plastic', tipup: 'Shiner, 3 to 5 inches' },
      open: { spinnerbait: '3/8 oz, white or chartreuse', worm: '5 to 7 inches, light weight', skirted: '3/8 oz, brown or green', frog: 'Over pads and matted weeds', topwater: 'At dawn, dusk or under clouds', crank: '2 to 3 inches' },
      early: ['spoon', 'tipup', 'tiny'], mid: ['tiny', 'spoon', 'tipup'], late: ['tiny', 'spoon'], spring: ['spinnerbait', 'worm', 'skirted'], summer: ['worm', 'frog', 'topwater', 'skirted'], fall: ['spinnerbait', 'crank', 'skirted'] },
    smallmouth: { name: 'smallmouth bass', season: 'late May to early September for keeping them, then catch and release until the end of February', note: 'In winter they gather in a few deep places and are easy to overfish. Let them go quickly.',
      ice: { spoon: '1/8 to 1/4 oz', tube: '1/8 oz, green or brown', glide: 'About 2 inches' },
      open: { tube: '1/8 to 1/4 oz, green or brown', jerk: '3 to 4 inches', plastic: '1/8 to 1/4 oz, 3-inch tail', topwater: 'Over rocks at dawn and dusk', crank: '2 to 3 inches, crayfish colors', inline: 'Medium blade' },
      early: ['spoon', 'glide', 'tube'], mid: ['tube', 'spoon'], late: ['tube', 'spoon'], spring: ['jerk', 'tube', 'inline'], summer: ['tube', 'topwater', 'crank'], fall: ['plastic', 'tube', 'jerk'] },
    muskie: { name: 'muskie', season: 'early June to the end of November', closed: 'Muskie season is closed while there’s ice. Pick open water to see lures.', note: 'Use a heavy leader and have long pliers and a big net ready.',
      ice: {}, open: { bucktail: 'Smaller early in the season, 8 to 10 inches later', topwater: '6 to 9 inches, on calm evenings', jerk: '6 to 10 inches', rubber: '9 to 12 inches', crank: '7 to 10 inches, trolled' },
      early: [], mid: [], late: [], spring: ['bucktail', 'jerk'], summer: ['bucktail', 'topwater', 'rubber'], fall: ['rubber', 'crank', 'jerk'] },
    laketrout: { name: 'lake trout', season: 'mid-May through September, then mid-January through March (from about New Year’s in the Boundary Waters)',
      ice: { tube: '3/8 to 1 oz, white', spoon: '1/2 oz or bigger, silver', hair: '3/8 to 3/4 oz', tipup: 'Dead cisco or a minnow, on or near bottom' },
      open: { wobbler: '1/2 to 3/4 oz, silver', hair: '3/8 to 1 oz, white', spoon: '3/4 oz or bigger, straight down in deep water', crank: '3 to 5 inches, trolled deep in summer' },
      early: ['tube', 'spoon', 'tipup'], mid: ['tube', 'spoon', 'tipup'], late: ['tube', 'hair', 'tipup'], spring: ['wobbler', 'hair', 'crank'], summer: ['spoon', 'crank', 'hair'], fall: ['wobbler', 'hair'] },
    trout: { name: 'stream trout', season: 'mid-May through October, then mid-January through March (some lakes close for winter)', note: 'Many trout lakes don’t allow live minnows, and only one line is allowed, even on ice. Rainbows often swim just under the ice.',
      ice: { tiny: '1/32 to 1/16 oz with a waxworm', spoon: '1/16 to 1/8 oz, silver or gold' },
      open: { inline: 'Small, gold or silver', wobbler: '1/8 to 1/4 oz', crank: '1 to 3 inches', bobber: 'Piece of nightcrawler' },
      early: ['tiny', 'spoon'], mid: ['tiny', 'spoon'], late: ['tiny', 'spoon'], spring: ['inline', 'wobbler', 'bobber'], summer: ['inline', 'crank', 'wobbler'], fall: ['wobbler', 'inline', 'crank'] },
    whitefish: { name: 'whitefish and tullibee', season: ALL, note: 'Tullibee roam well off the bottom. Whitefish usually feed close to it.',
      ice: { spoon: '1/8 to 1/4 oz, with a small hook and waxworm', tiny: '1/32 to 1/16 oz, below a flashy spoon', glide: 'The smallest size' },
      open: { spoon: '1/8 to 1/4 oz, straight down', tiny: '1/16 oz with a waxworm', inline: 'Small, silver' },
      early: ['spoon', 'tiny', 'glide'], mid: ['spoon', 'tiny'], late: ['spoon', 'tiny', 'glide'], spring: ['inline', 'tiny'], summer: ['spoon', 'tiny'], fall: ['spoon', 'inline'] },
    eelpout: { name: 'eelpout', season: ALL, note: 'Best after dark, and best of all in late winter. Few people catch them in open water.',
      ice: { jig: '1/2 to 1 oz, glow, loaded with minnows or cut bait', spoon: '1/2 oz, glow, with a minnow head', bottom: 'Dead minnow on the second line' },
      open: { bottom: 'Cut bait or a dead minnow, in cold water' },
      early: ['jig', 'spoon', 'bottom'], mid: ['jig', 'spoon', 'bottom'], late: ['jig', 'spoon', 'bottom'], spring: ['bottom'], summer: ['bottom'], fall: ['bottom'] },
    catfish: { name: 'channel catfish', season: ALL, note: 'Catfish find food by smell, so fresh or smelly bait matters more than the lure.',
      ice: { spoon: '1/4 oz, with cut bait', jig: '1/8 to 1/4 oz, near the bottom of deep holes' },
      open: { bottom: '1 oz sinker, 2-foot leader', bobber: 'Nightcrawler just off the bottom' },
      early: ['spoon', 'jig'], mid: ['jig', 'spoon'], late: ['spoon', 'jig'], spring: ['bottom', 'bobber'], summer: ['bottom', 'bobber'], fall: ['bottom'] },
  };
  const PARTS = {
    early: ['Early ice', 'Fish are active. Start with something they notice from a distance.'],
    mid: ['Midwinter', 'Fish are fussier. Go smaller, move the lure less, and wait longer.'],
    late: ['Late ice', 'Fish feed more again. Work a bit faster and try shallower water.'],
    spring: ['Spring', 'Cold water, so fish slowly, and start shallow.'],
    summer: ['Summer', 'Fish are spread out. Cover water, and go deeper in the middle of the day.'],
    fall: ['Fall', 'Fish are feeding up for winter. Bigger lures work well.'],
  };
  // The ice switch wins when it disagrees with the date.
  function part(ice, date) { const n = (date.getMonth() + 1) * 100 + date.getDate();
    if (ice) return n >= 701 || n <= 110 ? 'early' : n <= 220 ? 'mid' : 'late';
    return n >= 916 || n <= 110 ? 'fall' : n <= 615 ? 'spring' : 'summer'; }

  const svg = (box, name, body, cls) => { const d = el('div', { className: cls }); d.innerHTML = `<svg viewBox="${box}" role="img" aria-label="${name}">${body}</svg>`; return d; };
  const mute = t => el('p', { className: 'mute', textContent: t });
  const picture = id => svg('0 0 120 72', 'Drawing: ' + LURES[id][0], DRAW[id](), 'lure-pic');

  /* ---------- how to jig ---------- */
  // Moving pictures use the browser's own SVG animation. Phones set to reduce motion get a still one.
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = (tag, name, times, values, secs, more = '') => still() ? '' : `<${tag} attributeName="${name}" ${more} dur="${secs}s" repeatCount="indefinite" calcMode="linear" keyTimes="${times.join(';')}" values="${values.join(';')}"/>`;
  // Words that light up in turn: [text, from, to] as parts of the loop
  const steps = (list, secs) => list.map(([text, a, b], i) => `<text x="168" y="${52 + i * 26}" class="${still() ? 'on' : ''}">${text}${anim('animate', 'opacity', [0, Math.max(a, .001), Math.max(a, .001) + .001, b - .002, b - .001, 1], a ? [.35, .35, 1, 1, .35, .35] : [1, 1, 1, 1, .35, .35], secs)}</text>`).join('');
  const surface = ice => ice ? p('M0 14H62V28H0zM86 14H300V28H86z', WHITE, '#9db4bf') : p('M0 24q12-5 25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0', 'none', BLUE, 2);
  const bed = p('M0 140q40-6 80 0t90-2t130 1V152H0z', '#b99b6b', '#8d7448');
  const boat = p('M6 12H60q-3 14-12 16H16Q8 24 6 12z', '#6e7f78');
  const small = `<g transform="translate(74 0)">${line('M0-160V0')}<g transform="translate(-22 -8) scale(.62)">${DRAW.spoon().replace(/^<path[^>]*>/, '')}</g></g>`;
  const scene = (ice, name, [times, ys], list, secs, extra = '') => svg('0 0 300 150', name, '<rect width="300" height="150" fill="#d5e6ea" stroke="none"/>' + bed + extra + `<g transform="translate(0 ${ys[ys.length - 1]})">${drop(times, ys, secs)}${small}</g>` + (ice ? '<rect width="300" height="14" fill="#f5f3ea" stroke="none"/>' + surface(true) : boat + steel('M36 13L74 3', 2.500) + surface(false)) + steps(list, secs), 'jig-pic');
  const drop = (times, ys, secs) => (still() ? '' : `<animateTransform attributeName="transform" type="translate" dur="${secs}s" repeatCount="indefinite" keyTimes="${times.join(';')}" values="${ys.map(y => '0 ' + y).join(';')}"/>`);
  const PICS = {
    lift: ice => scene(ice, 'The lure is lifted, falls, and is held still', [[0, .12, .3, 1], [92, 54, 92, 92]], [['1. Lift', 0, .12], ['2. Let it fall', .12, .3], ['3. Hold still', .3, 1]], 5),
    pound: ice => scene(ice, 'The lure taps the bottom three times, then is raised and held', [[0, .06, .12, .18, .24, .3, .4, .55, 1], [104, 90, 104, 90, 104, 90, 104, 70, 70]], [['1. Tap bottom', 0, .4], ['2. Raise it', .4, .55], ['3. Hold still', .55, 1]], 6, p('M52 138q-8-10 2-14M96 138q8-10-2-14M66 134q-4-6 0-10', 'none', '#a58a5c', 2)),
    shake: ice => scene(ice, 'The lure shakes slightly, then is held still', [[0, .04, .08, .12, .16, .2, .24, .28, .32, .36, .4, 1], [80, 75, 80, 75, 80, 75, 80, 75, 80, 75, 80, 80]], [['1. Tiny shakes', 0, .4], ['2. Hold still', .4, 1]], 5),
    hop: () => { const secs = 7, t = [0, .1, .2, .3, .4, .5, .6, .7, .8, 1], x = [230, 215, 200, 180, 165, 145, 130, 110, 95, 95], y = [132, 112, 132, 132, 112, 132, 132, 112, 132, 132];
      return svg('0 0 300 150', 'A jig is cast out and hopped along the bottom back to the boat', '<rect width="300" height="150" fill="#d5e6ea" stroke="none"/>' + bed + p('M230 132Q215 92 200 132H180Q165 92 145 132H130Q110 92 95 132', 'none', '#7d9aa3', 1.500).replace('/>', ' stroke-dasharray="4 4"/>') + boat + surface(false) + steel('M40 12L72 2', 2.500)
        + `<line x1="72" y1="2" x2="230" y2="132" stroke="#5f7480" stroke-width="1">${anim('animate', 'x2', t, x, secs)}${anim('animate', 'y2', t, y, secs)}</line><g transform="translate(230 132)">${still() ? '' : `<animateTransform attributeName="transform" type="translate" dur="${secs}s" repeatCount="indefinite" keyTimes="${t.join(';')}" values="${x.map((v, i) => v + ' ' + y[i]).join(';')}"/>`}${p('M4 0q10-5 20 1l6-4v8l-6-3q-10 4-20 0z', LIME, INK, 1) + o(0, 0, 5, RED, INK, 1)}</g>` + '<text x="168" y="52" class="on">Hop, sink, wait</text>', 'jig-pic'); },
  };
  const FOR = { walleye: ['Walleye', 'Work the bottom foot or two. Lift about a foot, then hold 5 to 10 seconds. Tap bottom if nothing shows up.'], perch: ['Perch', 'Tap bottom to stir up a little mud, raise it a few inches, and give tiny shakes.'],
    crappie: ['Crappie', 'Stay just above the fish and barely move it. If your line goes slack, a fish has lifted the lure: set the hook.'], bluegill: ['Bluegill', 'Tiny shakes, then hold dead still. They look for a long time before they bite.'],
    laketrout: ['Lake trout', 'Use long lifts of 2 or 3 feet, from the bottom to well up. If one chases, reel up steadily and keep the lure moving away.'], eelpout: ['Eelpout', 'Pound the bottom hard several times, then hold it a few inches to 2 feet up.'],
    whitefish: ['Whitefish and tullibee', 'Schools move fast. Put the lure at their depth right away and keep it moving in short lifts.'], pike: ['Pike', 'Big lifts of 2 feet or so, with a short hold. Strong shakes call them in.'] };
  const list = items => el('ol', { className: 'jig-steps' }, ...items.map(([b, t]) => el('li', {}, el('b', { textContent: b + ' ' }), t)));
  const move = (title, pic, text) => el('div', { className: 'jig-move' }, el('h4', { textContent: title }), pic, el('p', { textContent: text }));

  function how(ice, fish) { const mine = FOR[fish], others = Object.keys(FOR).filter(k => k !== fish);
    return [el('p', { textContent: 'Jigging is lifting the lure and letting it fall so it looks like something hurt or easy to eat. The lift gets a fish’s attention. Most bites come as it falls or while it’s still.' }),
      mine && el('p', { className: 'jig-for' }, el('b', { textContent: mine[0] + ': ' }), mine[1]),
      el('h4', { textContent: ice ? 'Through the ice' : 'Straight down from a boat' }),
      list([['Find the bottom.', 'Let line out until it goes slack, then reel up until the lure hangs about a foot off the bottom.'],
        ['Lift.', 'Raise the rod tip 6 to 12 inches with a smooth snap of the wrist.'],
        ['Let it fall.', 'Follow the lure down with the rod tip. Leave the line almost slack so the lure can flutter, but not so loose you can’t see a bite.'],
        ['Hold still.', ice ? 'Wait 3 to 10 seconds. In midwinter, wait longer.' : 'Wait 1 to 3 seconds. In cold water, wait up to 5.'],
        ['Set the hook.', 'A tick, a twitch, extra weight, or line that stops early or goes slack can all be a bite. Snap the rod up.']]),
      move('Lift, fall, hold', PICS.lift(ice), 'The basic move. Start here with a spoon, a gliding lure or a jig and minnow.'),
      move('Tap the bottom', PICS.pound(ice), 'Knocking up a puff of mud brings in walleye, perch and eelpout. Raise the lure out of it, then hold.'),
      ice ? move('Tiny shakes', PICS.shake(ice), 'For crappie and bluegill, or any fish that comes to look and won’t bite. Move the lure an inch or less.')
        : move('Cast and hop', PICS.hop(), 'From shore or a boat: cast, let the jig sink until the line goes slack, lift the rod tip a little, reel in the slack as it sinks, and wait. Repeat all the way back.'),
      el('h4', { textContent: 'If it isn’t working' }),
      el('ul', { className: 'jig-steps' }, ...[
        'Big lifts call fish in from a distance. Once one is close, make smaller moves.',
        ice ? 'If a fish on your sonar follows but won’t bite, raise the lure slowly away from it.' : 'If you can’t feel bottom, slow your drift, or use a slightly heavier jig.',
        'You can overdo it. If nothing bites, move the lure less before you change it.',
        ice ? 'Where two lines are allowed, jig one and leave the other still with a minnow. If the still one gets the bites, slow down.' : 'Use the lightest jig that still reaches bottom. It falls more slowly, and fish like that.'].map(t => el('li', { textContent: t }))),
      el('details', {}, el('summary', { textContent: mine ? 'Other fish' : 'By fish' }), ...others.map(k => el('p', {}, el('b', { textContent: FOR[k][0] + ': ' }), FOR[k][1])))].filter(Boolean); }
  const jigging = (ice, fish) => el('div', { className: 'lures' }, ...how(!!ice, fish));
  // Built when first opened, so its pictures aren't running while it is closed.
  function jigSection(ice, fish) { const d = el('details', { className: 'lure-how' }, el('summary', { textContent: 'How to jig' })); let body;
    d.addEventListener('toggle', () => { body?.remove(); body = null; if (d.open) d.append(body = el('div', {}, ...how(ice, fish))); }); return d; }

  function view(fish, { ice = false, date = new Date() } = {}) { const F = FISHES[fish], out = el('div', { className: 'lures' }); if (!F) return out;
    const k = part(ice, date), picks = F[k], sizes = ice ? F.ice : F.open;
    if (!picks.length) { out.append(el('p', { textContent: F.closed })); return out; }
    out.append(el('p', {}, el('b', { textContent: PARTS[k][0] + ': ' }), PARTS[k][1]),
      ...picks.map(id => el('div', { className: 'lure' }, picture(id), el('div', {}, el('b', { textContent: LURES[id][0] }), el('small', { textContent: sizes[id] })), el('p', { textContent: LURES[id][1] }))));
    if (F.note) out.append(el('p', { textContent: F.note }));
    if (picks.some(id => LURES[id][2])) out.append(jigSection(ice, fish));
    out.append(el('p', { className: 'mute' }, `Usual season for ${F.name} on inland lakes: ${F.season}. Some lakes differ. `, el('a', { href: 'https://www.dnr.state.mn.us/fishing/seasons.html', target: '_blank', rel: 'noopener', textContent: 'Check DNR dates' }), '.'),
      mute('These are common starting points, not a promise. Drawings show the type of lure, so yours may look different.'));
    return out; }

  /* How to jig on its own, in More */
  function show(ice) { const pick = (label, on) => { const b = btn(label, () => show(on)); b.setAttribute('aria-pressed', on === ice); return b; };
    const all = [el('h2', { textContent: 'How to jig' }), el('div', { className: 'btns' }, pick('On ice', true), pick('Open water', false)), jigging(ice)];
    setPick(); if (window.panel) panel({ short: false }, ...all); else open(...all); }
  App.tool({ id: 'bJig', label: 'How to jig', order: 330, icon: '<path d="M4 4l13 3M17 7v6"/><path d="M17 13c3 2 3 6 0 8c-3-2-3-6 0-8z"/><path d="M8 20v-8M5.500 14.500L8 12l2.500 2.500"/>',
    run: () => { const m = new Date().getMonth(); show(m === 11 || m < 3); } });

  return { has: fish => fish in FISHES, view, jigging, part, fish: FISHES, types: LURES, picture };
})();

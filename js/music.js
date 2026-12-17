// Calm piano pieces written for Deca Snake. They loop softly behind the game.
// Each bar is a chord played as a slow broken chord, with a simple tune on top.

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error('bad note ' + name);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

// bass note, then four chord notes for the broken chord
export const CHORDS = {
  C: [48, 55, 60, 64, 67],
  Cmaj7: [48, 55, 59, 64, 67],
  G: [43, 55, 59, 62, 67],
  Am: [45, 57, 60, 64, 69],
  Am7: [45, 55, 60, 64, 67],
  F: [41, 57, 60, 65, 69],
  Fmaj7: [41, 57, 60, 64, 69],
  Em: [40, 55, 59, 64, 67],
  Dm: [38, 57, 62, 65, 69],
  Dm7: [38, 57, 60, 65, 69],
  D: [38, 57, 62, 66, 69],
  Bm: [47, 54, 59, 62, 66],
  Ebmaj7: [39, 55, 58, 62, 67],
  Bb: [46, 53, 58, 62, 65],
  Gm: [43, 55, 58, 62, 67],
  Eb: [39, 55, 58, 63, 67],
  Cm: [48, 55, 60, 63, 67],
};

function piece(name, bpm, pattern, bars) {
  const rows = bars
    .trim()
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [chord, tune] = l.split(':');
      const tokens = tune.trim().split(/\s+/);
      if (tokens.length !== pattern.length) throw new Error(name + ': bar length ' + l);
      return { chord: chord.trim(), tune: tokens.map((t) => (t === '-' ? null : midi(t))) };
    });
  for (const r of rows) if (!CHORDS[r.chord]) throw new Error(name + ': chord ' + r.chord);
  return { name, bpm, pattern, bars: rows };
}

export const TRACKS = [
  piece(
    'Still Water',
    66,
    [0, 2, 3, 4, 3, 2, 1, 2],
    `
    Cmaj7: E5 - - - G5 - - -
    Am7: C5 - - - E5 - D5 -
    Fmaj7: A4 - - - C5 - - -
    G: B4 - - - D5 - - -
    Cmaj7: E5 - - - G5 - A5 -
    Em: G5 - - - E5 - - -
    Fmaj7: F5 - E5 - C5 - - -
    G: D5 - - - - - - -
    Am7: C5 - - - E5 - - -
    Em: B4 - - - G5 - - -
    Fmaj7: A5 - - - F5 - E5 -
    C: E5 - - - C5 - - -
    Dm7: D5 - - - F5 - - -
    G: G5 - - - D5 - B4 -
    Cmaj7: C5 - - - - - - -
    Cmaj7: - - - - - - - -
    `
  ),
  piece(
    'Window Seat',
    72,
    [0, null, [2, 3], null, 4, null, [2, 3], null],
    `
    F: A4 - - - C5 - - -
    Dm: D5 - - - F5 - - -
    Bb: F5 - D5 - - - - -
    C: E5 - - - G4 - - -
    F: A4 - C5 - F5 - - -
    Am: E5 - - - C5 - - -
    Bb: D5 - - - Bb4 - - -
    C: G4 - - - - - - -
    Dm: F5 - - - A5 - - -
    Am: E5 - - - C5 - - -
    Gm: D5 - - - Bb4 - - -
    C: C5 - - - E5 - - -
    F: F5 - - - C5 - - -
    Bb: D5 - - - F5 - - -
    C: E5 - - - G5 - - -
    F: F5 - - - - - - -
    `
  ),
  piece(
    'Slow Snow',
    62,
    [0, 1, 2, 3, 4, 3],
    `
    G: D5 - - - B4 -
    Em: E5 - - - G5 -
    C: E5 - - - C5 -
    D: F#5 - - - A5 -
    G: G5 - - - D5 -
    Bm: F#5 - - - D5 -
    C: E5 - - - G5 -
    D: A5 - - - - -
    Em: G5 - - - E5 -
    C: E5 - - - C5 -
    G: D5 - - - B4 -
    D: A4 - - - D5 -
    C: E5 - - - G5 -
    D: F#5 - - - A5 -
    G: G5 - - - - -
    G: - - - - - -
    `
  ),
  piece(
    'Night Lamp',
    60,
    [0, 2, 4, 3, 1, 3, 4, 2],
    `
    Eb: G5 - - - Bb4 - - -
    Cm: C5 - - - Eb5 - - -
    Ebmaj7: D5 - - - G5 - - -
    Bb: F5 - - - D5 - - -
    Eb: Eb5 - - - G5 - Bb5 -
    Gm: G5 - - - D5 - - -
    Cm: Eb5 - - - C5 - - -
    Bb: D5 - - - - - - -
    Cm: G5 - - - Eb5 - - -
    Gm: D5 - - - Bb4 - - -
    Ebmaj7: G5 - - - Bb5 - - -
    Bb: F5 - - - D5 - - -
    Cm: C5 - - - Eb5 - - -
    Bb: D5 - - - F5 - - -
    Eb: Eb5 - - - - - - -
    Eb: - - - - - - - -
    `
  ),
];

export function trackFor(n) {
  return (((n - 1) % TRACKS.length) + TRACKS.length) % TRACKS.length;
}

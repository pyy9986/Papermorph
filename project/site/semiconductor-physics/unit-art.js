// Chalk sketches for unit headers on the contents page (viewBox 0 0 600 180; keep left ~200px light).
'use strict';
(() => {
  let k = 0;
  const P = (d, cls = '', extra = '') => `<path class="d ${cls}" pathLength="1" style="--k:${k++}" d="${d}" ${extra}/>`;
  const Tx = (x, y, s, size = 18, cls = '', anchor = 'start') => `<text class="t ${cls}" style="--k:${k++}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const C = (cx, cy, r, cls = '') => `<circle class="d ${cls}" pathLength="1" style="--k:${k++}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const reset = s => { k = 0; return s; };

  window.UNIT_ART = [
    // Unit 1: band diagram with Ec/Ev and Fermi level
    reset(
      P('M248 52 H470', 'a') + P('M248 128 H470') +
      P('M248 90 H470', 'a faint', 'stroke-dasharray="7 6"') +
      C(310, 40, 5) + C(392, 40, 5) + C(352, 140, 5) +
      Tx(492, 58, 'Ec', 17, 'a') + Tx(492, 96, 'EF', 17) + Tx(492, 134, 'Ev', 17)
    ),
    // Unit 2: doping levels in the gap + recombination centre
    reset(
      P('M248 48 H470', 'a') + P('M248 132 H470') +
      P('M300 66 H348 M392 66 H440', 'a') +
      P('M300 114 H348 M392 114 H440') +
      P('M336 90 H384', 'faint') +
      Tx(492, 72, 'ED', 16, 'a') + Tx(492, 96, 'Et', 16) + Tx(492, 120, 'EA', 16)
    ),
    // Unit 3: drift arrow + diffusion gradient
    reset(
      P('M248 60 H470 M248 120 H470', 'a faint', 'stroke-dasharray="4 6"') +
      P('M268 90 H420', 'a') + P('M398 76 L424 90 L398 104', 'a') +
      C(292, 90, 6) + C(348, 90, 6) +
      P('M268 142 Q360 108 462 140') +
      Tx(492, 96, 'vd', 17, 'a') + Tx(492, 140, 'D', 17)
    ),
    // Unit 4: Gaussian packet travelling + Hall plate
    reset(
      P('M248 132 H470') +
      P('M270 132 Q320 52 370 132', 'a') +
      P('M330 132 Q380 66 430 132', 'faint') +
      P('M392 44 H462 V84 H392 Z', 'a') +
      Tx(492, 96, 'Δp', 16, 'a') + Tx(492, 66, 'VH', 16)
    ),
    // Unit 5: pn junction band bending
    reset(
      P('M248 56 H340 Q392 56 420 96 H470', 'a') +
      P('M248 96 H340 Q392 96 420 136 H470') +
      P('M372 36 V150', 'a faint', 'stroke-dasharray="5 5"') +
      Tx(492, 62, 'qVD', 16, 'a') + Tx(292, 152, 'p', 17, '', 'middle') + Tx(452, 152, 'n', 17, '', 'middle')
    ),
    // Unit 6: metal-semiconductor contact barrier
    reset(
      P('M248 44 H340 V140 H248 Z', 'a') +
      P('M340 62 Q400 62 470 84', 'a') +
      P('M340 118 Q400 118 470 140') +
      P('M248 90 H470', 'faint', 'stroke-dasharray="7 6"') +
      Tx(294, 96, 'M', 18, 'a', 'middle') + Tx(492, 96, 'EF', 16)
    ),
  ];
})();

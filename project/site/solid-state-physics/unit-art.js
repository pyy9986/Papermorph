// Chalk sketches for unit headers on the contents page (viewBox 0 0 600 180; keep left ~200px light).
'use strict';
(() => {
  let k = 0;
  const P = (d, cls = '', extra = '') => `<path class="d ${cls}" pathLength="1" style="--k:${k++}" d="${d}" ${extra}/>`;
  const Tx = (x, y, s, size = 18, cls = '', anchor = 'start') => `<text class="t ${cls}" style="--k:${k++}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const C = (cx, cy, r, cls = '') => `<circle class="d ${cls}" pathLength="1" style="--k:${k++}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const reset = s => { k = 0; return s; };

  window.UNIT_ART = [
    // Unit 1: wave packet + potential well levels
    reset(
      P('M250 130 H330 V60 H410 V130 H490') +
      P('M255 105 C 300 60, 340 150, 385 105 C 420 70, 455 130, 485 100', 'a') +
      P('M345 88 H395 M345 108 H395', 'faint') +
      Tx(512, 92, 'Ψ', 20, 'a', 'middle')
    ),
    // Unit 2: hydrogen orbits + Fermi step
    reset(
      C(320, 92, 16, 'a') + C(320, 92, 42) + C(320, 92, 68, 'faint') +
      C(362, 92, 6, 'a') + C(272, 44, 5) +
      P('M430 140 H470 V70 H530', 'a') +
      Tx(500, 160, 'f(E)', 16, '', 'middle')
    ),
    // Unit 3: lattice points + Wigner-Seitz cell
    reset(
      P('M300 40 L380 70 L360 145 L280 115 Z', 'a') +
      C(300, 40, 7) + C(380, 70, 7) + C(360, 145, 7) + C(280, 115, 7) +
      C(330, 92, 9, 'a') +
      P('M430 50 L500 50 L535 110 L465 110 Z', 'faint') +
      Tx(482, 160, '(hkl)', 16, '', 'middle')
    ),
    // Unit 4: diatomic chain springs + two dispersion branches
    reset(
      P('M245 62 L262 48 L279 76 L296 48 L313 76 L330 62 L347 48 L364 76 L381 48 L398 76 L415 62', 'faint') +
      C(245, 62, 11, 'a') + C(330, 62, 15) + C(415, 62, 11, 'a') +
      P('M260 155 C 340 150, 420 118, 500 122', 'a') +
      P('M260 155 C 330 108, 420 88, 500 92') +
      Tx(522, 96, 'ω₊', 17, '', 'middle') + Tx(522, 128, 'ω₋', 17, 'a', 'middle')
    ),
    // Unit 5: band gap opening at zone boundary
    reset(
      P('M255 150 C 330 148, 380 110, 405 78', 'a') +
      P('M405 52 C 440 40, 490 36, 525 38') +
      P('M405 150 V40', 'faint', 'stroke-dasharray="5 5"') +
      P('M390 78 H420 M390 52 H420', 'a') +
      Tx(405, 168, 'π/a', 16, '', 'middle')
    ),
    // Unit 6: E-k curve with filling level + cyclotron orbit
    reset(
      P('M250 60 C 310 140, 380 140, 440 60', 'a') +
      P('M262 92 H428', 'faint', 'stroke-dasharray="6 5"') +
      C(345, 124, 7, 'a') +
      C(505, 92, 34) + P('M505 58 L522 72 M522 72 L508 74', 'a') +
      Tx(505, 160, 'm*', 17, '', 'middle')
    ),
  ];
})();

// Chalk sketches for unit headers on the contents page (viewBox 0 0 600 180; keep left ~200px light).
'use strict';
(() => {
  let k = 0;
  const P = (d, cls = '', extra = '') => `<path class="d ${cls}" pathLength="1" style="--k:${k++}" d="${d}" ${extra}/>`;
  const Tx = (x, y, s, size = 18, cls = '', anchor = 'start') => `<text class="t ${cls}" style="--k:${k++}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const C = (cx, cy, r, cls = '') => `<circle class="d ${cls}" pathLength="1" style="--k:${k++}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const R = (x, y, w, h, cls = '') => `<rect class="d ${cls}" pathLength="1" style="--k:${k++}" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
  const reset = s => { k = 0; return s; };

  window.UNIT_ART = [
    // Unit 1 (L10): MLCC stacked layers + spiral inductor + resistor zigzag
    reset(
      R(262, 42, 118, 96) +
      P('M262 66 H356 M262 90 H380 M262 114 H356', 'a') +
      Tx(321, 162, 'MLCC', 16, '', 'middle') +
      P('M428 118 a30 30 0 1 1 30 -30 a20 20 0 1 0 -20 20 a11 11 0 1 1 11 -11', 'a') +
      P('M458 88 H528 M428 118 H398', 'faint') +
      Tx(478, 162, 'L', 17, 'a', 'middle')
    ),
    // Unit 2 (L11): fan-out cross-section, die in EMC with RDL spreading to balls
    reset(
      P('M262 52 H548 V104 H262 Z', 'faint') +
      R(362, 62, 86, 34, 'a') +
      P('M382 104 L318 128 M405 104 V128 M428 104 L492 128', 'a') +
      C(318, 142, 11) + C(405, 142, 11) + C(492, 142, 11) +
      Tx(405, 40, 'FOWLP', 16, 'a', 'middle')
    ),
    // Unit 3 (L12): TSV 3D stack, copper pillars through thinned dies on a substrate
    reset(
      R(300, 128, 220, 18) +
      C(330, 162, 9) + C(390, 162, 9) + C(450, 162, 9) + C(500, 162, 9) +
      R(326, 96, 168, 24, 'a') + R(326, 66, 168, 24) + R(326, 36, 168, 24, 'a') +
      P('M362 34 V122 M410 34 V122 M458 34 V122', 'a') +
      Tx(538, 74, 'TSV', 17, 'a', 'middle')
    ),
    // Unit 4 (L13): RF wave, optical beam to a chip, MEMS comb fingers in a cavity
    reset(
      P('M252 66 C 282 30, 312 102, 342 66 C 372 30, 402 102, 432 66', 'a') +
      Tx(342, 122, 'RF', 16, '', 'middle') +
      P('M452 52 H512 M452 66 H512 M452 80 H512', 'a') +
      R(512, 42, 44, 48) +
      Tx(534, 122, 'CPO', 16, '', 'middle') +
      P('M286 148 h44 M296 148 v-18 M312 148 v-18 M470 148 h64 M482 148 v-18 M498 148 v-18 M514 148 v-18', 'faint')
    ),
  ];
})();

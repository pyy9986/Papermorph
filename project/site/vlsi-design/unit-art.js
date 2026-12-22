// Chalk sketches for unit headers on the contents page (viewBox 0 0 600 180; keep left ~200px light).
'use strict';
(() => {
  let k = 0;
  const P = (d, cls = '', extra = '') => `<path class="d ${cls}" pathLength="1" style="--k:${k++}" d="${d}" ${extra}/>`;
  const Tx = (x, y, s, size = 20, cls = '', anchor = 'start') => `<text class="t ${cls}" style="--k:${k++}" x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${s}</text>`;
  const C = (cx, cy, r, cls = '') => `<circle class="d ${cls}" pathLength="1" style="--k:${k++}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  const reset = s => { k = 0; return s; };

  window.UNIT_ART = [
    // Unit 1: Chip die package + Moore's law exponential curve
    reset(
      P('M255 62 H325 V132 H255 Z') +
      P('M272 79 H308 V115 H272 Z', 'a') +
      P('M236 80 H255 M236 97 H255 M236 114 H255 M325 80 H344 M325 97 H344 M325 114 H344') +
      P('M273 44 V62 M290 44 V62 M307 44 V62 M273 132 V150 M290 132 V150 M307 132 V150') +
      P('M418 36 V140 H564', 'a') +
      P('M424 134 C472 132, 502 114, 526 84 C542 64, 552 46, 560 40') +
      `<circle class="t hop" r="5.5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M424 134 C472 132, 502 114, 526 84 C542 64, 552 46, 560 40')"/>` +
      Tx(492, 56, 'VLSI', 17, '', 'middle')
    ),
    // Unit 2: MOS cross-section with glowing inversion channel
    reset(
      P('M280 94 H520 V146 H280 Z', 'a') +
      P('M298 94 V120 H348 V94 M452 94 V120 H502 V94') +
      P('M352 72 H448 V90 H352 Z M400 46 V72') +
      P('M350 100 H450', '') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M352 100 H448')"/>` +
      Tx(400, 38, 'VGS ≥ VT', 16, 'a', 'middle')
    ),
    // Unit 3: CMOS Inverter symbol + VTC S-curve with moving operating point
    reset(
      // Inverter triangle + bubble + leads
      P('M245 92 H278 M278 62 L330 92 L278 122 Z') +
      C(338, 92, 7) +
      P('M345 92 H375') +
      Tx(240, 82, 'Vin', 16, 'a', 'end') +
      Tx(362, 82, 'Vout', 16, 'a', 'start') +
      // VTC axes + diagonal + S-curve
      P('M430 34 V142 H566', 'a') +
      P('M430 142 L548 38', 'a faint', 'stroke-dasharray="5 5"') +
      P('M432 42 C472 42, 480 48, 492 92 C504 136, 512 140, 558 140') +
      `<circle class="t hop" r="6" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M436 42 C472 42, 480 48, 492 92 C504 136, 512 140, 554 140')"/>` +
      Tx(504, 86, 'VM', 17, '', 'start')
    ),
    // Unit 4: Static CMOS NAND2 gate + PUN/PDN dual branches
    reset(
      P('M260 64 H300 M260 116 H300', 'a') +
      P('M300 48 H345 A42 42 0 0 1 345 132 H300 Z') +
      C(396, 90, 8) +
      P('M404 90 H434') +
      P('M475 40 H545 M485 40 V78 H535 V40 M510 78 V102 M510 102 V146 M485 102 H535') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M404 90 H434')"/>` +
      Tx(338, 96, 'NAND', 16, 'a', 'middle')
    ),
    // Unit 5: Cross-coupled bistable latch + clock rising-edge waveform
    reset(
      P('M248 56 H300 V132 H248 Z', 'a') +
      P('M248 112 L264 102 L248 92') +
      P('M325 56 H377 V132 H325 Z', 'a') +
      P('M300 84 H325 M300 108 H325') +
      Tx(274, 80, 'M', 16, '', 'middle') +
      Tx(351, 80, 'S', 16, '', 'middle') +
      P('M418 118 H452 V56 H502 V118 H548 V56 H572') +
      `<circle class="t hop" r="5" fill="currentColor" stroke="none" style="--k:${k++};offset-path:path('M418 118 H452 V56 H502 V118 H548 V56 H572')"/>` +
      Tx(495, 42, 'CLK / Q', 16, 'a', 'middle')
    ),
    // Unit 6: Symmetric H-tree clock network + skewed clock edges
    reset(
      P('M258 90 H378 M258 52 V128 M378 52 V128 M236 52 H280 M236 128 H280 M356 52 H400 M356 128 H400') +
      C(318, 90, 6) +
      P('M432 76 H468 V44 H512 V76 H564', 'a') +
      P('M432 126 H482 V94 H526 V126 H564', '', 'stroke-dasharray="5 5"') +
      Tx(318, 34, 'H-tree', 15, 'a', 'middle') +
      Tx(498, 152, 'δ / PLL', 15, '', 'middle')
    ),
    // Unit 7: Full adder carry tree + ALU trapezoid symbol
    reset(
      P('M258 46 L306 72 L306 112 L258 138 L258 102 L274 92 L258 82 Z', 'a') +
      P('M232 68 H258 M232 116 H258 M306 92 H336') +
      Tx(282, 97, '+', 18, '', 'middle') +
      P('M392 130 L446 66 L500 130 M446 66 L500 44', 'a') +
      C(392, 130, 5) + C(446, 66, 6) + C(500, 130, 5) + C(500, 44, 5) +
      Tx(446, 152, 'FA / Tree', 15, '', 'middle')
    ),
    // Unit 8: 2D Memory WL/BL array + differential sense amp triangle
    reset(
      P('M250 56 H410 M250 92 H410 M250 128 H410') +
      P('M286 38 V144 M330 38 V144 M374 38 V144', 'a') +
      C(286, 56, 5) + C(330, 92, 5) + C(374, 128, 5) +
      P('M454 64 L526 92 L454 120 Z', 'a') +
      P('M410 78 H454 M410 106 H454 M526 92 H562') +
      Tx(330, 164, 'WL / BL', 15, '', 'middle') +
      Tx(478, 97, 'SA', 15, 'a', 'middle')
    ),
  ];
})();
